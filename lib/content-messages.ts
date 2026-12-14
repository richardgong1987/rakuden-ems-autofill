import { browser } from '#imports'
import { EMS_MYPAGE_ORIGIN } from './config'
import type { FieldScan } from './field-scan'
import type { FillReport } from './fill'
import { isLabelPdfUrl, NoLabelPdfError } from './label-pdf'
import type { Shipment } from './shipment'

/** What the side panel asks the My Page tab's content script (entrypoints/ems.content.ts). */
export type ContentRequest = { type: 'scan' } | { type: 'fill'; shipment: Shipment } | { type: 'findLabelPdf' }

/** Errors cannot cross between extension pages, so a failure comes back as its message. */
export type ContentReply<Result> = { ok: true; result: Result } | { ok: false; error: string }

export class NotOnMyPageError extends Error {
  constructor() {
    super('请在当前标签页打开日本邮政的国际邮件 My Page（EMS 填写页面）。')
  }
}

export class ContentScriptMissingError extends Error {
  constructor() {
    super('这个 My Page 标签页是在插件加载之前打开的：刷新页面后重试。')
  }
}

export function scanActiveTab(): Promise<FieldScan> {
  return askActiveTab<FieldScan>({ type: 'scan' })
}

export function fillActiveTab(shipment: Shipment): Promise<FillReport> {
  return askActiveTab<FillReport>({ type: 'fill', shipment })
}

/** The label PDF in the active My Page tab: shown in the print page, or opened as the tab itself. */
export async function labelPdfUrlInActiveTab(): Promise<string> {
  const tab = await activeMyPageTab()
  // No content script runs in a PDF, so a tab showing only the PDF is read from its URL.
  if (isLabelPdfUrl(tab.url)) {
    return tab.url
  }
  const url = await askTab<string | null>(tab.id, { type: 'findLabelPdf' })
  if (!url) {
    throw new NoLabelPdfError()
  }
  return url
}

async function activeMyPageTab(): Promise<{ id: number; url: string }> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  // A tab's URL is visible only on sites the extension may access, so other tabs have none.
  if (tab?.id === undefined || !tab.url?.startsWith(EMS_MYPAGE_ORIGIN)) {
    throw new NotOnMyPageError()
  }
  return { id: tab.id, url: tab.url }
}

async function askActiveTab<Result>(request: ContentRequest): Promise<Result> {
  const tab = await activeMyPageTab()
  return askTab(tab.id, request)
}

async function askTab<Result>(tabId: number, request: ContentRequest): Promise<Result> {
  let reply: ContentReply<Result>
  try {
    reply = await browser.tabs.sendMessage(tabId, request)
  } catch {
    throw new ContentScriptMissingError()
  }
  if (!reply.ok) {
    throw new Error(reply.error)
  }
  return reply.result
}
