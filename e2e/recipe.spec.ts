import { expect, test } from "@playwright/test"
import {
  addMenu,
  bootFresh,
  docIdOf,
  menuCard,
  openRecipeEditor,
  placeMenu,
  tab,
  waitForStorageFlush,
  weekStrip,
} from "./helpers"

import { fileURLToPath } from "node:url"

/** Real PNGs, so the decode/downscale/re-encode path actually runs. */
const fixture = (name: string) =>
  fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))

test("a recipe holds a link, a text and screenshots together, and never shows inline", async ({
  page,
}) => {
  await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Gratin de courgettes")

  // The recipe form is folded away until asked for.
  await expect(page.getByLabel("Lien de la recette")).toHaveCount(0)
  await openRecipeEditor(page, "Gratin de courgettes")

  await page.getByLabel("Lien de la recette").fill("https://example.com/gratin")
  await page.getByLabel("Texte de la recette").fill("Émincer, cuire 40 minutes.")
  await page
    .getByLabel("Ajouter des captures de la recette")
    .setInputFiles([fixture("recette-1.png"), fixture("recette-2.png")])
  await expect(page.getByRole("button", { name: /Retirer l'image/ })).toHaveCount(2)

  await placeMenu(page, "Gratin de courgettes", /^Mercredi soir/)
  await tab(page, "La semaine").click()

  // Nothing of the recipe is on the page until it is asked for.
  await expect(page.getByText("Émincer, cuire 40 minutes.")).toHaveCount(0)
  await expect(page.getByRole("link", { name: /example\.com/ })).toHaveCount(0)

  // Wednesday is neither today nor tomorrow, so this also checks the recipe is
  // reachable from the week strip and not only from the hero cards.
  const dialog = page.getByRole("dialog")
  await expect(dialog).toBeHidden()
  await weekStrip(page)
    .getByRole("button", { name: "Recette de Gratin de courgettes" })
    .click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText("Émincer, cuire 40 minutes.")).toBeVisible()
  await expect(dialog.getByRole("link", { name: /example\.com/ })).toBeVisible()
  await expect(dialog.getByRole("img")).toHaveCount(2)

  await page.keyboard.press("Escape")
  await expect(dialog).toBeHidden()
})

test("a menu with no recipe offers no recipe button", async ({ page }) => {
  await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Restes du frigo")
  await placeMenu(page, "Restes du frigo", /^Jeudi midi/)

  await tab(page, "La semaine").click()
  await expect(weekStrip(page).getByText("Restes du frigo")).toBeVisible()
  await expect(page.getByRole("button", { name: /^Recette/ })).toHaveCount(0)
})

test("screenshots survive a reload", async ({ page }) => {
  const url = await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Tarte aux poireaux")
  await openRecipeEditor(page, "Tarte aux poireaux")
  await page
    .getByLabel("Ajouter des captures de la recette")
    .setInputFiles([fixture("recette-1.png")])
  await expect(page.getByRole("button", { name: /Retirer l'image/ })).toHaveCount(1)
  await waitForStorageFlush(page, docIdOf(url))

  await page.reload()
  await tab(page, "Planifier").click()

  // The form folds itself away again, so the summary is what reports the photo.
  const card = menuCard(page, "Tarte aux poireaux")
  await expect(card.getByRole("button", { name: "Recette · 1 capture" })).toBeVisible()
  await openRecipeEditor(page, "Tarte aux poireaux")
  await expect(card.getByRole("button", { name: /Retirer l'image/ })).toHaveCount(1)
})

test("clicking anywhere on the menu opens its recipe", async ({ page }) => {
  await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Blanquette")
  await menuCard(page, "Blanquette").getByLabel("Description").fill("Recette de ma grand-mère")
  await openRecipeEditor(page, "Blanquette")
  await page.getByLabel("Texte de la recette").fill("Faire revenir le veau.")

  // Place it on today so it lands on a hero card rather than the strip.
  const DAYS = ["Lundi", "Mardi", "Mercredi", "Jeudi", "Vendredi", "Samedi", "Dimanche"]
  const today = DAYS[(new Date().getDay() + 6) % 7]
  await placeMenu(page, "Blanquette", new RegExp(`^${today} soir`))

  await tab(page, "La semaine").click()
  const dialog = page.getByRole("dialog")
  await expect(dialog).toBeHidden()

  // Not the "Recette" hint — the description, i.e. anywhere on the card.
  await page.getByText("Recette de ma grand-mère").click()
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText("Faire revenir le veau.")).toBeVisible()

  await dialog.getByRole("button", { name: "Fermer la recette" }).click()
  await expect(dialog).toBeHidden()
})
