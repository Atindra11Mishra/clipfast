# ClipFast Reasoning

## Product Direction

The assignment asks for a Chrome extension like Loom with better user experience in a two-day window. I treated that as a prioritization exercise: build the core recording loop very well instead of attempting a large cloud video platform.

ClipFast focuses on the fastest useful path:

- open popup
- launch a stable recorder tab
- choose screen, window, or tab
- record with optional microphone
- stop
- preview immediately
- download a WebM file
- see recent clip metadata locally

## Technical Decisions

The project uses React, TypeScript, Vite, Tailwind CSS, and Manifest V3. This keeps the extension lightweight and easy to evaluate locally. Recording is handled with browser-native `getDisplayMedia`, `getUserMedia`, and `MediaRecorder`, avoiding backend complexity and external upload dependencies.

I chose local-only storage for the MVP. `chrome.storage.local` stores recent clip metadata, while video files are downloaded directly by the user. This avoids privacy concerns and keeps the extension useful without requiring account setup.

The actual recording surface runs in a full extension tab, not inside the browser-action popup. Chrome closes extension popups when focus moves to the screen picker or another window, so recording inside the popup would be unreliable. The popup is only a launcher and recent-clips summary.

## UX Priorities

The popup is designed around clear state changes:

- Ready
- Waiting for permission
- Recording
- Preview ready
- Needs attention

Permission errors and cancelled screen-picker flows are shown directly in the UI. The microphone toggle is available before recording, and the timer stays visible throughout the flow.

Recent clip deletion only removes local metadata from the extension. Downloaded video files remain under the user's control on disk, which is safer and aligns with Chrome's file-access model.

## AI Usage

AI was used to accelerate setup, implementation planning, UI iteration, and edge-case review. I kept the implementation scoped to browser APIs that I understand and can explain, rather than adding generated backend or cloud features that would be harder to verify in the time limit.

## Challenges

Chrome extension development has two testing surfaces: the normal Vite app preview and the actual unpacked extension. The real acceptance path is the built `dist` folder loaded through `chrome://extensions`, because that validates the manifest and Chrome APIs.

Another tradeoff is audio handling. Screen audio and microphone audio are combined when available, but browser behavior can vary by operating system and selected capture source.

## Future Improvements

- Add pause/resume recording.
- Add webcam bubble overlay.
- Add clip trimming before download.
- Add optional cloud upload and share links.
- Add keyboard shortcuts for start/stop.
- Add persistent local video library through IndexedDB.
