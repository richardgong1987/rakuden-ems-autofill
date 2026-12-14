import { describe, expect, it } from 'vitest'
import { declarationContent, recipient, shipment } from '@/test/fixtures'
import { DeclarationNotConfirmedError, nonLatinFields, toShipment } from './shipment'

describe('toShipment', () => {
  it('ships a confirmed declaration with the weighed gross weight', () => {
    const content = declarationContent()

    const result = toShipment({
      declaration: { id: 'shdecl_1', content, gross_weight_g: 650, confirmed_by: 'user_1', confirmed_at: '2026-12-02' },
      draft: null,
    })

    expect(result).toEqual({ content, grossWeightG: 650 })
  })

  it('refuses a draft and says what it still lacks', () => {
    const draft = { content: declarationContent({ order_id: 'order_9' }), missing: ['item 1 (Seven Stars): HS code'] }

    const refuse = () => toShipment({ declaration: null, draft })

    expect(refuse).toThrow(DeclarationNotConfirmedError)
    expect(refuse).toThrow(expect.objectContaining({ orderId: 'order_9', missing: ['item 1 (Seven Stars): HS code'] }))
  })
})

describe('nonLatinFields', () => {
  it('flags the address fields a customer typed in Chinese', () => {
    const chinese = shipment({ recipient: recipient({ name: '王芳', address_lines: ['世纪大道88号', 'Room 1201'] }) })

    expect(nonLatinFields(chinese)).toEqual(['收件人', '地址 1'])
  })

  it('accepts full-width Latin letters and digits, which are filled half-width', () => {
    const fullWidth = shipment({ recipient: recipient({ postal_code: '２００１２０', city: 'Ｓｈａｎｇｈａｉ' }) })

    expect(nonLatinFields(fullWidth)).toEqual([])
  })

  it('accepts accented Latin letters', () => {
    const accented = shipment({ recipient: recipient({ city: 'Zürich', name: 'José Núñez' }) })

    expect(nonLatinFields(accented)).toEqual([])
  })
})
