/** Return the first complete fenced block, preserving an empty block. */
export function fencedText(text: string): string | undefined {
  const start = text.indexOf("```");
  if (start < 0) return undefined;
  const body = start + (text.startsWith("json", start + 3) ? 7 : 3);
  const end = text.indexOf("```", body);
  return end < 0 ? undefined : text.slice(body, end).trim();
}

/** Preserve the outermost candidate and let JSON.parse validate its contents. */
export function jsonCandidate(text: string, open: "{" | "["): string | undefined {
  const start = text.indexOf(open);
  if (start < 0) return undefined;
  const end = text.lastIndexOf(open === "{" ? "}" : "]");
  return end <= start ? undefined : text.slice(start, end + 1);
}

export function extractJson(text: string): string {
  return fencedText(text) ?? jsonCandidate(text, "{") ?? text.trim();
}
