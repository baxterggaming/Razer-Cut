import test from "node:test";
import assert from "node:assert/strict";
import { createModelInput, TEXT_MODEL, VISION_MODEL } from "../ai-service/src/model-input.mjs";

test("text requests use a currently supported Cloudflare model and no deprecated JSON Mode", () => {
  const input = createModelInput("Make a rough cut");
  assert.equal(TEXT_MODEL, "@cf/google/gemma-4-26b-a4b-it");
  assert.equal(input.prompt, "Make a rough cut");
  assert.equal(input.max_tokens, 3000);
  assert.equal("response_format" in input, false);
});

test("vision requests retain the reference image without forcing JSON Mode", () => {
  const image = "data:image/png;base64,ZmFrZQ==";
  const input = createModelInput("Use the visual reference", image);
  assert.equal(VISION_MODEL, "@cf/meta/llama-3.2-11b-vision-instruct");
  assert.equal(input.image, image);
  assert.equal("response_format" in input, false);
  assert.equal(input.max_tokens, 3000);
});
