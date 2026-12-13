/** Normalised hostname for matching a visit's site to a client's site. */
export function hostOf(site: string): string {
  const s = site.trim().toLowerCase()
  try { return new URL(s.includes('://') ? s : `https://${s}`).hostname.replace(/^www\./, '') }
  catch { return s }
}
