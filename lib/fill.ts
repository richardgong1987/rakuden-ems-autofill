import { EMS_SCREENS, screenIdOf, type EmsScreen } from './ems-screens'
import { toFormText } from './form-text'
import type { Shipment } from './shipment'

/** What filling a screen did. Staff check the page before moving on, so problems are reported, not fatal. */
export type FillReport = {
  screenId: string
  title: string
  filled: number
  problems: string[]
  next: string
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

  const report: FillReport = {
    screenId: screen.id,
    title: screen.title,
    filled: 0,
    problems: clickButtons(doc, screen.clicks ?? []),
    next: screen.next,
  }
  for (const [name, value] of Object.entries(screen.values(shipment, doc))) {
    if (value === null) {
      continue
    }
    const problem = fillControl(doc, name, toFormText(String(value)))
    if (problem) {
      report.problems.push(problem)
    } else {
      report.filled += 1
    }
  }
  return report
}

/** Clicks each button by id; returns the ones the page does not have. */
function clickButtons(doc: Document, buttonIds: string[]): string[] {
  return buttonIds.flatMap((buttonId) => {
    const button = doc.getElementById(buttonId)
    button?.click()
    return button ? [] : [`${buttonId}：页面上没有这个按钮`]
  })
}

/** Fills one control by name; returns why it could not, or null once filled. */
function fillControl(doc: Document, name: string, value: string): string | null {
  const controls = [...doc.getElementsByName(name)].filter(isFormControl)
  const [control] = controls
  if (!control) {
    return `${name}：页面上没有这个字段`
  }
  if (control.type === 'radio') {
    return chooseRadio(controls, name, value)
  }
  if (control.type === 'checkbox') {
    return `${name}：复选框留给你自己勾选`
  }
  if (control instanceof HTMLSelectElement && ![...control.options].some((option) => option.value === value)) {
    return `${name}：没有“${value}”这个选项`
  }
  // A script can set more than the page allows; the server would then reject the form.
  const maxLength = control instanceof HTMLSelectElement ? -1 : control.maxLength
  if (maxLength > 0 && value.length > maxLength) {
    setValueLikeTyping(control, value.slice(0, maxLength))
    return `${name}：超过 ${maxLength} 个字符，已截断，请检查`
  }
  setValueLikeTyping(control, value)
  return null
}

function chooseRadio(group: FormControl[], name: string, value: string): string | null {
  const choice = group.find((radio) => radio.value === value)
  if (!choice) {
    return `${name}：没有“${value}”这个选项`
  }
  // Clicking checks it and runs the page's own handlers, as choosing it by hand does.
  choice.click()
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
