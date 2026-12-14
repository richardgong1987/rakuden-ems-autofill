import { useEffect, useState } from 'react'
import { storage } from '#imports'
import { adminOrderUrl, fetchDeclaration, fetchShippingQueue, NotSignedInError } from '@/lib/admin-api'
import { ADMIN_URL } from '@/lib/config'
import { fillActiveTab, scanActiveTab } from '@/lib/content-messages'
import type { QueuedOrder } from '@/lib/declaration'
import { DeclarationNotConfirmedError, nonLatinFields, toShipment, type Shipment } from '@/lib/shipment'

// In extension storage, so the chosen order survives closing and reopening the panel.
const selectedShipment = storage.defineItem<Shipment | null>('local:selectedShipment', { fallback: null })

type Notice = {
  text: string
  details?: string[]
  link?: { href: string; text: string }
  isProblem: boolean
}

export default function App() {
  const [shipment, setShipment] = useState<Shipment | null>(null)

  useEffect(() => {
    void selectedShipment.getValue().then(setShipment)
  }, [])

  async function choose(next: Shipment) {
    await selectedShipment.setValue(next)
    setShipment(next)
  }

  return (
    <main>
      <h1>EMS 自动填写</h1>
      <OrderQueue chosenOrderId={shipment?.content.order_id ?? null} onChosen={choose} />
      {shipment && <ShipmentSummary shipment={shipment} />}
      <PageActions shipment={shipment} />
    </main>
  )
}

type OrderQueueProps = {
  chosenOrderId: string | null
  onChosen: (shipment: Shipment) => Promise<void>
}

function OrderQueue({ chosenOrderId, onChosen }: OrderQueueProps) {
  const [orders, setOrders] = useState<QueuedOrder[] | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)

  async function load() {
    setNotice(null)
    try {
      setOrders(await fetchShippingQueue())
    } catch (error) {
      setNotice(problemNotice(error))
    }
  }

  async function choose(order: QueuedOrder) {
    setNotice(null)
    try {
      await onChosen(toShipment(await fetchDeclaration(order.id)))
    } catch (error) {
      setNotice(problemNotice(error))
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <section>
      <h2>
        待发货 <button type="button" onClick={load}>刷新</button>
      </h2>
      {orders?.length === 0 && <p>没有待发货的订单。</p>}
      <ul className="orders">
        {orders?.map((order) => (
          <li key={order.id}>
            <button type="button" className={order.id === chosenOrderId ? 'chosen' : ''} onClick={() => choose(order)}>
              #{order.order_number} {order.recipient} · {order.destination}
              {!order.is_declaration_confirmed && <span className="badge">报关未确认</span>}
            </button>
          </li>
        ))}
      </ul>
      <NoticeView notice={notice} />
    </section>
  )
}

function ShipmentSummary({ shipment }: { shipment: Shipment }) {
  const { content, grossWeightG } = shipment
  const nonLatin = nonLatinFields(shipment)
  return (
    <section>
      <h2>订单 #{content.order_number}</h2>
      <p>
        {content.recipient.name} · {[content.recipient.city, content.recipient.country_code].filter(Boolean).join(', ')}
      </p>
      <ul>
        {content.items.map((item, index) => (
          <li key={index}>
            {item.description} × {item.quantity}
          </li>
        ))}
      </ul>
      <p>毛重 {(grossWeightG / 1000).toFixed(3)} kg</p>
      {nonLatin.length > 0 && (
        <NoticeView
          notice={{
            // The declaration is a snapshot, so a corrected address needs it confirmed again.
            text: '这些字段不是拉丁字母，日本邮政不接受。请在后台改好地址，并重新确认报关资料：',
            details: nonLatin,
            isProblem: true,
          }}
        />
      )}
    </section>
  )
}

function PageActions({ shipment }: { shipment: Shipment | null }) {
  const [notice, setNotice] = useState<Notice | null>(null)

  async function fill(chosen: Shipment) {
    setNotice(null)
    try {
      const report = await fillActiveTab(chosen)
      setNotice({
        text: `页面 ${report.screenId}：已填写 ${report.filled} 项。检查无误后再点下一步。`,
        details: report.problems,
        isProblem: report.problems.length > 0,
      })
    } catch (error) {
      setNotice(problemNotice(error))
    }
  }

  async function scan() {
    setNotice(null)
    try {
      const fieldScan = await scanActiveTab()
      await navigator.clipboard.writeText(JSON.stringify(fieldScan, null, 2))
      setNotice({
        text: `已复制页面 ${fieldScan.screenId ?? '（无编号）'} 的 ${fieldScan.fields.length} 个字段：只有字段结构，不含填写的内容。`,
        isProblem: false,
      })
    } catch (error) {
      setNotice(problemNotice(error))
    }
  }

  return (
    <section>
      <h2>当前页面</h2>
      <div className="actions">
        <button type="button" disabled={!shipment} onClick={() => shipment && fill(shipment)}>
          填写此页
        </button>
        <button type="button" onClick={scan}>
          扫描字段
        </button>
      </div>
      <NoticeView notice={notice} />
    </section>
  )
}

function NoticeView({ notice }: { notice: Notice | null }) {
  if (!notice) {
    return null
  }
  return (
    <div className={notice.isProblem ? 'notice problem' : 'notice'}>
      <p>{notice.text}</p>
      {notice.details && notice.details.length > 0 && (
        <ul>
          {notice.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
      {notice.link && (
        <a href={notice.link.href} target="_blank" rel="noreferrer">
          {notice.link.text}
        </a>
      )}
    </div>
  )
}

function problemNotice(error: unknown): Notice {
  if (error instanceof DeclarationNotConfirmedError) {
    return {
      text: error.message,
      details: error.missing,
      link: { href: adminOrderUrl(error.orderId), text: '在后台打开这个订单' },
      isProblem: true,
    }
  }
  if (error instanceof NotSignedInError) {
    return { text: error.message, link: { href: `${ADMIN_URL}/app`, text: '打开后台' }, isProblem: true }
  }
  return { text: error instanceof Error ? error.message : String(error), isProblem: true }
}
