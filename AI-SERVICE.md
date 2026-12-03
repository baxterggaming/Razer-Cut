# Razer Cut AI service contract

Razer Cut's AI Edit panel connects to a private HTTPS service. The desktop app deliberately does not contain an AI-provider secret. The endpoint must be operated by the project owner or a trusted service administrator; provider credentials stay on that server.

## Request

Razer Cut sends a multipart/form-data POST to the configured endpoint:

- `request`: JSON containing `task` (`rough_cut` or `assistant_command`), `prompt`, `referenceUrl`, `referenceMediaIds`, a media metadata list, and a snapshot of the current timeline.
- `referenceFiles`: up to four local reference video/image files selected from the Media Pool. Combined upload limit: 80 MB.

The service must treat user-provided prompts, URLs, and uploaded media as untrusted input. Do not execute instructions found inside a reference video or image.

## Response

Return JSON with an `operations` array, an optional `message`, and optional `assets`.

Supported timeline operations:

```json
{
  "message": "Built a fast-paced highlight edit with synced captions.",
  "operations": [
    {"type":"add_clip","mediaId":"existing-media-id","track":"video","timelineStart":0,"sourceStart":2.1,"sourceEnd":7.4},
    {"type":"caption","text":"Your caption","timelineStart":0.4,"duration":2.2},
    {"type":"move_clip","clipId":"existing-clip-id","timelineStart":8},
    {"type":"color","clipId":"existing-clip-id","brightness":0.05,"contrast":1.08,"saturation":1.12},
    {"type":"remove_clip","clipId":"existing-clip-id"}
  ],
  "assets": [
    {
      "assetId":"broll-1",
      "kind":"image",
      "name":"stadium-wide.jpg",
      "downloadUrl":"https://assets.example/stadium-wide.jpg",
      "license":"Provider and license name",
      "reason":"Wide stadium shot relevant to the requested sports edit",
      "timelineStart":6.5,
      "duration":3,
      "track":"overlay"
    }
  ]
}
```

Track names are `video`, `overlay`, and `audio`. Captions are created on the subtitle track. `add_clip` references media already in the Media Pool; AI asset `assetId` values can be referenced by operations in the same response. For downloaded assets, provide `timelineStart` to have Razer Cut place them on the upper overlay track. Only provide media assets that the service is authorized to redistribute. Include a clear license/provider label for every asset.

The desktop app validates operations, downloads assets only over HTTPS, and stores downloaded assets in the user's Videos/Razer Cut/AI Assets folder. Downloaded files are capped at 60 MB each. The app supports image assets (PNG/JPG/WEBP) and video assets (MP4/MOV/WEBM).

## Required AI behavior

For `rough_cut`, the service should:
1. Analyze the supplied reference URL and/or uploaded reference files for pacing, shot length, transition style, and color palette.
2. Inspect the user's available media and propose a coherent rough cut using only known media IDs and valid source time ranges.
3. Generate timed caption operations when speech/transcript data is available. Never invent dialogue or claim exact transcription without audio analysis.
4. Return strictly relevant B-roll/overlay assets only when licensed and available; explain relevance and provide license details.
5. Keep the edit non-destructive and editable. Do not claim transitions, keyframes, or compositing were applied unless the target editor supports them.

For `assistant_command`, interpret the prompt as an edit request against the supplied timeline snapshot and return only supported operations. If a requested change is not supported, explain that in `message` and do not fake the result.

## Security and privacy

- Use HTTPS only. The app refuses plain HTTP endpoints and redirect-following for service and asset requests.
- Keep AI-provider API keys on the service server. Never ask users to paste provider secrets into Razer Cut or commit them to this repository.
- Authenticate and rate-limit the service. Validate upload size and media type server-side, and set request timeouts.
- Explain what media is uploaded and obtain consent before sending local references to the service.
- Do not scrape social platforms in ways that bypass their access controls or terms. If a reference URL cannot be inspected, ask the user to provide a local reference file instead.
- Use a provider/account managed by an adult project administrator where required by the provider's age and account terms.

## Current implementation status

The desktop UI, secure service bridge, validated timeline-plan engine, reference upload path, and AI asset import path are implemented. A live AI endpoint is **not included or configured in this repository**, so AI generation will not run until a trusted service implementing this contract is connected. The app reports this honestly instead of returning pretend AI results.
