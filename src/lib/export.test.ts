import { describe, expect, it } from 'vitest';
import { backupFileName, buildJsonExport, buildMarkdownExport } from './export';
import type { Prompt } from '../types';

const p: Prompt = {
  id: 'p1', title: 'Code ```review```', content: 'Look at:\n```js\nx\n```', categoryId: 'gone', tags: ['dev'],
  usageNotes: 'Claude\n\nlong context', isPinned: true, usageCount: 3, createdAt: 0, updatedAt: 0, lastUsedAt: null,
};
const labels = { title: 'Prompt Vault', uncategorized: 'Uncategorized', pinned: 'Pinned', uses: 'Uses', exportedAt: 'Exported' };

describe('export', () => {
  it('builds JSON with metadata', () => {
    const j = JSON.parse(buildJsonExport([], [p], new Date('2026-01-02T00:00:00Z')));
    expect(j.schemaVersion).toBe(1);
    expect(j.exportedAt).toBe('2026-01-02T00:00:00.000Z');
    expect(j.prompts[0].tags).toEqual(['dev']);
  });
  it('builds markdown with a safe fence and orphaned prompts under Uncategorized', () => {
    const md = buildMarkdownExport([], [p], labels);
    expect(md).toContain('## Uncategorized');
    expect(md).toContain('````\nLook at:');
    expect(md).toContain('> Claude\n>\n> long context');
  });
  it('names files by date', () => {
    expect(backupFileName('json', new Date(2026, 0, 5))).toBe('prompt-vault-backup-2026-01-05.json');
  });
});
