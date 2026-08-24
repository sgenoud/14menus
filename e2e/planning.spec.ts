import { expect, test } from "@playwright/test"
import {
  acceptDialogs,
  addMenu,
  bootFresh,
  menuCard,
  placeMenu,
  planning,
  tab,
  weekStrip,
} from "./helpers"

test("boots with a local document and a clean page URL", async ({ page }) => {
  const document = await bootFresh(page)
  expect(document).toMatch(/^automerge:/)
  expect(new URL(page.url()).search).toBe("")
  expect(new URL(page.url()).hash).toBe("")
  await expect(page.getByText("Aujourd'hui")).toBeVisible()
  await expect(page.getByText("Demain")).toBeVisible()
})

test("plans a week end to end and shows it on the week screen", async ({ page }) => {
  acceptDialogs(page)
  await bootFresh(page)
  await tab(page, "Planifier").click()

  const { slotToggles, slots } = planning(page)
  await expect(page.getByRole("tab", { name: "Cette semaine" })).toHaveAttribute(
    "aria-selected",
    "true",
  )

  // Step 1 — nobody is home for lunch on Tuesday.
  await expect(page.getByText("14 repas à préparer cette semaine.")).toBeVisible()
  await slotToggles.getByRole("button", { name: "Créneau Mardi midi" }).click()
  await expect(page.getByText("13 repas à préparer cette semaine.")).toBeVisible()

  // Step 2 — enter the menus, no day attached yet.
  await addMenu(page, "Gratin de courgettes")
  await addMenu(page, "Soupe de potiron")

  // Step 3 — place them.
  await placeMenu(page, "Gratin de courgettes", /^Mercredi soir/)
  await placeMenu(page, "Soupe de potiron", /^Vendredi midi/)
  await expect(
    slots.getByRole("button", { name: "Mercredi soir : Gratin de courgettes" }),
  ).toBeVisible()

  // A disabled slot offers nothing to fill.
  await expect(slots.getByRole("button", { name: /^Mardi midi/ })).toHaveCount(0)

  await tab(page, "La semaine").click()
  await expect(weekStrip(page).getByText("Gratin de courgettes")).toBeVisible()
  await expect(weekStrip(page).getByText("Soupe de potiron")).toBeVisible()
})

test("a menu can fill several slots, and deleting it empties every one", async ({ page }) => {
  acceptDialogs(page)
  await bootFresh(page)
  await tab(page, "Planifier").click()

  const { pool, slots } = planning(page)
  await addMenu(page, "Restes")
  await addMenu(page, "Salade")
  await placeMenu(page, "Restes", /^Lundi soir/)
  await placeMenu(page, "Restes", /^Mardi soir/)
  await placeMenu(page, "Salade", /^Mercredi midi/)

  // The pool chip counts its placements.
  await expect(pool.getByRole("button", { name: "Restes ×2" })).toBeVisible()

  // Deleting the menu must empty both of its slots and leave the other alone.
  await page
    .getByRole("listitem")
    .filter({ has: page.getByRole("textbox", { name: "Titre du menu" }) })
    .filter({ hasText: "Lundi soir" })
    .getByRole("button", { name: "Supprimer" })
    .click()

  await expect(slots.getByRole("button", { name: "Lundi soir : vide" })).toBeVisible()
  await expect(slots.getByRole("button", { name: "Mardi soir : vide" })).toBeVisible()
  await expect(slots.getByRole("button", { name: "Mercredi midi : Salade" })).toBeVisible()
  await expect(pool.getByRole("button")).toHaveCount(1)
})

test("adding a menu hands the caret straight to its title", async ({ page }) => {
  await bootFresh(page)
  await tab(page, "Planifier").click()

  await page.getByRole("button", { name: "+ Ajouter un menu" }).click()
  await expect(page.getByLabel("Titre du menu")).toBeFocused()

  // Typing goes into the new card without touching the mouse.
  await page.keyboard.type("Soupe à l'oignon")
  await expect(menuCard(page, "Soupe à l'oignon")).toBeVisible()

  // And again, on the card that was just added rather than the first one.
  await page.getByRole("button", { name: "+ Ajouter un menu" }).click()
  await page.keyboard.type("Tarte fine")
  await expect(menuCard(page, "Tarte fine")).toBeVisible()
  await expect(menuCard(page, "Soupe à l'oignon")).toBeVisible()
})

test("the description starts on one line and grows with what is typed", async ({ page }) => {
  await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Blanquette")

  const description = menuCard(page, "Blanquette").getByLabel("Description")
  const heightOf = () => description.evaluate((el) => el.getBoundingClientRect().height)

  const oneLine = await heightOf()
  const title = await menuCard(page, "Blanquette").getByLabel("Titre du menu").evaluate(
    (el) => el.getBoundingClientRect().height,
  )
  // One line of a smaller font: shorter than the title input above it.
  expect(oneLine).toBeLessThan(title)

  await description.fill("Une ligne\nDeux lignes\nTrois lignes\nQuatre lignes")
  await expect.poll(heightOf).toBeGreaterThan(oneLine * 2)

  await description.fill("Court")
  await expect.poll(heightOf).toBe(oneLine)
})
