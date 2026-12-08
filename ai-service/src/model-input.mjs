export const TEXT_MODEL = "@cf/google/gemma-4-26b-a4b-it";
export const VISION_MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";

/**
 * Gemma 4 supports structured JSON output. Use its chat-message interface,
 * disable its default reasoning mode for this strict machine-readable task,
 * and ask Workers AI to return a JSON object.
 *
 * The separate Llama vision request keeps its existing prompt/image format.
 */
export function createModelInput(prompt, image, model = TEXT_MODEL) {
  if (model === TEXT_MODEL) {
    return {
      messages: [{ role: "user", content: prompt }],
      response_format: { type: "json_object" },
      chat_template_kwargs: { enable_thinking: false },
      max_tokens: 3000,
      temperature: 0.1
    };
  }

  const input = { prompt, max_tokens: 3000, temperature: 0.1 };
  if (image) input.image = image;
  return input;
}
