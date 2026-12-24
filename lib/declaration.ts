// The shapes the store's admin API returns. Copied from the store backend
// (my-medusa-store/apps/backend/src/lib/declaration/types.ts and
// src/lib/shipping-queue/types.ts, src/lib/order-list/types.ts, src/api/admin/orders/[id]/ems-labels/route.ts): change them together.

export type DeclarationParty = {
  name: string
  company: string | null
  address_lines: string[]
  city: string | null
  province: string | null
  postal_code: string | null
  country_code: string
  phone: string | null
}

export type DeclaredItem = {
  /** In English, as customs read it: the product's customs description. */
  description: string
  hs_code: string | null
  origin_country: string | null
  quantity: number
  unit_value: number
  total_value: number
  /** Per line; null when the product has no weight set. */
  net_weight_g: number | null
  sticks: number | null
}

export type DeclarationContent = {
  order_id: string
  order_number: number
  /** When the order was placed, ISO. */
  date: string
  currency: 'JPY'
  sender: DeclarationParty
  recipient: DeclarationParty
  items: DeclaredItem[]
  /** The goods, which customs value; shipping and fees are shown apart. */
  total_value: number
  shipping_fee: number
  net_weight_g: number | null
}

/** GET /admin/orders/:id/declaration: the confirmed declaration, or the draft and what it lacks. */
export type DeclarationResponse =
  | {
      declaration: {
        id: string
        content: DeclarationContent
        gross_weight_g: number
        confirmed_by: string
        confirmed_at: string
      }
      draft: null
    }
  | {
      declaration: null
      draft: { content: DeclarationContent; missing: string[] }
    }

/** An order waiting to ship, from GET /admin/shipping-queue (待发货清单). */
export type QueuedOrder = {
  id: string
  order_number: number
  placed_at: string
  recipient: string
  destination: string
  items: { sku: string | null; title: string; quantity: number }[]
  sticks: number | null
  net_weight_g: number | null
  is_declaration_confirmed: boolean
}

/** From GET /admin/order-list-details; only what the extension reads. */
export type OrderListDetails = {
  order_id: string
  /** The EMS numbers of the labels kept for the order; empty until one is uploaded. */
  ems_label_numbers: string[]
}

/** A label PDF the backend keeps for an order, from POST /admin/orders/:id/ems-labels. */
export type EmsLabel = {
  id: string
  order_id: string
  tracking_number: string
  file_name: string
  size_bytes: number
  sha256: string
  uploaded_by: string
  created_at: string
}
