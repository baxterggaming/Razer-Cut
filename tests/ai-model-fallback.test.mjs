import test from "node:test";
import assert from "node:assert/strict";
import { runEditModel } from "../ai-service/src/run-edit-model.mjs";
import { TEXT_MODEL, VISION_MODEL } from "../ai-service/src/model-input.mjs";

test("vision failure falls back to text-only planning without claiming image analysis", async () => {
  const calls = [];
  const env = { AI: { async run(model, input) {
    calls.push({ model, input });
    if (model === VISION_MODEL) throw new Error("Vision model unavailable");
    return { response: '{"message":"Plan ready","operations":[],"brollSuggestions":[]}' };
  } } };
  const output = await runEditModel(env, "Edit this project", "data:image/jpeg;base64,ZmFrZQ==");
  assert.equal(output.visionFallback, true);
  assert.equal(output.result.response.includes("Plan ready"), true);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].model, VISION_MODEL);
  assert.equal(calls[1].model, TEXT_MODEL);
  assert.equal("image" in calls[1].input, false);
  assert.match(calls[1].input.messages[0].content, /Visual reference analysis was unavailable/);
});

test("text-only requests use the text model directly", async () => {
  const calls = [];
  const env = { AI: { async run(model, input) {
    calls.push({ model, input });
    return { response: '{"message":"Plan ready","operations":[],"brollSuggestions":[]}' };
  } } };
  const output = await runEditModel(env, "Edit this project", null);
  assert.equal(output.visionFallback, false);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].model, TEXT_MODEL);
});

test("quota failures do not trigger a second model call", async () => {
  let calls = 0;
  const env = { AI: { async run() {
    calls += 1;
    throw new Error("Workers AI quota exceeded");
  } } };
  await assert.rejects(() => runEditModel(env, "Edit this project", "data:image/jpeg;base64,ZmFrZQ=="), /quota exceeded/);
  assert.equal(calls, 1);
});
