const $ = (id) => document.getElementById(id);
const STORAGE = { key: "que2.apiKey", model: "que2.model", endpoint: "que2.endpoint" };
const state = { lesson: null, index: 0, playing: false, voices: [], utterance: null, runToken: 0, completed: false };
const DEFAULT_ENDPOINT = "https://api.featherless.ai/v1";

function settings() {
  return {
    key: localStorage.getItem(STORAGE.key) || "",
    model: localStorage.getItem(STORAGE.model) || "",
    endpoint: (localStorage.getItem(STORAGE.endpoint) || DEFAULT_ENDPOINT).replace(/\/+$/, "")
  };
}
function toast(message) {
  const el = $("toast"); el.textContent = message; el.classList.remove("hidden");
  clearTimeout(toast.timer); toast.timer = setTimeout(() => el.classList.add("hidden"), 3600);
}
function setConnection() {
  const configured = Boolean(settings().key && settings().model);
  $("connection-label").textContent = configured ? "Featherless configured" : "Not connected";
  $("connection-label").previousElementSibling.classList.toggle("connected", configured);
}
function openSettings() {
  const s = settings(); $("api-key").value = s.key; $("custom-model").value = s.model;
  $("endpoint-input").value = s.endpoint; $("model-select").value = "";
  $("settings-dialog").showModal();
}
async function loadModels() {
  const s = settings(); const key = $("api-key").value.trim(); const endpoint = $("endpoint-input").value.trim().replace(/\/+$/, "");
  if (!key || !endpoint) return toast("Enter your API key and endpoint first.");
  const button = $("load-models-button"); button.disabled = true; button.textContent = "Loading…";
  try {
    const response = await fetch(endpoint + "/models", { headers: { Authorization: "Bearer " + key } });
    const payload = await response.json();
    if (!response.ok) throw new Error(payload.error?.message || "Could not load models (" + response.status + ")");
    const models = Array.isArray(payload.data) ? payload.data : [];
    $("model-select").innerHTML = '<option value="">Choose a model…</option>' + models.map(m => '<option value="' + escapeAttr(m.id) + '">' + escapeHTML(m.id) + '</option>').join("");
    if (!models.length) toast("No models returned. Enter a model ID manually.");
    else toast("Loaded " + models.length + " models.");
  } catch (error) { toast(error.message || "Model loading failed."); }
  finally { button.disabled = false; button.textContent = "Load"; }
}
function escapeHTML(value) { return String(value ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c])); }
function escapeAttr(value) { return escapeHTML(value); }
function saveSettings(event) {
  event.preventDefault();
  const key = $("api-key").value.trim();
  const model = $("custom-model").value.trim() || $("model-select").value;
  const endpoint = $("endpoint-input").value.trim().replace(/\/+$/, "");
  if (!key || !model || !/^https:\/\//i.test(endpoint)) return toast("Add a valid API key, model ID and HTTPS endpoint.");
  localStorage.setItem(STORAGE.key, key); localStorage.setItem(STORAGE.model, model); localStorage.setItem(STORAGE.endpoint, endpoint);
  $("settings-dialog").close(); setConnection(); toast("AI settings saved in this browser.");
}
const schema = {
  type: "object",
  additionalProperties: false,
  required: ["title", "description", "scenes"],
  properties: {
    title: { type: "string" },
    description: { type: "string" },
    scenes: {
      type: "array",
      minItems: 3,
      items: {
        type: "object",
        additionalProperties: false,
        required: ["heading", "narration", "subtitle", "visual"],
        properties: {
          heading: { type: "string" },
          narration: { type: "string" },
          subtitle: { type: "string" },
          visual: {
            type: "object",
            additionalProperties: false,
            required: ["type", "title", "body", "bullets", "equation", "nodes", "takeaway"],
            properties: {
              type: { type: "string", enum: ["explain", "bullets", "equation", "diagram", "comparison"] },
              title: { type: "string" },
              body: { type: "string" },
              bullets: { type: "array", items: { type: "string" } },
              equation: { type: "string" },
              nodes: { type: "array", items: { type: "string" } },
              takeaway: { type: "string" }
            }
          }
        }
      }
    }
  }
};
function systemPrompt() {
 return `You are Que, an exceptional patient teacher and instructional designer. Teach the user's topic from first principles through a complete, logically sequenced lesson. Assume the learner is curious, not necessarily experienced. Do not skip prerequisite ideas. Explain terminology, mechanisms, examples, common misconceptions and applications where relevant. For long topics create enough scenes to teach thoroughly (usually 8–16; more if genuinely needed), not an artificially short summary. Every scene must have useful canvas content and natural spoken narration. Keep each scene's narration to roughly 2–5 spoken sentences so playback remains smooth. The subtitle must be the exact narration text, not a summary. Visuals must be meaningful and renderable using only the supplied fields. For diagrams, nodes are ordered labels connected conceptually in sequence. For equations, use readable plain-text notation. Do not include markdown fences or text outside the JSON object. Return JSON matching this schema: ${JSON.stringify(schema)}`;
}
async function generateLesson() {
  const topic = $("topic-input").value.trim(); if (!topic) return toast("Enter a topic first.");
  const s = settings(); if (!s.key || !s.model) { openSettings(); return toast("Configure your Featherless API key and model first."); }
  stopSpeech(); $("generate-button").disabled = true; $("generate-button").innerHTML = "<span>Building your lesson…</span> <span>◌</span>";
  $("welcome").classList.add("hidden"); $("studio").classList.remove("hidden"); $("lesson-title").textContent = "Preparing your lesson"; $("lesson-description").textContent = "Your teacher is organizing the concepts…";
  $("lesson-canvas").innerHTML = '<div class="canvas-placeholder"><div class="placeholder-icon">✳</div><h3>Building your lesson</h3><p>Structuring explanations, visuals and narration…</p></div>';
  try {
    const response = await fetch(s.endpoint + "/chat/completions", {
      method:"POST", headers:{"Content-Type":"application/json","Authorization":"Bearer "+s.key},
      body:JSON.stringify({model:s.model,temperature:0.35,max_tokens:12000,response_format:{type:"json_object"},messages:[
        {role:"system",content:systemPrompt()},
        {role:"user",content:"Teach me this topic in a complete, detailed, beginner-friendly lesson: "+topic+"\nMake the lesson coherent, accurate and progressive. Include practical examples and a recap."}
      ]})
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error?.message || "AI request failed ("+response.status+").");
    const raw = data.choices?.[0]?.message?.content;
    if (!raw) throw new Error("The model returned an empty response.");
    const lesson = parseLesson(raw);
    state.lesson = lesson; state.index = 0; state.completed = false;
    renderLesson(); toast("Your lesson is ready.");
  } catch (error) {
    $("lesson-title").textContent = "Couldn't generate lesson";
    $("lesson-description").textContent = error.message;
    $("lesson-canvas").innerHTML = '<div class="canvas-placeholder"><h3>Something went wrong</h3><p>'+escapeHTML(error.message)+'</p></div>';
    toast(error.message || "Lesson generation failed.");
  } finally { $("generate-button").disabled = false; $("generate-button").innerHTML = "<span>Generate lesson</span><span>↗</span>"; }
}
function parseLesson(raw) {
  let text = raw.trim().replace(/^```(?:json)?\s*/i,"").replace(/\s*```$/,"");
  let lesson; try { lesson = JSON.parse(text); } catch { const start=text.indexOf("{"), end=text.lastIndexOf("}"); if(start<0||end<=start) throw new Error("The model did not return valid JSON. Try another model."); lesson=JSON.parse(text.slice(start,end+1)); }
  if (!lesson || !Array.isArray(lesson.scenes) || !lesson.scenes.length) throw new Error("The model response has no lesson scenes.");
  lesson.scenes = lesson.scenes.map((scene,i) => {
    const v=scene.visual||{};
    const narration=String(scene.narration||scene.subtitle||"");
    return {heading:String(scene.heading||"Scene "+(i+1)),narration,subtitle:narration,visual:{
      type:["explain","bullets","equation","diagram","comparison"].includes(v.type)?v.type:"explain",
      title:String(v.title||scene.heading||""),body:String(v.body||""),bullets:Array.isArray(v.bullets)?v.bullets.map(String):[],
      equation:String(v.equation||""),nodes:Array.isArray(v.nodes)?v.nodes.map(String):[],takeaway:String(v.takeaway||"")
    }};
  });
  lesson.title=String(lesson.title||"Your lesson"); lesson.description=String(lesson.description||"An AI-generated guided lesson.");
  return lesson;
}
function renderLesson() {
  const l=state.lesson; $("lesson-title").textContent=l.title; $("lesson-description").textContent=l.description;
  $("scene-total").textContent=l.scenes.length+" SCENES";
  $("scene-list").innerHTML=l.scenes.map((scene,i)=>'<li data-index="'+i+'" class="'+(i===state.index?"active":"")+'"><span>'+String(i+1).padStart(2,"0")+'</span><span>'+escapeHTML(scene.heading)+'</span></li>').join("");
  $("scene-list").querySelectorAll("li").forEach(li=>li.addEventListener("click",()=>{stopSpeech();state.index=Number(li.dataset.index);renderScene();}));
  renderScene(); updateProgress();
}
function renderScene() {
  const scene=state.lesson.scenes[state.index],v=scene.visual;
  let extra="";
  if(v.type==="bullets"||v.bullets.length) extra='<ul class="scene-list">'+v.bullets.map(x=>"<li>"+escapeHTML(x)+"</li>").join("")+"</ul>";
  if(v.type==="equation"&&v.equation) extra+='<div class="equation">'+escapeHTML(v.equation)+'</div>';
  if(v.type==="diagram"&&v.nodes.length) extra+='<div class="concept-box">'+v.nodes.map((n,i)=>(i?'<span class="concept-arrow">→</span>':'')+'<span class="concept-node">'+escapeHTML(n)+'</span>').join("")+'</div>';
  if(v.type==="comparison"&&v.bullets.length) extra+='<ul class="scene-list">'+v.bullets.map(x=>"<li>"+escapeHTML(x)+"</li>").join("")+"</ul>";
  if(v.takeaway) extra+='<div class="scene-note"><strong>KEY IDEA</strong><br>'+escapeHTML(v.takeaway)+'</div>';
  $("lesson-canvas").innerHTML='<div class="scene-kicker">CONCEPT '+String(state.index+1).padStart(2,"0")+'</div><h3 class="scene-title">'+escapeHTML(v.title||scene.heading)+'</h3>'+(v.body?'<div class="scene-body">'+escapeHTML(v.body)+'</div>':"")+extra;
  $("scene-counter").textContent="SCENE "+(state.index+1)+" / "+state.lesson.scenes.length;
  $("scene-label").textContent=scene.heading; $("scene-time").textContent="SCENE "+String(state.index+1).padStart(2,"0");
  $("subtitle-text").textContent=scene.subtitle; $("narration-status").textContent=state.playing?"Speaking this scene…":"Ready to explain this scene.";
  $("scene-list").querySelectorAll("li").forEach((li,i)=>li.classList.toggle("active",i===state.index));
  $("play-button").textContent=state.playing?"Ⅱ":"▶"; $("voice-state").textContent=state.playing?"SPEAKING":"READY";
}
function updateProgress() { const l=state.lesson; if(!l)return; $("progress-fill").style.width=((state.index+1)/l.scenes.length*100)+"%"; }
function getVoices() {
  if(!("speechSynthesis" in window)) return;
  state.voices=window.speechSynthesis.getVoices();
  const select=$("voice-select"), selected=select.value;
  select.innerHTML='<option value="">System default</option>'+state.voices.map((v,i)=>'<option value="'+i+'">'+escapeHTML(v.name+' ('+v.lang+')')+'</option>').join("");
  select.value=selected;
}
function selectedVoice() { const value=$("voice-select").value; return value===""?null:state.voices[Number(value)]||null; }
function speakCurrent(token) {
  if(token!==state.runToken||!state.lesson||!state.playing)return;
  if(state.index>=state.lesson.scenes.length){finishPlayback();return;}
  const scene=state.lesson.scenes[state.index]; renderScene();
  if(!("speechSynthesis" in window)){state.playing=false;toast("This browser does not support speech synthesis.");return;}
  const utterance=new SpeechSynthesisUtterance(scene.narration||scene.subtitle);
  const voice=selectedVoice(); if(voice)utterance.voice=voice;
  utterance.rate=Number($("speed-range").value); utterance.onstart=()=>{if(token===state.runToken){$("sound-wave").classList.add("playing");$("narration-status").textContent="Speaking…";}};
  utterance.onend=()=>{if(token!==state.runToken||!state.playing)return;state.index++;if(state.index>=state.lesson.scenes.length){finishPlayback();return;}renderScene();updateProgress();speakCurrent(token);};
  utterance.onerror=(event)=>{if(token!==state.runToken)return;if(event.error!=="canceled"&&event.error!=="interrupted")toast("Speech playback encountered an error.");state.playing=false;syncPlaybackUI();};
  state.utterance=utterance; window.speechSynthesis.speak(utterance);
}
function syncPlaybackUI(){ $("play-button").textContent=state.playing?"Ⅱ":"▶";$("voice-state").textContent=state.playing?"SPEAKING":"PAUSED";$("sound-wave").classList.toggle("playing",state.playing);$("narration-status").textContent=state.playing?"Speaking…":"Playback paused."; }
function finishPlayback(){state.playing=false;state.completed=true;state.utterance=null;$("sound-wave").classList.remove("playing");$("voice-state").textContent="COMPLETE";$("narration-status").textContent="Lesson complete. Great work."; $("play-button").textContent="↻";$("lesson-status").textContent="Lesson completed";$("progress-fill").style.width="100%";toast("You've reached the end of the lesson.");}
function stopSpeech(){state.runToken++;state.playing=false;state.utterance=null;if("speechSynthesis"in window)window.speechSynthesis.cancel();$("sound-wave").classList.remove("playing");}
function togglePlayback(){if(!state.lesson)return;if(state.completed){state.index=0;state.completed=false;}if(state.playing){state.playing=false;if("speechSynthesis"in window)window.speechSynthesis.pause();syncPlaybackUI();return;}if("speechSynthesis"in window&&window.speechSynthesis.paused){state.playing=true;window.speechSynthesis.resume();syncPlaybackUI();return;}state.playing=true;const token=++state.runToken;speakCurrent(token);}
function nextScene(){if(!state.lesson)return;stopSpeech();if(state.index<state.lesson.scenes.length-1)state.index++;else state.index=0;state.completed=false;renderScene();updateProgress();}
function downloadLesson(){if(!state.lesson)return;const blob=new Blob([JSON.stringify(state.lesson,null,2)],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="que-lesson.json";a.click();URL.revokeObjectURL(url);}
function newLesson(){stopSpeech();state.lesson=null;$("studio").classList.add("hidden");$("welcome").classList.remove("hidden");$("topic-input").focus();}
$("settings-toggle").addEventListener("click",openSettings);
$("load-models-button").addEventListener("click",loadModels);
$("save-settings-button").addEventListener("click",saveSettings);
$("generate-button").addEventListener("click",generateLesson);
$("play-button").addEventListener("click",togglePlayback);
$("restart-button").addEventListener("click",()=>{if(!state.lesson)return;stopSpeech();state.index=0;state.completed=false;renderScene();updateProgress();state.playing=true;const token=++state.runToken;speakCurrent(token);});
$("next-button").addEventListener("click",nextScene);
$("new-lesson-button").addEventListener("click",newLesson);
$("download-button").addEventListener("click",downloadLesson);
$("speed-range").addEventListener("input",e=>$("speed-value").textContent=Number(e.target.value).toFixed(1)+"×");
document.querySelectorAll(".suggestion").forEach(button=>button.addEventListener("click",()=>{$("topic-input").value=button.textContent;$("topic-input").focus();}));
if("speechSynthesis"in window){getVoices();window.speechSynthesis.onvoiceschanged=getVoices;}
setConnection();
