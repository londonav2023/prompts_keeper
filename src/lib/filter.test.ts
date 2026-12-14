import { describe, expect, it } from 'vitest';
import { buildSearchIndex, filterAndSort, tagCounts } from './filter';
import { normalizeTags } from './tags';
import type { FilterState, Prompt } from '../types';

const mk = (o: Partial<Prompt> & { id: string }): Prompt => ({
  title: o.id, content: '', categoryId: null, tags: [], usageNotes: '', isPinned: false,
  usageCount: 0, createdAt: 0, updatedAt: 0, lastUsedAt: null, ...o,
});

const base: FilterState = { query: '', category: { kind: 'all' }, tags: [], tagMode: 'and', sort: 'updated' };

describe('filterAndSort', () => {
  const prompts = [
    mk({ id: 'a', title: 'Banana', updatedAt: 1, createdAt: 3, usageCount: 5, tags: ['x', 'y'], categoryId: 'c1' }),
    mk({ id: 'b', title: 'apple', updatedAt: 3, createdAt: 1, usageCount: 1, tags: ['x'], usageNotes: 'Use GPT' }),
    mk({ id: 'c', title: 'אבטיח', updatedAt: 2, createdAt: 2, usageCount: 9, isPinned: true, content: 'Hello WORLD' }),
  ];
  const idx = buildSearchIndex(prompts);
  const run = (s: Partial<FilterState>) => filterAndSort(prompts, { ...base, ...s }, idx).map((p) => p.id);

  it('keeps pinned first regardless of sort', () => {
    expect(run({})).toEqual(['c', 'b', 'a']);
    expect(run({ sort: 'createdAsc' })).toEqual(['c', 'b', 'a']);
    expect(run({ sort: 'mostUsed' })).toEqual(['c', 'a', 'b']);
    expect(run({ sort: 'alpha' })).toEqual(['c', 'b', 'a']);
  });
  it('searches case-insensitively across fields', () => {
    expect(run({ query: 'world' })).toEqual(['c']);
    expect(run({ query: 'gpt' })).toEqual(['b']);
    expect(run({ query: 'Y' })).toEqual(['a']);
  });
  it('filters by category', () => {
    expect(run({ category: { kind: 'category', id: 'c1' } })).toEqual(['a']);
    expect(run({ category: { kind: 'uncategorized' } })).toEqual(['c', 'b']);
  });
  it('filters by tags with AND / OR', () => {
    expect(run({ tags: ['x', 'y'] })).toEqual(['a']);
    expect(run({ tags: ['x', 'y'], tagMode: 'or' })).toEqual(['b', 'a']);
  });
  it('counts tags', () => {
    expect(tagCounts(prompts)).toEqual([['x', 2], ['y', 1]]);
  });
  it('filters 2,000+ prompts quickly', () => {
    const many = Array.from({ length: 3000 }, (_, i) => mk({ id: String(i), title: `Prompt ${i}`, content: 'lorem ipsum '.repeat(40), tags: [`t${i % 20}`] }));
    const ix = buildSearchIndex(many);
    const t0 = performance.now();
    filterAndSort(many, { ...base, query: 'prompt 12', tags: ['t1'], tagMode: 'or' }, ix);
    expect(performance.now() - t0).toBeLessThan(50); // generous for CI; typically ~1–3ms
  });
});

describe('normalizeTags', () => {
  it('trims, lowercases and dedupes', () => {
    expect(normalizeTags([' Foo ', 'foo', 'BAR', '', '#Baz', 'multi   word'])).toEqual(['foo', 'bar', 'baz', 'multi word']);
  });
});
