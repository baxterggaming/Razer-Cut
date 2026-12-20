# Free managed Razer Cut AI service

Razer Cut uses Cloudflare Workers AI. Text planning uses Gemma 4 26B; visual planning uses Llama 3.2 11B Vision; optional automatic captions use Whisper Large v3 Turbo. No OpenAI API key is required. The free Workers AI allowance is limited, not unlimited.

## Important cost guarantee

- Keep the Cloudflare account on the Workers Free plan.
- Workers AI includes 10,000 Neurons per day at no charge. The daily allowance resets at 00:00 UTC.
- When the free allowance is exhausted, AI requests should fail until the reset. Do not upgrade to a paid plan or add a paid billing method.
- This is a limited free allowance, not unlimited AI. Availability and model capacity can vary.
- The Worker itself also runs on Cloudflare's free Workers allowance.

Cloudflare pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/

## Account and age

An adult account owner should handle Cloudflare account setup, license acceptance, API tokens, and deployment. Do not share account passwords or API tokens in ChatGPT, GitHub, or the app's chat.

## Deploy

1. The adult account owner signs in to Cloudflare and keeps the account on the Workers Free plan.
2. Install Node.js on the computer that will deploy the Worker.
3. From the Razer Cut repository root, run:
   `npx wrangler login`
4. Create a long random app access token locally (do not send it to anyone), then set it as a Worker secret:
   `npx wrangler secret put RAZER_CUT_ACCESS_TOKEN --config ai-service/wrangler.toml`
5. Deploy:
   `npx wrangler deploy --config ai-service/wrangler.toml`
6. Copy the resulting `workers.dev` URL into Razer Cut > AI Edit > AI Service HTTPS Endpoint.
7. Enter the same app access token into Razer Cut > AI Edit > Private Razer Cut Access Token. The app encrypts it using the operating system's secure storage.

The Worker uses the Cloudflare AI binding configured in `ai-service/wrangler.toml`. It uses Gemma 4 for text planning, Llama Vision for frame analysis, and Whisper for optional speech transcription. The desktop app does not ask customers for provider API keys.

## One-click GitHub deployment (optional)

An adult account owner can deploy the Worker from GitHub Actions instead of running Wrangler locally:

1. Create a Cloudflare API token with the permissions Wrangler needs to deploy Workers.
2. In the Razer-Cut GitHub repository, add these three **Actions secrets**:
   - `CLOUDFLARE_API_TOKEN`
   - `CLOUDFLARE_ACCOUNT_ID`
   - `RAZER_CUT_ACCESS_TOKEN` (a long random private app token)
3. Open **Actions → Deploy Razer Cut AI service → Run workflow**.
4. The workflow deploys the Worker and configures the private app token as a Cloudflare Worker Secret. The deployment log shows the Worker URL.
5. Copy that HTTPS `workers.dev` URL and the same private app token into Razer Cut's AI Edit settings.

Do not put any of these secrets in source code, issues, pull requests, or chat. The adult account owner must still accept any required model license in Cloudflare before the first vision-model request. The deployment workflow does not add billing or enable a paid fallback.

## One-time model license

Before first use of the Meta Llama 3.2 models, Cloudflare may require the account owner to accept the applicable model license and acceptable-use policy. Follow Cloudflare's official setup guide: https://developers.cloudflare.com/workers-ai/guides/tutorials/llama-vision-tutorial/

## Current free-tier safeguards and limitations

- The Worker calls one hosted model per AI request. Text-only assistant commands use the smaller 3B model; reference-based requests use the 11B vision model. The desktop app builds one compact contact sheet from up to 16 sampled frames/images, prioritizing selected references. This lets the hosted vision model compare multiple visual moments while keeping the upload to one image.
- The model may return malformed JSON; Razer Cut validates the edit plan and rejects unsupported or invalid operations.
- Free daily quota exhaustion returns a clear error. The app does not switch to a paid provider or automatically upgrade.
- Optional automatic captions are generated from Whisper speech transcription, then aligned to the selected source ranges. Captions are not invented by the edit-planning model. Whisper uses 46.63 Neurons per audio minute; keep the account on Workers Free to ensure requests stop when the 10,000-Neuron daily allowance is exhausted rather than enabling paid overages.
- B-roll is returned as search suggestions, not automatically downloaded stock footage.
- Transitions, keyframes, full compositing and overlay export are not yet supported by the current timeline engine.
- Reference URLs are context only. Import a reference video locally for a sampled still frame to be sent.
- Local project media previews are sent to Cloudflare for analysis when AI Edit runs. Only send media you have permission to upload.

## Useful links

- Cloudflare Workers AI pricing: https://developers.cloudflare.com/workers-ai/platform/pricing/
- Llama 3.2 Vision setup: https://developers.cloudflare.com/workers-ai/guides/tutorials/llama-vision-tutorial/
- Cloudflare Workers AI model: https://developers.cloudflare.com/workers-ai/models/llama-3.2-11b-vision-instruct/
