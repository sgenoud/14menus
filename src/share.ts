export type ShareOutcome = "shared" | "copied" | "manual"

/**
 * `navigator.share` and `navigator.clipboard` both need a secure context, and
 * the app is genuinely used over plain HTTP on a LAN. So: try the nice paths,
 * then the old `execCommand` on a selection, and finally report that the link
 * is selected and waiting to be copied by hand.
 */
export async function shareLink(url: string, field: HTMLInputElement | null): Promise<ShareOutcome> {
  if (navigator.share) {
    try {
      await navigator.share({ title: "14 menus", url })
      return "shared"
    } catch (error) {
      // Cancelling the sheet is not a failure to fall back from.
      if (error instanceof DOMException && error.name === "AbortError") return "shared"
    }
  }

  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
      return "copied"
    }
  } catch {
    // Denied or unavailable; the selection fallback below still works.
  }

  if (field) {
    field.focus()
    field.select()
    try {
      if (document.execCommand("copy")) return "copied"
    } catch {
      // Deprecated and occasionally blocked, hence the last resort below.
    }
  }
  return "manual"
}
