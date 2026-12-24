import { useState } from 'react'
import { adminOrderUrl, uploadEmsLabel } from '@/lib/admin-api'
import { labelPdfUrlInActiveTab } from '@/lib/content-messages'
import { describeLabelPdf, downloadLabelPdf, type LabelPdf } from '@/lib/label-pdf'
import type { Shipment } from '@/lib/shipment'
import { type Notice, NoticeView, problemNotice } from './notice'

type FoundLabel = { label: LabelPdf; pdf: Blob }

/**
 * Keeps the label Japan Post printed with the order, for audit (my-medusa-store/docs/ems-labels.md).
 * Read first, then upload: a label can be kept for one order only, so staff check the pair first.
 */
export function LabelUpload({ shipment, onUploaded }: { shipment: Shipment; onUploaded: (orderId: string) => Promise<void> }) {
  const [found, setFound] = useState<FoundLabel | null>(null)
  const [notice, setNotice] = useState<Notice | null>(null)
  const [isBusy, setIsBusy] = useState(false)
  const { order_id: orderId, order_number: orderNumber, recipient } = shipment.content

  async function run(step: () => Promise<void>) {
    setNotice(null)
    setIsBusy(true)
    try {
      await step()
    } catch (error) {
      setNotice(problemNotice(error))
    } finally {
      setIsBusy(false)
    }
  }

  const read = () =>
    run(async () => {
      setFound(null)
      const label = describeLabelPdf(await labelPdfUrlInActiveTab())
      setFound({ label, pdf: await downloadLabelPdf(label) })
    })

  const upload = ({ label, pdf }: FoundLabel) =>
    run(async () => {
      await uploadEmsLabel(orderId, label, pdf)
      setFound(null)
      setNotice({
        text: `面单 ${label.trackingNumber} 已存到订单 #${orderNumber} 的后台记录。`,
        link: { href: adminOrderUrl(orderId), text: '在后台查看' },
        isProblem: false,
      })
      await onUploaded(orderId)
    })

  return (
    <section>
      <h2>面单</h2>
      <p>在 My Page 打印面单后，停在显示面单的页面，先读取，核对单号和订单，再上传。</p>
      <div className="actions">
        <button type="button" disabled={isBusy} onClick={read}>
          读取此页面单
        </button>
      </div>
      {found && (
        <div className="notice">
          <p>
            面单 {found.label.trackingNumber}（{Math.ceil(found.pdf.size / 1024)} KB）→ 订单 #{orderNumber} · {recipient.name}
            。一份面单只能存到一个订单，上传后不能撤回。
          </p>
          <button type="button" disabled={isBusy} onClick={() => upload(found)}>
            上传到后台
          </button>
        </div>
      )}
      <NoticeView notice={notice} />
    </section>
  )
}
