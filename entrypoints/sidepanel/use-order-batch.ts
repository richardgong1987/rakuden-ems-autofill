import { useEffect, useState } from 'react'
import { storage } from '#imports'
import { fetchLabelledOrderIds, fetchShippingQueue, tickedOrderIdsInActiveTab } from '@/lib/admin-api'
import { nextWithoutLabel, type OrderBatch, toOrderBatch } from '@/lib/order-batch'
import { type Notice, problemNotice } from './notice'

// Only which orders: which of them have a label is asked of the admin each time, so
// the batch goes on where it was after the panel, or the day, was closed.
const tickedOrderIds = storage.defineItem<string[]>('local:tickedOrderIds', { fallback: [] })

async function fetchBatch(orderIds: string[]): Promise<OrderBatch> {
  const [queue, labelledIds] = await Promise.all([fetchShippingQueue(), fetchLabelledOrderIds(orderIds)])
  return toOrderBatch(orderIds, queue, labelledIds)
}

/** Takes staff through the orders ticked in the admin: `chooseOrder` puts the next one in the panel. */
export function useOrderBatch(chooseOrder: (orderId: string) => Promise<void>) {
  const [batch, setBatch] = useState<OrderBatch | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)

  async function run(step: () => Promise<Notice | null>) {
    setNotice(null)
    try {
      setNotice(await step())
    } catch (error) {
      setNotice(problemNotice(error))
    }
  }

  useEffect(() => {
    void run(async () => {
      const orderIds = await tickedOrderIds.getValue()
      setBatch(orderIds.length ? await fetchBatch(orderIds) : null)
      return null
    })
  }, [])

  /** Starts with the orders ticked in the admin's order list, open in the current tab. */
  const load = () =>
    run(async () => {
      const orderIds = await tickedOrderIdsInActiveTab()
      const loaded = await fetchBatch(orderIds)
      await tickedOrderIds.setValue(orderIds)
      setBatch(loaded)
      const first = nextWithoutLabel(loaded)
      if (first) {
        await chooseOrder(first.id)
      }
      return loaded.skippedCount
        ? { text: `${loaded.skippedCount} 个勾选的订单不在待发货清单里（未审核、已取消或已发货），已跳过。`, isProblem: true }
        : null
    })

  /** One of the batch, picked by hand. */
  const choose = (orderId: string) =>
    run(async () => {
      await chooseOrder(orderId)
      return null
    })

  /** After an order's label was uploaded; does nothing for an order outside the batch. */
  const goOnAfter = (orderId: string) =>
    run(async () => {
      if (!batch?.orders.some(({ order }) => order.id === orderId)) {
        return null
      }
      const updated = await fetchBatch(await tickedOrderIds.getValue())
      setBatch(updated)
      const next = nextWithoutLabel(updated, orderId)
      if (!next) {
        return { text: '勾选的订单都有面单了。', isProblem: false }
      }
      await chooseOrder(next.id)
      return { text: `上一单的面单已上传。现在是订单 #${next.order_number}：在 My Page 点「送り状作成」开始新的一单。`, isProblem: false }
    })

  return { batch, notice, load, choose, goOnAfter }
}
