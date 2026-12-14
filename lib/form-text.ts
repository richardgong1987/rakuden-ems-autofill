/**
 * Text as Japan Post's form takes it: full-width letters, digits and spaces made
 * half-width (NFKC), runs of whitespace made one space.
 */
export function toFormText(value: string): string {
  return value.normalize('NFKC').replace(/\s+/g, ' ').trim()
}

// The international form takes Latin letters, with the exceptions in lib/shipment.ts. The
// store's EMS entry sheet flags the same range (backend src/lib/declaration/print.ts).
const NON_LATIN = /[^\u0000-ɏ]/

export function isLatin(value: string): boolean {
  return !NON_LATIN.test(toFormText(value))
}
