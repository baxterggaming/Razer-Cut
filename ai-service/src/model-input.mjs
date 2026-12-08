export const TEXT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
export const VISION_MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";

/**
 * Keep requests in the simple prompt/image format accepted by the selected
 * Workers AI models. The old Llama 3.1 text model is deprecated, and Gemma 4
 * is not on Cloudflare's currently documented JSON Mode compatibility list.
 * The Worker prompt and parseModelText() enforce and validate the JSON plan.
 */
export function createModelInput(prompt, image) {
  const input = { prompt, max_tokens: 3000, temperature: 0.1 };
  if (image) input.image = image;
  return input;
}
