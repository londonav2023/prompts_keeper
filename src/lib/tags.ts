import { LIMITS } from './limits';

export function normalizeTag(tag: string): string {
  return tag.trim().replace(/\s+/g, ' ').replace(/^#+/, '').toLocaleLowerCase().slice(0, LIMITS.tagLength).trim();
}

/** Trim, lowercase, drop empties and deduplicate (case-insensitive), preserving order. */
export function normalizeTags(tags: string[]): string[] {
  const out: string[] = [];
  const seen = new Set<string>();
  for (const t of tags) {
    const n = normalizeTag(t);
    if (n && !seen.has(n)) {
      seen.add(n);
      out.push(n);
    }
  }
  return out;
}
