# QUEV 2.2 — Questions Unpacked, Explained Visually

![QUEV 2.2 Status](assets/status-banner.svg)

QUEV turns a learner's question into a structured visual lesson with browser narration, synchronized scene subtitles and contextual AI tutoring. Version 2.2 expands the lesson canvas with richer SVG drawing, mind maps, scene transitions, draw-on animation and interactive learning components.

## What's new in 2.1

- **Learner preferences:** choose Beginner, Intermediate or Advanced; Quick, Standard or Detailed depth; and General, Sri Lankan GCE O/L, Sri Lankan GCE A/L or University context.
- **Contextual teacher:** ask follow-up questions about the current scene without regenerating the whole lesson.
- **Saved lesson library:** save up to 20 lessons in this browser, reload them later, or delete saved entries.
- **Safer generation lifecycle:** older in-flight responses are ignored when a new lesson starts or the learner leaves the studio; pending image renders are invalidated when playback or navigation changes scenes.
- **Lesson shape validation:** generated and imported lessons are checked for required fields and reasonable scene counts before rendering.
- **Output-limit detection:** token-truncated responses now produce a specific message rather than being treated as complete lessons.
- **Full response diagnostics:** the browser console logs the API payload and raw lesson/tutor response. Open DevTools → Console to inspect them.
- **Canvas drawing toolkit:** rounded rectangles, triangles, diamonds, hexagons, arcs, axes and grids, plus safer custom SVG paths, styling, rotation and opacity.
- **Mind maps:** a central concept with branches and child concepts, laid out by QUEV.
- **Scene transitions:** fade, slide, zoom, wipe or none.
- **Draw animations:** SVG strokes animate in sequence; reduced-motion preferences are respected.
- **Interactive canvas:** reveal/toggle explanations and multiple-choice checks.
- **Visual fallback:** missing or invalid custom drawings fall back to diagrams built from scene nodes or bullets.
- **Safer SVG rendering:** SVG DOM construction, viewBox clipping, path filtering and unsupported-shape rejection.
- **Original 2.0 preserved:** the previous app source, styles, README and logo/status assets are copied into `archive/QUEV-2.0/`.

## Existing capabilities retained

- Featherless API key configuration and model selection via `/models`
- Manual model ID entry
- Structured JSON lesson generation
- Canvas renderer for explanations, bullets, equations and diagrams
- Expanded SVG drawing toolkit on a normalized 1000×560 canvas, including mind maps and fallback diagrams
- GSAP scene entrance animations with reduced-motion fallback
- Optional Wikimedia Commons image search with AI-defined placement and visible attribution
- Browser-native text-to-speech, scene playback, voice selection and speed control
- Tamil-aware generation and installed Tamil voice selection
- Lesson JSON copy, export and import
- Responsive dark interface; no build step or backend required

## Run locally

Open `index.html` in a modern browser, or serve the folder:

```bash
python -m http.server 8080
```

Visit http://localhost:8080.

## Configure the AI

1. Open Settings.
2. Paste your Featherless API key.
3. Keep the API base URL as `https://api.featherless.ai/v1`, unless your provider specifies otherwise.
4. Load available models or enter a model ID manually.
5. Save settings and generate a lesson.

The app calls `GET /models` and `POST /chat/completions`. The API key is stored in this browser's localStorage and is not committed to the repository. A public multi-user deployment should use a secure backend proxy if centralized key management is required.

## Use the new learning controls

1. Enter a topic.
2. Choose learner level, lesson depth and curriculum context.
3. Optionally enable Beta visuals to request Wikimedia Commons references.
4. Generate the lesson.
5. Use **Ask your teacher** to ask about the current scene.
6. Choose **Save lesson** to keep it in this browser. Open **Saved lessons** to reload or delete saved lessons.

Saved lessons are local to the current browser profile. They are not synced between devices. Export important lessons as JSON backups.

## Diagnostics

Open browser DevTools with F12 and select **Console**. QUEV logs the full API response payload and raw model content for debugging. These logs can contain the learner's topic and generated lesson content; do not share console exports publicly if they contain private information.

## Important limitations

- Prompt-based request classification is not a security boundary. Do not rely on it as a substitute for a dedicated moderation layer in a public service.
- Model-generated educational content can still be inaccurate. Review high-stakes or exam-critical facts against trusted textbooks and references.
- Validation checks structure, not scientific truth or pedagogical quality.
- Speech voices depend on the browser and operating system; browser speech synthesis does not guarantee word-level subtitle timing.
- GSAP and Wikimedia Commons require an internet connection. Beta visuals are optional.
- Wikimedia search results vary; placement is model-directed, but image relevance is not guaranteed.
- The API key is stored in browser localStorage. Do not use this client-side approach for shared production credentials.

## Tech

Vanilla HTML, CSS and JavaScript. No build step or package installation required.
