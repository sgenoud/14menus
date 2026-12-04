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

test("a large portrait capture keeps its width even if another file in the batch fails", async ({ page }) => {
  await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Gâteau au citron")
  await openRecipeEditor(page, "Gâteau au citron")

  // Mimic a tall phone screenshot: a detailed image above small caption text.
  const width = 1242
  const height = 2688
  const png = await page.evaluate(({ width, height }) => {
    const canvas = document.createElement("canvas")
    canvas.width = width
    canvas.height = height
    const context = canvas.getContext("2d")!
    context.fillStyle = "white"
    context.fillRect(0, 0, width, height)
    const picture = context.createImageData(width, 800)
    let seed = 42
    for (let i = 0; i < picture.data.length; i += 4) {
      seed = Math.imul(seed, 1664525) + 1013904223
      picture.data[i] = seed & 255
      picture.data[i + 1] = (seed >>> 8) & 255
      picture.data[i + 2] = (seed >>> 16) & 255
      picture.data[i + 3] = 255
    }
    context.putImageData(picture, 0, 0)
    context.fillStyle = "black"
    context.font = "24px sans-serif"
    context.fillText("Mélanger ½ c. à café de levure et 150 g de farine.", 30, 880)
    return canvas.toDataURL("image/png").split(",")[1]
  }, { width, height })
  const buffer = Buffer.from(png, "base64")
  expect(buffer.length).toBeGreaterThan(1_500_000)

  const card = menuCard(page, "Gâteau au citron")
  await card.getByLabel("Ajouter des captures de la recette").setInputFiles([
    { name: "illisible.png", mimeType: "image/png", buffer: Buffer.from("not a PNG") },
    { name: "capture.png", mimeType: "image/png", buffer },
  ])
  await expect(card.getByRole("status")).toContainText("illisible.png : Image illisible")
  const photo = card.getByRole("img", { name: "Recette, image 1" })
  await expect(photo).toHaveJSProperty("naturalWidth", width)
  await expect(photo).toHaveJSProperty("naturalHeight", height)
  const storedBytes = await photo.evaluate(async (image: HTMLImageElement) =>
    (await (await fetch(image.src)).blob()).size,
  )
  expect(storedBytes).toBeLessThanOrEqual(1_500_000)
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
