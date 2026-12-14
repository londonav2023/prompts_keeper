import { useEffect, useState } from 'react';
import {
  collection,
  deleteDoc,
  doc,
  increment,
  onSnapshot,
  serverTimestamp,
  setDoc,
  updateDoc,
  writeBatch,
  type DocumentData,
  type QueryDocumentSnapshot,
  type Timestamp,
} from 'firebase/firestore';
import { getDb } from './db';
import type { Category, Prompt, PromptInput } from '../types';
import { normalizeTags } from '../lib/tags';
import { LIMITS } from '../lib/limits';

const ms = (t: unknown): number => (t && typeof (t as Timestamp).toMillis === 'function' ? (t as Timestamp).toMillis() : 0);

const promptsCol = (uid: string) => collection(getDb(), 'users', uid, 'prompts');
const categoriesCol = (uid: string) => collection(getDb(), 'users', uid, 'categories');

function toPrompt(d: QueryDocumentSnapshot<DocumentData>): Prompt {
  const x = d.data({ serverTimestamps: 'estimate' });
  return {
    id: d.id,
    title: String(x.title ?? ''),
    content: String(x.content ?? ''),
    categoryId: typeof x.categoryId === 'string' ? x.categoryId : null,
    tags: Array.isArray(x.tags) ? x.tags.map(String) : [],
    usageNotes: String(x.usageNotes ?? ''),
    isPinned: x.isPinned === true,
    usageCount: typeof x.usageCount === 'number' ? x.usageCount : 0,
    createdAt: ms(x.createdAt),
    updatedAt: ms(x.updatedAt),
    lastUsedAt: x.lastUsedAt ? ms(x.lastUsedAt) : null,
  };
}

function toCategory(d: QueryDocumentSnapshot<DocumentData>): Category {
  const x = d.data({ serverTimestamps: 'estimate' });
  return { id: d.id, name: String(x.name ?? ''), color: typeof x.color === 'string' ? x.color : null, createdAt: ms(x.createdAt) };
}

export interface VaultState {
  prompts: Prompt[];
  categories: Category[];
  loading: boolean;
  error: string | null;
  /** true while showing data from the local offline cache only */
  fromCache: boolean;
}

/** Live, offline-capable subscription to the signed-in user's prompts and categories. */
export function useVault(uid: string): VaultState {
  const [prompts, setPrompts] = useState<Prompt[] | null>(null);
  const [categories, setCategories] = useState<Category[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fromCache, setFromCache] = useState(false);

  useEffect(() => {
    const onErr = (e: Error) => setError(e.message);
    const u1 = onSnapshot(
      promptsCol(uid),
      { includeMetadataChanges: true },
      (s) => {
        setPrompts(s.docs.map(toPrompt));
        setFromCache(s.metadata.fromCache);
      },
      onErr,
    );
    const u2 = onSnapshot(categoriesCol(uid), (s) => setCategories(s.docs.map(toCategory)), onErr);
    return () => {
      u1();
      u2();
    };
  }, [uid]);

  return {
    prompts: prompts ?? [],
    categories: categories ?? [],
    loading: (prompts === null || categories === null) && !error,
    error,
    fromCache,
  };
}

// ---- Mutations ----
// Writes are not awaited by the UI: with the offline cache they apply locally at once and
// sync when the network is back. Callers attach .catch() to surface permission/validation errors.

export function sanitizePromptInput(input: PromptInput): PromptInput {
  return {
    title: input.title.trim().slice(0, LIMITS.title),
    content: input.content.slice(0, LIMITS.content),
    categoryId: input.categoryId || null,
    tags: normalizeTags(input.tags).slice(0, LIMITS.tags),
    usageNotes: input.usageNotes.trim().slice(0, LIMITS.usageNotes),
    isPinned: input.isPinned,
  };
}

export function createPrompt(uid: string, input: PromptInput): Promise<void> {
  const ref = doc(promptsCol(uid));
  return setDoc(ref, {
    ...sanitizePromptInput(input),
    usageCount: 0,
    createdAt: serverTimestamp(),
    updatedAt: serverTimestamp(),
    lastUsedAt: null,
  });
}

/** In-place overwrite of the editable fields; no history is kept (spec §4.2). */
export function updatePrompt(uid: string, id: string, input: PromptInput): Promise<void> {
  return updateDoc(doc(promptsCol(uid), id), { ...sanitizePromptInput(input), updatedAt: serverTimestamp() });
}

export const deletePrompt = (uid: string, id: string) => deleteDoc(doc(promptsCol(uid), id));

export const setPinned = (uid: string, id: string, isPinned: boolean) => updateDoc(doc(promptsCol(uid), id), { isPinned });

export const recordUsage = (uid: string, id: string) =>
  updateDoc(doc(promptsCol(uid), id), { usageCount: increment(1), lastUsedAt: serverTimestamp() });

/** Creates a category and returns its id synchronously (works offline). */
export function createCategory(uid: string, name: string, color: string | null): { id: string; done: Promise<void> } {
  const ref = doc(categoriesCol(uid));
  const done = setDoc(ref, { name: name.trim().slice(0, LIMITS.categoryName), color, createdAt: serverTimestamp() });
  return { id: ref.id, done };
}

export const updateCategory = (uid: string, id: string, name: string, color: string | null) =>
  updateDoc(doc(categoriesCol(uid), id), { name: name.trim().slice(0, LIMITS.categoryName), color });

/** Deletes a category and moves its prompts to Uncategorized. */
export async function deleteCategory(uid: string, id: string, prompts: Prompt[]): Promise<void> {
  const db = getDb();
  const affected = prompts.filter((p) => p.categoryId === id);
  const ops: ((b: ReturnType<typeof writeBatch>) => void)[] = affected.map(
    (p) => (b) => b.update(doc(promptsCol(uid), p.id), { categoryId: null }),
  );
  ops.push((b) => b.delete(doc(categoriesCol(uid), id)));
  const pending: Promise<void>[] = [];
  for (let i = 0; i < ops.length; i += 450) {
    const b = writeBatch(db);
    ops.slice(i, i + 450).forEach((op) => op(b));
    pending.push(b.commit());
  }
  await Promise.all(pending);
}
