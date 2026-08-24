import { expect, test } from "@playwright/test"
import { addMenu, bootFresh, docIdOf, placeMenu, tab, waitForStorageFlush, weekStrip } from "./helpers"

const BUILT = process.env.E2E_TARGET === "preview"

test("the manifest describes an installable app", async ({ page, request }) => {
  test.skip(!BUILT, "the manifest is only emitted by the production build")
  await bootFresh(page)

  const href = await page.locator("link[rel=manifest]").getAttribute("href")
  expect(href).toBeTruthy()

  const manifest = await (await request.get(new URL(href!, page.url()).toString())).json()
  expect(manifest.name).toBe("14 menus")
  expect(manifest.display).toBe("standalone")
  expect(manifest.start_url).toBeTruthy()
  expect(manifest.icons.map((i: { sizes: string }) => i.sizes)).toContain("512x512")
  expect(manifest.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true)
})

test("every declared icon exists and is ours, not the scaffold's", async ({ page, request }) => {
  await bootFresh(page)

  const links = await page.locator("link[rel~=icon], link[rel=apple-touch-icon]").all()
  expect(links.length).toBeGreaterThanOrEqual(3)

  for (const link of links) {
    const href = await link.getAttribute("href")
    const response = await request.get(new URL(href!, page.url()).toString())
    expect(response.status(), `${href} should be served`).toBe(200)
    expect(Number(response.headers()["content-length"] ?? 1), `${href} should not be empty`)
      .toBeGreaterThan(0)
  }

  // The Vite starter ships a purple logo; ours is the accent orange.
  const favicon = await (await request.get(new URL("/favicon.svg", page.url()).toString())).text()
  expect(favicon).toContain("#b4531f")
  expect(favicon).not.toContain("863bff")
})

test("the plan is readable with the network off", async ({ page, context }) => {
  test.skip(!BUILT, "the service worker is only built for production")
  const url = await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Poulet au citron")
  await placeMenu(page, "Poulet au citron", /^Mardi soir/)
  await waitForStorageFlush(page, docIdOf(url))

  // Wait for the service worker to be in charge before pulling the plug.
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => undefined))
  await page.reload()
  await expect
    .poll(() => page.evaluate(() => Boolean(navigator.serviceWorker.controller)))
    .toBe(true)

  await context.setOffline(true)
  try {
    await page.reload()
    await tab(page, "La semaine").click()
    await expect(weekStrip(page).getByText("Poulet au citron")).toBeVisible()
  } finally {
    await context.setOffline(false)
  }
})

test("launching at the start URL reopens the last plan instead of a blank one", async ({
  page,
}) => {
  const url = await bootFresh(page)
  await tab(page, "Planifier").click()
  await addMenu(page, "Chou farci")
  await placeMenu(page, "Chou farci", /^Vendredi midi/)
  await waitForStorageFlush(page, docIdOf(url))

  // What an installed app does: open the clean start_url and recall local state.
  await page.goto("/")
  await expect(page).toHaveURL((current) => current.search === "" && current.hash === "")
  const reopened = await page.evaluate(() => localStorage.getItem("14-menus:last-doc"))
  expect(docIdOf(reopened ?? "")).toBe(docIdOf(url))
  await tab(page, "La semaine").click()
  await expect(weekStrip(page).getByText("Chou farci")).toBeVisible()
})
