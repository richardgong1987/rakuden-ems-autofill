// @vitest-environment happy-dom
import { beforeEach, describe, expect, it } from 'vitest'
import { scanFields } from './field-scan'

beforeEach(() => {
  document.body.innerHTML = `
    <form id="M020000" name="M020000" action="/mypage/M020000.do;jsessionid=SECRETSESSION">
      <input type="hidden" name="csrfToken" value="SECRETTOKEN">
      <table>
        <tr><th>Name <span>*</span></th><td><input type="text" name="bean.name" maxlength="35"></td></tr>
        <tr><td>Country</td><td><select name="bean.country" onchange="submitCommand('country')">
          <option value="CN">CHINA</option><option value="US">U.S.A.</option></select></td></tr>
        <tr><th>Category</th><td><input type="radio" name="bean.kind" value="1"> Gift <input type="radio" name="bean.kind" value="2"> Merchandise</td></tr>
      </table>
    </form>`
  const name = document.getElementsByName('bean.name')[0] as HTMLInputElement
  // As typed, and as Struts writes a submitted value back into the page.
  name.setAttribute('value', 'Taro Yamada')
  name.value = 'Taro Yamada'
})

describe('scanFields', () => {
  it('names the screen from its form', () => {
    expect(scanFields(document).screenId).toBe('M020000')
  })

  it('takes each label from the table row', () => {
    const labels = scanFields(document).fields.map((field) => [field.name, field.label])

    expect(labels).toContainEqual(['bean.name', 'Name *'])
    expect(labels).toContainEqual(['bean.country', 'Country'])
  })

  it('keeps what the field map needs: length limits, options, choices and inline handlers', () => {
    const fields = scanFields(document).fields

    expect(fields.find((field) => field.name === 'bean.name')?.maxLength).toBe(35)
    expect(fields.find((field) => field.name === 'bean.country')).toMatchObject({
      options: [
        { value: 'CN', text: 'CHINA' },
        { value: 'US', text: 'U.S.A.' },
      ],
      onchange: "submitCommand('country')",
    })
    expect(fields.filter((field) => field.name === 'bean.kind').map((field) => field.choice)).toEqual(['1', '2'])
  })

  it('never carries what is typed in the page, the CSRF token or the session', () => {
    const json = JSON.stringify(scanFields(document))

    expect(json).not.toContain('Taro Yamada')
    expect(json).not.toContain('SECRETTOKEN')
    expect(json).not.toContain('SECRETSESSION')
  })
})
