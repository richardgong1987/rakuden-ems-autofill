import type { QueuedOrder } from './declaration'

/** The orders ticked in the admin's order list, whose labels are made one after another. */
export type OrderBatch = {
  /** Oldest first, as the queue has them. */
  orders: { order: QueuedOrder; hasLabel: boolean }[]
  /** Ticked orders that are not waiting to ship: not approved, canceled or already shipped. */
  skippedCount: number
}

export function toOrderBatch(tickedIds: string[], queue: QueuedOrder[], labelledIds: Set<string>): OrderBatch {
  const orders = queue
    .filter((order) => tickedIds.includes(order.id))
    .map((order) => ({ order, hasLabel: labelledIds.has(order.id) }))
  return { orders, skippedCount: tickedIds.length - orders.length }
}

/**
 * The next order to make a label for, or null when all have one. It looks onwards from
 * `afterId` first, so an order staff passed over comes back only at the end.
 */
export function nextWithoutLabel({ orders }: OrderBatch, afterId?: string): QueuedOrder | null {
  const start = orders.findIndex(({ order }) => order.id === afterId) + 1
  const onwards = [...orders.slice(start), ...orders.slice(0, start)]
  return onwards.find(({ hasLabel }) => !hasLabel)?.order ?? null
}
