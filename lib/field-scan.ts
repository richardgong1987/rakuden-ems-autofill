import { screenIdOf } from './ems-screens'

/**
 * A form control as the field map needs to know it. Never what is typed in it:
 * My Page holds customers' addresses, and a scan is pasted elsewhere.
 */
export type ScannedField = {
  tag: string
  type: string
  name: string
  id: string
  label: string
  maxLength: number | null
  /** A select's choices, such as the country list. */
  options?: { value: string; text: string }[]
  /** The fixed value a radio or checkbox stands for. */
  choice?: string
  /** Inline handlers matter: some submit the form the moment they run. */
  onchange: string | null
}

export type FieldScan = {
  page: string
  title: string
  screenId: string | null
  forms: { id: string; name: string; action: string }[]
  frameCount: number
  fields: ScannedField[]
}

type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

export function scanFields(doc: Document): FieldScan {
  return {
    page: withoutSession(`${doc.location.origin}${doc.location.pathname}`),
    title: doc.title,
    screenId: screenIdOf(doc),
    forms: [...doc.forms].map((form) => ({
      id: form.id,
      name: form.getAttribute('name') ?? '',
      action: withoutSession(form.getAttribute('action') ?? ''),
    })),
    frameCount: doc.querySelectorAll('frame, iframe').length,
    fields: [...doc.querySelectorAll<FormControl>('input, select, textarea')].map(scanControl),
  }
}

function scanControl(control: FormControl): ScannedField {
  const maxLength = control.getAttribute('maxlength')
  const isChoice = control.type === 'radio' || control.type === 'checkbox'
  return {
    tag: control.tagName.toLowerCase(),
    type: control.type,
    name: control.getAttribute('name') ?? '',
    id: control.id,
    label: control.type === 'hidden' ? '' : labelOf(control),
    maxLength: maxLength === null ? null : Number(maxLength),
    ...(control instanceof HTMLSelectElement && {
      options: [...control.options].map((option) => ({ value: option.value, text: option.text.trim() })),
    }),
    ...(isChoice && { choice: control.getAttribute('value') ?? 'on' }),
    onchange: control.getAttribute('onchange'),
  }
}

// A <label> where the site has one; otherwise the row's first cell without a
// control, as table-laid-out forms put their labels.
function labelOf(control: FormControl): string {
  const row = control.closest('tr')
  const labelCell = row && [...row.cells].find((cell) => !cell.querySelector('input, select, textarea'))
  const text = control.labels?.[0]?.textContent ?? labelCell?.textContent ?? ''
  return text.replace(/\s+/g, ' ').trim().slice(0, 100)
}

// Java servers can put the session in the path (";jsessionid=…"); a scan must not carry it.
function withoutSession(url: string): string {
  return url.replace(/;jsessionid=[^?#]*/i, '')
}
