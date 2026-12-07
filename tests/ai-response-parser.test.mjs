import test from "node:test";
import assert from "node:assert/strict";
import { parseModelText } from "../ai-service/src/parse-model-text.mjs";

const plan = { message: "Done", operations: [], brollSuggestions: [] };

test("parses plain JSON", () => {
  assert.deepEqual(parseModelText(JSON.stringify(plan)), plan);
});

test("parses JSON wrapped in markdown fences and explanatory text", () => {
  assert.deepEqual(parseModelText("Here is the edit plan:\n```json\n" + JSON.stringify(plan) + "\n```"), plan);
});

test("ignores trailing non-whitespace after a complete JSON object", () => {
  assert.deepEqual(parseModelText(JSON.stringify(plan) + "\nAdditional model commentary."), plan);
});

test("handles braces and escaped quotes inside JSON strings", () => {
  const value = { ...plan, message: 'Add title: { "Ready" }' };
  assert.deepEqual(parseModelText(JSON.stringify(value) + " extra"), value);
});

test("rejects output with no valid JSON object", () => {
  assert.throws(() => parseModelText("I cannot create a valid edit plan."), /valid JSON edit plan/);
});

test("reads Cloudflare AI response wrapper fields", () => {
  assert.deepEqual(parseModelText({ response: JSON.stringify(plan) }), plan);
});
