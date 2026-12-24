import { browser } from '#imports'
import { ADMIN_URL } from './config'
import type { DeclarationResponse, EmsLabel, OrderListDetails, QueuedOrder } from './declaration'
import type { LabelPdf } from './label-pdf'

export class NotSignedInError extends Error {
  constructor() {
    super(`请先在这个浏览器里登录后台（${ADMIN_URL}/app），再重试。`)
  }
}

export class NotOnAdminOrderError extends Error {
  constructor() {
    super(`请在当前标签页打开后台的订单详情页（${ADMIN_URL}/app/orders/…），再点这个按钮。`)
  }
}

export class NoTickedOrdersError extends Error {
  constructor() {
    super(`请在当前标签页打开后台的订单列表（${ADMIN_URL}/app/orders），勾选订单，再点这个按钮。`)
  }
}

export class AdminApiError extends Error {}

/** The order open in the active tab, so staff can start from the admin's order page. */
export async function orderIdInActiveTab(): Promise<string> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  const orderId = orderIdFromAdminUrl(tab?.url)
  if (!orderId) {
    throw new NotOnAdminOrderError()
  }
  return orderId
}

/** The order id in an admin order page's URL, such as …/app/orders/order_01…; null for any other page. */
export function orderIdFromAdminUrl(url: string | undefined): string | null {
  if (!url?.startsWith(`${ADMIN_URL}/`)) {
    return null
  }
  return new URL(url).pathname.match(/^\/app\/orders\/(order_[0-9A-Za-z]+)(?:\/|$)/)?.[1] ?? null
}

/** The orders ticked in the admin's order list, open in the active tab. */
export async function tickedOrderIdsInActiveTab(): Promise<string[]> {
  const [tab] = await browser.tabs.query({ active: true, currentWindow: true })
  const orderIds = tickedOrderIdsFromAdminUrl(tab?.url)
  if (!orderIds.length) {
    throw new NoTickedOrdersError()
  }
  return orderIds
}

/** The list keeps its ticks in its address: …/app/orders?selected=order_01…,order_02…. */
export function tickedOrderIdsFromAdminUrl(url: string | undefined): string[] {
  if (!url?.startsWith(`${ADMIN_URL}/`)) {
    return []
  }
  const { pathname, searchParams } = new URL(url)
  if (!/^\/app\/orders\/?$/.test(pathname)) {
    return []
  }
  return (searchParams.get('selected') ?? '').split(',').filter((id) => /^order_[0-9A-Za-z]+$/.test(id))
}

export async function fetchShippingQueue(): Promise<QueuedOrder[]> {
  const body = await requestAdmin<{ orders: QueuedOrder[] }>('/admin/shipping-queue')
  return body.orders
}

/** Which of these orders already have a label kept in the admin. */
export async function fetchLabelledOrderIds(orderIds: string[]): Promise<Set<string>> {
  const body = await requestAdmin<{ orders: OrderListDetails[] }>(`/admin/order-list-details?order_ids=${orderIds.map(encodeURIComponent).join(',')}`)
  return new Set(body.orders.filter((order) => order.ems_label_numbers.length > 0).map((order) => order.order_id))
}

export function fetchDeclaration(orderId: string): Promise<DeclarationResponse> {
  return requestAdmin(`/admin/orders/${encodeURIComponent(orderId)}/declaration`)
}

/** Keeps the label PDF with the order, for audit. Sending the same PDF again changes nothing. */
export async function uploadEmsLabel(orderId: string, label: LabelPdf, pdf: Blob): Promise<EmsLabel> {
  const form = new FormData()
  form.append('tracking_number', label.trackingNumber)
  form.append('file', pdf, label.fileName)
  const body = await requestAdmin<{ ems_label: EmsLabel }>(`/admin/orders/${encodeURIComponent(orderId)}/ems-labels`, {
    method: 'POST',
    body: form,
  })
  return body.ems_label
}

export function adminOrderUrl(orderId: string): string {
  return `${ADMIN_URL}/app/orders/${encodeURIComponent(orderId)}`
}

// Sent with the admin's own session cookie, so the extension keeps no key and the
// admin sees each request as the staff member who is signed in.
async function requestAdmin<T>(path: string, init: RequestInit = {}): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${ADMIN_URL}${path}`, { ...init, credentials: 'include' })
  } catch {
    throw new AdminApiError(`连不上后台（${ADMIN_URL}）：检查网络后重试。`)
  }
  if (response.status === 401) {
    throw new NotSignedInError()
  }
  if (!response.ok) {
    const { message } = (await response.json().catch(() => ({}))) as { message?: string }
    throw new AdminApiError(`后台返回 ${response.status}${message ? `：${message}` : ''}`)
  }
  return (await response.json()) as T
}
