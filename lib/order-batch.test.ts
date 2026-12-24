import { describe, expect, it } from 'vitest'
import type { QueuedOrder } from './declaration'
import { nextWithoutLabel, toOrderBatch } from './order-batch'

const queued = (id: string): QueuedOrder => ({
  id,
  order_number: 1,
  placed_at: '2026-12-24T00:00:00.000Z',
  recipient: 'Wang Fang',
  destination: 'Shanghai, CN',
  items: [],
  sticks: 200,
  net_weight_g: 220,
  is_declaration_confirmed: true,
})
const QUEUE = ['a', 'b', 'c', 'd'].map(queued)

describe('toOrderBatch', () => {
  it('keeps the ticked orders in the queue\'s order and counts those not waiting to ship', () => {
    const batch = toOrderBatch(['c', 'shipped', 'a'], QUEUE, new Set(['c']))

    expect(batch.orders.map(({ order, hasLabel }) => [order.id, hasLabel])).toEqual([['a', false], ['c', true]])
    expect(batch.skippedCount).toBe(1)
  })
})

describe('nextWithoutLabel', () => {
  const batch = (...labelled: string[]) => toOrderBatch(['a', 'b', 'c'], QUEUE, new Set(labelled))

  it('starts with the first order that has no label', () => {
    expect(nextWithoutLabel(batch('a'))?.id).toBe('b')
  })

  it('goes onwards, and comes back to an order passed over at the end', () => {
    expect(nextWithoutLabel(batch('b'), 'b')?.id).toBe('c')
    expect(nextWithoutLabel(batch('b', 'c'), 'c')?.id).toBe('a')
  })

  it('ends when every order has a label', () => {
    expect(nextWithoutLabel(batch('a', 'b', 'c'), 'c')).toBeNull()
  })
})
