import { isValidAutomergeUrl, type AutomergeUrl, type Repo } from "@automerge/react"
import { initialDoc } from "../model/init"
import type { MenuPlanDoc } from "../model/types"

const LAST_DOC_KEY = "14-menus:last-doc"

export function rememberDoc(url: AutomergeUrl): void {
  try {
    localStorage.setItem(LAST_DOC_KEY, url)
  } catch {
    // The document remains usable for this session when storage is blocked.
  }
}

export function recalledDoc(): AutomergeUrl | undefined {
  try {
    const value = localStorage.getItem(LAST_DOC_KEY)
    return isValidAutomergeUrl(value) ? value : undefined
  } catch {
    return undefined
  }
}

export function createDoc(repo: Repo): AutomergeUrl {
  const url = repo.create<MenuPlanDoc>(initialDoc()).url
  rememberDoc(url)
  return url
}

/** Finds an existing local or invited plan without exposing it in the page URL. */
export async function findDoc(repo: Repo, url: AutomergeUrl): Promise<AutomergeUrl> {
  await repo.find<MenuPlanDoc>(url)
  rememberDoc(url)
  return url
}
