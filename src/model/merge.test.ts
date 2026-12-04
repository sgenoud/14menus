import { change, clone, from, getHeads, merge } from "@automerge/automerge"
import { describe, expect, it } from "vitest"
import { emptyMenu, initialDoc } from "./init"
import { addMenu, assignMenu, deleteMenu, saveWeek, setMenuText, toggleSlot } from "./mutations"
import { getWeek } from "./plan"

const PREVIOUS = "2026-08-24"
const MONDAY = "2026-08-31"

function forks() {
  const base = from(initialDoc())
  return [clone(base, { actor: "01" }), clone(base, { actor: "02" })] as const
}

describe("v2 merge behavior", () => {
  it("doesn't save anything when a stale device views the new week", () => {
    const [a, stale] = forks()
    const menu = emptyMenu({ title: "Gratin" })
    const planned = change(a, (doc) => {
      addMenu(MONDAY, menu)(doc)
      assignMenu(MONDAY, "mon", "evening", menu.id)(doc)
    })

    const heads = getHeads(stale)
    expect(getWeek(stale, MONDAY).menus).toEqual([])
    expect(getHeads(stale)).toEqual(heads)
    const synced = getWeek(merge(stale, planned), MONDAY)
    expect(synced.menus.map((m) => m.title)).toEqual(["Gratin"])
    expect(synced.days.mon.evening.menuId).toBe(menu.id)
  })

  it("merges two offline plans for the same Monday even when their templates differ", () => {
    const [a, b] = forks()
    const gratin = emptyMenu({ title: "Gratin" })
    const soup = emptyMenu({ title: "Soupe" })
    const planned = change(a, (doc) => {
      toggleSlot(PREVIOUS, "fri", "midday")(doc)
      saveWeek(MONDAY)(doc)
      addMenu(MONDAY, gratin)(doc)
      assignMenu(MONDAY, "mon", "evening", gratin.id)(doc)
    })
    const other = change(b, (doc) => {
      saveWeek(MONDAY)(doc)
      addMenu(MONDAY, soup)(doc)
      assignMenu(MONDAY, "tue", "midday", soup.id)(doc)
    })
    expect(planned.weekTemplates[MONDAY]).not.toBe(other.weekTemplates[MONDAY])

    const week = getWeek(merge(clone(planned), other), MONDAY)
    expect(week.menus.map((m) => m.title).sort()).toEqual(["Gratin", "Soupe"])
    expect(week.days.mon.evening.menuId).toBe(gratin.id)
    expect(week.days.tue.midday.menuId).toBe(soup.id)
    expect(getWeek(merge(clone(other), planned), MONDAY)).toEqual(week)
  })

  it("does not edit a different menu when the original list order has changed", () => {
    const first = emptyMenu({ title: "Gratin" })
    const second = emptyMenu({ title: "Soupe" })
    let doc = change(from(initialDoc()), (d) => {
      addMenu(MONDAY, first)(d)
      addMenu(MONDAY, second)(d)
    })
    doc = change(doc, deleteMenu(first.id))
    doc = change(doc, setMenuText(first.id, "title", "Old input"))
    doc = change(doc, setMenuText(second.id, "title", "Velouté"))
    expect(getWeek(doc, MONDAY).menus.map((m) => m.title)).toEqual(["Velouté"])
  })

  it("does not expose a dangling reference after a concurrent delete and assignment", () => {
    const menu = emptyMenu({ title: "Gratin" })
    const base = change(from(initialDoc()), addMenu(MONDAY, menu))
    const deleted = change(clone(base), deleteMenu(menu.id))
    const placed = change(clone(base), assignMenu(MONDAY, "mon", "evening", menu.id))
    const week = getWeek(merge(deleted, placed), MONDAY)
    expect(week.menus).toEqual([])
    expect(week.days.mon.evening).toEqual({ enabled: true, menuId: null })
  })
})
