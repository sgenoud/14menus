import { expect, test } from "@playwright/test"
import { addMenu, bootFresh, placeMenu, planning, tab, weekStrip } from "./helpers"
import { fileURLToPath } from "node:url"

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))

/**
 * Opened over plain HTTP on a LAN address — the normal way to try the app on a
 * phone — the page is not a secure context and `crypto.randomUUID` is absent.
 * Playwright always serves a secure origin, so remove it to reproduce that.
 */
test.beforeEach(async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true })
  })
})

test("the app is fully usable without crypto.randomUUID", async ({ page }) => {
  await bootFresh(page)
  expect(await page.evaluate(() => crypto.randomUUID)).toBeUndefined()
  await tab(page, "Planifier").click()

  // Menu ids, week keys and photo ids all come from the same generator.
  await addMenu(page, "Poisson au four")
  await page.getByRole("button", { name: "+ Nouvelle semaine" }).click()
  await expect(page.getByRole("tab", { name: "Semaine prochaine" })).toBeVisible()
  await page.getByRole("tab", { name: "Cette semaine" }).click()

  await page.getByRole("button", { name: /Ajouter une recette/ }).click()
  await page
    .getByLabel("Ajouter des captures de la recette")
    .setInputFiles([fixture("recette-1.png")])
  await expect(page.getByRole("button", { name: /Retirer l'image/ })).toHaveCount(1)

  await placeMenu(page, "Poisson au four", /^Lundi soir/)
  await expect(
    planning(page).slots.getByRole("button", { name: "Lundi soir : Poisson au four" }),
  ).toBeVisible()

  await tab(page, "La semaine").click()
  await expect(weekStrip(page).getByText("Poisson au four")).toBeVisible()
})
