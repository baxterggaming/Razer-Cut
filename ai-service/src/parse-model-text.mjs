/**
 * Read text from Workers AI prompt and chat-completion response shapes.
 * Then extract the first complete JSON object, tolerating harmless fences or
 * surrounding text while respecting braces inside JSON strings.
 */
function responseText(result) {
  if (typeof result === "string") return result;
  const candidates = [
    result?.response,
    result?.result,
    result?.output_text,
    result?.choices?.[0]?.message?.content,
    result?.choices?.[0]?.text,
    result?.content
  ];
  for (const candidate of candidates) {
    if (typeof candidate === "string" && candidate.trim()) return candidate;
    if (Array.isArray(candidate)) {
      const text = candidate
        .filter(part => part && (part.type === "text" || typeof part.text === "string"))
        .map(part => String(part.text || ""))
        .join(String.fromCharCode(10));
      if (text.trim()) return text;
    }
  }
  return "";
}

export function parseModelText(result) {
  const cleaned = responseText(result).trim();
  for (let start = cleaned.indexOf("{"); start !== -1; start = cleaned.indexOf("{", start + 1)) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < cleaned.length; i += 1) {
      const char = cleaned[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (char.charCodeAt(0) === 92) escaped = true;
        else if (char === '"') inString = false;
        continue;
      }
      if (char === '"') inString = true;
      else if (char === "{") depth += 1;
      else if (char === "}") {
        depth -= 1;
        if (depth === 0) {
          try {
            const parsed = JSON.parse(cleaned.slice(start, i + 1));
            if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) return parsed;
          } catch {
            // Try the next object start; do not accept malformed output.
          }
          break;
        }
      }
    }
  }
  throw new Error("The free AI model did not return a valid JSON edit plan. Try again with a shorter instruction.");
}
