import { describe, expect, it } from 'vitest'
import { orderIdFromAdminUrl } from './admin-api'
import { ADMIN_URL } from './config'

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
