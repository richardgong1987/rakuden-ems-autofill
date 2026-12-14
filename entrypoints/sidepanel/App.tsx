import { useEffect, useState } from 'react'
import { storage } from '#imports'
import { adminOrderUrl, fetchDeclaration, fetchShippingQueue, NotSignedInError, orderIdInActiveTab } from '@/lib/admin-api'
import { ADMIN_URL, LATEST_DOWNLOAD_URL } from '@/lib/config'
import { fillActiveTab, scanActiveTab } from '@/lib/content-messages'
import type { QueuedOrder } from '@/lib/declaration'
import { nonLatinFields, toShipment, type Shipment } from '@/lib/shipment'
import { installedVersion, newerVersionAvailable } from '@/lib/updates'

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
      <h1>
        EMS 自动填写 <small>v{installedVersion()}</small>
      </h1>
      <UpdateNotice />
      <OrderPicker chosenOrderId={shipment?.content.order_id ?? null} onChosen={choose} />
      {shipment && <ShipmentSummary shipment={shipment} />}
      <PageActions shipment={shipment} />
    </main>
  )
}

function UpdateNotice() {
  const [latest, setLatest] = useState<string | null>(null)

  useEffect(() => {
    // Only a hint: without it the panel still works, so a failed check stays in the console.
    newerVersionAvailable().then(setLatest).catch(console.warn)
  }, [])

  if (!latest) {
    return null
  }
  return (
    <NoticeView
      notice={{
        text: `有新版本 v${latest}：下载后解压到原来的文件夹，覆盖旧文件，再到 chrome://extensions 点这个插件的刷新按钮。`,
        link: { href: LATEST_DOWNLOAD_URL, text: '下载新版' },
        isProblem: true,
      }}
    />
  )
}

type OrderPickerProps = {
  chosenOrderId: string | null
  onChosen: (shipment: Shipment) => Promise<void>
}

function OrderPicker({ chosenOrderId, onChosen }: OrderPickerProps) {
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

  // From the queue or from the open order page, the order is loaded the same way.
  async function choose(findOrderId: () => string | Promise<string>) {
    setNotice(null)
    try {
      await onChosen(toShipment(await fetchDeclaration(await findOrderId())))
    } catch (error) {
      setNotice(problemNotice(error))
    }
  }

  useEffect(() => {
    void load()
  }, [])

  return (
    <section>
      <h2>订单</h2>
      <div className="actions">
        <button type="button" onClick={() => choose(orderIdInActiveTab)}>
          载入当前订单页
        </button>
      </div>
      <h2>
        待发货 <button type="button" onClick={load}>刷新</button>
      </h2>
      {orders?.length === 0 && <p>没有待发货的订单。</p>}
      <ul className="orders">
        {orders?.map((order) => (
          <li key={order.id}>
            <button type="button" className={order.id === chosenOrderId ? 'chosen' : ''} onClick={() => choose(() => order.id)}>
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
  const adminLink = { href: adminOrderUrl(content.order_id), text: '在后台打开这个订单' }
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
      <p>毛重 {grossWeightG === null ? '未称重' : `${(grossWeightG / 1000).toFixed(3)} kg`}</p>
      {!shipment.isConfirmed && (
        <NoticeView
          notice={{
            text: '报关资料还没有确认，按草稿填写：毛重留空，下面这些还缺，请在 My Page 上补上或先在后台补全：',
            details: shipment.missing,
            link: adminLink,
            isProblem: true,
          }}
        />
      )}
      {nonLatin.length > 0 && (
        <NoticeView
          notice={{
            // The declaration is a snapshot, so a corrected address needs it confirmed again.
            text: '这些字段不是拉丁字母，日本邮政不接受。请在后台改好地址，并重新确认报关资料：',
            details: nonLatin,
            link: adminLink,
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
        text: `${report.title}（${report.screenId}）：已填写 ${report.filled} 项。${report.next}`,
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
  if (error instanceof NotSignedInError) {
    return { text: error.message, link: { href: `${ADMIN_URL}/app`, text: '打开后台' }, isProblem: true }
  }
  return { text: error instanceof Error ? error.message : String(error), isProblem: true }
}
