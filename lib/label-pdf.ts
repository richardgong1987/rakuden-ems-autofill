import { EMS_MYPAGE_ORIGIN } from './config'

/**
 * A label PDF My Page made. My Page shows it in a frame of the print page, from
 * /mypage/DOWNLOAD?pdf=<print time><EMS number><random>.pdf, which can be fetched again
 * while the My Page session lasts (my-medusa-store/docs/ems-labels.md).
 */
export type LabelPdf = {
  url: string
  fileName: string
  trackingNumber: string
}

export class NoLabelPdfError extends Error {
  constructor() {
    super('当前页面没有面单 PDF：在 My Page 打印面单后，停在显示 PDF 的页面再点。')
  }
}

export class UnknownLabelPdfError extends Error {
  constructor(fileName: string) {
    super(`认不出这个 PDF 的 EMS 单号（${fileName}）：请确认它是日本邮政打印的面单。`)
  }
}

export class LabelPdfUnavailableError extends Error {
  constructor() {
    super('My Page 没有给出 PDF，可能已经退出登录：刷新 My Page，重新打开面单后再试。')
  }
}

const LABEL_PDF_PATH = '/mypage/DOWNLOAD'

// yyyyMMddHHmmss, then the EMS number (UPU S10, such as EN549305077JP), then random characters.
const LABEL_FILE_NAME = /^\d{14}([A-Z]{2}\d{9}[A-Z]{2})[0-9A-Za-z]*\.pdf$/

export function isLabelPdfUrl(url: string | undefined): url is string {
  if (!url?.startsWith(`${EMS_MYPAGE_ORIGIN}/`)) {
    return false
  }
  const { pathname, searchParams } = new URL(url)
  return pathname === LABEL_PDF_PATH && searchParams.has('pdf')
}

/** The label PDF shown in a My Page print page's frame, or null when the page shows none. */
export function labelPdfUrlOf(doc: Document): string | null {
  const frame = doc.querySelector<HTMLIFrameElement>(`iframe[src*="DOWNLOAD?pdf="]`)
  return frame ? new URL(frame.getAttribute('src')!, doc.baseURI).href : null
}

export function describeLabelPdf(url: string): LabelPdf {
  const fileName = new URL(url).searchParams.get('pdf') ?? ''
  const trackingNumber = LABEL_FILE_NAME.exec(fileName)?.[1]
  if (!trackingNumber) {
    throw new UnknownLabelPdfError(fileName)
  }
  return { url, fileName, trackingNumber }
}

/** Fetched with the staff member's My Page session; checked to really be a PDF. */
export async function downloadLabelPdf(label: LabelPdf): Promise<Blob> {
  let response: Response
  try {
    response = await fetch(label.url, { credentials: 'include' })
  } catch {
    throw new LabelPdfUnavailableError()
  }
  const pdf = await response.blob()
  const start = new Uint8Array(await pdf.slice(0, 5).arrayBuffer())
  if (!response.ok || String.fromCharCode(...start) !== '%PDF-') {
    throw new LabelPdfUnavailableError()
  }
  return new Blob([pdf], { type: 'application/pdf' })
}
