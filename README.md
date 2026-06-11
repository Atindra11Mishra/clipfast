# ClipFast

ClipFast is a Chrome Extension MV3 screen recorder built for the Capital Compute take-home assignment. It is a focused Loom-style MVP that opens a stable recorder tab, records a screen, window, or tab, previews the result, and downloads the clip locally.

## Features

- Screen, window, or tab capture through Chrome's native picker.
- Stable recorder tab so recording continues when users switch screens or windows.
- Optional microphone capture.
- Recording timer and clear status states.
- Local video preview after stopping.
- Download as `.webm`.
- Recent recording metadata stored with `chrome.storage.local`.
- Delete individual recent items or clear all local history.
- Custom toolbar and extension icons.
- No backend or account required.

## Tech Stack

- React
- TypeScript
- Vite
- Tailwind CSS
- Chrome Extension Manifest V3
- `@crxjs/vite-plugin`
- Browser `MediaRecorder` APIs

## Setup

```powershell
npm install
npm run build
```

## Load In Chrome

1. Open `chrome://extensions`.
2. Enable Developer mode.
3. Click Load unpacked.
4. Select the generated `dist` folder.
5. Pin ClipFast from the Chrome extensions menu.
6. Click ClipFast and choose Open recorder.

After code changes, run `npm run build` again and click reload on the ClipFast extension card.

## Development Preview

```powershell
npm run dev
```

The Vite preview is useful for UI checks, but final validation should be done from the built extension in Chrome.

## Build

```powershell
npm run build
```

The production extension output is generated in `dist`.

## Known Limitations

- Videos are local downloads only; there is no cloud sharing in this MVP.
- Browser and OS support can affect whether system audio is available for a selected source.
- Recent clips store metadata only, not the full video file.
- Deleting history removes ClipFast metadata only, not files already downloaded to the computer.
- Webcam overlay, trimming, and pause/resume are intentionally left as future improvements.

## Reasoning

See `docs/reasoning.md` for product decisions, tradeoffs, AI usage, and challenges.
