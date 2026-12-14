import { afterEach, describe, expect, it, vi } from 'vitest'
import { NotSignedInError, orderIdFromAdminUrl, uploadEmsLabel } from './admin-api'
import { ADMIN_URL } from './config'

const LABEL = { url: 'https://example.test/label.pdf', fileName: '20261214163940EN549305077JPabc.pdf', trackingNumber: 'EN549305077JP' }

describe('orderIdFromAdminUrl', () => {
  it('reads the order id from an admin order page', () => {
    expect(orderIdFromAdminUrl(`${ADMIN_URL}/app/orders/order_01M88TCAS8KCRC6RMJ7KGDF3M4`)).toBe('order_01M88TCAS8KCRC6RMJ7KGDF3M4')
  })

  it('reads it from a page under the order too', () => {
    expect(orderIdFromAdminUrl(`${ADMIN_URL}/app/orders/order_01ABC/fulfillment?tab=1`)).toBe('order_01ABC')
  })

  it('finds no order on other admin pages', () => {
    expect(orderIdFromAdminUrl(`${ADMIN_URL}/app/orders`)).toBeNull()
    expect(orderIdFromAdminUrl(`${ADMIN_URL}/app/draft-orders/order_01ABC`)).toBeNull()
  })

  it('finds no order on another site, even one whose name starts like the admin', () => {
    expect(orderIdFromAdminUrl(`${ADMIN_URL}.example.com/app/orders/order_01ABC`)).toBeNull()
    expect(orderIdFromAdminUrl(undefined)).toBeNull()
  })
})

describe('uploadEmsLabel', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('posts the PDF and its EMS number to the order, as the signed-in staff member', async () => {
    const fetchMock = vi.fn().mockResolvedValue(Response.json({ ems_label: { id: 'emslbl_1' } }))
    vi.stubGlobal('fetch', fetchMock)

    const label = await uploadEmsLabel('order_01ABC', LABEL, new Blob(['%PDF-1.4'], { type: 'application/pdf' }))

    expect(label.id).toBe('emslbl_1')
    const [url, init] = fetchMock.mock.calls[0]!
    expect(url).toBe(`${ADMIN_URL}/admin/orders/order_01ABC/ems-labels`)
    expect(init).toMatchObject({ method: 'POST', credentials: 'include' })
    const form = init.body as FormData
    expect(form.get('tracking_number')).toBe('EN549305077JP')
    expect((form.get('file') as File).name).toBe(LABEL.fileName)
  })

  it('asks to sign in when the admin session has ended', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response(null, { status: 401 })))

    await expect(uploadEmsLabel('order_01ABC', LABEL, new Blob(['%PDF-1.4']))).rejects.toThrow(NotSignedInError)
  })
})
