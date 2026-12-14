import { browser } from '#imports'
import { RELEASES_REPO } from './config'

// An unpacked extension never updates itself, so the panel says when a newer build is out.

/** The newest published version when it is newer than the one installed; null when up to date. */
export async function newerVersionAvailable(): Promise<string | null> {
  const response = await fetch(`https://api.github.com/repos/${RELEASES_REPO}/releases/latest`)
  if (!response.ok) {
    throw new Error(`查不到新版本：GitHub 返回 ${response.status}`)
  }
  const { tag_name: tag } = (await response.json()) as { tag_name: string }
  const latest = tag.replace(/^v/, '')
  return isNewerVersion(latest, installedVersion()) ? latest : null
}

export function installedVersion(): string {
  return browser.runtime.getManifest().version
}

/** Chrome versions are up to four dot-separated integers, compared part by part. */
export function isNewerVersion(candidate: string, installed: string): boolean {
  const candidateParts = candidate.split('.').map(Number)
  const installedParts = installed.split('.').map(Number)
  for (let index = 0; index < Math.max(candidateParts.length, installedParts.length); index += 1) {
    const difference = (candidateParts[index] ?? 0) - (installedParts[index] ?? 0)
    if (difference !== 0) {
      return difference > 0
    }
  }
  return false
}
