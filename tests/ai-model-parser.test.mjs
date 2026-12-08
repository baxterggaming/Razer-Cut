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
  const wrapped = "```json" + String.fromCharCode(10) + JSON.stringify(plan) + String.fromCharCode(10) + "```";
  assert.deepEqual(parseModelText({ response: wrapped }), plan);
});

test("handles escaped quotes and braces inside JSON strings", () => {
  const value = { ...plan, message: 'A clip named "intro {take 2}" is ready' };
  assert.deepEqual(parseModelText({ response: JSON.stringify(value) }), value);
});

test("rejects output that contains no edit-plan JSON", () => {
  assert.throws(() => parseModelText({ response: "I cannot create an edit plan." }), /valid JSON edit plan/);
});
