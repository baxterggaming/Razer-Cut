/**
 * Extract the first complete JSON object from model output.
 * Models sometimes wrap JSON in prose/fences or append a second object.
 * Scan braces while respecting JSON strings and escapes; never slice by
 * first/last brace because trailing commentary can corrupt JSON.parse().
 */
export function parseModelText(result) {
  const raw = typeof result === "string"
    ? result
    : result?.response ?? result?.result ?? result?.output_text ?? "";
  const cleaned = String(raw).trim();
  for (let start = cleaned.indexOf("{"); start !== -1; start = cleaned.indexOf("{", start + 1)) {
    let depth = 0;
    let inString = false;
    let escaped = false;
    for (let i = start; i < cleaned.length; i += 1) {
      const char = cleaned[i];
      if (inString) {
        if (escaped) escaped = false;
        else if (char === "\\\\") escaped = true;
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
