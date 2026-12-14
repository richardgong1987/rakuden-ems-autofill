// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { EMS_MYPAGE_ORIGIN } from './config'
import {
  describeLabelPdf,
  downloadLabelPdf,
  isLabelPdfUrl,
  LabelPdfUnavailableError,
  labelPdfUrlOf,
  UnknownLabelPdfError,
} from './label-pdf'

// As My Page names it: print time, EMS number, random characters.
const FILE_NAME = '20261214163940EN549305077JP0b17WXwb18a25e9f5d8929a182f5d510d1b3a8e3.pdf'
const PDF_URL = `${EMS_MYPAGE_ORIGIN}/mypage/DOWNLOAD?pdf=${FILE_NAME}`

describe('isLabelPdfUrl', () => {
  it('recognises My Page’s PDF address', () => {
    expect(isLabelPdfUrl(PDF_URL)).toBe(true)
  })

  it('rejects other My Page pages and other sites', () => {
    expect(isLabelPdfUrl(`${EMS_MYPAGE_ORIGIN}/mypage/M070000.do`)).toBe(false)
    expect(isLabelPdfUrl(`https://example.com/mypage/DOWNLOAD?pdf=${FILE_NAME}`)).toBe(false)
    expect(isLabelPdfUrl(undefined)).toBe(false)
  })
})

describe('labelPdfUrlOf', () => {
  it('finds the PDF My Page shows in the print page’s frame', () => {
    document.body.innerHTML = `<form id="M070300"></form><iframe src="DOWNLOAD?pdf=${FILE_NAME}"></iframe>`

    expect(labelPdfUrlOf(document)).toBe(new URL(`DOWNLOAD?pdf=${FILE_NAME}`, document.baseURI).href)
  })

  it('finds nothing on a page without one', () => {
    document.body.innerHTML = '<form id="M070000"></form>'

    expect(labelPdfUrlOf(document)).toBeNull()
  })
})

describe('describeLabelPdf', () => {
  it('reads the EMS number from the file name', () => {
    expect(describeLabelPdf(PDF_URL)).toEqual({ url: PDF_URL, fileName: FILE_NAME, trackingNumber: 'EN549305077JP' })
  })

  it('refuses a file name without one', () => {
    expect(() => describeLabelPdf(`${EMS_MYPAGE_ORIGIN}/mypage/DOWNLOAD?pdf=invoice.pdf`)).toThrow(UnknownLabelPdfError)
  })
})

describe('downloadLabelPdf', () => {
  afterEach(() => vi.unstubAllGlobals())

  it('returns the PDF fetched with the My Page session', async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response('%PDF-1.4 label'))
    vi.stubGlobal('fetch', fetchMock)

    const pdf = await downloadLabelPdf(describeLabelPdf(PDF_URL))

    expect(fetchMock).toHaveBeenCalledWith(PDF_URL, { credentials: 'include' })
    expect(pdf.type).toBe('application/pdf')
    expect(await pdf.text()).toBe('%PDF-1.4 label')
  })

  it('refuses what is not a PDF, such as the login page after the session ended', async () => {
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(new Response('<html>login</html>')))

    await expect(downloadLabelPdf(describeLabelPdf(PDF_URL))).rejects.toThrow(LabelPdfUnavailableError)
  })
})
