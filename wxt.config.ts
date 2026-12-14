import { defineConfig } from 'wxt'
import { ADMIN_URL, EMS_MYPAGE_MATCH } from './lib/config'

// See https://wxt.dev/api/reference/wxt/interfaces/inlineconfig.html
export default defineConfig({
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'EMS 自动填写',
    description: "Fills Japan Post's EMS form (International Mail My Page) from the store's confirmed customs declarations.",
    // Without a popup, an action is still needed for the toolbar icon that opens the side panel.
    action: { default_title: 'EMS 自动填写' },
    permissions: ['storage'],
    // The admin, read with the staff member's own login; My Page, where the form is filled.
    host_permissions: [`${ADMIN_URL}/*`, EMS_MYPAGE_MATCH],
  },
  webExt: {
    // `pnpm dev` opens Chrome with this profile, so the admin and My Page logins last between runs.
    chromiumArgs: ['--user-data-dir=./.wxt/chrome-data'],
  },
})
