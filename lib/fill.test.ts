// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { recipient, shipment } from '@/test/fixtures'
import type { EmsScreen } from './ems-screens'
import { fillScreen, UnmappedScreenError } from './fill'

const screen: EmsScreen = {
  id: 'M999999',
  title: 'Recipient',
  fields: [
    { name: 'bean.name', value: ({ content }) => content.recipient.name },
    { name: 'bean.zip', value: ({ content }) => content.recipient.postal_code },
    { name: 'bean.country', value: ({ content }) => content.recipient.country_code },
    { name: 'bean.company', value: ({ content }) => content.recipient.company },
  ],
}

function control<T extends HTMLElement>(name: string): T {
  return document.getElementsByName(name)[0] as T
}

beforeEach(() => {
  document.body.innerHTML = `
    <form id="M999999" action="/mypage/M999999.do">
      <input name="bean.name">
      <input name="bean.zip">
      <select name="bean.country"><option value="">--</option><option value="CN">CHINA</option></select>
      <input name="bean.company" value="kept">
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
    expect(report).toEqual({ screenId: 'M999999', filled: 3, problems: [] })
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
