import { isValidAutomergeUrl, type AutomergeUrl } from "@automerge/react"
import { repo } from "./repo"
import { applyRelayParam } from "./relay"
import { initialDoc } from "../model/init"
import type { MenuPlanDoc } from "../model/types"

const DOC_PARAM = "doc"
const LAST_DOC_KEY = "14-menus:last-doc"

function remember(url: AutomergeUrl) {
  try {
    localStorage.setItem(LAST_DOC_KEY, url)
  } catch {
    // Private browsing or blocked storage: the URL is still in the address bar.
  }
}

function recall(): string | null {
  try {
    return localStorage.getItem(LAST_DOC_KEY)
  } catch {
    return null
  }
}

function writeUrlToLocation(url: AutomergeUrl) {
  const next = new URL(window.location.href)
  next.searchParams.set(DOC_PARAM, url)
  // A link is only useful with the server the plan actually lives on.
  applyRelayParam(next)
  window.history.replaceState({}, "", next)
}

function adopt(url: AutomergeUrl): AutomergeUrl {
  writeUrlToLocation(url)
  remember(url)
  return url
}

function createDoc(): AutomergeUrl {
  return adopt(repo.create<MenuPlanDoc>(initialDoc()).url)
}

/**
 * Resolves the document for this session. The document URL lives in the query
 * string (`?doc=`) so the hash stays free for routing, and the last one used is
 * remembered: an installed app launches at its `start_url` with no query string,
 * and must reopen the existing plan rather than mint an empty one every time.
 * A URL we cannot find is reported rather than silently replaced, because it may
 * just be a slow first sync.
 */
export async function resolveDocUrl(): Promise<AutomergeUrl> {
  const fromLocation = new URL(window.location.href).searchParams.get(DOC_PARAM)
  if (isValidAutomergeUrl(fromLocation)) {
    await repo.find<MenuPlanDoc>(fromLocation)
    return adopt(fromLocation)
  }

  const remembered = recall()
  if (isValidAutomergeUrl(remembered)) {
    await repo.find<MenuPlanDoc>(remembered)
    return adopt(remembered)
  }

  return createDoc()
}

/** Used by the error screen to abandon an unreachable document. */
export function startFreshDoc(): AutomergeUrl {
  return createDoc()
}

/**
 * Reads whatever someone pasted: a full share link, a bare `automerge:…` URL,
 * or just the document id on its own. Returns undefined if it is none of those.
 */
export function parseDocRef(input: string): AutomergeUrl | undefined {
  const trimmed = input.trim()
  if (trimmed === "") return undefined
  if (isValidAutomergeUrl(trimmed)) return trimmed

  try {
    const fromQuery = new URL(trimmed).searchParams.get(DOC_PARAM)
    if (isValidAutomergeUrl(fromQuery)) return fromQuery
  } catch {
    // Not a URL, so it may still be a bare document id.
  }

  const prefixed = `automerge:${trimmed}`
  return isValidAutomergeUrl(prefixed) ? prefixed : undefined
}

/**
 * Switches to an existing plan. The document is fetched first so an unknown id
 * is reported where it was typed, rather than suspending the whole app on a
 * document that will never arrive.
 */
export async function openDoc(url: AutomergeUrl): Promise<AutomergeUrl> {
  await repo.find<MenuPlanDoc>(url)
  return adopt(url)
}
