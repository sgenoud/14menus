import { expect, type Page } from "@playwright/test"

const IDB_DATABASE = "menu-planner"

/** The two nav tabs, matched exactly so they do not collide with body copy. */
export function tab(page: Page, label: "La semaine" | "Planifier") {
  return page.getByRole("button", { name: label, exact: true })
}

/** The Mon→Sun list on the week screen — every day, whatever today is. */
export function weekStrip(page: Page) {
  return page.getByRole("list", { name: "Toute la semaine" })
}

export function docIdOf(reference: string): string {
  if (reference.startsWith("automerge:")) return reference.replace(/^automerge:/, "")
  const hash = new URL(reference).hash
  if (!hash.startsWith("#sync=")) return ""
  try {
    const encoded = hash.slice("#sync=".length).replaceAll("-", "+").replaceAll("_", "/")
    const connection = JSON.parse(Buffer.from(encoded, "base64").toString("utf8")) as {
      document?: string
    }
    return (connection.document ?? "").replace(/^automerge:/, "")
  } catch {
    return ""
  }
}

/** Loads the local-first app and returns its internally remembered document URL. */
export async function bootFresh(page: Page): Promise<string> {
  await page.goto("/")
  await expect(tab(page, "Planifier")).toBeVisible()
  await expect(page).toHaveURL((url) => url.search === "" && url.hash === "")
  const document = await page.evaluate(() => localStorage.getItem("14-menus:last-doc"))
  expect(document).toMatch(/^automerge:/)
  return document!
}

/** Explicitly enables sync and returns the transient invitation. */
export async function shareInvitation(page: Page): Promise<string> {
  await page.context().grantPermissions(["clipboard-read", "clipboard-write"])
  await page.evaluate(() =>
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true }),
  )
  await page.getByRole("button", { name: "Réglages", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Réglages" })
  const enable = dialog.getByRole("button", { name: "Rendre partageable" })
  if (await enable.isVisible()) {
    await enable.click()
    await expect(dialog.getByRole("button", { name: "Copier le lien" })).toBeVisible({
      timeout: 15_000,
    })
  }
  await dialog.getByRole("button", { name: "Copier le lien" }).click()
  await expect(dialog.getByRole("status")).toHaveText("Lien copié.")
  const invitation = await page.evaluate(() => navigator.clipboard.readText())
  await dialog.getByRole("button", { name: "Fermer les réglages" }).click()
  return invitation
}

/** Confirm windows guard destructive actions; Playwright dismisses them by default. */
export function acceptDialogs(page: Page) {
  page.on("dialog", (dialog) => dialog.accept())
}

export function planning(page: Page) {
  return {
    slotToggles: page.getByRole("group", { name: "Créneaux de la semaine" }),
    pool: page.getByRole("group", { name: "Menus à placer" }),
    slots: page.getByRole("group", { name: "Créneaux à remplir" }),
  }
}

function chip(page: Page, title: string) {
  return planning(page).pool.getByRole("button", { name: new RegExp(`^${title}`) })
}

/** Adds a menu with `title` and returns once the title has landed in the document. */
export async function addMenu(page: Page, title: string) {
  await page.getByRole("button", { name: "+ Ajouter un menu" }).click()
  await page.getByLabel("Titre du menu").last().fill(title)
  await expect(chip(page, title)).toBeVisible()
}

/**
 * Arms `title` in the pool and drops it on the given slot. A chip stays armed
 * after a placement so a menu can fill several slots, so only click it when it
 * is not armed already — clicking an armed chip cancels the selection.
 */
export async function placeMenu(page: Page, title: string, slotLabel: RegExp) {
  const target = chip(page, title)
  if ((await target.getAttribute("aria-pressed")) !== "true") await target.click()
  await planning(page).slots.getByRole("button", { name: slotLabel }).click()
}

/** The menu editor card for `title` on the planning screen. */
export function menuCard(page: Page, title: string) {
  return page.getByRole("listitem", { name: `Menu : ${title}` })
}

/** Opens the folded-away recipe form on that card. */
export async function openRecipeEditor(page: Page, title: string) {
  await menuCard(page, title)
    .getByRole("button", { name: /Ajouter une recette|^Recette ·/ })
    .click()
}

/** Total bytes automerge-repo currently has stored for this document. */
async function storedBytes(page: Page, docId: string): Promise<number> {
  return page.evaluate(
    async ([database, id]) => {
      const open = indexedDB.open(database)
      const db = await new Promise<IDBDatabase>((resolve, reject) => {
        open.onsuccess = () => resolve(open.result)
        open.onerror = () => reject(open.error)
      })
      const store = db.transaction("documents").objectStore("documents")
      const chunks = await new Promise<{ key: unknown[]; binary: Uint8Array }[]>((resolve) => {
        const request = store.getAll()
        request.onsuccess = () => resolve(request.result)
      })
      db.close()
      return chunks
        .filter((chunk) => Array.isArray(chunk.key) && chunk.key[0] === id)
        .reduce((total, chunk) => total + chunk.binary.byteLength, 0)
    },
    [IDB_DATABASE, docId] as const,
  )
}

/**
 * automerge-repo flushes to IndexedDB asynchronously, and one UI action can
 * produce several writes, so a document can be on screen a beat before it is
 * fully on disk. Wait until the stored size stops growing rather than guessing
 * a delay — otherwise a reload races the last write.
 */
export async function waitForStorageFlush(page: Page, docId: string) {
  let previous = -1
  await expect
    .poll(
      async () => {
        const current = await storedBytes(page, docId)
        const settled = current > 0 && current === previous
        previous = current
        return settled
      },
      { intervals: Array(40).fill(150), message: `nothing settled in IndexedDB for ${docId}` },
    )
    .toBe(true)
}
