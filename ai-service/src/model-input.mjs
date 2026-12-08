export const TEXT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
export const VISION_MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";

/**
 * Use Gemma 4 for text-only edit planning. The previous Llama 3.1 8B model
 * was deprecated by Cloudflare on May 30, 2026. Gemma 4 is currently listed
 * by Cloudflare as an active text and vision model.
 *
 * Keep the request in prompt/image form. Gemma 4 is not on Cloudflare's
 * documented JSON Mode compatibility list, so the Worker prompt and parser
 * enforce and validate the edit-plan JSON instead.
 */
export function createModelInput(prompt, image) {
  const input = { prompt, max_tokens: 3000, temperature: 0.1 };
  if (image) input.image = image;
  return input;
}
