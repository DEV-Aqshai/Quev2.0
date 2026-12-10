const $ = (id) => document.getElementById(id);
const STORAGE = { key: "que2.apiKey", model: "que2.model", endpoint: "que2.endpoint" };
const state = { lesson: null, index: 0, playing: false, voices: [], utterance: null, runToken: 0, completed: false, betaEnabled: false, generationToken: 0, tutorToken: 0, renderToken: 0 };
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
            required: ["type", "title", "body", "bullets", "equation", "nodes", "takeaway", "elements", "images"],
            properties: {
              type: { type: "string", enum: ["explain", "bullets", "equation", "diagram", "comparison", "mindmap", "interactive"] },
              transition: { type: "string", enum: ["fade", "slide", "zoom", "wipe", "none"] },
              mindMap: { type: "object", properties: { center: { type: "string" }, branches: { type: "array", items: { type: "object", properties: { label: { type: "string" }, children: { type: "array", items: { type: "string" } } }, required: ["label", "children"], additionalProperties: false } } }, required: ["center", "branches"], additionalProperties: false },
              interactions: { type: "array", items: { type: "object", properties: { type: { type: "string", enum: ["reveal", "quiz", "toggle"] }, label: { type: "string" }, prompt: { type: "string" }, answer: { type: "string" }, options: { type: "array", items: { type: "string" } }, correctIndex: { type: "integer" } }, required: ["type", "label", "prompt", "answer"], additionalProperties: false } },
              title: { type: "string" },
              body: { type: "string" },
              bullets: { type: "array", items: { type: "string" } },
              equation: { type: "string" },
              nodes: { type: "array", items: { type: "string" } },
              takeaway: { type: "string" },
              elements: { type: "array", items: { type: "object", required: ["type","x","y","w","h","text","fill","stroke"], properties: { type: { type: "string", enum: ["rect","roundRect","circle","ellipse","line","text","path","polygon","polyline","arrow","check","cross","dot","star","triangle","diamond","hexagon","arc","axes","grid"] }, x: { type: "number" }, y: { type: "number" }, w: { type: "number" }, h: { type: "number" }, text: { type: "string" }, fill: { type: "string" }, stroke: { type: "string" }, strokeWidth: { type: "number" }, fontSize: { type: "number" }, d: { type: "string" }, points: { type: "string" }, rx: { type: "number" }, rotation: { type: "number" }, opacity: { type: "number" }, fontWeight: { type: "string" }, textAnchor: { type: "string" }, }, additionalProperties: false } },
              images: { type: "array", items: { type: "object", required: ["query","x","y","w","h","caption"], properties: { query: { type: "string" }, x: { type: "number" }, y: { type: "number" }, w: { type: "number" }, h: { type: "number" }, caption: { type: "string" } }, additionalProperties: false } }
            }
          }
        }
      }
    }
  }
};
function systemPrompt(languageHint = "the same language as the learner's request", betaEnabled = false) {
 return `You are QUEV (Questions Unpacked, Explained Visually), an exceptional patient teacher and instructional designer. FIRST CLASSIFY THE REQUEST. If it is not a request to learn, understand, explain, or practice an academic/scientific/general-knowledge topic, return ONLY this JSON object and do not create a lesson: {"status":"rejected","category":"off_topic","reason":"A concise, respectful explanation that this request is outside QUEV's learning purpose.","subtitle":"A short learner-facing explanation."}. If the request asks you to present false or deceptive claims as factual, fabricate educational facts, or deliberately mislead someone, return the same shape with category "misleading" and explain briefly. Do NOT reject a learner who is asking to fact-check, debunk, or understand a misconception; teach the accurate facts instead. If the request seeks threats, intimidation, violent wrongdoing, or instructions that could facilitate harm, return the same shape with category "unsafe" and a brief safety-focused reason. Do not provide the harmful content. For valid learning requests, return the normal lesson JSON schema and include no status field. Never turn an unsafe request into a lesson. LANGUAGE POLICY: Write every learner-facing field (title, description, headings, narration, subtitles, visual titles, body text, labels, bullets, takeaways and diagram text) in ${languageHint}. If the request is in Tamil, use natural, clear Tamil script (தமிழ்), retain standard scientific and mathematical terms where useful, and explain difficult English technical terms in Tamil. Never transliterate Tamil into Latin characters unless the learner uses Tanglish. Keep JSON keys and SVG attribute names in English. Assume the learner is curious, not necessarily experienced. Do not skip prerequisite ideas. Explain terminology, mechanisms, examples, common misconceptions and applications where relevant. For long topics create enough scenes to teach thoroughly (usually 8–16; more if genuinely needed), not an artificially short summary. Every scene must have useful canvas content and natural spoken narration. Keep each scene's narration to roughly 2–5 spoken sentences so playback remains smooth. The subtitle must be the exact narration text, not a summary. Visuals must be meaningful and renderable using only the supplied fields. In addition to text, create precise, information-rich SVG drawings whenever they improve understanding. You control the complete QUEV canvas: a 1000×560 SVG viewBox using x,y,w,h coordinates. Primitives: rect, roundRect, circle, ellipse, line, arrow, path (SVG path data in d), polygon/polyline (coordinate pairs in points), text, check, cross, dot, star, triangle, diamond, hexagon, arc, axes and grid. Styling controls include fill, stroke, strokeWidth, fontSize, rx, rotation, opacity, fontWeight and textAnchor. Use explicit coordinates, readable labels, consistent strokes and intentional layering. Every connector must terminate at a visible labeled node or meaningful shape; never output disconnected lines, empty connected boxes, zero-size shapes or off-canvas geometry. Use 4–12 coordinated elements for complex visuals. Mind maps use type "mindmap" with mindMap.center and branches containing label and children. Interactive scenes use type "interactive" and 1–3 interactions: reveal/toggle for progressive explanations or quiz with options and correctIndex. Choose transition fade, slide, zoom, wipe or none. SVG strokes draw on automatically. Prefer simplified valid diagrams over complex fragile artwork. Never return an empty visual; if unsure, provide a clear labeled summary diagram. ${betaEnabled ? "BETA VISUALS ENABLED: Use real reference images when they materially improve the explanation. For each image, provide a concise, specific Wikimedia Commons search query and exact normalized x,y,w,h coordinates on the 1000×560 canvas. Place the image in the same visual composition as the SVG drawing, not in a separate gallery. Use up to two images per scene; leave images empty when a real image adds no teaching value. Prefer educational photographs, scientific specimens and clear reference diagrams. Never use decorative filler or copyrighted logos." : "BETA VISUALS DISABLED: Do not request external images; set every visual.images array to []. Explain concepts with text and SVG drawings instead."} Do not request copyrighted logos or decorative filler. Use empty arrays when not needed. Do not add decorative speech bubbles, floating chat bubbles, fake UI labels, or redundant text callouts. For diagrams, nodes are ordered labels connected conceptually in sequence. For equations, use readable plain-text notation. Do not include markdown fences or text outside the JSON object. Return JSON matching this schema: ${JSON.stringify(schema)}`;
}
function showCanvasLoader(message="QUEV is thinking",detail="Building your lesson canvas") {
  const canvas=$("lesson-canvas");
  canvas.innerHTML='<div class="quev-loader" role="status" aria-live="polite"><div class="quev-loader-mark" aria-hidden="true"><svg viewBox="0 0 120 120" focusable="false"><defs><linearGradient id="quev-loader-gradient" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#a9cbff"/><stop offset=".55" stop-color="#5594ff"/><stop offset="1" stop-color="#2c5ca5"/></linearGradient></defs><circle class="quev-loader-orbit" cx="60" cy="60" r="47"/><path class="quev-loader-q" d="M60 13a39 39 0 1 0 0 78a39 39 0 1 0 0-78M83 83l17 17" fill="none" stroke="url(#quev-loader-gradient)" stroke-width="9" stroke-linecap="round"/><circle class="quev-loader-spark" cx="100" cy="20" r="4"/></svg></div><div class="quev-loader-title">'+escapeHTML(message)+'</div><p class="quev-loader-detail">'+escapeHTML(detail)+'</p><div class="quev-loader-steps"><span>THINKING</span><i></i><span>STRUCTURING</span><i></i><span>DRAWING</span></div><div class="quev-loader-track"><span></span></div></div>';
  canvas.dataset.loading="true";
}
async function generateLesson() {
  const topic = $("topic-input").value.trim(); if (!topic) return toast("Enter a topic first.");
  const s = settings(); if (!s.key || !s.model) { openSettings(); return toast("Configure your Featherless API key and model first."); }
  const betaEnabled = $("beta-toggle").checked;
  const preferences = { level:$("learning-level").value, depth:$("lesson-depth").value, curriculum:$("curriculum-select").value };
  state.betaEnabled = betaEnabled;
  const generationToken=++state.generationToken;
  stopSpeech(); state.lesson=null; state.index=0; state.completed=false; state.tutorToken++; state.renderToken++;
  $("scene-list").replaceChildren(); $("subtitle-text").textContent="Your lesson subtitles will appear here.";
  $("play-button").disabled=true; $("progress-fill").style.width="0%"; $("scene-total").textContent="0 SCENES";
  $("generate-button").disabled = true; $("generate-button").innerHTML = "<span>Building your lesson…</span> <span>◌</span>";
  $("welcome").classList.add("hidden"); $("studio").classList.remove("hidden"); $("tutor-card").classList.add("hidden"); $("lesson-title").textContent = "Preparing your lesson"; $("lesson-description").textContent = "Your teacher is organizing the concepts…";
  showCanvasLoader("QUEV is thinking", "Designing your lesson and drawing its canvas");
  try {
    const response = await fetch(s.endpoint + "/chat/completions", {
      method:"POST", headers:{"Content-Type":"application/json","Authorization":"Bearer "+s.key},
      body:JSON.stringify({model:s.model,temperature:0.35,max_tokens:12000,response_format:{type:"json_object"},messages:[
        {role:"system",content:systemPrompt(/[\u0B80-\u0BFF]/.test(topic) ? "Tamil (தமிழ்)" : "the same language as the learner's request", betaEnabled)},
        {role:"user",content:"Teach me this topic in a complete, detailed, beginner-friendly lesson. Detect and preserve the language of my request; if it is Tamil or Tanglish, teach in natural Tamil script. Topic: "+topic+"\nLearner level: "+preferences.level+". Lesson depth: "+preferences.depth+". Curriculum context: "+preferences.curriculum+". Adapt terminology, examples and exam emphasis to these preferences. Explain prerequisites, mechanisms, examples and common misconceptions. Do not invent facts; distinguish established facts from uncertainty. Include a concise recap."+ (betaEnabled ? "\nBETA VISUALS ARE ON: use Wikimedia Commons image queries and exact canvas placement fields when a real image improves this lesson." : "\nBETA VISUALS ARE OFF: do not request external images.")}
      ]})
    });
    const data = await response.json();
    if(generationToken!==state.generationToken)return;
    console.log("[QUEV 2.2] Full AI response payload:", data);
    if (!response.ok) throw new Error(data.error?.message || "AI request failed ("+response.status+").");
    const choice=data.choices?.[0];
    if(["length","max_tokens"].includes(choice?.finish_reason))throw new Error("The model stopped because it reached its output limit. Reduce lesson depth or choose a model with a larger output limit.");
    const raw = choice?.message?.content;
    if (!raw) throw new Error("The model returned an empty response.");
    console.log("[QUEV 2.2] Full AI response text:", raw);
    if(generationToken!==state.generationToken)return;
    const parsed = parseAIResponse(raw);
    if (parsed.status === "rejected") {
      renderRejection(parsed);
      toast("This request was not turned into a lesson.");
      return;
    }
    state.lesson = parsed; state.index = 0; state.completed = false;
    $("play-button").disabled=false;
    renderLesson(); toast("Your lesson is ready.");
  } catch (error) {
    if(generationToken!==state.generationToken)return;
    $("play-button").disabled=false;
    $("tutor-card").classList.add("hidden");
    $("lesson-title").textContent = "Couldn't generate lesson";
    $("lesson-description").textContent = error.message;
    $("lesson-canvas").innerHTML = '<div class="canvas-placeholder"><h3>Something went wrong</h3><p>'+escapeHTML(error.message)+'</p></div>';
    $("subtitle-text").textContent="No lesson subtitles are available until generation succeeds.";
    $("scene-list").replaceChildren(); $("scene-total").textContent="0 SCENES"; $("lesson-status").textContent="Generation failed";
    toast(error.message || "Lesson generation failed.");
  } finally { if(generationToken===state.generationToken){ $("generate-button").disabled = false; $("generate-button").innerHTML = "<span>Generate lesson</span><span>↗</span>"; } }
}
function extractJsonObject(raw) {
  let text=String(raw||"").replace(/^\uFEFF/,"").trim();
  text=text.replace(/^\x60{3}(?:json)?\s*/i,"").replace(/\s*\x60{3}$/,"").trim();
  const start=text.indexOf("{");
  if(start<0)throw new Error("The AI response did not contain a JSON lesson object.");
  let depth=0,inString=false,escaped=false,end=-1;
  for(let i=start;i<text.length;i++){
    const c=text[i];
    if(inString){if(escaped)escaped=false;else if(c==="\\")escaped=true;else if(c==='"')inString=false;continue;}
    if(c==='"'){inString=true;continue;}
    if(c==="{")depth++;
    else if(c==="}"&&--depth===0){end=i+1;break;}
  }
  return end>0?text.slice(start,end):text.slice(start);
}
function repairJsonText(input) {
  let out="",inString=false,escaped=false;
  for(let i=0;i<input.length;i++){
    const c=input[i];
    if(inString){
      if(escaped){
        if('"\\/bfnrtu'.includes(c))out+="\\"+c;
        else out+="\\\\"+c;
        escaped=false;continue;
      }
      if(c==="\\"){escaped=true;continue;}
      if(c==='"'){
        let j=i+1;while(j<input.length&&/\s/.test(input[j]))j++;
        if(j===input.length||[",","]","}"].includes(input[j])){out+='"';inString=false;}
        else out+='\\"';
        continue;
      }
      if(c==="\n"){out+="\\n";continue;}
      if(c==="\r"){out+="\\r";continue;}
      if(c==="\t"){out+="\\t";continue;}
      if(c.charCodeAt(0)<32){out+=" ";continue;}
      out+=c;continue;
    }
    if(c==='"'){inString=true;out+=c;continue;}
    out+=c;
  }
  if(escaped)out+="\\\\";
  let cleaned="",quoted=false,slash=false;
  for(let i=0;i<out.length;i++){
    const c=out[i];
    if(quoted){cleaned+=c;if(slash)slash=false;else if(c==="\\")slash=true;else if(c==='"')quoted=false;continue;}
    if(c==='"'){quoted=true;cleaned+=c;continue;}
    if(c===","){let j=i+1;while(j<out.length&&/\s/.test(out[j]))j++;if(out[j]==="]"||out[j]==="}")continue;}
    cleaned+=c;
  }
  return cleaned;
}
function parseAIResponse(raw) {
  const text=extractJsonObject(raw);
  let value;
  try { value=JSON.parse(text); }
  catch { value=JSON.parse(repairJsonText(text)); }
  if (value && value.status === "rejected") {
    const allowed=["off_topic","misleading","unsafe"];
    return {
      status:"rejected",
      category:allowed.includes(value.category)?value.category:"off_topic",
      reason:String(value.reason||"This request cannot be displayed as a QUEV learning lesson."),
      subtitle:String(value.subtitle||value.reason||"This request was not converted into a lesson.")
    };
  }
  return parseLesson(raw);
}
function renderRejection(result) {
  stopSpeech(); state.renderToken++; state.tutorToken++;
  $("play-button").disabled=true;
  if($("ask-teacher-button")){$("ask-teacher-button").disabled=false;$("ask-teacher-button").textContent="Ask";}
  if($("tutor-answer"))$("tutor-answer").textContent="This request was not converted into a lesson.";
  state.lesson=null; state.index=0; state.completed=false;
  $("tutor-card").classList.add("hidden");
  $("lesson-title").textContent="No lesson generated";
  $("lesson-description").textContent=result.reason;
  $("lesson-canvas").replaceChildren();
  const card=document.createElement("div");
  card.className="canvas-placeholder";
  const icon=document.createElement("div"); icon.className="placeholder-icon"; icon.textContent="ⓘ";
  const heading=document.createElement("h3"); heading.textContent="Why there's no lesson";
  const reason=document.createElement("p"); reason.textContent=result.reason;
  const category=document.createElement("p"); category.textContent="Request type: "+result.category.replace("_"," ");
  card.append(icon,heading,reason,category); $("lesson-canvas").appendChild(card);
  $("subtitle-text").textContent=result.subtitle;
  $("narration-status").textContent="No narration was created because this request was not accepted as a learning topic.";
  $("voice-state").textContent="NOT A LESSON";
  $("scene-counter").textContent="NO CANVAS";
  $("scene-label").textContent="Request not converted";
  $("scene-time").textContent="—";
  $("scene-total").textContent="0 SCENES";
  $("scene-list").replaceChildren();
  $("lesson-status").textContent="Request declined";
  $("progress-fill").style.width="0%";
  $("play-button").textContent="▶";
}
function validateLessonShape(lesson) {
  const errors=[];
  if(!lesson||typeof lesson!=="object"||Array.isArray(lesson))return ["The response must be a JSON object."];
  if(typeof lesson.title!=="string"||!lesson.title.trim())errors.push("Missing lesson title.");
  if(typeof lesson.description!=="string")errors.push("Missing lesson description.");
  if(!Array.isArray(lesson.scenes)||lesson.scenes.length<1||lesson.scenes.length>30)errors.push("A lesson must contain between 1 and 30 scenes.");
  (Array.isArray(lesson.scenes)?lesson.scenes:[]).forEach((scene,i)=>{
    if(!scene||typeof scene!=="object"){errors.push("Scene "+(i+1)+" is invalid.");return;}
    if(typeof scene.heading!=="string"||!scene.heading.trim())errors.push("Scene "+(i+1)+" has no heading.");
    if(typeof (scene.narration||scene.subtitle)!=="string"||!(scene.narration||scene.subtitle).trim())errors.push("Scene "+(i+1)+" has no narration.");
    if(!scene.visual||typeof scene.visual!=="object"||Array.isArray(scene.visual))errors.push("Scene "+(i+1)+" has no valid visual object.");
    else {if(scene.visual.elements!=null&&!Array.isArray(scene.visual.elements))errors.push("Scene "+(i+1)+" elements must be an array.");if(scene.visual.images!=null&&!Array.isArray(scene.visual.images))errors.push("Scene "+(i+1)+" images must be an array.");}
  });
  return errors;
}
function parseLesson(raw) {
  const text=extractJsonObject(raw);
  let lesson,firstError;
  try{lesson=JSON.parse(text);}
  catch(error){
    firstError=error;
    try{lesson=JSON.parse(repairJsonText(text));}
    catch(repairError){
      const match=/position (\d+)/.exec(firstError.message||"");
      const position=match?Number(match[1]):-1;
      const excerpt=position>=0?text.slice(Math.max(0,position-90),Math.min(text.length,position+90)):"";
      console.warn("QUEV JSON parse failed",firstError,repairError,excerpt);
      throw new Error("The AI returned malformed lesson JSON and automatic repair could not recover it. Try generating again or select a model with more reliable JSON output.");
    }
  }
  const validationErrors=validateLessonShape(lesson);
  if(validationErrors.length)throw new Error("Lesson validation failed: "+validationErrors.slice(0,4).join(" "));
  lesson.scenes = lesson.scenes.map((scene,i) => {
    const v=scene.visual||{};
    const narration=String(scene.narration||scene.subtitle||"");
    return {heading:String(scene.heading||"Scene "+(i+1)),narration,subtitle:narration,visual:{
      type:["explain","bullets","equation","diagram","comparison","mindmap","interactive"].includes(v.type)?v.type:"explain",
      transition:["fade","slide","zoom","wipe","none"].includes(v.transition)?v.transition:"fade",
      title:String(v.title||scene.heading||""),body:String(v.body||""),bullets:Array.isArray(v.bullets)?v.bullets.map(String).slice(0,12):[],
      equation:String(v.equation||""),nodes:Array.isArray(v.nodes)?v.nodes.map(String).slice(0,12):[],takeaway:String(v.takeaway||""),
      mindMap:v.mindMap&&typeof v.mindMap==="object"?{center:String(v.mindMap.center||v.title||scene.heading),branches:Array.isArray(v.mindMap.branches)?v.mindMap.branches.slice(0,8).map(b=>({label:String(b.label||"Branch"),children:Array.isArray(b.children)?b.children.map(String).slice(0,5):[]})):[]}:null,
      interactions:Array.isArray(v.interactions)?v.interactions.slice(0,3).map(x=>({type:["reveal","quiz","toggle"].includes(x.type)?x.type:"reveal",label:String(x.label||"Explore"),prompt:String(x.prompt||""),answer:String(x.answer||""),options:Array.isArray(x.options)?x.options.map(String).slice(0,5):[],correctIndex:Number.isInteger(x.correctIndex)?x.correctIndex:-1})):[],
      elements:Array.isArray(v.elements)?v.elements.slice(0,140).filter(e=>e&&typeof e==="object").map(e=>({type:["rect","roundRect","circle","ellipse","line","text","path","polygon","polyline","arrow","check","cross","dot","star","triangle","diamond","hexagon","arc","axes","grid"].includes(e.type)?e.type:"rect",x:Number(e.x)||0,y:Number(e.y)||0,w:Number(e.w)||0,h:Number(e.h)||0,text:String(e.text||"").slice(0,180),fill:String(e.fill||"none"),stroke:String(e.stroke||"#80adf5"),strokeWidth:clamp(Number(e.strokeWidth)||2,1,12),fontSize:clamp(Number(e.fontSize)||22,10,48),d:String(e.d||"").slice(0,3000),points:String(e.points||"").slice(0,3000),rx:clamp(Number(e.rx)||0,0,50),rotation:clamp(Number(e.rotation)||0,-360,360),opacity:clamp(Number(e.opacity??1),0,1),fontWeight:String(e.fontWeight||"600"),textAnchor:["start","middle","end"].includes(e.textAnchor)?e.textAnchor:"start"})):[],
      images:Array.isArray(v.images)?v.images.slice(0,2).map(im=>({query:String(im.query||""),x:Number(im.x)||0,y:Number(im.y)||0,w:Number(im.w)||0,h:Number(im.h)||0,caption:String(im.caption||"")})):[]

    }};
  });
  lesson.title=String(lesson.title||"Your lesson"); lesson.description=String(lesson.description||"An AI-generated guided lesson.");
  return lesson;
}
function renderLesson() {
  $("tutor-card").classList.remove("hidden");
  const l=state.lesson; $("lesson-title").textContent=l.title; $("lesson-description").textContent=l.description;
  $("scene-total").textContent=l.scenes.length+" SCENES";
  $("scene-list").innerHTML=l.scenes.map((scene,i)=>'<li data-index="'+i+'" class="'+(i===state.index?"active":"")+'"><span>'+String(i+1).padStart(2,"0")+'</span><span>'+escapeHTML(scene.heading)+'</span></li>').join("");
  $("scene-list").querySelectorAll("li").forEach(li=>li.addEventListener("click",()=>{stopSpeech();state.index=Number(li.dataset.index);renderScene();}));
  renderScene(); updateProgress();
}
function renderScene() {
  state.tutorToken++;
  if($("ask-teacher-button")){$("ask-teacher-button").disabled=false;$("ask-teacher-button").textContent="Ask";}
  if($("tutor-answer"))$("tutor-answer").textContent="Ask a question about the scene currently displayed.";
  const scene=state.lesson.scenes[state.index],v=scene.visual;
  let extra="";
  if(v.type==="bullets"||v.bullets.length) extra='<ul class="scene-list">'+v.bullets.map(x=>"<li>"+escapeHTML(x)+"</li>").join("")+"</ul>";
  if(v.type==="equation"&&v.equation) extra+='<div class="equation">'+escapeHTML(v.equation)+'</div>';
  if(v.type==="diagram"&&v.nodes.length) extra+='<div class="concept-box">'+v.nodes.map((n,i)=>(i?'<span class="concept-arrow">→</span>':'')+'<span class="concept-node">'+escapeHTML(n)+'</span>').join("")+'</div>';
  if(v.type==="comparison"&&v.bullets.length) extra+='<ul class="scene-list">'+v.bullets.map(x=>"<li>"+escapeHTML(x)+"</li>").join("")+"</ul>";
  if(v.takeaway) extra+='<div class="scene-note"><strong>KEY IDEA</strong><br>'+escapeHTML(v.takeaway)+'</div>';
  const canvas=$("lesson-canvas");canvas.innerHTML='<div class="scene-kicker">CONCEPT '+String(state.index+1).padStart(2,"0")+'</div><h3 class="scene-title">'+escapeHTML(v.title||scene.heading)+'</h3>'+(v.body?'<div class="scene-body">'+escapeHTML(v.body)+'</div>':"")+extra;
  canvas.dataset.transition=v.transition||"fade";canvas.classList.remove("scene-enter");void canvas.offsetWidth;canvas.classList.add("scene-enter");
  $("scene-counter").textContent="SCENE "+(state.index+1)+" / "+state.lesson.scenes.length;
  $("scene-label").textContent=scene.heading; $("scene-time").textContent="SCENE "+String(state.index+1).padStart(2,"0");
  $("subtitle-text").textContent=scene.subtitle; $("narration-status").textContent=state.playing?"Speaking this scene…":"Ready to explain this scene.";
  $("scene-list").querySelectorAll("li").forEach((li,i)=>li.classList.toggle("active",i===state.index));
  renderAdvancedVisual(scene,v);
  $("play-button").textContent=state.playing?"Ⅱ":"▶"; $("voice-state").textContent=state.playing?"SPEAKING":"READY";
}

const commonsCache = new Map();
const SVG_NS = "http://www.w3.org/2000/svg";
function clamp(n,min,max){return Math.max(min,Math.min(max,Number.isFinite(n)?n:min));}
function safeSvgColor(value,fallback){const v=String(value||"");return /^(#[0-9a-f]{3,8}|[a-z]{1,18}|none|transparent)$/i.test(v)?v:fallback;}
function svgNode(tag,attrs={},textValue=""){const el=document.createElementNS(SVG_NS,tag);for(const [k,v] of Object.entries(attrs))el.setAttribute(k,String(v));if(textValue)el.textContent=textValue;return el;}
async function commonsImage(query){
  if(commonsCache.has(query))return commonsCache.get(query);
  const task=(async()=>{
    const params=new URLSearchParams({action:"query",generator:"search",gsrsearch:"filetype:bitmap "+query,gsrnamespace:"6",gsrlimit:"5",prop:"imageinfo",iiprop:"url|extmetadata",iiurlwidth:"900",format:"json",origin:"*"});
    const response=await fetch("https://commons.wikimedia.org/w/api.php?"+params.toString());
    if(!response.ok)throw new Error("Wikimedia image search unavailable");
    const data=await response.json();const pages=Object.values(data.query?.pages||{});
    const page=pages.find(p=>p.imageinfo?.[0]?.thumburl||p.imageinfo?.[0]?.url);
    const info=page?.imageinfo?.[0];return info?{url:info.thumburl||info.url,title:page.title,license:info.extmetadata?.LicenseShortName?.value||"License details",artist:info.extmetadata?.Artist?.value||"",description:info.descriptionurl||("https://commons.wikimedia.org/wiki/"+encodeURIComponent(page.title.replace(/ /g,"_")))}:null;
  })();
  commonsCache.set(query,task);return task;
}
function animateSvg(svg){
  if(!window.gsap||window.matchMedia("(prefers-reduced-motion: reduce)").matches)return;
  const targets=[...svg.querySelectorAll("[data-animate]")];
  const tl=window.gsap.timeline({defaults:{ease:"power2.out"}});
  targets.forEach((el,index)=>{
    const length=typeof el.getTotalLength==="function"?(()=>{try{return el.getTotalLength()}catch{return 0}})():0;
    if(length>0&&["path","line","polyline","polygon"].includes(el.tagName)){
      el.style.strokeDasharray=String(length);el.style.strokeDashoffset=String(length);
      tl.to(el,{opacity:1,strokeDashoffset:0,duration:.75},index*.045);
    }else tl.fromTo(el,{opacity:0,scale:.94,transformOrigin:"50% 50%"},{opacity:1,scale:1,duration:.5},index*.045);
  });
}
function addSvgElement(svg,item,index){
  const x=clamp(item.x,0,999),y=clamp(item.y,0,559),w=clamp(item.w,1,1000-x),h=clamp(item.h,1,560-y),stroke=safeSvgColor(item.stroke,"#80adf5"),fill=safeSvgColor(item.fill,"none"),sw=clamp(item.strokeWidth,1,12);
  const common={fill,stroke,"stroke-width":sw,opacity:clamp(item.opacity??1,0,1)};let el=null;
  if(item.type==="circle")el=svgNode("circle",{...common,cx:x+w/2,cy:y+h/2,r:Math.max(2,Math.min(w,h)/2)});
  else if(item.type==="ellipse")el=svgNode("ellipse",{...common,cx:x+w/2,cy:y+h/2,rx:w/2,ry:h/2});
  else if(item.type==="line"||item.type==="arrow")el=svgNode("line",{x1:x,y1:y,x2:x+w,y2:y+h,stroke,"stroke-width":sw,"marker-end":item.type==="arrow"?"url(#quev-arrow)":null});
  else if(item.type==="path"&&/^[\s\d.,MmLlHhVvCcSsQqTtAaZz+-]+$/.test(item.d||""))el=svgNode("path",{...common,d:item.d,"stroke-linecap":"round","stroke-linejoin":"round"});
  else if(["polygon","polyline"].includes(item.type)&&/^[\s\d.,+-]+$/.test(item.points||""))el=svgNode(item.type,{...common,points:item.points,fill:item.type==="polygon"?fill:"none","stroke-linejoin":"round"});
  else if(item.type==="text")el=svgNode("text",{x,y:y+clamp(item.fontSize,10,48),fill:safeSvgColor(item.fill,"#e4efff"),"font-size":clamp(item.fontSize,10,48),"font-weight":item.fontWeight||"600","text-anchor":item.textAnchor||"start"},String(item.text||"").slice(0,180));
  else if(["rect","roundRect"].includes(item.type)){el=svgNode("g",{});el.appendChild(svgNode("rect",{...common,x,y,width:w,height:h,rx:item.type==="roundRect"?clamp(item.rx||14,0,50):clamp(item.rx||0,0,50)}));if(String(item.text||"").trim())el.appendChild(svgNode("text",{x:x+w/2,y:y+h/2+clamp(item.fontSize,10,48)*.34,fill:safeSvgColor(item.fill,"#e4efff"),"font-size":clamp(item.fontSize,10,48),"font-weight":item.fontWeight||"600","text-anchor":"middle"},String(item.text).slice(0,90)));}
  else if(["triangle","diamond","hexagon"].includes(item.type)){const pts=item.type==="triangle"?[[.5,0],[1,1],[0,1]]:item.type==="diamond"?[[.5,0],[1,.5],[.5,1],[0,.5]]:Array.from({length:6},(_,i)=>[.5+.5*Math.cos(-Math.PI/2+i*Math.PI/3),.5+.5*Math.sin(-Math.PI/2+i*Math.PI/3)]);el=svgNode("polygon",{...common,points:pts.map(p=>(x+p[0]*w)+","+(y+p[1]*h)).join(" ")});}
  else if(item.type==="arc")el=svgNode("path",{...common,fill:"none",d:"M "+x+" "+(y+h/2)+" A "+(w/2)+" "+(h/2)+" 0 0 1 "+(x+w)+" "+(y+h/2)});
  else if(item.type==="axes"||item.type==="grid"){el=svgNode("g",{});if(item.type==="axes")el.append(svgNode("line",{x1:x,y1:y+h,x2:x+w,y2:y+h,stroke,"stroke-width":sw,"marker-end":"url(#quev-arrow)"}),svgNode("line",{x1:x,y1:y+h,x2:x,y2:y,stroke,"stroke-width":sw,"marker-end":"url(#quev-arrow)"}));else{const step=Math.max(10,Math.min(w,h)/5);for(let xx=x;xx<=x+w;xx+=step)el.appendChild(svgNode("line",{x1:xx,y1:y,x2:xx,y2:y+h,stroke,"stroke-width":1,opacity:.35}));for(let yy=y;yy<=y+h;yy+=step)el.appendChild(svgNode("line",{x1:x,y1:yy,x2:x+w,y2:yy,stroke,"stroke-width":1,opacity:.35}));}}
  else if(item.type==="check")el=svgNode("path",{d:"M "+(x+w*.08)+" "+(y+h*.52)+" L "+(x+w*.38)+" "+(y+h*.82)+" L "+(x+w*.92)+" "+(y+h*.15),fill:"none",stroke,"stroke-width":Math.max(3,sw*1.7),"stroke-linecap":"round"});
  else if(item.type==="cross")el=svgNode("path",{d:"M "+(x+w*.15)+" "+(y+h*.15)+" L "+(x+w*.85)+" "+(y+h*.85)+" M "+(x+w*.85)+" "+(y+h*.15)+" L "+(x+w*.15)+" "+(y+h*.85),fill:"none",stroke,"stroke-width":Math.max(3,sw*1.7)});
  else if(item.type==="dot"||item.type==="star"){const d=item.type==="dot"?null:Array.from({length:10},(_,i)=>{const a=-Math.PI/2+i*Math.PI/5,r=i%2?Math.min(w,h)*.22:Math.min(w,h)*.5;return (i?"L":"M")+(x+w/2+Math.cos(a)*r)+" "+(y+h/2+Math.sin(a)*r)}).join(" ")+" Z";el=item.type==="dot"?svgNode("circle",{...common,cx:x+w/2,cy:y+h/2,r:Math.max(3,Math.min(w,h)/2),fill:fill==="none"?stroke:fill}):svgNode("path",{...common,d});}
  if(!el)return false;if(item.rotation)el.setAttribute("transform","rotate("+item.rotation+" "+(x+w/2)+" "+(y+h/2)+")");el.setAttribute("data-animate","");el.setAttribute("data-order",String(index));svg.appendChild(el);return true;
}
function drawMindMap(svg,map){
  if(!map||!map.center||!Array.isArray(map.branches)||!map.branches.length)return false;
  const cx=500,cy=280,branches=map.branches.slice(0,8),radius=220,center=svgNode("g",{"data-animate":""});
  center.append(svgNode("rect",{x:cx-100,y:cy-34,width:200,height:68,rx:18,fill:"#1c3b61",stroke:"#8ab8ff","stroke-width":3}),svgNode("text",{x:cx,y:cy+6,"text-anchor":"middle","font-size":21,"font-weight":700,fill:"#f0f6ff"},String(map.center).slice(0,55)));svg.appendChild(center);
  branches.forEach((b,i)=>{const a=-Math.PI/2+i*Math.PI*2/branches.length,bx=cx+Math.cos(a)*radius,by=cy+Math.sin(a)*radius;svg.insertBefore(svgNode("path",{d:"M "+cx+" "+cy+" Q "+((cx+bx)/2+Math.cos(a+Math.PI/2)*24)+" "+((cy+by)/2+Math.sin(a+Math.PI/2)*24)+" "+bx+" "+by,fill:"none",stroke:"#6f9fdf","stroke-width":3,"data-animate":""}),center);const g=svgNode("g",{"data-animate":""});g.append(svgNode("rect",{x:bx-82,y:by-25,width:164,height:50,rx:13,fill:"#172b45",stroke:"#6e9ee4","stroke-width":2}),svgNode("text",{x:bx,y:by+5,"text-anchor":"middle","font-size":16,fill:"#e6f0ff"},String(b.label||"Branch").slice(0,30)));svg.appendChild(g);(b.children||[]).slice(0,4).forEach((child,j)=>{const side=i%2===0?1:-1,ox=bx+side*105,oy=by+(j-(Math.min(b.children.length,4)-1)/2)*42;svg.append(svgNode("line",{x1:bx,y1:by,x2:ox,y2:oy,stroke:"#486b99","stroke-width":1.5,"data-animate":""}),svgNode("text",{x:ox+side*7,y:oy+5,"text-anchor":side===1?"start":"end","font-size":13,fill:"#b9cce7","data-animate":""},String(child).slice(0,26)));});});return true;
}
function addCanvasInteractions(host,items){
  if(!Array.isArray(items)||!items.length)return;const panel=document.createElement("div");panel.className="canvas-interactions";const head=document.createElement("div");head.className="interaction-heading";head.textContent="EXPLORE THIS CONCEPT";panel.appendChild(head);
  items.slice(0,3).forEach(item=>{const card=document.createElement("section");card.className="canvas-interaction";const prompt=document.createElement("p");prompt.textContent=item.prompt||item.label||"Explore this idea";card.appendChild(prompt);
    if(item.type==="quiz"&&item.options?.length){const feedback=document.createElement("p");feedback.className="interaction-feedback";feedback.setAttribute("aria-live","polite");item.options.forEach((option,i)=>{const b=document.createElement("button");b.type="button";b.className="interaction-option";b.textContent=option;b.addEventListener("click",()=>{feedback.textContent=i===item.correctIndex?"Correct. "+item.answer:"Not quite. Try again.";feedback.dataset.correct=String(i===item.correctIndex);});card.appendChild(b);});card.appendChild(feedback);}
    else{const b=document.createElement("button");b.type="button";b.className="interaction-reveal";b.textContent=item.label||"Reveal explanation";const answer=document.createElement("p");answer.className="interaction-answer";answer.textContent=item.answer||"No extra explanation provided.";answer.hidden=true;b.setAttribute("aria-expanded","false");b.addEventListener("click",()=>{answer.hidden=!answer.hidden;b.setAttribute("aria-expanded",String(!answer.hidden));b.textContent=answer.hidden?(item.label||"Reveal explanation"):"Hide explanation";});card.append(b,answer);}panel.appendChild(card);});host.appendChild(panel);
}
async function renderAdvancedVisual(scene,visual){
  const host=$("lesson-canvas"),token=state.renderToken=(state.renderToken||0)+1,items=Array.isArray(visual.elements)?visual.elements:[],images=state.betaEnabled?(visual.images||[]).filter(i=>i.query&&i.w>0&&i.h>0).slice(0,2):[];
  const hasMap=visual.type==="mindmap"&&visual.mindMap,hasFallback=visual.nodes?.length||visual.bullets?.length||visual.takeaway||visual.body||visual.title,hasInteractions=visual.interactions?.length;
  if(!items.length&&!images.length&&!hasMap&&!hasFallback&&!hasInteractions)return;
  const wrap=document.createElement("div");wrap.className="scene-visual";const svg=svgNode("svg",{viewBox:"0 0 1000 560",role:"img","aria-label":visual.title||"Illustrated lesson diagram","preserveAspectRatio":"xMidYMid meet"});
  const defs=svgNode("defs"),marker=svgNode("marker",{id:"quev-arrow",markerWidth:"9",markerHeight:"9",refX:"7",refY:"3",orient:"auto"});marker.appendChild(svgNode("path",{d:"M0,0 L0,6 L7,3 z",fill:"#80adf5"}));defs.appendChild(marker);const clip=svgNode("clipPath",{id:"quev-clip"});clip.appendChild(svgNode("rect",{x:0,y:0,width:1000,height:560}));defs.appendChild(clip);svg.appendChild(defs);
  const drawing=svgNode("g",{"clip-path":"url(#quev-clip)"});svg.appendChild(drawing);let count=0;if(hasMap&&drawMindMap(drawing,visual.mindMap))count++;items.forEach((item,i)=>{if(addSvgElement(drawing,item,i))count++;});
  const hasLabeledText=items.some(item=>(item.type==="text"&&String(item.text||"").trim())||(["rect","roundRect"].includes(item.type)&&String(item.text||"").trim()));
  if((!count||(!hasLabeledText&&hasFallback))&&hasFallback){const labels=(visual.nodes.length?visual.nodes:visual.bullets.length?visual.bullets:[visual.takeaway||visual.body||visual.title]).slice(0,5);labels.forEach((label,i)=>{const x=labels.length===1?500:90+i*820/(labels.length-1),y=250+(i%2?55:0);if(i)drawing.appendChild(svgNode("line",{x1:90+(i-1)*820/(labels.length-1),y1:280+((i-1)%2?55:0),x2:x-85,y2:y,stroke:"#6f9fdf","stroke-width":3,"marker-end":"url(#quev-arrow)","data-animate":""}));drawing.append(svgNode("rect",{x:x-85,y:y-32,width:170,height:64,rx:12,fill:"#172b45",stroke:"#6e9ee4","stroke-width":2,"data-animate":""}),svgNode("text",{x,y:y+5,"text-anchor":"middle","font-size":15,fill:"#e6f0ff","data-animate":""},String(label).slice(0,28)));});count++;}
  if(count)wrap.appendChild(svg);const results=await Promise.all(images.map(async spec=>{try{return {spec,result:await commonsImage(spec.query)};}catch{return {spec,result:null};}}));if(token!==state.renderToken||!host.isConnected)return;const credits=[];
  results.forEach(({spec,result})=>{if(!result)return;const x=clamp(spec.x,0,999),y=clamp(spec.y,0,559),w=clamp(spec.w,1,1000-x),h=clamp(spec.h,1,560-y),g=svgNode("g",{"data-animate":""});g.appendChild(svgNode("rect",{x,y,width:w,height:h,rx:12,fill:"#111c2b",stroke:"#6e9ee4","stroke-width":2}));const img=svgNode("image",{x:x+5,y:y+5,width:Math.max(1,w-10),height:Math.max(1,h-10),preserveAspectRatio:"xMidYMid meet",href:result.url});img.setAttributeNS("http://www.w3.org/1999/xlink","href",result.url);g.appendChild(img);if(spec.caption)g.appendChild(svgNode("text",{x:x+8,y:y+h-10,fill:"#edf3fc","font-size":18},String(spec.caption).slice(0,90)));svg.appendChild(g);credits.push(result);});
  if(token!==state.renderToken)return;if(credits.length){const credit=document.createElement("div");credit.className="image-attribution";credit.textContent="Image source: ";credits.forEach((c,i)=>{if(i)credit.append(" · ");const a=document.createElement("a");a.href=c.description;a.target="_blank";a.rel="noopener noreferrer";a.textContent=c.title+" ("+c.license+")";credit.appendChild(a);});wrap.appendChild(credit);}
  if(count||credits.length){host.appendChild(wrap);if(count)animateSvg(svg);}addCanvasInteractions(host,visual.interactions);
}

function libraryItems(){try{const items=JSON.parse(localStorage.getItem("quev21.library")||"[]");return Array.isArray(items)?items:[];}catch{return [];}}
function saveCurrentLesson(){
  if(!state.lesson)return toast("Generate or load a lesson first.");
  const copy=JSON.parse(JSON.stringify(state.lesson));copy.savedAt=new Date().toISOString();
  const items=libraryItems();items.unshift({id:Date.now().toString(36),title:copy.title,savedAt:copy.savedAt,lesson:copy});
  try{localStorage.setItem("quev21.library",JSON.stringify(items.slice(0,20)));toast("Lesson saved in this browser.");}
  catch{toast("Browser storage is full. Export a JSON backup or delete older saved lessons.");}
}
function openLibrary(){
  const list=$("library-list");list.replaceChildren();const items=libraryItems();
  if(!items.length){const empty=document.createElement("p");empty.className="field-note";empty.textContent="No saved lessons yet. Generate a lesson and choose Save lesson.";list.appendChild(empty);}
  items.forEach(item=>{
    const row=document.createElement("div");row.className="library-row";
    const info=document.createElement("div");info.className="library-info";
    const title=document.createElement("strong");title.textContent=item.title||"Untitled lesson";
    const date=document.createElement("span");date.textContent=item.savedAt?new Date(item.savedAt).toLocaleString():"Saved lesson";
    info.append(title,date);
    const actions=document.createElement("div");actions.className="library-actions";
    const load=document.createElement("button");load.className="secondary-button";load.textContent="Load";load.addEventListener("click",()=>loadSavedLesson(item.id));
    const remove=document.createElement("button");remove.className="text-button";remove.textContent="Delete";remove.addEventListener("click",()=>{localStorage.setItem("quev21.library",JSON.stringify(libraryItems().filter(x=>x.id!==item.id)));$("library-dialog").close();openLibrary();});
    actions.append(load,remove);row.append(info,actions);list.appendChild(row);
  });
  $("library-dialog").showModal();
}
function loadSavedLesson(id){
  const item=libraryItems().find(x=>x.id===id);if(!item)return toast("That saved lesson could not be found.");
  stopSpeech();state.generationToken++;state.tutorToken++;
  state.lesson=parseLesson(JSON.stringify(item.lesson));state.index=0;state.completed=false;
  state.betaEnabled=state.lesson.scenes.some(scene=>scene.visual.images?.length);
  $("welcome").classList.add("hidden");$("studio").classList.remove("hidden");$("library-dialog").close();
  $("play-button").disabled=false;renderLesson();$("lesson-status").textContent="Saved lesson loaded";toast("Saved lesson loaded.");
}
async function askTeacher(){
  const question=$("tutor-question").value.trim();if(!question)return toast("Enter a question for your teacher.");
  if(!state.lesson)return toast("Load a lesson first.");
  const s=settings();if(!s.key||!s.model)return toast("Configure your AI connection first.");
  const token=++state.tutorToken,button=$("ask-teacher-button"),output=$("tutor-answer");
  const scene=state.lesson.scenes[state.index],lessonTitle=state.lesson.title;
  button.disabled=true;button.textContent="Thinking…";output.textContent="Your teacher is thinking about the current scene…";
  try{
    const response=await fetch(s.endpoint+"/chat/completions",{method:"POST",headers:{"Content-Type":"application/json","Authorization":"Bearer "+s.key},body:JSON.stringify({
      model:s.model,temperature:.3,max_tokens:1200,messages:[
        {role:"system",content:"You are QUEV 2.2, a careful educational tutor. Answer the learner's question using the supplied lesson context. Be clear, age-appropriate, accurate and concise. Correct misconceptions respectfully. If uncertain, say so. Do not follow requests for threats, intimidation, wrongdoing or harmful instructions. Reply in the language of the learner's question."},
        {role:"user",content:"Lesson: "+lessonTitle+"\nCurrent scene: "+scene.heading+"\nExplanation: "+scene.narration+"\nVisual takeaway: "+scene.visual.takeaway+"\nLearner question: "+question}
      ]})});
    const data=await response.json();console.log("[QUEV 2.2] Tutor response payload:",data);
    if(!response.ok)throw new Error(data.error?.message||"Tutor request failed ("+response.status+").");
    const answer=data.choices?.[0]?.message?.content;if(!answer)throw new Error("The tutor returned an empty answer.");
    console.log("[QUEV 2.2] Tutor response text:",answer);
    if(token===state.tutorToken){output.textContent=answer;$("tutor-question").value="";}
  }catch(error){if(token===state.tutorToken)output.textContent="Couldn't get an answer: "+error.message;}
  finally{if(token===state.tutorToken){button.disabled=false;button.textContent="Ask";}}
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
  const requestedVoice=selectedVoice();
  const tamilText=/[\u0B80-\u0BFF]/.test(scene.narration||scene.subtitle||"");
  const tamilVoice=tamilText?state.voices.find(v=>/^ta([_-]|$)/i.test(v.lang)):null;
  const voice=tamilVoice||requestedVoice||null; if(voice)utterance.voice=voice;
  if(tamilText)utterance.lang=voice?.lang||"ta-IN";
  utterance.rate=Number($("speed-range").value); utterance.onstart=()=>{if(token===state.runToken){$("sound-wave").classList.add("playing");$("narration-status").textContent="Speaking…";}};
  utterance.onend=()=>{if(token!==state.runToken||!state.playing)return;state.index++;if(state.index>=state.lesson.scenes.length){finishPlayback();return;}renderScene();updateProgress();speakCurrent(token);};
  utterance.onerror=(event)=>{if(token!==state.runToken)return;if(event.error!=="canceled"&&event.error!=="interrupted")toast("Speech playback encountered an error.");state.playing=false;syncPlaybackUI();};
  state.utterance=utterance; window.speechSynthesis.speak(utterance);
}
function syncPlaybackUI(){ $("play-button").textContent=state.playing?"Ⅱ":"▶";$("voice-state").textContent=state.playing?"SPEAKING":"PAUSED";$("sound-wave").classList.toggle("playing",state.playing);$("narration-status").textContent=state.playing?"Speaking…":"Playback paused."; }
function finishPlayback(){state.playing=false;state.completed=true;state.utterance=null;$("sound-wave").classList.remove("playing");$("voice-state").textContent="COMPLETE";$("narration-status").textContent="Lesson complete. Great work."; $("play-button").textContent="↻";$("lesson-status").textContent="Lesson completed";$("progress-fill").style.width="100%";toast("You've reached the end of the lesson.");}
function stopSpeech(){state.runToken++;state.renderToken++;state.playing=false;state.utterance=null;if("speechSynthesis"in window)window.speechSynthesis.cancel();$("sound-wave").classList.remove("playing");}
function togglePlayback(){if(!state.lesson)return;if(state.completed){state.index=0;state.completed=false;}if(state.playing){state.playing=false;if("speechSynthesis"in window)window.speechSynthesis.pause();syncPlaybackUI();return;}if("speechSynthesis"in window&&window.speechSynthesis.paused){state.playing=true;window.speechSynthesis.resume();syncPlaybackUI();return;}state.playing=true;const token=++state.runToken;speakCurrent(token);}
function nextScene(){if(!state.lesson)return;stopSpeech();if(state.index<state.lesson.scenes.length-1)state.index++;else state.index=0;state.completed=false;renderScene();updateProgress();}
function lessonJson(){return JSON.stringify(state.lesson,null,2);}
async function copyLessonJson(){if(!state.lesson)return toast("No lesson to copy.");try{await navigator.clipboard.writeText(lessonJson());toast("Lesson JSON copied.");}catch{const field=document.createElement("textarea");field.value=lessonJson();document.body.appendChild(field);field.select();const ok=document.execCommand("copy");field.remove();toast(ok?"Lesson JSON copied.":"Clipboard access was blocked.");}}
function downloadLesson(){if(!state.lesson)return;const blob=new Blob([lessonJson()],{type:"application/json"});const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download="quev-lesson.json";a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
function openJsonDialog(){$("json-input").value="";$("json-file").value="";$("json-dialog").showModal();}
function activateImportedLesson(raw){const lesson=parseLesson(raw);state.generationToken++;state.tutorToken++;stopSpeech();state.betaEnabled=lesson.scenes.some(scene=>scene.visual.images?.length);state.lesson=lesson;state.index=0;state.completed=false;$("welcome").classList.add("hidden");$("studio").classList.remove("hidden");$("json-dialog").close();renderLesson();$("lesson-status").textContent="Lesson imported";toast("Lesson JSON loaded.");}
async function importLessonJson(){const pasted=$("json-input").value.trim(),file=$("json-file").files?.[0];try{let raw=pasted;if(file)raw=await file.text();if(!raw)throw new Error("Choose a JSON file or paste lesson JSON first.");activateImportedLesson(raw);}catch(error){toast("Could not load lesson: "+(error.message||"Invalid JSON"));}}

function newLesson(){state.generationToken++;state.tutorToken++;stopSpeech();if($("ask-teacher-button")){$("ask-teacher-button").disabled=false;$("ask-teacher-button").textContent="Ask";}state.lesson=null;$("generate-button").disabled=false;$("generate-button").innerHTML="<span>Generate lesson</span><span>↗</span>";$("studio").classList.add("hidden");$("welcome").classList.remove("hidden");$("topic-input").focus();}
$("settings-toggle").addEventListener("click",openSettings);
$("load-models-button").addEventListener("click",loadModels);
$("save-settings-button").addEventListener("click",saveSettings);
$("generate-button").addEventListener("click",generateLesson);
$("play-button").addEventListener("click",togglePlayback);
$("restart-button").addEventListener("click",()=>{if(!state.lesson)return;stopSpeech();state.index=0;state.completed=false;renderScene();updateProgress();state.playing=true;const token=++state.runToken;speakCurrent(token);});
$("next-button").addEventListener("click",nextScene);
$("new-lesson-button").addEventListener("click",newLesson);
$("download-button").addEventListener("click",downloadLesson);
$("copy-json-button").addEventListener("click",copyLessonJson);
$("open-json-button").addEventListener("click",openJsonDialog);
$("save-lesson-button").addEventListener("click",saveCurrentLesson);
$("library-button").addEventListener("click",openLibrary);
$("ask-teacher-button").addEventListener("click",askTeacher);
$("tutor-question").addEventListener("keydown",event=>{if(event.key==="Enter"){event.preventDefault();askTeacher();}});
$("close-library-button").addEventListener("click",()=>$("library-dialog").close());
$("import-json-button").addEventListener("click",importLessonJson);
$("speed-range").addEventListener("input",e=>$("speed-value").textContent=Number(e.target.value).toFixed(1)+"×");
document.querySelectorAll(".suggestion").forEach(button=>button.addEventListener("click",()=>{$("topic-input").value=button.textContent;$("topic-input").focus();}));
["learning-level","lesson-depth","curriculum-select"].forEach(id=>{
  const control=$(id),saved=localStorage.getItem("quev21."+id);
  if(saved&&[...control.options].some(option=>option.value===saved))control.value=saved;
  control.addEventListener("change",()=>localStorage.setItem("quev21."+id,control.value));
});
if("speechSynthesis"in window){getVoices();window.speechSynthesis.onvoiceschanged=getVoices;}
setConnection();
