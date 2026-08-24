import { expect, test } from "@playwright/test"
import {
  addMenu,
  bootFresh,
  docIdOf,
  waitForStorageFlush,
  placeMenu,
  planning,
  tab,
  weekStrip,
  shareInvitation,
} from "./helpers"

test("the plan survives a reload (IndexedDB)", async ({ page }) => {
  const url = await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Poulet rôti")
  await placeMenu(page, "Poulet rôti", /^Jeudi soir/)

  await expect(
    planning(page).slots.getByRole("button", { name: "Jeudi soir : Poulet rôti" }),
  ).toBeVisible()
  await waitForStorageFlush(page, docIdOf(url))

  await page.reload()
  const reopened = await page.evaluate(() => localStorage.getItem("14-menus:last-doc"))
  expect(docIdOf(reopened ?? "")).toBe(docIdOf(url))
  await tab(page, "La semaine").click()
  await expect(weekStrip(page).getByText("Poulet rôti")).toBeVisible()
})

test("two tabs of the same browser stay in step (BroadcastChannel)", async ({ page, context }) => {
  await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Chili sin carne")
  await placeMenu(page, "Chili sin carne", /^Samedi soir/)

  const second = await context.newPage()
  await second.goto("/")
  await expect(weekStrip(second).getByText("Chili sin carne")).toBeVisible()

  // And an edit in the second tab reaches the first without a reload.
  await tab(second, "Planifier").click()
  await addMenu(second, "Tarte aux pommes")
  await expect(page.getByRole("button", { name: /^Tarte aux pommes/ })).toBeVisible({
    timeout: 10_000,
  })
})

/**
 * A second browser context shares no IndexedDB and no BroadcastChannel with the
 * first, so the only path between them is the public relay. This is the one
 * test that needs the network, and propagation through a shared public server
 * is neither instant nor consistent — observed between 3 and 60 seconds — so the
 * second device retries, the way a person would, on a budget that will not turn
 * the suite into a coin flip. Exclude it with `--grep-invert @network`.
 */
test("a second device picks the plan up from the relay @network", async ({ page, browser }) => {
  test.setTimeout(180_000)
  await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Ratatouille")
  await placeMenu(page, "Ratatouille", /^Dimanche midi/)

  const invitation = await shareInvitation(page)
  const otherDevice = await browser.newContext()
  const otherPage = await otherDevice.newPage()
  try {
    await expect
      .poll(
        async () => {
          await otherPage.goto(invitation)
          await otherPage.waitForTimeout(2000)
          return weekStrip(otherPage).getByText("Ratatouille").count()
        },
        {
          timeout: 150_000,
          intervals: Array(50).fill(3000),
          message: "the plan never reached the second device via sync.automerge.org",
        },
      )
      .toBeGreaterThan(0)
  } finally {
    await otherDevice.close()
  }
})

/**
 * Opening a shared link on a device that cannot reach the relay must not dead
 * end: the plan may simply not have propagated yet, so retrying has to be an
 * option alongside throwing the link away.
 */
test("a link whose document cannot be fetched offers a retry, not just a reset", async ({
  page,
  browser,
}) => {
  test.slow()
  const url = await bootFresh(page)

  const invitation = await shareInvitation(page)
  const isolated = await browser.newContext()
  const other = await isolated.newPage()
  // No shared storage, no shared BroadcastChannel, and now no relay either.
  await other.routeWebSocket(/sync\.automerge\.org/, (ws) => ws.close())

  try {
    await other.goto(invitation)
    await expect(other.getByText(/introuvable/)).toBeVisible({ timeout: 30_000 })
    await expect(other.getByRole("button", { name: "Réessayer" })).toBeVisible()

    await other.getByRole("button", { name: "Repartir de zéro" }).click()
    await expect(tab(other, "Planifier")).toBeVisible()
    const fresh = await other.evaluate(() => localStorage.getItem("14-menus:last-doc"))
    expect(docIdOf(fresh ?? "")).not.toBe(docIdOf(url))
  } finally {
    await isolated.close()
  }
})
