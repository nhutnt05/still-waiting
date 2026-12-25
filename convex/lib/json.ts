// The LLM relay ignores structured-output formats (docs/03 §1), so replies are plain text.
// Take the outermost {...} and JSON.parse it; anything else → null. Pure.

export function parseJsonObject(reply: string): unknown {
  const start = reply.indexOf("{");
  const end = reply.lastIndexOf("}");
  if (start < 0 || end <= start) return null;
  try {
    return JSON.parse(reply.slice(start, end + 1));
  } catch {
    return null;
  }
}
