# Project Agent Routing (`youtube-video-pipeline`)

## Role Split

1. **ChatGPT / Codex:** Own video content, thumbnails, titles, rendering code, and delivery. Make the requested revisions, render the video, and coordinate the final review.
2. **Lead Developer (`GPT-6.2 Sol High` via Codex CLI):** Core Python modules, Remotion/TypeScript components, audio-image-subtitle sync, camera and animation effects, and deep logic debugging.
3. **Final Reviewer (`Gemini 4 Neon Medium`):** Review the rendered result before it is shared with the user. Check requested timestamps and verify the render with tools such as `tsc` and `ffprobe`. Return findings to ChatGPT for any needed corrections.

## Visual editing

Use relevant Pixabay footage or photography for most narrated scenes. Reserve custom illustrations for moments that benefit from a visual explanation, with stock footage between them.

Use each selected transition effect two or three times per video. Use straight cuts at the remaining scene boundaries.

Review the rendered opening in motion. When stock footage changes, compare the full shots immediately before and after each edit for reused footage, including clips with different filenames or source offsets.

## Calling Codex CLI (`GPT-6.2 Sol High`)

When a task falls under **Lead Developer** scope above, delegate it to Codex CLI from PowerShell instead of writing complex core logic solo:

```powershell
"<clear task + exact file paths + constraints>" | codex.cmd exec --sandbox workspace-write -c 'model_reasoning_effort="high"' -
```

- Always use `codex.cmd` (not `codex`, because `.ps1` shims may be blocked by PowerShell ExecutionPolicy).
- Always pipe the prompt via stdin (`... | codex.cmd exec --full-auto -`) so `codex exec` does not hang waiting for EOF and can edit files non-interactively.
- Do **not** call Codex for trivial edits (e.g., `.gitignore`, 1–2 line fixes, renaming, or running local `tsc`/`ffprobe` checks)—handle those directly.
- If Codex CLI fails twice on the same issue, ChatGPT inspects the logs and finishes the fix, then sends the completed render to Neon for review.
