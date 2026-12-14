import type { DeclarationParty, DeclaredItem } from './declaration'
import type { Shipment } from './shipment'

/** Values for a screen's controls, keyed by `name` and filled in this order. Null leaves a control as it is. */
export type ScreenValues = Record<string, string | number | null>

export type EmsScreen = {
  /** The screen id My Page puts on its form, e.g. M060505 for the recipient. */
  id: string
  title: string
  /** Ids of buttons to click before filling, for choices the page makes with buttons instead of controls. */
  clicks?: string[]
  values: (shipment: Shipment, doc: Document) => ScreenValues
  /** What staff do once the screen is filled, shown in the side panel. */
  next: string
}

// Japan Post's label wizard (国際郵便マイページ → 送り状作成), screen by screen, as scanned
// from the real pages. Staff move between screens themselves; the hints name the buttons as
// My Page's Japanese interface shows them.
export const EMS_SCREENS: EmsScreen[] = [
  {
    id: 'M060000',
    title: '① 选择寄件人',
    values: () => ({}),
    next: '从地址簿选仓库地址后点「次へ」；或点「ご依頼主の入力」，到下一页再点“填写此页”。',
  },
  {
    id: 'M060105',
    title: '① 寄件人',
    values: ({ content: { sender } }) => ({
      'addrFromBean.nam': sender.name,
      ...addressValues('addrFromBean', sender),
      // A select of prefectures by English name, e.g. Tokyo.
      'addrFromBean.pref': sender.province,
      'addrFromBean.tel': sender.phone,
    }),
    next: '寄件人只能用拉丁字母。检查无误后点「次へ」。',
  },
  {
    id: 'M060400',
    title: '② 选择收件人',
    values: () => ({}),
    next: '点「お届け先の入力」，到下一页再点“填写此页”。',
  },
  {
    id: 'M060505',
    title: '② 收件人',
    values: ({ content: { recipient } }) => ({
      // First: choosing the country sets up the other fields for it.
      'addrToBean.couCode': recipient.country_code,
      'addrToBean.nam': [recipient.name, recipient.company].filter(Boolean).join(', '),
      ...addressValues('addrToBean', recipient),
      'addrToBean.pref': recipient.province,
      'addrToBean.tel': recipient.phone,
    }),
    next: '检查无误后点「次へ」。',
  },
  {
    id: 'M060800',
    title: '③ 内容品',
    clicks: ['ID_SENDTYPE_BTN_PKG'],
    values: (shipment, doc) => {
      const item = shipment.content.items[addedItemCount(doc)]
      return {
        ...(item && itemValues(item)),
        'shippingBean.pkgType': E_COMMERCE_GOODS,
        'shippingBean.pkgTotalPrice.value': shipment.content.total_value,
      }
    },
    // Adding an item reloads the page, so items go in one at a time; the dangerous-goods
    // statement is the sender's own and is left to staff.
    next: '已选 EMS(物品)，填好下一件内容品：点这一行右边的「確定」加入，再点“填写此页”填下一件。全部加入后，自己勾选危险品确认，再点「次へ」。',
  },
  {
    id: 'M060900',
    title: '④ 发送信息',
    values: ({ content, grossWeightG }) => ({
      'shippingBean.totalWeight.value': grossWeightG,
      // Goods sold to the customer: "at cost", not a gift.
      'shippingBean.noCm': 'false',
      // The customs invoice is the order, as on the store's CN23.
      'shippingBean.invoiceNum': content.order_number,
      'shippingBean.senderCstRfrNum': content.order_number,
    }),
    next: '检查毛重和发货日期后点「次へ」。',
  },
  {
    id: 'M061000',
    title: '⑤ 确认',
    values: () => ({}),
    next: '核对全部内容后，由你点「送り状を登録する」登记并打印标签。插件不会替你登记。',
  },
]

const E_COMMERCE_GOODS = '2'

// My Page splits an address as: 1 room or building, 2 street, 3 city. The store keeps
// address_1 for the street and address_2 for the room, as checkout asks for them.
function addressValues(bean: string, party: DeclarationParty): ScreenValues {
  return {
    [`${bean}.add1`]: party.address_lines[1] ?? null,
    [`${bean}.add2`]: party.address_lines[0] ?? null,
    [`${bean}.add3`]: party.city,
    [`${bean}.postal`]: party.postal_code,
  }
}

function itemValues(item: DeclaredItem): ScreenValues {
  return {
    'itemBean.pkg': item.description,
    'itemBean.cost.value': item.unit_value,
    'itemBean.curUnit': 'JPY',
    'itemBean.weight.value': item.net_weight_g === null ? null : Math.round(item.net_weight_g / item.quantity),
    'itemBean.num.value': item.quantity,
    'itemBean.couCd': item.origin_country,
    'itemBean.hsCode': item.hs_code,
  }
}

// Each item already added shows as a row with its own quantity box.
function addedItemCount(doc: Document): number {
  return doc.getElementsByName('itemCount').length
}

// The URL keeps the id of the form last submitted, not of the screen shown, so the
// form is what identifies the screen.
export function screenIdOf(doc: Document): string | null {
  return doc.querySelector<HTMLFormElement>('form[id^="M"]')?.id ?? null
}
