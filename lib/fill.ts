import { EMS_SCREENS, screenIdOf, type EmsScreen } from './ems-screens'
import { toFormText } from './form-text'
import type { Shipment } from './shipment'

/** What filling a screen did. Staff check the page before moving on, so problems are reported, not fatal. */
export type FillReport = {
  screenId: string
  filled: number
  problems: string[]
}

export class UnmappedScreenError extends Error {
  constructor(readonly screenId: string | null) {
    super(screenId ? `页面 ${screenId} 还没有字段映射：先点“扫描字段”。` : '这个页面没有可以填写的 EMS 表单。')
  }
}

type FormControl = HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement

export function fillScreen(doc: Document, shipment: Shipment, screens: EmsScreen[] = EMS_SCREENS): FillReport {
  const screenId = screenIdOf(doc)
  const screen = screens.find((candidate) => candidate.id === screenId)
  if (!screen) {
    throw new UnmappedScreenError(screenId)
  }

  const report: FillReport = { screenId: screen.id, filled: 0, problems: [] }
  for (const rule of screen.fields) {
    const value = rule.value(shipment)
    if (value === null) {
      continue
    }
    const problem = fillControl(doc, rule.name, toFormText(String(value)))
    if (problem) {
      report.problems.push(problem)
    } else {
      report.filled += 1
    }
  }
  return report
}

/** Fills one control by name; returns why it could not, or null once filled. */
function fillControl(doc: Document, name: string, value: string): string | null {
  const control = doc.getElementsByName(name)[0]
  if (!isFormControl(control)) {
    return `${name}：页面上没有这个字段`
  }
  if (control.type === 'radio' || control.type === 'checkbox') {
    return `${name}：单选框和复选框还不支持`
  }
  if (control instanceof HTMLSelectElement && ![...control.options].some((option) => option.value === value)) {
    return `${name}：没有“${value}”这个选项`
  }
  setValueLikeTyping(control, value)
  return null
}

function isFormControl(element: HTMLElement | undefined): element is FormControl {
  return element instanceof HTMLInputElement || element instanceof HTMLSelectElement || element instanceof HTMLTextAreaElement
}

// The site checks input in jQuery and inline onchange/onblur handlers. They run on
// these events, not when a script sets the value.
function setValueLikeTyping(control: FormControl, value: string) {
  control.focus()
  control.value = value
  control.dispatchEvent(new Event('input', { bubbles: true }))
  control.dispatchEvent(new Event('change', { bubbles: true }))
  control.blur()
}
