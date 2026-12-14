import type { Category, Prompt } from '../types';

export const EXPORT_SCHEMA_VERSION = 1;

const iso = (ms: number | null) => (ms ? new Date(ms).toISOString() : null);

export function buildJsonExport(categories: Category[], prompts: Prompt[], now = new Date()): string {
  const data = {
    app: 'personal-ai-prompt-vault',
    schemaVersion: EXPORT_SCHEMA_VERSION,
    exportedAt: now.toISOString(),
    counts: { categories: categories.length, prompts: prompts.length },
    categories: categories.map((c) => ({ id: c.id, name: c.name, color: c.color, createdAt: iso(c.createdAt) })),
    prompts: prompts.map((p) => ({
      id: p.id,
      title: p.title,
      content: p.content,
      categoryId: p.categoryId,
      tags: p.tags,
      usageNotes: p.usageNotes,
      isPinned: p.isPinned,
      usageCount: p.usageCount,
      createdAt: iso(p.createdAt),
      updatedAt: iso(p.updatedAt),
      lastUsedAt: iso(p.lastUsedAt),
    })),
  };
  return JSON.stringify(data, null, 2);
}

/** A backtick fence longer than any backtick run inside the content, so code blocks never break. */
function fenceFor(content: string): string {
  let max = 0;
  for (const m of content.matchAll(/`+/g)) max = Math.max(max, m[0].length);
  return '`'.repeat(Math.max(3, max + 1));
}

function escapeHeading(s: string): string {
  return s.replace(/\r?\n/g, ' ').replace(/^(#+)/, '\\$1');
}

export function buildMarkdownExport(
  categories: Category[],
  prompts: Prompt[],
  labels: { title: string; uncategorized: string; pinned: string; uses: string; exportedAt: string },
  now = new Date(),
): string {
  const lines: string[] = [];
  lines.push(`# ${labels.title}`, '', `_${labels.exportedAt}: ${now.toISOString()} · ${prompts.length} prompts_`, '');

  const catIds = new Set(categories.map((c) => c.id));
  const groups: { name: string; items: Prompt[] }[] = categories
    .slice()
    .sort((a, b) => a.name.localeCompare(b.name, ['he', 'en']))
    .map((c) => ({ name: c.name, items: prompts.filter((p) => p.categoryId === c.id) }));
  groups.push({
    name: labels.uncategorized,
    items: prompts.filter((p) => p.categoryId === null || !catIds.has(p.categoryId)),
  });

  for (const g of groups) {
    if (!g.items.length) continue;
    lines.push(`## ${escapeHeading(g.name)}`, '');
    const sorted = g.items.slice().sort((a, b) => Number(b.isPinned) - Number(a.isPinned) || a.title.localeCompare(b.title, ['he', 'en']));
    for (const p of sorted) {
      lines.push(`### ${escapeHeading(p.title)}`, '');
      const badges: string[] = [];
      if (p.isPinned) badges.push(`\`📌 ${labels.pinned}\``);
      badges.push(`\`${labels.uses}: ${p.usageCount}\``);
      for (const t of p.tags) badges.push(`\`#${t}\``);
      lines.push(badges.join(' '), '');
      if (p.usageNotes.trim()) {
        for (const l of p.usageNotes.trim().split(/\r?\n/)) lines.push(l ? `> ${l}` : '>');
        lines.push('');
      }
      const fence = fenceFor(p.content);
      lines.push(fence, p.content, fence, '');
    }
  }
  return lines.join('\n');
}

export function backupFileName(ext: 'json' | 'md', now = new Date()): string {
  const d = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  return `prompt-vault-backup-${d}.${ext}`;
}

export function downloadText(filename: string, text: string, mime: string): void {
  const blob = new Blob([text], { type: `${mime};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
