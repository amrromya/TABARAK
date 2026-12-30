/** توحيد الحروف العربية/الإنجليزية للبحث المرن (أ/إ/آ، ى/ي، ة/ه، تشكيل، مسافات) */
export function normalizeSearchText(input: string): string {
  return input
    .replace(/[أإآٱ]/g, "ا")
    .replace(/[ىئ]/g, "ي")
    .replace(/[ةھ]/g, "ه")
    .replace(/ؤ/g, "و")
    .replace(/ـ/g, "")
    .replace(/[\u064B-\u065F\u0670]/g, "")
    .toLowerCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** تقسيم البحث إلى كلمات ومطابقة كل كلمة في أي من الحقول */
export function matchesSearch(query: string, fields: (string | null | undefined)[]): boolean {
  const tokens = normalizeSearchText(query).split(" ").filter(Boolean);
  if (tokens.length === 0) return true;
  const haystacks = fields.map((f) => normalizeSearchText(f ?? ""));
  return tokens.every((token) => haystacks.some((h) => h.includes(token)));
}
