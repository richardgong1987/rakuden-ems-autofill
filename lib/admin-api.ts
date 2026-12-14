import { ADMIN_URL } from './config'
import type { DeclarationResponse, QueuedOrder } from './declaration'

export class NotSignedInError extends Error {
  constructor() {
    super(`请先在这个浏览器里登录后台（${ADMIN_URL}/app），再重试。`)
  }
}

export class AdminApiError extends Error {}

export async function fetchShippingQueue(): Promise<QueuedOrder[]> {
  const body = await getFromAdmin<{ orders: QueuedOrder[] }>('/admin/shipping-queue')
  return body.orders
}

export function fetchDeclaration(orderId: string): Promise<DeclarationResponse> {
  return getFromAdmin(`/admin/orders/${encodeURIComponent(orderId)}/declaration`)
}

export function adminOrderUrl(orderId: string): string {
  return `${ADMIN_URL}/app/orders/${encodeURIComponent(orderId)}`
}

// Sent with the admin's own session cookie, so the extension keeps no key and the
// admin sees each request as the staff member who is signed in.
async function getFromAdmin<T>(path: string): Promise<T> {
  let response: Response
  try {
    response = await fetch(`${ADMIN_URL}${path}`, { credentials: 'include' })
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
