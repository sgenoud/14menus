import { expect, test, type Page } from "@playwright/test"
import { addMenu, bootFresh, docIdOf, placeMenu, tab, waitForStorageFlush, weekStrip } from "./helpers"

function settings(page: import("@playwright/test").Page) {
  return page.getByRole("dialog", { name: "Réglages" })
}

async function openSettings(page: import("@playwright/test").Page) {
  // Exact, so it does not also match "Fermer les réglages".
  await page.getByRole("button", { name: "Réglages", exact: true }).click()
  await expect(settings(page)).toBeVisible()
  return settings(page)
}

test("the share field holds the link a second device needs", async ({ page, context }) => {
  const url = await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Tajine de poulet")
  await placeMenu(page, "Tajine de poulet", /^Jeudi soir/)
  await waitForStorageFlush(page, docIdOf(url))

  const panel = await openSettings(page)
  const shared = await panel.getByLabel("Lien de ce plan").inputValue()

  // The link identifies this document and carries no screen state.
  expect(docIdOf(shared)).toBe(docIdOf(url))
  expect(shared).not.toContain("#")

  // And it genuinely opens the plan. Same context, so this stays about the link
  // being right rather than about how fast the public relay is today; the relay
  // itself has its own @network test.
  const otherPage = await context.newPage()
  await otherPage.goto(shared)
  await expect(weekStrip(otherPage).getByText("Tajine de poulet")).toBeVisible()
  await otherPage.close()
})

test("starting a new plan leaves the old one reachable by its link", async ({ page }) => {
  const url = await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Pot-au-feu")
  await placeMenu(page, "Pot-au-feu", /^Mardi midi/)
  await waitForStorageFlush(page, docIdOf(url))

  page.on("dialog", (d) => d.accept())
  await openSettings(page)
  await page.getByRole("button", { name: "Commencer un nouveau plan" }).click()

  // A different, empty document — without a reload, so nothing races the write.
  await expect.poll(() => docIdOf(page.url())).not.toBe(docIdOf(url))
  await tab(page, "La semaine").click()
  await expect(weekStrip(page).getByText("Pot-au-feu")).toHaveCount(0)

  // The old plan is still there for whoever kept the link.
  await page.goto(url)
  await tab(page, "La semaine").click()
  await expect(weekStrip(page).getByText("Pot-au-feu")).toBeVisible()
})

test("the relay can be changed, rejected when malformed, and switched off", async ({ page }) => {
  await bootFresh(page)
  const panel = await openSettings(page)
  const field = panel.getByLabel("Adresse du relais")
  const apply = panel.getByRole("button", { name: "Appliquer" })

  await expect(field).toHaveValue("wss://sync.automerge.org")
  await expect(apply).toBeDisabled()

  await field.fill("pas une adresse")
  await expect(panel.getByRole("alert")).toBeVisible()
  await expect(apply).toBeDisabled()

  await field.fill("http://example.test")
  await expect(panel.getByRole("alert")).toContainText("wss://")
  await expect(apply).toBeDisabled()

  // Empty is the valid way to say "do not sync at all".
  await field.fill("")
  await expect(panel.getByRole("alert")).toHaveCount(0)
  await expect(apply).toBeEnabled()
  await apply.click()

  // The app restarts and the choice sticks.
  await expect(tab(page, "Planifier")).toBeVisible()
  expect(await page.evaluate(() => localStorage.getItem("14-menus:relay"))).toBe("")
  await openSettings(page)
  await expect(page.getByLabel("Adresse du relais")).toHaveValue("")

  await page.getByRole("button", { name: "Rétablir le relais public" }).click()
  await expect(page.getByLabel("Adresse du relais")).toHaveValue("wss://sync.automerge.org")
})

test("with the relay off, the plan no longer reaches another device", async ({ page, browser }) => {
  // Seeded before any app code runs: booting once with the default relay would
  // push the document to the public server, and the test would then pass only
  // because that push happened to be slow.
  await page.addInitScript(() => localStorage.setItem("14-menus:relay", ""))
  const url = await bootFresh(page)

  await tab(page, "Planifier").click()
  await addMenu(page, "Secret de famille")
  await waitForStorageFlush(page, docIdOf(url))

  const other = await browser.newContext()
  const otherPage = await other.newPage()
  try {
    await otherPage.goto(url)
    // No storage, no BroadcastChannel and no relay: the document is unreachable.
    await expect(otherPage.getByText(/introuvable/)).toBeVisible({ timeout: 30_000 })
  } finally {
    await other.close()
  }
})

test("sharing copies the link when the clipboard is available", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  const url = await bootFresh(page)

  const panel = await openSettings(page)
  await panel.getByRole("button", { name: "Partager" }).click()
  await expect(panel.getByRole("status")).toHaveText("Lien copié.")

  const clipboard = await page.evaluate(() => navigator.clipboard.readText())
  expect(docIdOf(clipboard)).toBe(docIdOf(url))
})

test("sharing falls back to a selected field without a secure context", async ({ page }) => {
  // Neither Web Share nor the async clipboard exists on a plain-HTTP origin.
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true })
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true })
    document.execCommand = () => false
  })
  await bootFresh(page)

  const panel = await openSettings(page)
  await panel.getByRole("button", { name: "Partager" }).click()

  await expect(panel.getByRole("status")).toContainText("sélectionné")
  // The whole link is selected, so ⌘C works even though nothing could copy it.
  const field = panel.getByLabel("Lien de ce plan")
  const selected = await field.evaluate((el: HTMLInputElement) =>
    el.value.slice(el.selectionStart ?? 0, el.selectionEnd ?? 0),
  )
  expect(selected).toBe(await field.inputValue())
  expect(docIdOf(selected)).toBeTruthy()
})

test("a plan can be opened by pasting its link, or just its id", async ({ page }) => {
  // Build a plan, then start a new one so the first has to be found again.
  const first = await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Bœuf bourguignon")
  await placeMenu(page, "Bœuf bourguignon", /^Samedi soir/)
  await waitForStorageFlush(page, docIdOf(first))

  page.on("dialog", (d) => d.accept())
  await openSettings(page)
  await page.getByRole("button", { name: "Commencer un nouveau plan" }).click()
  await expect.poll(() => docIdOf(page.url())).not.toBe(docIdOf(first))

  // Paste the full link back in.
  let panel = await openSettings(page)
  await panel.getByLabel("Lien ou identifiant du plan").fill(first)
  await panel.getByRole("button", { name: "Ouvrir" }).click()
  await expect(panel).toBeHidden()
  expect(docIdOf(page.url())).toBe(docIdOf(first))
  await tab(page, "La semaine").click()
  await expect(weekStrip(page).getByText("Bœuf bourguignon")).toBeVisible()

  // And again with the bare id, which is what people tend to copy out of a URL.
  await openSettings(page)
  await page.getByRole("button", { name: "Commencer un nouveau plan" }).click()
  await expect.poll(() => docIdOf(page.url())).not.toBe(docIdOf(first))

  panel = await openSettings(page)
  await panel.getByLabel("Lien ou identifiant du plan").fill(docIdOf(first))
  await panel.getByRole("button", { name: "Ouvrir" }).click()
  await expect(panel).toBeHidden()
  expect(docIdOf(page.url())).toBe(docIdOf(first))
})

test("pasting nonsense or an unknown plan is reported, not crashed on", async ({
  page,
  browser,
}) => {
  test.setTimeout(60_000)

  // A well-formed URL for a document nobody can reach: made in an isolated
  // context with the relay off, so it was never shared with anyone.
  const isolated = await browser.newContext()
  const isolatedPage = await isolated.newPage()
  await isolatedPage.addInitScript(() => localStorage.setItem("14-menus:relay", ""))
  const unreachable = await bootFresh(isolatedPage)
  await isolated.close()

  await bootFresh(page)
  const panel = await openSettings(page)
  const field = panel.getByLabel("Lien ou identifiant du plan")

  await expect(panel.getByRole("button", { name: "Ouvrir" })).toBeDisabled()

  await field.fill("ceci n'est pas un lien")
  await panel.getByRole("button", { name: "Ouvrir" }).click()
  await expect(panel.getByRole("alert")).toContainText("Ni un lien")

  // Well formed but nobody has it: the app must stay usable behind the message.
  await field.fill(unreachable)
  await panel.getByRole("button", { name: /Ouvrir|Recherche/ }).click()
  await expect(panel.getByRole("alert")).toContainText("introuvable", { timeout: 40_000 })

  await panel.getByRole("button", { name: "Fermer les réglages" }).click()
  await expect(tab(page, "Planifier")).toBeVisible()
})

const CUSTOM_RELAY = "wss://sync.chez-nous.example"

/**
 * Seeds a device that already has a relay chosen. Only when unset: init scripts
 * re-run on every navigation, and a blind write would undo what the app itself
 * stores when the setting is changed.
 */
async function withRelayAlreadyChosen(page: Page, relay: string) {
  await page.addInitScript((value) => {
    if (localStorage.getItem("14-menus:relay") === null) {
      localStorage.setItem("14-menus:relay", value)
    }
  }, relay)
}

test("a custom relay travels in the share link and is adopted by whoever opens it", async ({
  page,
  browser,
}) => {
  // Chosen before boot, so the app comes up already pointed at it.
  await withRelayAlreadyChosen(page, CUSTOM_RELAY)
  await bootFresh(page)

  const panel = await openSettings(page)
  await expect(panel.getByLabel("Adresse du relais")).toHaveValue(CUSTOM_RELAY)
  const shared = await panel.getByLabel("Lien de ce plan").inputValue()
  expect(new URL(shared).searchParams.get("relay")).toBe(CUSTOM_RELAY)
  await expect(panel.getByText(CUSTOM_RELAY, { exact: false })).toBeVisible()

  // A device with no history of its own takes the relay from the link. That
  // server does not exist, so the plan cannot actually arrive — what is being
  // tested is that the link pointed the second device at the right place.
  const other = await browser.newContext()
  const otherPage = await other.newPage()
  try {
    await otherPage.goto(shared)
    await expect
      .poll(() => otherPage.evaluate(() => localStorage.getItem("14-menus:relay")))
      .toBe(CUSTOM_RELAY)
  } finally {
    await other.close()
  }
})

test("the default relay is left out of the link, and a stale one is dropped", async ({ page }) => {
  await withRelayAlreadyChosen(page, CUSTOM_RELAY)
  await bootFresh(page)
  expect(new URL(page.url()).searchParams.get("relay")).toBe(CUSTOM_RELAY)

  const panel = await openSettings(page)
  await panel.getByLabel("Adresse du relais").fill("wss://sync.automerge.org")
  await panel.getByRole("button", { name: "Appliquer" }).click()

  // Back on the default: the parameter goes, and does not come back on reload.
  await expect(tab(page, "Planifier")).toBeVisible()
  expect(new URL(page.url()).searchParams.has("relay")).toBe(false)
  expect(await page.evaluate(() => localStorage.getItem("14-menus:relay"))).toBe(
    "wss://sync.automerge.org",
  )

  const reopened = await openSettings(page)
  await expect(reopened.getByLabel("Adresse du relais")).toHaveValue("wss://sync.automerge.org")
  await expect(reopened.getByLabel("Lien de ce plan")).not.toHaveValue(/relay=/)
})

test("sharing warns when there is no relay to reach anyone through", async ({ page }) => {
  await withRelayAlreadyChosen(page, "")
  await bootFresh(page)

  const panel = await openSettings(page)
  await expect(panel.getByText(/ne mènera à rien sur un autre appareil/)).toBeVisible()
  expect(new URL(page.url()).searchParams.has("relay")).toBe(false)
})
