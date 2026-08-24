export type ShareOutcome = "shared" | "copied" | "unavailable"

/** Whether this browser can actually open a native share sheet for a URL. */
export function canShareLinks(): boolean {
  if (typeof navigator.share !== "function") return false
  try {
    const payload = { url: window.location.href }
    return typeof navigator.canShare !== "function" || navigator.canShare(payload)
  } catch {
    return false
  }
}

/** Opens the native share sheet. It deliberately does not fall back to copying. */
export async function shareLink(url: string): Promise<ShareOutcome | undefined> {
  if (!canShareLinks()) return "unavailable"
  try {
    await navigator.share({ title: "14 menus", url })
    return "shared"
  } catch (error) {
    // Cancelling is neither success nor an error worth displaying.
    if (error instanceof DOMException && error.name === "AbortError") return undefined
    return "unavailable"
  }
}

/** Copies a URL without opening a share sheet or revealing the link in the UI. */
export async function copyLink(url: string): Promise<ShareOutcome> {
  try {
    if (navigator.clipboard?.writeText) {
      await navigator.clipboard.writeText(url)
      return "copied"
    }
  } catch {
    // Try the synchronous fallback below.
  }

  const field = document.createElement("textarea")
  field.value = url
  field.setAttribute("readonly", "")
  field.style.position = "fixed"
  field.style.opacity = "0"
  document.body.append(field)
  field.select()
  try {
    return document.execCommand("copy") ? "copied" : "unavailable"
  } catch {
    return "unavailable"
  } finally {
    field.remove()
  }
}
