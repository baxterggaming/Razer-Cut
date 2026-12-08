export const TEXT_MODEL = "@cf/meta/llama-3.1-8b-instruct";
export const VISION_MODEL = "@cf/meta/llama-3.2-11b-vision-instruct";

export const EDIT_PLAN_SCHEMA = {
  type: "object",
  additionalProperties: false,
  properties: {
    message: { type: "string" },
    operations: { type: "array", items: { type: "object" } },
    brollSuggestions: { type: "array", items: { type: "string" } }
  },
  required: ["message", "operations", "brollSuggestions"]
};

/**
 * JSON Mode is supported by the text model, but Cloudflare's current
 * supported-model list does not include the vision model. Keep the image
 * attached for visual analysis and rely on the strict prompt + parser there.
 */
export function createModelInput(prompt, image, model) {
  const input = { prompt, max_tokens: 3000, temperature: 0.1 };
  if (model === TEXT_MODEL) {
    input.response_format = {
      type: "json_schema",
      json_schema: EDIT_PLAN_SCHEMA
    };
  }
  if (image) input.image = image;
  return input;
}
