/** The store's admin. Point it at http://localhost:9000 to work against a local backend. */
export const ADMIN_URL = 'https://riyan2.raku-den.net'

/** Japan Post's International Mail My Page, PC version: where EMS labels are made. */
export const EMS_MYPAGE_ORIGIN = 'https://www.int-mypage.post.japanpost.jp'
export const EMS_MYPAGE_MATCH = `${EMS_MYPAGE_ORIGIN}/mypage/*`

/**
 * Where builds are published: each push to main makes a GitHub release with the zip staff
 * install. The zip's name is set in .github/workflows/build.yml: change them together.
 */
export const RELEASES_REPO = 'richardgong1987/rakuden-ems-autofill'
export const LATEST_DOWNLOAD_URL = `https://github.com/${RELEASES_REPO}/releases/latest/download/rakuden-ems-autofill-chrome.zip`
