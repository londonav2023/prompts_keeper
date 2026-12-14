export type Lang = 'en' | 'he';

export interface Category {
  id: string;
  name: string;
  color: string | null;
  /** epoch millis (server timestamp, estimated while pending) */
  createdAt: number;
}

export interface Prompt {
  id: string;
  title: string;
  content: string;
  categoryId: string | null;
  tags: string[];
  usageNotes: string;
  isPinned: boolean;
  usageCount: number;
  createdAt: number;
  updatedAt: number;
  lastUsedAt: number | null;
}

/** Editable fields of a prompt (what the form produces). */
export interface PromptInput {
  title: string;
  content: string;
  categoryId: string | null;
  tags: string[];
  usageNotes: string;
  isPinned: boolean;
}

export type SortKey = 'updated' | 'createdDesc' | 'createdAsc' | 'mostUsed' | 'alpha';

export type CategoryFilter = { kind: 'all' } | { kind: 'uncategorized' } | { kind: 'category'; id: string };

export type TagMode = 'and' | 'or';

export interface FilterState {
  query: string;
  category: CategoryFilter;
  tags: string[];
  tagMode: TagMode;
  sort: SortKey;
}
