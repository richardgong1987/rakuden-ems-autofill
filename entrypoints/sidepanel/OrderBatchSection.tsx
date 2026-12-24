import type { OrderBatch } from '@/lib/order-batch'
import { type Notice, NoticeView } from './notice'

type OrderBatchSectionProps = {
  batch: OrderBatch | null
  notice: Notice | null
  chosenOrderId: string | null
  onLoad: () => void
  onChoose: (orderId: string) => void
}

/** The orders ticked in the admin's order list, and how far their labels are. */
export function OrderBatchSection({ batch, notice, chosenOrderId, onLoad, onChoose }: OrderBatchSectionProps) {
  const labelledCount = batch?.orders.filter(({ hasLabel }) => hasLabel).length ?? 0
  return (
    <section>
      <h2>
        勾选的订单
        {batch && (
          <span>
            已有面单 {labelledCount} / {batch.orders.length}
          </span>
        )}
      </h2>
      <div className="actions">
        <button type="button" onClick={onLoad}>
          载入勾选的订单
        </button>
      </div>
      {batch && (
        <ul className="orders">
          {batch.orders.map(({ order, hasLabel }) => (
            <li key={order.id}>
              <button type="button" className={order.id === chosenOrderId ? 'chosen' : ''} onClick={() => onChoose(order.id)}>
                {hasLabel ? '✓ ' : ''}#{order.order_number} {order.recipient} · {order.destination}
              </button>
            </li>
          ))}
        </ul>
      )}
      <NoticeView notice={notice} />
    </section>
  )
}
