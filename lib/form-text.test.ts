import { describe, expect, it } from 'vitest'
import { isLatin, toFormText } from './form-text'

describe('toFormText', () => {
  it('makes full-width letters, digits and spaces half-width', () => {
    expect(toFormText('Ｒｏｏｍ　１２０１')).toBe('Room 1201')
  })

  it('collapses runs of whitespace and trims', () => {
    expect(toFormText('  88   Century\nAvenue ')).toBe('88 Century Avenue')
  })
})

describe('isLatin', () => {
  it('rejects Chinese and Japanese text', () => {
    expect(isLatin('上海市')).toBe(false)
    expect(isLatin('とうきょう')).toBe(false)
  })
})
