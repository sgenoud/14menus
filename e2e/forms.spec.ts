import { expect, test, type Page } from "@playwright/test"
import { addMenu, bootFresh, menuCard, openRecipeEditor, tab } from "./helpers"

/**
 * iOS Safari zooms the page in when it focuses a field whose text is under 16
 * CSS pixels, which shifts the layout mid-edit. That zoom cannot be reproduced
 * in Chromium, so these tests assert the thing that causes it: no field is
 * allowed below the threshold.
 */
const IOS_ZOOM_THRESHOLD = 16

type Field = { label: string; fontSize: number }

async function fieldsOn(scope: Page | ReturnType<Page["getByRole"]>): Promise<Field[]> {
  return scope.locator("input:not([type=file]), textarea, select").evaluateAll((nodes) =>
    nodes.map((node) => ({
      label:
        node.getAttribute("aria-label") ??
        node.getAttribute("placeholder") ??
        node.tagName.toLowerCase(),
      fontSize: parseFloat(getComputedStyle(node).fontSize),
    })),
  )
}

function expectNoneZoom(fields: Field[], expectedCount: number) {
  expect(fields.length).toBe(expectedCount)
  for (const { label, fontSize } of fields) {
    expect(fontSize, `"${label}" would make iOS zoom on focus`).toBeGreaterThanOrEqual(
      IOS_ZOOM_THRESHOLD,
    )
  }
}

test("no field on the planning screen makes iOS zoom on focus", async ({ page }) => {
  await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Blanquette")
  await openRecipeEditor(page, "Blanquette")

  // Title, description, recipe link, recipe text.
  expectNoneZoom(await fieldsOn(page), 4)
})

test("the description matches the title, which never triggered the zoom", async ({ page }) => {
  await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Blanquette")

  const card = menuCard(page, "Blanquette")
  const sizeOf = (name: string) =>
    card.getByLabel(name).evaluate((el) => parseFloat(getComputedStyle(el).fontSize))

  // The title was always safe; the description now clears the bar too.
  expect(await sizeOf("Titre du menu")).toBeGreaterThanOrEqual(IOS_ZOOM_THRESHOLD)
  expect(await sizeOf("Description")).toBeGreaterThanOrEqual(IOS_ZOOM_THRESHOLD)

  // Still visually secondary to the title, which is the point of the smaller field.
  expect(await sizeOf("Description")).toBeLessThan(await sizeOf("Titre du menu"))
})

test("the description still starts on one line at the larger size", async ({ page }) => {
  await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Blanquette")

  const description = menuCard(page, "Blanquette").getByLabel("Description")
  const heightOf = () => description.evaluate((el) => el.getBoundingClientRect().height)

  const oneLine = await heightOf()
  await description.fill("Une ligne\nDeux lignes\nTrois lignes")
  await expect.poll(heightOf).toBeGreaterThan(oneLine * 2)
  await description.fill("Court")
  await expect.poll(heightOf).toBe(oneLine)
})

test("no field in the settings panel makes iOS zoom on focus", async ({ page }) => {
  await bootFresh(page)
  await page.getByRole("button", { name: "Réglages", exact: true }).click()
  const panel = page.getByRole("dialog", { name: "Réglages" })
  await expect(panel).toBeVisible()

  // Share link, open a plan, relay address.
  expectNoneZoom(await fieldsOn(panel), 3)
})
