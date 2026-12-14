import { defineConfig } from 'vitest/config'
import { WxtVitest } from 'wxt/testing/vitest-plugin'

// WxtVitest resolves `#imports`, the `@/` alias and a fake `browser` the way the build does.
export default defineConfig({
  plugins: [WxtVitest()],
})
