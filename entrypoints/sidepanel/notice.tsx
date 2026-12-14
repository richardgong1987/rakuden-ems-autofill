import { NotSignedInError } from '@/lib/admin-api'
import { ADMIN_URL } from '@/lib/config'

/** A message in the side panel: what happened, and what to do about it. */
export type Notice = {
  text: string
  details?: string[]
  link?: { href: string; text: string }
  isProblem: boolean
}

export function NoticeView({ notice }: { notice: Notice | null }) {
  if (!notice) {
    return null
  }
  return (
    <div className={notice.isProblem ? 'notice problem' : 'notice'}>
      <p>{notice.text}</p>
      {notice.details && notice.details.length > 0 && (
        <ul>
          {notice.details.map((detail) => (
            <li key={detail}>{detail}</li>
          ))}
        </ul>
      )}
      {notice.link && (
        <a href={notice.link.href} target="_blank" rel="noreferrer">
          {notice.link.text}
        </a>
      )}
    </div>
  )
}

export function problemNotice(error: unknown): Notice {
  if (error instanceof NotSignedInError) {
    return { text: error.message, link: { href: `${ADMIN_URL}/app`, text: '打开后台' }, isProblem: true }
  }
  return { text: error instanceof Error ? error.message : String(error), isProblem: true }
}
