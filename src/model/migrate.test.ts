import { change, clone, from, getHeads, merge, save, type Doc } from "@automerge/automerge"
import { getConflicts, Repo } from "@automerge/react"
import { afterEach, describe, expect, it } from "vitest"
import { emptyMenu, emptyWeek } from "./init"
import { migrateV1ToV2 } from "./migrate"
import { getWeek, slotKey } from "./plan"
import type { LegacyPlanDoc, MenuPlanDoc, StoredPlan } from "./types"

const PAST = "2026-08-24"
const MONDAY = "2026-08-31"

function forks() {
  const base = from<LegacyPlanDoc>({ weeks: { [PAST]: emptyWeek(PAST) } })
  return ["01", "02"].map((actor) => change(clone(base, { actor }), (doc) => {
    doc.weeks[MONDAY] = emptyWeek(MONDAY)
  }))
}

describe("legacy upgrade", () => {
  const repos: Repo[] = []
  afterEach(async () => {
    await Promise.all(repos.splice(0).map((repo) => repo.shutdown()))
  })

  function upgrade(legacy: Doc<LegacyPlanDoc>) {
    const repo = new Repo()
    repos.push(repo)
    const handle = repo.import<StoredPlan>(save(legacy))
    const url = handle.url
    migrateV1ToV2(handle)
    expect(handle.url).toBe(url)
    const doc = handle.doc()
    expect(doc.schemaVersion).toBe(2)
    return { doc: doc as MenuPlanDoc, handle }
  }

  it("recovers a hidden menu, assignment, inherited layout and recipe bytes without changing v1", () => {
    const old = emptyWeek(PAST)
    old.menus.push(emptyMenu({ title: "Semaine passée" }))
    const bytes = new Uint8Array([22, 21, 3])
    const menu = emptyMenu({
      title: "Gratin",
      recipe: { link: "https://example.com/gratin", text: "Au four", photos: [{ id: "p", mimeType: "image/webp", data: bytes }] },
      tags: ["légumes"],
    })
    const base = from<LegacyPlanDoc>({ weeks: { [PAST]: old } })
    const planned = change(clone(base, { actor: "01" }), (doc) => {
      const week = emptyWeek(MONDAY)
      week.days.wed.midday.enabled = false
      doc.weeks[MONDAY] = week
    })
    const filled = change(planned, (doc) => {
      doc.weeks[MONDAY].menus.push(menu)
      doc.weeks[MONDAY].days.mon.evening.menuId = menu.id
    })
    const blank = change(clone(base, { actor: "02" }), (doc) => { doc.weeks[MONDAY] = emptyWeek(MONDAY) })
    const legacy = merge(filled, blank)
    expect(legacy.weeks[MONDAY].menus).toEqual([])

    const { doc, handle } = upgrade(legacy)
    expect(doc.weeks).toEqual(legacy.weeks)
    expect(getConflicts(doc.weeks!, MONDAY)).toEqual(getConflicts(legacy.weeks, MONDAY))
    expect(Object.keys(doc.weekTemplates)).toEqual([PAST, MONDAY])
    expect(getWeek(doc, PAST).menus.map((m) => m.title)).toEqual(["Semaine passée"])
    const recovered = getWeek(doc, MONDAY)
    expect(recovered.menus[0]).toMatchObject(menu)
    expect(recovered.days.mon.evening.menuId).toBe(menu.id)
    expect(recovered.days.wed.midday.enabled).toBe(false)
    expect(doc.migrationSlotConflicts).toBeUndefined()

    const heads = getHeads(doc)
    migrateV1ToV2(handle)
    expect(getHeads(handle.doc())).toEqual(heads)
  })

  it("combines non-overlapping edits and reports an explicit clear competing with an assignment", () => {
    const [a, b] = forks()
    const gratin = emptyMenu({ title: "Gratin" })
    const soup = emptyMenu({ title: "Soupe" })
    const planned = change(a, (doc) => {
      doc.weeks[MONDAY].menus.push(gratin)
      doc.weeks[MONDAY].days.mon.evening.menuId = gratin.id
      doc.weeks[MONDAY].days.wed.evening.menuId = gratin.id
    })
    const other = change(b, (doc) => {
      doc.weeks[MONDAY].menus.push(soup)
      doc.weeks[MONDAY].days.mon.evening.menuId = soup.id
      doc.weeks[MONDAY].days.tue.midday.enabled = false
    })
    const cleared = change(other, (doc) => { doc.weeks[MONDAY].days.mon.evening.menuId = null })
    const { doc } = upgrade(merge(planned, cleared))
    const week = getWeek(doc, MONDAY)
    expect(week.menus.map((m) => m.title)).toEqual(["Soupe", "Gratin"])
    expect(week.days.mon.evening.menuId).toBeNull()
    expect(week.days.wed.evening.menuId).toBe(gratin.id)
    expect(week.days.tue.midday.enabled).toBe(false)
    expect(doc.migrationSlotConflicts).toEqual([slotKey(MONDAY, "mon", "evening")])
  })
})
