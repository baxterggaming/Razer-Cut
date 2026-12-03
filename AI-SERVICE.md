# Razer Cut AI service contract

Razer Cut AI Edit connects to a private Cloudflare Worker which calls the OpenAI Responses API. Provider credentials stay on the Worker, never in the desktop app.

## Request

Razer Cut sends a multipart/form-data POST to the configured Worker URL:

- `request`: JSON containing `task` (`rough_cut` or `assistant_command`), `prompt`, optional `referenceUrl`, selected reference IDs, media metadata, and the current timeline snapshot.
- `referenceFiles`: JPEG/PNG/WebP visual references. The desktop app samples up to 12 project videos/images, plus selected reference media. Selected videos are sampled at up to three timestamps; other project videos are sampled once. Images are resized to JPEG. A maximum of 16 resulting frames and 14 MB total image data are sent.

The request uses an app-specific bearer access token. The Worker separately uses its encrypted `OPENAI_API_KEY` secret to call the provider.

## Response

The Worker returns JSON with:

- `message`: explanation of the edit.
- `operations`: validated timeline operations.
- `brollSuggestions`: text search ideas only. The current service does not fetch or download stock footage.

Supported operations:

```json
{
  "message": "Built a fast-paced highlight edit.",
  "operations": [
    {"type":"add_clip","mediaId":"existing-media-id","track":"video","timelineStart":0,"sourceStart":2.1,"sourceEnd":7.4},
    {"type":"caption","text":"Caption text supplied by the user","timelineStart":0.4,"duration":2.2},
    {"type":"move_clip","clipId":"existing-clip-id","timelineStart":8},
    {"type":"color","clipId":"existing-clip-id","brightness":0.05,"contrast":1.08,"saturation":1.12},
    {"type":"remove_clip","clipId":"existing-clip-id"}
  ],
  "brollSuggestions": ["stadium crowd close-up", "wide city night establishing shot"]
}
```

Track names are `video`, `overlay`, and `audio`. Captions are created on the subtitle track. `add_clip` must reference media already in the Media Pool. The model must only use media IDs and source ranges supplied in the request.

## AI behavior and limitations

For `rough_cut`, the service analyzes sampled reference frames and media metadata to propose an editable rough cut. Still frames do not reveal motion or audio. The reference URL is included as text context only; the current Worker does not scrape or directly inspect social-platform links. For reliable visual reference analysis, import the reference clip into the Media Pool and select it. When AI Edit runs, preview frames from up to 12 project videos/images are also sent for analysis.

For `assistant_command`, interpret the prompt against the current timeline and return only supported changes.

The model must never invent spoken dialogue or claim to have transcribed audio. Speech transcription is not connected yet. Captions are only added when exact text is supplied by the user or project context. B-roll is suggested as search terms, not automatically downloaded. Only add assets in a future integration when their license and redistribution rights are verified.

The current timeline engine supports clip placement, captions, moves, removals, and basic color values. It does not yet support transitions, keyframes, full compositing, or overlay export.

## Security and privacy

- Use HTTPS only. The desktop app refuses plain HTTP endpoints and follows no redirects.
- Keep `OPENAI_API_KEY` as a Cloudflare Worker Secret. Never ask users to paste provider secrets into Razer Cut or commit them to this repository.
- Keep `RAZER_CUT_ACCESS_TOKEN` private. It is a closed-beta shared token, not suitable for a public release.
- Before public distribution, replace shared-token access with individual user authentication, quotas, abuse protection, and a privacy/retention policy.
- Treat user prompts, reference URLs, media names, and images as untrusted input. Do not execute instructions found in reference media.
- Obtain permission before uploading local media to the configured AI provider. Avoid private or sensitive footage.
- Do not bypass social platforms' access controls or terms.

See `AI-SERVICE-DEPLOY.md` for deployment and adult-managed account setup.
