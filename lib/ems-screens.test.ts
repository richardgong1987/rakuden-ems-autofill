// @vitest-environment happy-dom
import { describe, expect, it } from 'vitest'
import { declaredItem, draftShipment, recipient, shipment } from '@/test/fixtures'
import { EMS_SCREENS } from './ems-screens'

function screen(id: string) {
  const found = EMS_SCREENS.find((candidate) => candidate.id === id)
  if (!found) {
    throw new Error(`no screen ${id}`)
  }
  return found
}

function pageWithAddedItems(count: number): Document {
  document.body.innerHTML = '<input name="itemCount">'.repeat(count)
  return document
}

const cigarettes = declaredItem()
const sevenStars = declaredItem({ description: 'Cigarettes, Seven Stars 10 Box', quantity: 10, unit_value: 600, net_weight_g: 200 })

describe('recipient screen', () => {
  it('puts the street in address 2 and the room in address 1, as My Page lays an address out', () => {
    const twoLines = shipment({ recipient: recipient({ address_lines: ['88 Century Avenue', 'Room 1201'] }) })

    const values = screen('M060505').values(twoLines, document)

    expect(values).toMatchObject({
      'addrToBean.couCode': 'CN',
      'addrToBean.add1': 'Room 1201',
      'addrToBean.add2': '88 Century Avenue',
      'addrToBean.add3': 'Shanghai',
    })
  })

  it('chooses the country before anything else, since choosing it sets up the other fields', () => {
    const [first] = Object.keys(screen('M060505').values(shipment(), document))

    expect(first).toBe('addrToBean.couCode')
  })

  it('adds the company to the name, which is the only name field', () => {
    const values = screen('M060505').values(shipment({ recipient: recipient({ company: 'Pudong Trading' }) }), document)

    expect(values['addrToBean.nam']).toBe('Wang Fang, Pudong Trading')
  })
})

describe('contents screen', () => {
  const twoItems = shipment({ items: [cigarettes, sevenStars], total_value: 18000 })

  it('fills the first item while none is added yet, with its weight per unit', () => {
    const values = screen('M060800').values(twoItems, pageWithAddedItems(0))

    expect(values).toMatchObject({
      'itemBean.pkg': 'Cigarettes',
      'itemBean.cost.value': 6000,
      'itemBean.num.value': 2,
      'itemBean.weight.value': 200,
      'itemBean.hsCode': '2402.20',
    })
  })

  it('fills the next item once the first is added', () => {
    const values = screen('M060800').values(twoItems, pageWithAddedItems(1))

    expect(values['itemBean.pkg']).toBe('Cigarettes, Seven Stars 10 Box')
    expect(values['itemBean.weight.value']).toBe(20)
  })

  it('fills only the content type and total once every item is added', () => {
    const values = screen('M060800').values(twoItems, pageWithAddedItems(2))

    expect(values).toEqual({ 'shippingBean.pkgType': '2', 'shippingBean.pkgTotalPrice.value': 18000 })
  })

  it('leaves the weight empty for a product with no weight set', () => {
    const unweighed = shipment({ items: [declaredItem({ net_weight_g: null })] })

    expect(screen('M060800').values(unweighed, pageWithAddedItems(0))['itemBean.weight.value']).toBeNull()
  })
})

describe('shipping information screen', () => {
  it('fills the weighed gross weight and the order number', () => {
    expect(screen('M060900').values(shipment(), document)).toEqual({
      'shippingBean.totalWeight.value': 650,
      'shippingBean.noCm': 'false',
      'shippingBean.invoiceNum': 1001,
      'shippingBean.senderCstRfrNum': 1001,
    })
  })

  it('leaves the gross weight to staff on a draft', () => {
    expect(screen('M060900').values(draftShipment(), document)['shippingBean.totalWeight.value']).toBeNull()
  })
})
