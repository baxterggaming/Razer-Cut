# Razer Cut AI service

Razer Cut uses its managed Cloudflare Workers AI service. Customers do not need to enter model API keys, passwords, or a separate AI provider account.

## Models

- Text edit planning: Gemma 4 26B.
- Visual moment selection: Llama 3.2 11B Vision.
- Optional automatic captions: Whisper Large v3 Turbo.

## Free usage and cost controls

- Keep the Cloudflare account hosting the service on the Workers Free plan.
- Workers AI includes 10,000 Neurons per day at no charge; the allowance resets at 00:00 UTC.
- Whisper Large v3 Turbo uses 46.63 Neurons per audio minute.
- On Workers Free, requests stop when the daily allowance is exhausted. Do not upgrade the account or enable paid overages.
- AI availability and model capacity can vary. Free usage is limited, not unlimited.

Official pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/

## How the desktop app works

1. Import video files into Razer Cut.
2. Choose the desired clip format and target length.
3. Choose whether to generate automatic captions.
4. Press **Find clips**. Razer Cut samples video frames locally. When captions are enabled, it also extracts a bounded audio sample locally and sends it to the managed AI service for speech transcription.
5. The AI proposes source ranges. Razer Cut validates those ranges, places the selected segments on the timeline, and aligns real transcription text to the matching source ranges.
6. Review the sequence and export the MP4.

Audio is only extracted and uploaded when the Auto captions option is enabled. The AI caption text comes from speech recognition, not from invented dialogue. Only send media you have permission to upload.

## Deployment

The GitHub Actions workflow **Deploy Razer Cut AI service** deploys changes under `ai-service/` when they are merged to `main`. An adult account owner must maintain the Cloudflare deployment credentials in the repository's Actions secrets:

- `CLOUDFLARE_API_TOKEN`
- `CLOUDFLARE_ACCOUNT_ID`

Do not put credentials in source code, issues, pull requests, or chat. The workflow does not add billing or switch to a paid plan.

## Current limitations

- The AI selects highlights from sampled frames and recognized speech. It does not understand every frame or infer unsampled events.
- Audio caption transcription is bounded to the first ten minutes of each selected source video in this version.
- Up to four videos are considered for speech transcription per AI request, subject to upload-size limits.
- Captions may be unavailable if a source has no audio, speech recognition returns no segments, or the free daily AI allowance is exhausted.
- The first AI output is a single editable highlight sequence, not separate independent export files for each highlight.
- Advanced motion tracking, automatic speaker tracking, and complex transitions are not included yet.

## Official references

- Workers AI pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Whisper Large v3 Turbo: https://developers.cloudflare.com/workers-ai/models/whisper-large-v3-turbo/
- Llama 3.2 Vision: https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/
