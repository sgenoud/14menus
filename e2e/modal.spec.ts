import { expect, test, type Page } from "@playwright/test"
import { fileURLToPath } from "node:url"
import {
  addMenu,
  bootFresh,
  menuCard,
  openRecipeEditor,
  placeMenu,
  tab,
  weekStrip,
} from "./helpers"

const fixture = (name: string) => fileURLToPath(new URL(`./fixtures/${name}`, import.meta.url))

const pageScrollY = (page: Page) => page.evaluate(() => window.scrollY)

/** The panel rises or fades in; measuring it mid-flight measures nothing. */
async function settled(dialog: ReturnType<Page["getByRole"]>) {
  await dialog.evaluate((el) => Promise.all(el.getAnimations().map((a) => a.finished)))
}

/** A recipe long enough that the viewer has to scroll internally. */
async function planWithLongRecipe(page: Page) {
  await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Gratin de courgettes")
  await openRecipeEditor(page, "Gratin de courgettes")
  await menuCard(page, "Gratin de courgettes")
    .getByLabel("Texte de la recette")
    .fill(Array.from({ length: 60 }, (_, i) => `Étape ${i + 1} de la préparation.`).join("\n"))
  await menuCard(page, "Gratin de courgettes")
    .getByLabel("Ajouter des captures de la recette")
    .setInputFiles([fixture("recette-1.png"), fixture("recette-2.png")])

  // Sunday: the last row of the stacked week strip, so its opener is reliably
  // below the fold on a phone.
  await placeMenu(page, "Gratin de courgettes", /^Dimanche soir/)
  await tab(page, "La semaine").click()
}

test("the page behind a modal neither scrolls nor loses its place", async ({ page }) => {
  // A narrow screen stacks the week into a long column, so the recipe is opened
  // from genuinely down the page — which is when a scroll lock has to earn its
  // keep. (Opening from the header would scroll the page back up first.)
  await page.setViewportSize({ width: 390, height: 700 })
  await planWithLongRecipe(page)

  const opener = weekStrip(page).getByRole("button", { name: /^Recette de/ }).last()
  await opener.scrollIntoViewIfNeeded()
  const before = await pageScrollY(page)
  expect(before).toBeGreaterThan(100)

  // Where a landmark sits on screen. The page is pinned rather than unscrolled,
  // so this, not window.scrollY, is what says whether anything moved.
  const marker = page.getByRole("heading", { name: "Toute la semaine" })
  const markerTop = () => marker.evaluate((el) => el.getBoundingClientRect().top)
  const restingPlace = await markerTop()

  const dialog = page.getByRole("dialog")
  await opener.click()
  await expect(dialog).toBeVisible()
  await settled(dialog)
  expect(await markerTop()).toBeCloseTo(restingPlace, 0)

  // Over the backdrop above the sheet, which is exactly where the page leaks:
  // the sheet's own `overscroll-behavior` covers the area it occupies. Asserted
  // after each wheel, since one up and one down would otherwise cancel out.
  await page.mouse.move(195, 30)
  await page.mouse.wheel(0, -800)
  expect(await markerTop()).toBeCloseTo(restingPlace, 0)
  await page.mouse.wheel(0, 800)
  expect(await markerTop()).toBeCloseTo(restingPlace, 0)

  // Closing gives the page back, exactly where it was.
  await page.getByRole("button", { name: "Fermer la recette" }).click()
  await expect(dialog).toBeHidden()
  expect(await pageScrollY(page)).toBe(before)
  expect(await markerTop()).toBeCloseTo(restingPlace, 0)

  // Scrolling upward, since opening it from down here left us at the very end.
  await page.mouse.wheel(0, -300)
  await expect.poll(() => pageScrollY(page)).toBeLessThan(before)
})

test("scrolling inside the recipe viewer stays inside it", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 600 })
  await planWithLongRecipe(page)

  const before = await pageScrollY(page)
  await page.getByRole("button", { name: /^Recette de/ }).first().click()
  const dialog = page.getByRole("dialog")
  await expect(dialog).toBeVisible()

  await settled(dialog)
  const body = dialog.getByTestId("modal-scroll")
  const scrollTop = () => body.evaluate((el) => el.scrollTop)
  expect(await scrollTop()).toBe(0)

  await body.hover()
  await page.mouse.wheel(0, 800)
  await expect.poll(scrollTop).toBeGreaterThan(100)
  expect(await pageScrollY(page)).toBe(before)

  // Overscrolling at the far end must not chain to the page either.
  await page.mouse.wheel(0, 20000)
  await page.mouse.wheel(0, 4000)
  expect(await pageScrollY(page)).toBe(before)
})

test("on a phone the modal is a sheet resting on the bottom edge", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await bootFresh(page)

  await page.getByRole("button", { name: "Réglages", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Réglages" })
  await expect(dialog).toBeVisible()
  await settled(dialog)

  const box = (await dialog.boundingBox())!
  const viewport = page.viewportSize()!

  // Full width, flush with the bottom, and not taking the whole screen.
  expect(box.x).toBe(0)
  expect(box.width).toBe(viewport.width)
  expect(Math.round(box.y + box.height)).toBe(viewport.height)
  expect(box.y).toBeGreaterThan(0)

  // Rounded at the top only, the way a sheet is.
  const radii = await dialog.evaluate((el) => {
    const s = getComputedStyle(el)
    return [s.borderTopLeftRadius, s.borderBottomLeftRadius]
  })
  expect(parseFloat(radii[0])).toBeGreaterThan(0)
  expect(parseFloat(radii[1])).toBe(0)
})

test("on a wide screen the modal stays a centred panel", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 })
  await bootFresh(page)

  await page.getByRole("button", { name: "Réglages", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Réglages" })
  await expect(dialog).toBeVisible()
  await settled(dialog)

  const box = (await dialog.boundingBox())!
  const viewport = page.viewportSize()!
  expect(box.x).toBeGreaterThan(0)
  expect(box.width).toBeLessThan(viewport.width)
  // Centred, give or take a rounding pixel.
  expect(Math.abs(box.x + box.width / 2 - viewport.width / 2)).toBeLessThan(2)
  expect(Math.abs(box.y + box.height / 2 - viewport.height / 2)).toBeLessThan(2)
})
