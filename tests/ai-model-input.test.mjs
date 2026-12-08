import test from "node:test";
import assert from "node:assert/strict";
import { createModelInput, TEXT_MODEL, VISION_MODEL } from "../ai-service/src/model-input.mjs";

test("text AI requests use the supported JSON schema response format", () => {
  const input = createModelInput("Make a rough cut", null, TEXT_MODEL);
  assert.deepEqual(input.response_format, {
    type: "json_schema",
    json_schema: {
      type: "object",
      additionalProperties: false,
      properties: {
        message: { type: "string" },
        operations: { type: "array", items: { type: "object" } },
        brollSuggestions: { type: "array", items: { type: "string" } }
      },
      required: ["message", "operations", "brollSuggestions"]
    }
  });
  assert.equal(input.max_tokens, 3000);
});

test("vision AI requests include the reference image without unsupported JSON Mode", () => {
  const image = "data:image/png;base64,ZmFrZQ==";
  const input = createModelInput("Use the visual reference", image, VISION_MODEL);
  assert.equal(input.image, image);
  assert.equal("response_format" in input, false);
  assert.equal(input.max_tokens, 3000);
});
