import { change, clone, from, merge, save } from "@automerge/automerge"
import { generateAutomergeUrl } from "@automerge/react"
import { expect, test, type Page } from "@playwright/test"
import { emptyMenu, emptyWeek } from "../src/model/init"
import type { LegacyPlanDoc } from "../src/model/types"
import { docIdOf, tab, waitForStorageFlush, weekStrip } from "./helpers"

const PREVIOUS = "2026-08-24"
const MONDAY = "2026-08-31"
const BEFORE_UPGRADE = "/__legacy_fixture"

/** Seed an installed v1 plan using the repo's IndexedDB snapshot format. */
async function seedLegacyPlan(page: Page, withSlotConflict = false) {
  const legacy = from<LegacyPlanDoc>({ weeks: { [PREVIOUS]: emptyWeek(PREVIOUS) } })
  const planned = change(clone(legacy, { actor: "01" }), (doc) => { doc.weeks[MONDAY] = emptyWeek(MONDAY) })
  const filled = change(planned, (doc) => {
    const menu = emptyMenu({ title: "Gratin retrouvé" })
    doc.weeks[MONDAY].menus.push(menu)
    doc.weeks[MONDAY].days.mon.evening.menuId = menu.id
    if (withSlotConflict) doc.weeks[MONDAY].days.tue.midday.enabled = false
  })
  const stale = change(clone(legacy, { actor: "02" }), (doc) => { doc.weeks[MONDAY] = emptyWeek(MONDAY) })
  const alternative = withSlotConflict ? change(stale, (doc) => {
    const menu = emptyMenu({ title: "Soupe" })
    doc.weeks[MONDAY].menus.push(menu)
    doc.weeks[MONDAY].days.tue.midday.menuId = menu.id
  }) : stale
  const conflicting = merge(filled, alternative)
  expect(conflicting.weeks[MONDAY].menus).toHaveLength(withSlotConflict ? 1 : 0)

  const url = generateAutomergeUrl()
  const key = [docIdOf(url), "snapshot", "legacy-fixture"]
  await page.route(`**${BEFORE_UPGRADE}`, (route) => route.fulfill({ contentType: "text/html", body: "" }))
  await page.goto(BEFORE_UPGRADE)
  await page.evaluate(async ({ key, url, binary }) => {
    const db = await new Promise<IDBDatabase>((resolve, reject) => {
      const request = indexedDB.open("menu-planner", 1)
      request.onupgradeneeded = () => request.result.createObjectStore("documents")
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(request.error)
    })
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction("documents", "readwrite")
      tx.objectStore("documents").put({ key, binary: new Uint8Array(binary) }, key)
      tx.oncomplete = () => resolve()
      tx.onerror = () => reject(tx.error)
    })
    db.close()
    localStorage.setItem("14-menus:last-doc", url)
  }, { key, url, binary: [...save(conflicting)] })
  return url
}

test("upgrading the same plan recovers a hidden week and syncs to a waiting tab", async ({ page, context }) => {
  const url = await seedLegacyPlan(page)
  const other = await context.newPage()
  for (const tabPage of [page, other]) {
    await tabPage.clock.setFixedTime(new Date(2026, 7, 31, 12))
    await tabPage.goto("/")
    await expect(tabPage.getByRole("button", { name: "Mettre à niveau le plan" })).toBeVisible()
    await expect(tab(tabPage, "Planifier")).toHaveCount(0)
  }

  await page.getByRole("button", { name: "Mettre à niveau le plan" }).click()
  for (const tabPage of [page, other]) {
    await expect(weekStrip(tabPage).getByText("Gratin retrouvé")).toBeVisible()
    await expect(tabPage.getByRole("button", { name: "Mettre à niveau le plan" })).toHaveCount(0)
    expect(await tabPage.evaluate(() => localStorage.getItem("14-menus:last-doc"))).toBe(url)
  }
  await waitForStorageFlush(page, docIdOf(url))
  await page.reload()
  await expect(weekStrip(page).getByText("Gratin retrouvé")).toBeVisible()
})

test("a dismissed migration summary doesn't reopen on reload", async ({ page }) => {
  const url = await seedLegacyPlan(page, true)
  await page.clock.setFixedTime(new Date(2026, 7, 31, 12))
  await page.goto("/")
  await page.getByRole("button", { name: "Mettre à niveau le plan" }).click()
  const review = page.getByRole("complementary", { name: "Créneaux à vérifier après la mise à niveau" })
  await expect(review).toContainText("Mardi midi")
  await waitForStorageFlush(page, docIdOf(url))

  // Leave the summary visible until explicitly dismissed.
  await page.reload()
  await expect(review).toBeVisible()
  await review.getByRole("button", { name: "Masquer ce résumé" }).click()
  await expect(review).toHaveCount(0)

  await page.reload()
  await expect(weekStrip(page).getByText("Gratin retrouvé")).toBeVisible()
  await expect(review).toHaveCount(0)
})
