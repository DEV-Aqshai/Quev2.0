# QUEV — Quantum Units Explained Visually

![QUEV Status](assets/status-banner.svg)

QUEV (Quantum Units Explained Visually) turns a question into a structured visual lesson with browser narration and synchronized subtitles. It uses Featherless AI's OpenAI-compatible Chat Completions API.

## Features

- Featherless API key configuration and model selection via `/models`
- Manual model ID entry for providers where model discovery is unavailable
- Structured JSON lesson generation (title, description, ordered scenes, visual instructions, narration and exact subtitles)
- Canvas renderer for explanations, bullet lists, equations and conceptual diagrams
- AI-authored SVG drawings (rectangles, circles, ellipses, lines and labels) positioned on a normalized 1000×560 canvas
- GSAP scene entrance animations, with a reduced-motion preference fallback
- Optional Beta visuals toggle: Wikimedia Commons image search with AI-defined x/y/width/height placement and visible source/license attribution
- Browser-native text-to-speech using the Web Speech API
- Scene-by-scene playback, pause/resume, restart, next scene, voice selection and speech rate
- Scene outline navigation, lesson JSON copy/export/import (paste or upload)
- Tamil-aware lesson generation: learner-facing content follows the request language; Tamil speech selects an installed Tamil browser voice when available
- Extended SVG drawing toolkit: custom paths, polygons, polylines, arrows, checks, crosses, dots and stars with GSAP stroke-draw animation
- Responsive dark interface; no backend required

## Run locally

This is a static web app. Open `index.html` in a modern browser, or serve the folder with any static server:

```bash
python -m http.server 8080
```

Then visit http://localhost:8080.

## Configure Featherless

1. Open Settings (gear icon).
2. Paste your Featherless API key.
3. Keep the API base URL as `https://api.featherless.ai/v1` unless your provider specifies otherwise.
4. Click **Load** to retrieve available models, or enter a model ID manually.
5. Save settings and generate a lesson.

The app calls:

- `GET /models` to list models
- `POST /chat/completions` to generate the lesson

The API key is stored in this browser's localStorage. It is never included in the repository. Do not use this client-side approach for a public multi-user production deployment where users share a hosted app and you need centralized key management; use a secure backend proxy in that case.

## Lesson response contract

The model is instructed to return one JSON object:

```json
{
  "title": "Lesson title",
  "description": "What the lesson covers",
  "scenes": [
    {
      "heading": "Scene heading",
      "narration": "The complete spoken narration for this scene.",
      "subtitle": "The exact same words as narration.",
      "visual": {
        "type": "explain",
        "title": "Canvas heading",
        "body": "Visual explanation text.",
        "bullets": [],
        "equation": "",
        "nodes": [],
        "takeaway": "The key idea to remember.",
        "elements": [
          { "type": "circle", "x": 120, "y": 120, "w": 160, "h": 160, "text": "", "fill": "#172b45", "stroke": "#80adf5", "strokeWidth": 3 },
          { "type": "text", "x": 330, "y": 160, "w": 0, "h": 0, "text": "Label", "fill": "#e4efff", "stroke": "none", "fontSize": 28 }
        ],
        "images": [
          { "query": "human heart anatomy diagram", "x": 600, "y": 80, "w": 300, "h": 360, "caption": "Human heart" }
        ]
      }
    }
  ]
}
```

Supported visual types: `explain`, `bullets`, `equation`, `diagram`, and `comparison`. Each scene may also contain up to 30 SVG primitives and two Wikimedia Commons image requests. SVG coordinates use a 1000×560 viewBox; image x/y/width/height values use that same coordinate space. Image credits link to the Commons file page and show the available license label. GSAP is loaded from jsDelivr; if it is unavailable, static SVG drawings still render. Wikimedia Commons search requires an internet connection and runs only when **Beta visuals** is enabled in the question composer. With Beta visuals off, lessons use text and SVG without external image requests. Each scene is narrated sequentially. Scene transitions are driven by the browser speech engine's utterance completion event rather than guessed word-count timers, reducing subtitle/audio drift.

## Important limitations

- Speech quality and available voices depend on the user's operating system and browser.
- GSAP and Wikimedia Commons are external services; offline lessons still show text and SVG elements, but animation or remote images may be unavailable.
- Wikimedia Commons search results can vary. The AI controls the image's x/y/width/height placement on the shared 1000×560 SVG canvas, but the selected file is the best available search match rather than a guaranteed exact asset. Images are fetched after lesson generation when their scene is rendered.
- Browser speech synthesis does not provide reliable word-level timing across all browsers. Subtitles are synchronized per narration scene, not highlighted word by word.
- Model JSON-mode support varies. If a selected model does not support JSON response mode, choose a compatible model. The parser also handles common fenced-JSON wrappers.
- The API key is stored locally in the current browser profile. Clearing site data removes it.

## Tech

Vanilla HTML, CSS and JavaScript. No build step or package installation required.
