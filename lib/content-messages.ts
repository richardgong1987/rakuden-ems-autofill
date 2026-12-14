import { browser } from '#imports'
import { EMS_MYPAGE_ORIGIN } from './config'
import type { FieldScan } from './field-scan'
import type { FillReport } from './fill'
import type { Shipment } from './shipment'

/** What the side panel asks the My Page tab's content script (entrypoints/ems.content.ts). */
export type ContentRequest = { type: 'scan' } | { type: 'fill'; shipment: Shipment }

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

async function askActiveTab<Result>(request: ContentRequest): Promise<Result> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  // A tab's URL is visible only on sites the extension may access, so other tabs have none.
  if (tab?.id === undefined || !tab.url?.startsWith(EMS_MYPAGE_ORIGIN)) {
    throw new NotOnMyPageError()
  }
  let reply: ContentReply<Result>
  try {
    reply = await browser.tabs.sendMessage(tab.id, request)
  } catch {
    throw new ContentScriptMissingError()
  }
  if (!reply.ok) {
    throw new Error(reply.error)
  }
  return reply.result
}
