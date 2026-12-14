import type { Shipment } from './shipment'

/** One control on a My Page screen and the shipment value it takes. */
export type FieldRule = {
  /** The control's `name`, which the site's Struts forms keep stable, e.g. `loginBean.id`. */
  name: string
  /** Null leaves the control as it is. */
  value: (shipment: Shipment) => string | number | null
}

export type EmsScreen = {
  /** The screen id My Page puts on its form, e.g. M010000 for the login. */
  id: string
  title: string
  fields: FieldRule[]
}

// Each screen is added from a field scan of the real page (side panel → 扫描字段),
// one rule per control the extension should fill.
export const EMS_SCREENS: EmsScreen[] = []

// The URL keeps the id of the form last submitted, not of the screen shown, so the
// form is what identifies the screen. Seen on the login (M010000); the scans of the
// other screens confirm it.
export function screenIdOf(doc: Document): string | null {
  return doc.querySelector<HTMLFormElement>('form[id^="M"]')?.id ?? null
}
