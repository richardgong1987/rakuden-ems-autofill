import { describe, expect, it } from 'vitest'
import { isNewerVersion } from './updates'

describe('isNewerVersion', () => {
  it('compares builds by number, not as text', () => {
    expect(isNewerVersion('0.0.10', '0.0.9')).toBe(true)
    expect(isNewerVersion('0.0.9', '0.0.10')).toBe(false)
  })

  it('finds nothing newer than the build installed', () => {
    expect(isNewerVersion('0.0.12', '0.0.12')).toBe(false)
  })

  it('reads a missing part as zero', () => {
    expect(isNewerVersion('0.1', '0.0.12')).toBe(true)
    expect(isNewerVersion('0.0', '0.0.0')).toBe(false)
  })
})
