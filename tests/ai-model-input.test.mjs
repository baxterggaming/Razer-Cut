import test from "node:test";
import assert from "node:assert/strict";
import { createModelInput, TEXT_MODEL, VISION_MODEL } from "../ai-service/src/model-input.mjs";

test("text requests use Gemma chat JSON mode with reasoning disabled", () => {
  const input = createModelInput("Make a rough cut");
  assert.equal(TEXT_MODEL, "@cf/google/gemma-4-26b-a4b-it");
  assert.deepEqual(input.messages, [{ role: "user", content: "Make a rough cut" }]);
  assert.deepEqual(input.response_format, { type: "json_object" });
  assert.deepEqual(input.chat_template_kwargs, { enable_thinking: false });
  assert.equal(input.max_tokens, 3000);
});

test("vision requests retain the reference image without changing its request format", () => {
  const image = "data:image/png;base64,ZmFrZQ==";
  const input = createModelInput("Use the visual reference", image, VISION_MODEL);
  assert.equal(VISION_MODEL, "@cf/meta/llama-3.2-11b-vision-instruct");
  assert.equal(input.image, image);
  assert.equal(input.prompt, "Use the visual reference");
  assert.equal("response_format" in input, false);
  assert.equal(input.max_tokens, 3000);
});
