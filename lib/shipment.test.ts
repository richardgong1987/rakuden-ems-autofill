import { describe, expect, it } from 'vitest'
import { declarationContent, declaredItem, recipient, shipment } from '@/test/fixtures'
import { nonLatinFields, toShipment } from './shipment'

describe('toShipment', () => {
  it('ships a confirmed declaration with the weighed gross weight', () => {
    const content = declarationContent()

    const result = toShipment({
      declaration: { id: 'shdecl_1', content, gross_weight_g: 650, confirmed_by: 'user_1', confirmed_at: '2026-12-02' },
      draft: null,
    })

    expect(result).toEqual({ content, isConfirmed: true, grossWeightG: 650, missing: [] })
  })

  it('ships a draft without a gross weight and says what it still lacks', () => {
    const content = declarationContent({ order_id: 'order_9' })

    const result = toShipment({ declaration: null, draft: { content, missing: ['item 1 (Seven Stars): HS code'] } })

    expect(result).toEqual({ content, isConfirmed: false, grossWeightG: null, missing: ['item 1 (Seven Stars): HS code'] })
  })
})

describe('nonLatinFields', () => {
  it('flags the address fields a customer typed in Chinese for a destination outside the Chinese-speaking ones', () => {
    const chinese = shipment({
      recipient: recipient({ country_code: 'US', name: '王芳', address_lines: ['世纪大道88号', 'Room 1201'] }),
    })

    expect(nonLatinFields(chinese)).toEqual(['收件人', '地址 1'])
  })

  it('accepts a Chinese name and address for a Chinese-speaking destination', () => {
    const toChina = shipment({ recipient: recipient({ country_code: 'CN', name: '王芳', city: '营口市', province: '辽宁省' }) })

    expect(nonLatinFields(toChina)).toEqual([])
  })

  it('still flags contents not in English for a Chinese-speaking destination', () => {
    const toTaiwan = shipment({
      recipient: recipient({ country_code: 'TW' }),
      items: [declaredItem({ description: '香烟' })],
    })

    expect(nonLatinFields(toTaiwan)).toEqual(['品名 1'])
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
