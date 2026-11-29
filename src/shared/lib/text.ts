/** Lowercase without accents, for forgiving comparisons ("Alimentación" → "alimentacion"). */
export function normalizeText(value: string | null | undefined): string {
  return String(value ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
}
