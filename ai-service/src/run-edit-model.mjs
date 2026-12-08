import { TEXT_MODEL, VISION_MODEL, createModelInput } from "./model-input.mjs";

/**
 * If visual inference is unavailable, retry once with the text model.
 * The fallback explicitly tells the model that no image was analysed, so it
 * must plan from the user's instructions and project metadata only.
 */
export async function runEditModel(env, prompt, image) {
  if (!image) {
    return {
      result: await env.AI.run(TEXT_MODEL, createModelInput(prompt, null, TEXT_MODEL)),
      visionFallback: false
    };
  }

  try {
    return {
      result: await env.AI.run(VISION_MODEL, createModelInput(prompt, image, VISION_MODEL)),
      visionFallback: false
    };
  } catch (visionError) {
    const detail = String(visionError?.message || visionError);
    // Quota/capacity failures affect both models; don't waste a second call.
    if (/429|quota|neuron|capacity|rate.?limit|too many requests/i.test(detail)) {
      throw visionError;
    }

    const fallbackPrompt = prompt +
      "\n\nIMPORTANT FALLBACK: Visual reference analysis was unavailable. No image is attached to this request. Do not describe, guess, or infer visual content. Use only the user's instructions and the supplied project metadata. Be transparent in the message that visual analysis was unavailable.";
    return {
      result: await env.AI.run(
        TEXT_MODEL,
        createModelInput(fallbackPrompt, null, TEXT_MODEL)
      ),
      visionFallback: true
    };
  }
}
