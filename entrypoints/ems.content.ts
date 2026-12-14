import { browser, defineContentScript } from '#imports'
import { EMS_MYPAGE_MATCH } from '@/lib/config'
import type { ContentReply, ContentRequest } from '@/lib/content-messages'
import { scanFields } from '@/lib/field-scan'
import { fillScreen } from '@/lib/fill'

// Runs on every My Page screen and does nothing until the side panel asks it to.
export default defineContentScript({
  matches: [EMS_MYPAGE_MATCH],
  main() {
    browser.runtime.onMessage.addListener((request: ContentRequest, _sender, sendResponse) => {
      sendResponse(answer(request))
    })
  },
})

function answer(request: ContentRequest): ContentReply<unknown> {
  try {
    const result = request.type === 'scan' ? scanFields(document) : fillScreen(document, request.shipment)
    return { ok: true, result }
  } catch (error) {
    return { ok: false, error: error instanceof Error ? error.message : String(error) }
  }
}
