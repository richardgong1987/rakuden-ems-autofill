import type { DeclarationContent, DeclarationResponse } from './declaration'
import { isLatin } from './form-text'

/** What the extension fills Japan Post's form from: the order's customs declaration. */
export type Shipment = {
  content: DeclarationContent
  /** Confirmed by staff after weighing. A draft can still change. */
  isConfirmed: boolean
  /** Weighed when the declaration is confirmed: null on a draft. */
  grossWeightG: number | null
  /** What a draft still lacks before it can be confirmed; empty once confirmed. */
  missing: string[]
}

// A draft is filled too, so an order can go out before its declaration is complete. The
// panel says what the draft lacks, and the gross weight is left for staff.
export function toShipment(response: DeclarationResponse): Shipment {
  if (response.declaration === null) {
    return { content: response.draft.content, isConfirmed: false, grossWeightG: null, missing: response.draft.missing }
  }
  return {
    content: response.declaration.content,
    isConfirmed: true,
    grossWeightG: response.declaration.gross_weight_g,
    missing: [],
  }
}

// My Page takes the recipient's name and address in Chinese when the parcel goes to a
// Chinese-speaking destination; everywhere else, and for the contents, Latin letters only.
const CHINESE_SPEAKING_DESTINATIONS = new Set(['CN', 'HK', 'MO', 'TW'])

/** The fields Japan Post would reject for not being in Latin letters: fix them in the admin first. */
export function nonLatinFields(shipment: Shipment): string[] {
  const { recipient, items } = shipment.content
  const nameAndAddress: [label: string, value: string | null][] = [
    ['收件人', recipient.name],
    ['公司', recipient.company],
    ...recipient.address_lines.map((line, index): [string, string] => [`地址 ${index + 1}`, line]),
    ['城市', recipient.city],
    ['州/省', recipient.province],
  ]
  const fields: [label: string, value: string | null][] = [
    ...(CHINESE_SPEAKING_DESTINATIONS.has(recipient.country_code) ? [] : nameAndAddress),
    ['邮编', recipient.postal_code],
    ['电话', recipient.phone],
    ...items.map((item, index): [string, string] => [`品名 ${index + 1}`, item.description]),
  ]
  return fields.filter(([, value]) => value !== null && !isLatin(value)).map(([label]) => label)
}
