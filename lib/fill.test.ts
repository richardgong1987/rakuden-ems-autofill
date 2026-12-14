// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { recipient, shipment } from '@/test/fixtures'
import type { EmsScreen } from './ems-screens'
import { fillScreen, UnmappedScreenError } from './fill'

const screen: EmsScreen = {
  id: 'M999999',
  title: 'Recipient',
  values: ({ content }) => ({
    'bean.name': content.recipient.name,
    'bean.zip': content.recipient.postal_code,
    'bean.country': content.recipient.country_code,
    'bean.company': content.recipient.company,
  }),
  next: 'Check, then go on.',
}

function control<T extends HTMLElement>(name: string): T {
  return document.getElementsByName(name)[0] as T
}

beforeEach(() => {
  document.body.innerHTML = `
    <form id="M999999" action="/mypage/M999999.do">
      <input name="bean.name" maxlength="20">
      <input name="bean.zip">
      <select name="bean.country"><option value="">--</option><option value="CN">CHINA</option></select>
      <input name="bean.company" value="kept">
      <input type="radio" name="bean.terms" value="false"><input type="radio" name="bean.terms" value="true" checked>
      <input type="hidden" name="bean.type" value="0">
      <button type="button" id="TYPE_GOODS"></button>
    </form>`
})

describe('fillScreen', () => {
  it('fills each mapped field and fires the events the site validates on', () => {
    const changed: string[] = []
    document.addEventListener('change', (event) => changed.push((event.target as HTMLInputElement).name))

    const report = fillScreen(document, shipment(), [screen])

    expect(control<HTMLInputElement>('bean.name').value).toBe('Wang Fang')
    expect(control<HTMLSelectElement>('bean.country').value).toBe('CN')
    expect(changed).toEqual(['bean.name', 'bean.zip', 'bean.country'])
    expect(report).toEqual({ screenId: 'M999999', title: 'Recipient', filled: 3, problems: [], next: 'Check, then go on.' })
  })

  it('fills full-width digits half-width', () => {
    fillScreen(document, shipment({ recipient: recipient({ postal_code: '２００１２０' }) }), [screen])

    expect(control<HTMLInputElement>('bean.zip').value).toBe('200120')
  })

  it('leaves a field alone when the order has no value for it', () => {
    fillScreen(document, shipment({ recipient: recipient({ company: null }) }), [screen])

    expect(control<HTMLInputElement>('bean.company').value).toBe('kept')
  })

  it('reports a country the select does not offer instead of choosing another', () => {
    const report = fillScreen(document, shipment({ recipient: recipient({ country_code: 'TW' }) }), [screen])

    expect(control<HTMLSelectElement>('bean.country').value).toBe('')
    expect(report.problems).toEqual(['bean.country：没有“TW”这个选项'])
  })

  it('cuts a value to the length the page allows and says so', () => {
    const report = fillScreen(document, shipment({ recipient: recipient({ name: 'Wang Fang of Pudong District' }) }), [screen])

    expect(control<HTMLInputElement>('bean.name').value).toBe('Wang Fang of Pudong ')
    expect(report.problems).toEqual(['bean.name：超过 20 个字符，已截断，请检查'])
  })

  it('chooses the radio button with the mapped value', () => {
    const termsScreen: EmsScreen = { ...screen, values: () => ({ 'bean.terms': 'false' }) }

    fillScreen(document, shipment(), [termsScreen])

    const radios = [...document.getElementsByName('bean.terms')] as HTMLInputElement[]
    expect(radios.map((radio) => radio.checked)).toEqual([true, false])
  })

  it('clicks the buttons a screen chooses with before filling it', () => {
    const goods: EmsScreen = { ...screen, clicks: ['TYPE_GOODS', 'TYPE_GONE'], values: () => ({}) }
    document.getElementById('TYPE_GOODS')?.addEventListener('click', () => {
      control<HTMLInputElement>('bean.type').value = '1'
    })

    const report = fillScreen(document, shipment(), [goods])

    expect(control<HTMLInputElement>('bean.type').value).toBe('1')
    expect(report.problems).toEqual(['TYPE_GONE：页面上没有这个按钮'])
  })

  it('reports a mapped field the page does not have', () => {
    control('bean.zip').remove()

    const report = fillScreen(document, shipment(), [screen])

    expect(report.problems).toEqual(['bean.zip：页面上没有这个字段'])
    expect(report.filled).toBe(2)
  })

  it('refuses a screen that has no field map yet', () => {
    expect(() => fillScreen(document, shipment(), [])).toThrow(UnmappedScreenError)
    expect(() => fillScreen(document, shipment(), [])).toThrow('M999999')
  })
})
