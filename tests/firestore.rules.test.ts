// Security-rules tests. Run with: npm run test:rules  (starts the Firestore emulator automatically)
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest';
import { assertFails, assertSucceeds, initializeTestEnvironment, type RulesTestEnvironment } from '@firebase/rules-unit-testing';
import { deleteDoc, doc, getDoc, increment, serverTimestamp, setDoc, updateDoc } from 'firebase/firestore';

let env: RulesTestEnvironment;

const validPrompt = () => ({
  title: 'T',
  content: 'Hello {{name}}',
  categoryId: null,
  tags: ['a'],
  usageNotes: '',
  isPinned: false,
  usageCount: 0,
  createdAt: serverTimestamp(),
  updatedAt: serverTimestamp(),
  lastUsedAt: null,
});

beforeAll(async () => {
  const [host, port] = (process.env.FIRESTORE_EMULATOR_HOST ?? '127.0.0.1:8080').split(':');
  env = await initializeTestEnvironment({
    projectId: 'demo-rules-test',
    firestore: { rules: readFileSync('firestore.rules', 'utf8'), host, port: Number(port) },
  });
});
afterAll(() => env?.cleanup());
beforeEach(() => env.clearFirestore());

describe('firestore.rules', () => {
  it('owner can create, read, update, count usage, and delete a prompt', async () => {
    const db = env.authenticatedContext('alice').firestore();
    const ref = doc(db, 'users/alice/prompts/p1');
    await assertSucceeds(setDoc(ref, validPrompt()));
    await assertSucceeds(getDoc(ref));
    await assertSucceeds(updateDoc(ref, { title: 'New', updatedAt: serverTimestamp() }));
    await assertSucceeds(updateDoc(ref, { usageCount: increment(1), lastUsedAt: serverTimestamp() }));
    await assertSucceeds(deleteDoc(ref));
  });

  it('blocks unauthenticated and cross-user access', async () => {
    await env.withSecurityRulesDisabled((ctx) => setDoc(doc(ctx.firestore(), 'users/alice/prompts/p1'), { ...validPrompt(), createdAt: new Date(), updatedAt: new Date() }));
    const anon = env.unauthenticatedContext().firestore();
    const bob = env.authenticatedContext('bob').firestore();
    await assertFails(getDoc(doc(anon, 'users/alice/prompts/p1')));
    await assertFails(getDoc(doc(bob, 'users/alice/prompts/p1')));
    await assertFails(setDoc(doc(bob, 'users/alice/prompts/p2'), validPrompt()));
    await assertFails(deleteDoc(doc(bob, 'users/alice/prompts/p1')));
  });

  it('blocks other collections and root documents', async () => {
    const db = env.authenticatedContext('alice').firestore();
    await assertFails(setDoc(doc(db, 'users/alice'), { x: 1 }));
    await assertFails(setDoc(doc(db, 'users/alice/secrets/s1'), { x: 1 }));
  });

  it('enforces field limits', async () => {
    const db = env.authenticatedContext('alice').firestore();
    const ref = (id: string) => doc(db, `users/alice/prompts/${id}`);
    await assertFails(setDoc(ref('a'), { ...validPrompt(), title: '' }));
    await assertFails(setDoc(ref('b'), { ...validPrompt(), title: 'x'.repeat(121) }));
    await assertFails(setDoc(ref('c'), { ...validPrompt(), content: 'x'.repeat(20001) }));
    await assertFails(setDoc(ref('d'), { ...validPrompt(), tags: Array.from({ length: 16 }, (_, i) => `t${i}`) }));
    await assertFails(setDoc(ref('e'), { ...validPrompt(), usageNotes: 'x'.repeat(2001) }));
    await assertFails(setDoc(ref('f'), { ...validPrompt(), extra: true }));
    await assertFails(setDoc(ref('g'), { ...validPrompt(), usageCount: 5 }));
    await assertSucceeds(setDoc(ref('h'), { ...validPrompt(), title: 'כותרת', content: 'x'.repeat(20000) }));
  });

  it('validates categories', async () => {
    const db = env.authenticatedContext('alice').firestore();
    await assertSucceeds(setDoc(doc(db, 'users/alice/categories/c1'), { name: 'Coding', color: '#0F766E', createdAt: serverTimestamp() }));
    await assertSucceeds(setDoc(doc(db, 'users/alice/categories/c2'), { name: 'כתיבה', color: null, createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(db, 'users/alice/categories/c3'), { name: 'x'.repeat(51), color: null, createdAt: serverTimestamp() }));
    await assertFails(setDoc(doc(db, 'users/alice/categories/c4'), { name: 'Bad', color: 'red', createdAt: serverTimestamp() }));
  });
});
