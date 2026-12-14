import type { CategoryFilter, FilterState, Prompt, SortKey } from '../types';

const collator = new Intl.Collator(['he', 'en'], { sensitivity: 'base', numeric: true });

/** Precomputed lowercase haystack per prompt so each keystroke is a cheap substring scan. */
export function buildSearchIndex(prompts: Prompt[]): Map<string, string> {
  const idx = new Map<string, string>();
  for (const p of prompts) {
    idx.set(p.id, [p.title, p.content, p.tags.join(' '), p.usageNotes].join('\n').toLocaleLowerCase());
  }
  return idx;
}

export function matchesCategory(p: Prompt, c: CategoryFilter, existingCategoryIds?: Set<string>): boolean {
  switch (c.kind) {
    case 'all':
      return true;
    case 'uncategorized':
      // A prompt whose category was deleted elsewhere is treated as uncategorized.
      return p.categoryId === null || (existingCategoryIds ? !existingCategoryIds.has(p.categoryId) : false);
    case 'category':
      return p.categoryId === c.id;
  }
}

function compare(a: Prompt, b: Prompt, sort: SortKey): number {
  switch (sort) {
    case 'updated':
      return b.updatedAt - a.updatedAt;
    case 'createdDesc':
      return b.createdAt - a.createdAt;
    case 'createdAsc':
      return a.createdAt - b.createdAt;
    case 'mostUsed':
      return b.usageCount - a.usageCount || b.updatedAt - a.updatedAt;
    case 'alpha':
      return collator.compare(a.title, b.title);
  }
}

/** Search + category + tag filter, then sort with pinned prompts always first (spec §4.4). */
export function filterAndSort(
  prompts: Prompt[],
  state: FilterState,
  index: Map<string, string>,
  existingCategoryIds?: Set<string>,
): Prompt[] {
  const q = state.query.trim().toLocaleLowerCase();
  const tags = state.tags;
  const out = prompts.filter((p) => {
    if (!matchesCategory(p, state.category, existingCategoryIds)) return false;
    if (tags.length) {
      const ok = state.tagMode === 'and' ? tags.every((t) => p.tags.includes(t)) : tags.some((t) => p.tags.includes(t));
      if (!ok) return false;
    }
    if (q && !(index.get(p.id) ?? '').includes(q)) return false;
    return true;
  });
  out.sort((a, b) => {
    if (a.isPinned !== b.isPinned) return a.isPinned ? -1 : 1;
    return compare(a, b, state.sort);
  });
  return out;
}

/** Tag → number of prompts using it, most-used first then alphabetical. */
export function tagCounts(prompts: Prompt[]): [string, number][] {
  const m = new Map<string, number>();
  for (const p of prompts) for (const t of p.tags) m.set(t, (m.get(t) ?? 0) + 1);
  return [...m.entries()].sort((a, b) => b[1] - a[1] || collator.compare(a[0], b[0]));
}
