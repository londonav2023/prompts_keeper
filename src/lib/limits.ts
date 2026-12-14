/** Field limits — keep in sync with firestore.rules. */
export const LIMITS = {
  categoryName: 50,
  title: 120,
  content: 20_000,
  usageNotes: 2_000,
  tags: 15,
  tagLength: 40,
} as const;

export const CATEGORY_COLORS = [
  '#0F766E', '#2563EB', '#7C3AED', '#DB2777', '#DC2626',
  '#EA580C', '#CA8A04', '#16A34A', '#0891B2', '#475569',
] as const;
