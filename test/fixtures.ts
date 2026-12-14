import type { DeclarationContent, DeclarationParty, DeclaredItem } from '@/lib/declaration'
import type { Shipment } from '@/lib/shipment'

export function recipient(overrides: Partial<DeclarationParty> = {}): DeclarationParty {
  return {
    name: 'Wang Fang',
    company: null,
    address_lines: ['Room 1201, 88 Century Avenue'],
    city: 'Shanghai',
    province: 'Shanghai',
    postal_code: '200120',
    country_code: 'CN',
    phone: '+86 138 0000 0000',
    ...overrides,
  }
}

export function declaredItem(overrides: Partial<DeclaredItem> = {}): DeclaredItem {
  return {
    description: 'Cigarettes',
    hs_code: '2402.20',
    origin_country: 'JP',
    quantity: 2,
    unit_value: 6000,
    total_value: 12000,
    net_weight_g: 400,
    sticks: 400,
    ...overrides,
  }
}

export function declarationContent(overrides: Partial<DeclarationContent> = {}): DeclarationContent {
  return {
    order_id: 'order_01',
    order_number: 1001,
    date: '2026-12-01T09:00:00.000Z',
    currency: 'JPY',
    sender: recipient({ name: 'Warehouse', country_code: 'JP' }),
    recipient: recipient(),
    items: [declaredItem()],
    total_value: 12000,
    shipping_fee: 3000,
    net_weight_g: 400,
    ...overrides,
  }
}

export function shipment(overrides: Partial<DeclarationContent> = {}): Shipment {
  return { content: declarationContent(overrides), isConfirmed: true, grossWeightG: 650, missing: [] }
}

export function draftShipment(overrides: Partial<DeclarationContent> = {}): Shipment {
  return { content: declarationContent(overrides), isConfirmed: false, grossWeightG: null, missing: ['item 1 (Seven Stars): HS code'] }
}
