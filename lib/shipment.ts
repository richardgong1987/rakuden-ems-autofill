import type { DeclarationContent, DeclarationResponse } from './declaration'
import { isLatin } from './form-text'

/** What the extension fills Japan Post's form from: a declaration staff confirmed, with the parcel weighed. */
export type Shipment = {
  content: DeclarationContent
  grossWeightG: number
}

export class DeclarationNotConfirmedError extends Error {
  constructor(
    readonly orderId: string,
    readonly missing: string[],
  ) {
    super('报关资料还没有确认：请先在后台称重并确认，再来填写 EMS。')
  }
}

// A draft can still change and has no gross weight, so only a confirmed declaration is shipped.
export function toShipment(response: DeclarationResponse): Shipment {
  if (response.declaration === null) {
    throw new DeclarationNotConfirmedError(response.draft.content.order_id, response.draft.missing)
  }
  return { content: response.declaration.content, grossWeightG: response.declaration.gross_weight_g }
}

/** The fields Japan Post would reject for not being in Latin letters: fix them in the admin first. */
export function nonLatinFields(shipment: Shipment): string[] {
  const { recipient, items } = shipment.content
  const fields: [label: string, value: string | null][] = [
    ['收件人', recipient.name],
    ['公司', recipient.company],
    ...recipient.address_lines.map((line, index): [string, string] => [`地址 ${index + 1}`, line]),
    ['城市', recipient.city],
    ['州/省', recipient.province],
    ['邮编', recipient.postal_code],
    ['电话', recipient.phone],
    ...items.map((item, index): [string, string] => [`品名 ${index + 1}`, item.description]),
  ]
  return fields.filter(([, value]) => value !== null && !isLatin(value)).map(([label]) => label)
}
