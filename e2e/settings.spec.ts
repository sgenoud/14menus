import { expect, test, type Page } from "@playwright/test"
import {
  addMenu,
  bootFresh,
  docIdOf,
  placeMenu,
  shareInvitation,
  tab,
  waitForStorageFlush,
  weekStrip,
} from "./helpers"

function settings(page: Page) {
  return page.getByRole("dialog", { name: "Réglages" })
}

async function openSettings(page: Page) {
  await page.getByRole("button", { name: "Réglages", exact: true }).click()
  await expect(settings(page)).toBeVisible()
  return settings(page)
}

test("a new plan is local and the normal page URL stays clean", async ({ page }) => {
  await bootFresh(page)
  expect(new URL(page.url()).search).toBe("")
  expect(new URL(page.url()).hash).toBe("")
  expect(await page.evaluate(() => localStorage.getItem("14-menus:connections"))).toBeNull()

  await expect(page.getByText("Plan local", { exact: true })).toBeVisible()
  const panel = await openSettings(page)
  await expect(panel.getByText(/enregistré sur cet appareil uniquement/)).toBeVisible()
  await panel.getByText("Options avancées").click()
  await expect(panel.getByLabel("Adresse du relais")).toHaveValue("wss://sync.automerge.org")
  await expect(panel.getByText("Ouvrir un plan")).toHaveCount(0)
})

test("the relay used for future sharing can be configured", async ({ page }) => {
  await bootFresh(page)
  const panel = await openSettings(page)
  await panel.getByText("Options avancées").click()
  const field = panel.getByLabel("Adresse du relais")
  await field.fill("https://not-a-websocket.example")
  await expect(panel.getByRole("alert")).toContainText("wss://")
  await expect(panel.getByRole("button", { name: "Enregistrer" })).toBeDisabled()

  const customRelay = "wss://sync.example.test"
  await field.fill(customRelay)
  await panel.getByRole("button", { name: "Enregistrer" }).click()
  await panel.getByRole("button", { name: "Fermer les réglages" }).click()

  expect(await page.evaluate(() => localStorage.getItem("14-menus:preferred-relay"))).toBe(
    customRelay,
  )
})

test("sharing creates a hash invitation containing the document and relay", async ({
  page,
  context,
}) => {
  const document = await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Tajine de poulet")
  await placeMenu(page, "Tajine de poulet", /^Jeudi soir/)
  await waitForStorageFlush(page, docIdOf(document))

  const invitation = await shareInvitation(page)
  await expect(page.getByText("Plan partagé", { exact: true })).toBeVisible()
  const shared = new URL(invitation)
  expect(shared.search).toBe("")
  expect(shared.hash).toMatch(/^#sync=/)
  expect(docIdOf(invitation)).toBe(docIdOf(document))
  // Generating the invitation never changes the sender's address.
  expect(new URL(page.url()).hash).toBe("")

  // Same browser storage keeps this deterministic; relay transport has its own network test.
  const otherPage = await context.newPage()
  await otherPage.goto(invitation)
  await expect(otherPage).toHaveURL((url) => url.search === "" && url.hash === "")
  await expect(weekStrip(otherPage).getByText("Tajine de poulet")).toBeVisible()
  await otherPage.close()
})

test("an accepted invitation is removed and remembered locally", async ({ page, context }) => {
  await bootFresh(page)
  const invitation = await shareInvitation(page)

  const recipient = await context.newPage()
  await recipient.goto(invitation)
  await expect(recipient).toHaveURL((url) => url.search === "" && url.hash === "")
  const remembered = await recipient.evaluate(() => ({
    document: localStorage.getItem("14-menus:last-doc"),
    connections: localStorage.getItem("14-menus:connections"),
  }))
  expect(docIdOf(remembered.document ?? "")).toBe(docIdOf(invitation))
  expect(remembered.connections).toContain("sync.automerge.org")
})

test("a received link can be imported directly from settings", async ({ page }) => {
  const first = await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Soupe partagée")
  await waitForStorageFlush(page, docIdOf(first))
  const invitation = await shareInvitation(page)

  page.on("dialog", (dialog) => dialog.accept())
  let panel = await openSettings(page)
  await panel.getByRole("button", { name: "Commencer un nouveau plan" }).click()
  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("14-menus:last-doc")))
    .not.toBe(first)

  panel = await openSettings(page)
  await panel.getByLabel("Lien de plan reçu").fill(invitation)
  await panel.getByRole("button", { name: "Ouvrir ce plan", exact: true }).click()
  await expect(panel).toBeHidden({ timeout: 15_000 })
  await tab(page, "La semaine").click()
  await expect(weekStrip(page).getByText("Soupe partagée")).toBeVisible()
  await expect(page).toHaveURL((url) => url.search === "" && url.hash === "")
})

test("starting a new plan returns to local-only without exposing either id", async ({ page }) => {
  const first = await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Pot-au-feu")
  await waitForStorageFlush(page, docIdOf(first))

  page.on("dialog", (dialog) => dialog.accept())
  const panel = await openSettings(page)
  await panel.getByRole("button", { name: "Commencer un nouveau plan" }).click()

  await expect
    .poll(() => page.evaluate(() => localStorage.getItem("14-menus:last-doc")))
    .not.toBe(first)
  await expect(weekStrip(page).getByText("Pot-au-feu")).toHaveCount(0)
  expect(new URL(page.url()).search).toBe("")
  expect(new URL(page.url()).hash).toBe("")

  const reopened = await openSettings(page)
  await expect(reopened.getByText(/enregistré sur cet appareil uniquement/)).toBeVisible()
})

test("the link can be copied directly without opening a share sheet", async ({ page, context }) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"])
  const document = await bootFresh(page)

  const panel = await openSettings(page)
  await panel.getByRole("button", { name: "Rendre partageable" }).click()
  await expect(panel.getByRole("button", { name: "Copier le lien" })).toBeVisible({ timeout: 15_000 })
  await panel.getByRole("button", { name: "Copier le lien" }).click()
  await expect(panel.getByRole("status")).toHaveText("Lien copié.")

  const clipboard = await page.evaluate(() => navigator.clipboard.readText())
  expect(new URL(clipboard).hash).toMatch(/^#sync=/)
  expect(docIdOf(clipboard)).toBe(docIdOf(document))
})

test("copying never reveals the link, while show toggles a one-line field", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined, configurable: true })
    Object.defineProperty(navigator, "clipboard", { value: undefined, configurable: true })
    document.execCommand = () => false
  })
  await bootFresh(page)

  const panel = await openSettings(page)
  await panel.getByRole("button", { name: "Rendre partageable" }).click()
  await expect(panel.getByRole("button", { name: "Copier le lien" })).toBeVisible({ timeout: 15_000 })
  await panel.getByRole("button", { name: "Copier le lien" }).click()
  await expect(panel.getByRole("status")).toContainText("pas disponible")
  await expect(panel.getByLabel("Invitation à ce plan")).toHaveCount(0)

  await panel.getByRole("button", { name: "Afficher le lien" }).click()
  const field = panel.getByLabel("Invitation à ce plan")
  await expect(field).toBeVisible()
  await expect(field).toHaveAttribute("type", "url")
  await expect(panel.getByRole("button", { name: "Masquer le lien" })).toBeVisible()
  await panel.getByRole("button", { name: "Masquer le lien" }).click()
  await expect(field).toHaveCount(0)
})

test("Share invokes the native share sheet without copying", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", {
      value: async (payload: ShareData) => {
        sessionStorage.setItem("shared-url", payload.url?.toString() ?? "")
      },
      configurable: true,
    })
    Object.defineProperty(navigator, "canShare", { value: () => true, configurable: true })
    Object.defineProperty(navigator, "clipboard", {
      value: { writeText: () => Promise.reject(new Error("must not copy")) },
      configurable: true,
    })
  })
  await bootFresh(page)

  const panel = await openSettings(page)
  await panel.getByRole("button", { name: "Rendre partageable" }).click()
  const share = panel.getByRole("button", { name: "Partager…" })
  await expect(share).toBeVisible({ timeout: 15_000 })
  await share.click()
  await expect(panel.getByRole("status")).toHaveText("Invitation partagée.")
  const shared = await page.evaluate(() => sessionStorage.getItem("shared-url"))
  expect(new URL(shared!).hash).toMatch(/^#sync=/)
})

test("a malformed sync hash is discarded rather than becoming navigation", async ({ page }) => {
  await page.goto("/#sync=not-a-connection")
  await expect(tab(page, "Planifier")).toBeVisible()
  await expect(page).toHaveURL((url) => url.search === "" && url.hash === "")
})
