# Managed Razer Cut AI service setup

The managed service is a Cloudflare Worker that calls the OpenAI Responses API. The OpenAI key stays in a Cloudflare Worker Secret; it is never shipped in the desktop app or committed to GitHub.

## Before deployment

Because provider accounts, billing, and API keys can involve age and payment requirements, an adult account owner must create/manage the AI provider account and Cloudflare deployment credentials. Do not paste an API key into ChatGPT, GitHub source files, or the Razer Cut app.

## Deploy (adult account owner)

1. Create an OpenAI API project and set an appropriate spending limit. API usage is billed separately from ChatGPT subscriptions.
2. In Cloudflare, create a Worker named `razer-cut-ai`.
3. Deploy the files in `ai-service/` with Wrangler from that directory.
4. Add these Worker Secrets in Cloudflare Worker > Settings > Variables and Secrets:
   - `OPENAI_API_KEY`: the provider API key.
   - `RAZER_CUT_ACCESS_TOKEN`: a long random private access token for this closed beta.
5. Keep the Worker URL private. Do not publish the access token in the website or repository.
6. Give the Worker URL and access token to the app owner through a secure password manager or have the adult enter them directly into the app. Never send the provider API key to the desktop client.

Cloudflare's secret-management instructions: https://developers.cloudflare.com/workers/configuration/secrets/

## App configuration

In Razer Cut > AI Edit, enter the Worker URL and the private Razer Cut access token. The app sends selected reference files and project metadata to that Worker. The Worker calls OpenAI and returns a validated edit plan.

## Current scope and limits

- The service analyzes sampled still frames and project metadata. It cannot infer motion or dialogue from still images.
- Speech transcription is not included yet; AI must not invent captions or transcripts.
- B-roll is returned as search suggestions, not automatically downloaded stock footage. Only properly licensed assets should be added in a later asset-search integration.
- The current timeline engine supports clip placement, captions, moves, removals, and basic color values. Transitions, keyframes, full compositing, and overlay export are not yet supported.
- This closed-beta worker uses a shared access token. Before public distribution, replace it with individual user authentication, per-user quotas, abuse protection, and a privacy/retention policy.
- Do not upload private or sensitive footage unless the uploader has permission and understands it is sent to the configured AI provider.

## References

- OpenAI Structured Outputs: https://developers.openai.com/api/docs/guides/structured-outputs
- Cloudflare Worker Secrets: https://developers.cloudflare.com/workers/configuration/secrets/
