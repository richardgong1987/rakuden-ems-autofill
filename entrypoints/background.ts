import { browser, defineBackground } from '#imports'

export default defineBackground(() => {
  // The side panel is the extension's only page: the toolbar icon opens it.
  browser.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(console.error)
})
