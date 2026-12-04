import { describe, expect, it } from "vitest"
import { emptyMenu, initialDoc, newId } from "./init"
import { addMenu, assignMenu, deleteMenu, saveWeek, setWeekStartDay, toggleSlot } from "./mutations"
import { getWeek, nextWeekKey, pastMenuGroups, planningSlotKey, upcomingWeekKeys } from "./plan"
import { addDays, addWeeks, dayOrderFrom, fromIso, mondayOf, planningWeekKey, planningWeekStart, weeksBetween } from "./dates"
import {
  DAY_ORDER,
  hasRecipe,
  nextDayKey,
  todayDayKey,
  unassignedMenus,
  unfilledSlots,
} from "./weeks"

/**
 * Text mutations are covered by Automerge's `updateText` and need a real
 * document; everything else is pure and runs against plain objects.
 */

const MONDAY = "2026-08-24"

describe("todayDayKey", () => {
  it("remaps JS Sunday-first days onto a Monday-first week", () => {
    const days = Array.from({ length: 7 }, (_, i) => todayDayKey(new Date(2026, 7, 24 + i)))
    expect(days).toEqual(DAY_ORDER)
  })
})

describe("nextDayKey", () => {
  it("wraps from Sunday back to Monday", () => {
    expect(nextDayKey("sat")).toBe("sun")
    expect(nextDayKey("sun")).toBe("mon")
  })
})

describe("mondayOf", () => {
  it("returns the same Monday for every day of a week", () => {
    const week = Array.from({ length: 7 }, (_, i) => mondayOf(new Date(2026, 7, 24 + i)))
    expect(week).toEqual(Array(7).fill(MONDAY))
  })

  it("treats Sunday as the end of its week, not the start of the next", () => {
    expect(mondayOf(new Date(2026, 7, 30))).toBe(MONDAY)
    expect(mondayOf(new Date(2026, 7, 31))).toBe("2026-08-31")
  })

  it("crosses a month and a year boundary", () => {
    expect(mondayOf(new Date(2027, 0, 1))).toBe("2026-12-28")
  })
})

describe("weeksBetween", () => {
  it("counts whole weeks in both directions", () => {
    expect(weeksBetween(MONDAY, addWeeks(MONDAY, 3))).toBe(3)
    expect(weeksBetween(MONDAY, addWeeks(MONDAY, -2))).toBe(-2)
  })

  it("is unaffected by the daylight saving change", () => {
    // Europe/Paris springs forward on 2026-03-29.
    expect(weeksBetween("2026-03-23", "2026-03-30")).toBe(1)
  })
})

describe("week views", () => {
  it("shows the current Monday without saving an empty week", () => {
    const doc = initialDoc()
    expect(upcomingWeekKeys(doc, MONDAY)).toEqual([MONDAY])
    expect(getWeek(doc, MONDAY).menus).toEqual([])
    expect(doc.weekTemplates).toEqual({})
  })

  it("inherits the closest earlier layout, but not menus or assignments", () => {
    const doc = initialDoc()
    const menu = emptyMenu({ title: "Gratin" })
    toggleSlot(MONDAY, "mon", "midday")(doc)
    addMenu(MONDAY, menu)(doc)
    assignMenu(MONDAY, "mon", "evening", menu.id)(doc)

    const next = getWeek(doc, addWeeks(MONDAY, 1))
    expect(next.days.mon.midday.enabled).toBe(false)
    expect(next.days.mon.evening).toEqual({ enabled: true, menuId: null })
    expect(next.menus).toEqual([])
  })
})

describe("custom week starts", () => {
  it.each(DAY_ORDER)("uses seven real dates and the same storage slot for a week starting on %s", (first) => {
    const doc = initialDoc()
    setWeekStartDay(first)(doc)
    const start = planningWeekStart(MONDAY, first)
    const days = dayOrderFrom(first)
    for (const [index, day] of days.entries()) {
      const date = fromIso(addDays(start, index))
      expect(todayDayKey(date)).toBe(day)
      expect(planningWeekKey(date, first)).toBe(MONDAY)
      expect(planningSlotKey(doc, MONDAY, day, "evening")).toBe(`${mondayOf(date)}:${day}:evening`)
    }
    expect(planningWeekKey(fromIso(addDays(start, 7)), first)).toBe(addWeeks(MONDAY, 1))
  })

  it("keeps meals and overrides on their dates when switching to Tuesday and back", () => {
    const doc = initialDoc()
    const next = addWeeks(MONDAY, 1)
    const menu = emptyMenu({ title: "Gratin" })
    addMenu(next, menu)(doc)
    assignMenu(next, "mon", "evening", menu.id)(doc)
    toggleSlot(next, "mon", "midday")(doc)

    setWeekStartDay("tue")(doc)
    expect(getWeek(doc, MONDAY).startDate).toBe("2026-08-25")
    expect(getWeek(doc, MONDAY).days.mon).toEqual({
      midday: { enabled: false, menuId: null },
      evening: { enabled: true, menuId: menu.id },
    })
    expect(getWeek(doc, MONDAY).menus.map(({ id }) => id)).toContain(menu.id)
    expect(getWeek(doc, next).days.mon.evening.menuId).toBeNull()
    assignMenu(MONDAY, "sun", "midday", menu.id, "tue")(doc)

    setWeekStartDay("mon")(doc)
    expect(getWeek(doc, next).days.mon.evening.menuId).toBe(menu.id)
    expect(getWeek(doc, MONDAY).days.sun.midday.menuId).toBe(menu.id)
    deleteMenu(menu.id)(doc)
    expect(getWeek(doc, MONDAY).days.sun.midday.menuId).toBeNull()
    expect(getWeek(doc, next).days.mon.evening.menuId).toBeNull()
  })

  it("inherits the closing Monday's layout without inheriting its assignments", () => {
    const doc = initialDoc()
    setWeekStartDay("tue")(doc)
    toggleSlot(MONDAY, "mon", "midday", "tue")(doc)
    expect(getWeek(doc, addWeeks(MONDAY, 1)).days.mon.midday).toEqual({ enabled: false, menuId: null })
  })

  it("does not write to a different Monday from a stale view", () => {
    const doc = initialDoc()
    setWeekStartDay("tue")(doc)
    toggleSlot(MONDAY, "mon", "midday", "mon")(doc)
    expect(doc.slots).toEqual({})
  })
})

describe("previous menus", () => {
  it("groups named or recipe-bearing entries newest first, excluding blanks and the target week", () => {
    const doc = initialDoc()
    addMenu(addWeeks(MONDAY, -2), emptyMenu({ title: "Salade" }))(doc)
    addMenu(addWeeks(MONDAY, -1), emptyMenu({ title: "Tarte" }))(doc)
    addMenu(addWeeks(MONDAY, -1), emptyMenu())(doc)
    addMenu(MONDAY, emptyMenu({ title: "Tajine" }))(doc)
    expect(pastMenuGroups(doc, MONDAY).map(({ menus }) => menus.map(({ title }) => title))).toEqual([
      ["Tarte"], ["Salade"],
    ])
  })
})

describe("saveWeek", () => {
  it("freezes the inherited layout without creating any slot overrides", () => {
    const doc = initialDoc()
    const next = addWeeks(MONDAY, 1)
    toggleSlot(MONDAY, "mon", "midday")(doc)
    saveWeek(next)(doc)
    toggleSlot(MONDAY, "mon", "midday")(doc)
    saveWeek(next)(doc)
    expect(getWeek(doc, next).days.mon.midday.enabled).toBe(false)
    expect(Object.keys(doc.slots)).toEqual([`${MONDAY}:mon:midday`])
  })

  it("reserves the Monday after the last saved week", () => {
    const doc = initialDoc()
    saveWeek(nextWeekKey(doc, MONDAY))(doc)
    saveWeek(nextWeekKey(doc, MONDAY))(doc)
    expect(upcomingWeekKeys(doc, MONDAY)).toEqual([MONDAY, addWeeks(MONDAY, 1), addWeeks(MONDAY, 2)])
  })
})

describe("deleteMenu", () => {
  it("clears every slot that referenced the menu", () => {
    const doc = initialDoc()
    const menu = emptyMenu({ title: "Gratin" })
    addMenu(MONDAY, menu)(doc)
    assignMenu(MONDAY, "mon", "evening", menu.id)(doc)
    assignMenu(MONDAY, "wed", "midday", menu.id)(doc)

    deleteMenu(menu.id)(doc)

    expect(getWeek(doc, MONDAY).menus).toHaveLength(0)
    expect(getWeek(doc, MONDAY).days.mon.evening.menuId).toBeNull()
    expect(getWeek(doc, MONDAY).days.wed.midday.menuId).toBeNull()
  })
})

describe("toggleSlot", () => {
  it("drops the menu when a filled slot is disabled", () => {
    const doc = initialDoc()
    const menu = emptyMenu()
    addMenu(MONDAY, menu)(doc)
    assignMenu(MONDAY, "fri", "midday", menu.id)(doc)

    toggleSlot(MONDAY, "fri", "midday")(doc)

    expect(getWeek(doc, MONDAY).days.fri.midday.enabled).toBe(false)
    expect(getWeek(doc, MONDAY).days.fri.midday.menuId).toBeNull()
  })
})

describe("planning progress", () => {
  it("reports menus without a slot and slots without a menu", () => {
    const doc = initialDoc()
    const placed = emptyMenu({ title: "Soupe" })
    const floating = emptyMenu({ title: "Tarte" })
    addMenu(MONDAY, placed)(doc)
    addMenu(MONDAY, floating)(doc)
    assignMenu(MONDAY, "tue", "evening", placed.id)(doc)

    expect(unassignedMenus(getWeek(doc, MONDAY)).map((m) => m.title)).toEqual(["Tarte"])
    expect(unfilledSlots(getWeek(doc, MONDAY))).toHaveLength(13)
  })
})

describe("hasRecipe", () => {
  it("is false for a menu with nothing to show, true for any one part", () => {
    expect(hasRecipe(emptyMenu({ title: "Pâtes" }))).toBe(false)
    expect(hasRecipe(emptyMenu({ recipe: { link: "https://x.test", text: "", photos: [] } }))).toBe(
      true,
    )
    expect(hasRecipe(emptyMenu({ recipe: { link: "", text: "Faire revenir…", photos: [] } }))).toBe(
      true,
    )
    expect(
      hasRecipe(
        emptyMenu({
          recipe: { link: "", text: "", photos: [{ id: "p", data: new Uint8Array(), mimeType: "image/webp" }] },
        }),
      ),
    ).toBe(true)
  })

  it("ignores whitespace-only content", () => {
    expect(hasRecipe(emptyMenu({ recipe: { link: "  ", text: "\n", photos: [] } }))).toBe(false)
  })
})

describe("newId", () => {
  const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/

  it("produces a v4 UUID", () => {
    expect(newId()).toMatch(UUID_V4)
  })

  it("still does when crypto.randomUUID is missing, as on a plain-HTTP origin", () => {
    // `randomUUID` lives on the Crypto prototype, so shadow it with an own
    // property rather than deleting it, then remove the shadow to restore.
    Object.defineProperty(crypto, "randomUUID", { value: undefined, configurable: true })
    try {
      expect(crypto.randomUUID).toBeUndefined()
      const ids = Array.from({ length: 500 }, newId)
      for (const id of ids) expect(id).toMatch(UUID_V4)
      expect(new Set(ids).size).toBe(ids.length)
    } finally {
      // @ts-expect-error — removing the shadow uncovers the real implementation.
      delete crypto.randomUUID
    }
    expect(typeof crypto.randomUUID).toBe("function")
  })
})
