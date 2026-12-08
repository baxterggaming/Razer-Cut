import test from "node:test";
import assert from "node:assert/strict";
import { parseModelText } from "../ai-service/src/parse-model-text.mjs";

const plan = { message: "Plan ready", operations: [], brollSuggestions: [] };

test("parses prompt-style Workers AI response", () => {
  assert.deepEqual(parseModelText({ response: JSON.stringify(plan) }), plan);
});

test("parses chat-completion choices response", () => {
  assert.deepEqual(parseModelText({ choices: [{ message: { role: "assistant", content: JSON.stringify(plan) } }] }), plan);
});

test("parses text parts in content arrays", () => {
  assert.deepEqual(parseModelText({ content: [{ type: "text", text: JSON.stringify(plan) }] }), plan);
});

test("extracts JSON surrounded by a markdown fence", () => {
  assert.deepEqual(parseModelText({ response: "```json\\n" + JSON.stringify(plan) + "\\n```" }), plan);
});

test("rejects output that contains no edit-plan JSON", () => {
  assert.throws(() => parseModelText({ response: "I cannot create an edit plan." }), /valid JSON edit plan/);
});
