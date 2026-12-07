# Razer Cut AI service contract

Razer Cut AI Edit connects to a private Cloudflare Worker using Cloudflare Workers AI. It does not call OpenAI and does not require a paid provider API key.

## Request

Razer Cut sends a multipart/form-data POST to the configured Worker URL:
- `request`: JSON containing the task, prompt, optional reference URL, media metadata and current timeline snapshot.
- `referenceFiles`: one JPEG contact sheet assembled locally from up to 16 sampled frames/images. The accompanying `visualSamples` metadata maps each cell to its media item and timestamp. The hosted vision model receives one image per request to keep free-tier usage more predictable.

The request uses a private app bearer token stored as a Cloudflare Worker Secret. The desktop app encrypts the token with operating-system secure storage.

## Free model and quota

The Worker uses `@cf/meta/llama-3.2-3b-instruct` for text-only assistant commands and `@cf/meta/llama-3.2-11b-vision-instruct` only when visual reference frames are supplied. Cloudflare currently provides 10,000 Workers AI Neurons per day at no charge on the Workers Free plan. When the free daily allowance is exhausted, requests stop until the daily reset. Razer Cut does not fall back to a paid provider or upgrade the account.

Cloudflare pricing and quota details: https://developers.cloudflare.com/workers-ai/platform/pricing/

## Response

The Worker returns JSON with:
- `message`: explanation of the edit.
- `operations`: supported timeline operations.
- `brollSuggestions`: the model's search ideas.
- `assets`: up to three matching Wikimedia Commons assets with direct download URLs, source pages, attribution, and license details when suitable reusable media is found. The desktop app downloads these into the local AI Assets folder and can place them on the V2 overlay track.

Supported operations are `add_clip`, `caption`, `move_clip`, `color`, and `remove_clip`. The Worker validates media IDs, clip IDs, track names, and operation ranges before returning the plan.

## Current limitations

- One contact sheet containing up to 16 sampled stills is passed to the vision model per request. The model can compare visual samples but cannot infer motion, exact pacing, or audio from still frames alone.
- The reference URL is context only; social platforms are not scraped.
- Speech transcription is not connected. Captions are added only when exact text is supplied.
- B-roll lookup uses Wikimedia Commons and accepts only CC0, CC BY, CC BY-SA, or public-domain items with available license metadata. Results may be empty if no suitable file is found. Review each asset's attribution and license before publishing your video.
- Transitions, keyframes, full compositing and overlay export are not supported by the current timeline engine.
- The model can occasionally return an invalid plan; Razer Cut rejects it rather than applying unsafe or unsupported operations.

## Privacy and security

- Use HTTPS only.
- Keep `RAZER_CUT_ACCESS_TOKEN` private as a Worker Secret.
- Do not send account passwords or tokens in chat or commit them to source control.
- Project metadata and the selected still frame are sent to Cloudflare Workers AI for processing. Only upload media you have permission to share.
