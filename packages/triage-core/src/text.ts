/** Splits text into word-sized chunks (keeping whitespace) for token-style streaming. */
export function chunkText(text: string): string[] {
  return text.match(/\S+\s*|\s+/g) ?? [];
}
