/** Placeholder engine: {{variable_name}} detection, highlighting and resolution (spec §4.3). */

const PLACEHOLDER_SOURCE = '\\{\\{([^{}]+)\\}\\}';

const re = () => new RegExp(PLACEHOLDER_SOURCE, 'g');

/** Unique, trimmed variable names in order of first appearance. */
export function extractVariables(content: string): string[] {
  const seen = new Set<string>();
  const out: string[] = [];
  for (const m of content.matchAll(re())) {
    const name = m[1].trim();
    if (name && !seen.has(name)) {
      seen.add(name);
      out.push(name);
    }
  }
  return out;
}

export type Segment = { type: 'text'; text: string } | { type: 'var'; name: string; raw: string };

/** Split content into plain text and placeholder segments (for syntax highlighting). */
export function tokenize(content: string): Segment[] {
  const segments: Segment[] = [];
  let last = 0;
  for (const m of content.matchAll(re())) {
    const name = m[1].trim();
    if (!name) continue;
    const start = m.index!;
    if (start > last) segments.push({ type: 'text', text: content.slice(last, start) });
    segments.push({ type: 'var', name, raw: m[0] });
    last = start + m[0].length;
  }
  if (last < content.length) segments.push({ type: 'text', text: content.slice(last) });
  return segments;
}

/**
 * Replace every {{name}} with values[name]. A variable left empty keeps its original
 * {{name}} token so nothing is silently dropped from the copied prompt.
 */
export function resolvePlaceholders(content: string, values: Record<string, string>): string {
  return content.replace(re(), (match, rawName: string) => {
    const v = values[rawName.trim()];
    return v !== undefined && v !== '' ? v : match;
  });
}
