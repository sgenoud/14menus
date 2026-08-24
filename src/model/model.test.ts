import { describe, expect, it } from "vitest"
import { emptyMenu, initialDoc, newId } from "./init"
import { addNextWeek, assignMenu, deleteMenu, ensureWeek, toggleSlot } from "./mutations"
import { addWeeks, mondayOf, weeksBetween } from "./dates"
import {
  DAY_ORDER,
  hasRecipe,
  nextDayKey,
  todayDayKey,
  unassignedMenus,
  unfilledSlots,
  weekKeys,
} from "./weeks"

/**
 * Text mutations are covered by Automerge's `updateText` and need a real
 * document; everything else is pure and runs against plain objects.
 */

const MONDAY = "2026-08-24"

function docWithCurrentWeek() {
  return initialDoc(new Date(2026, 7, 26)) // a Wednesday
}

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

describe("initialDoc", () => {
  it("seeds the week containing today, keyed by its Monday", () => {
    expect(weekKeys(docWithCurrentWeek())).toEqual([MONDAY])
  })
})

describe("ensureWeek", () => {
  it("inherits the slot configuration of the closest earlier week", () => {
    const doc = docWithCurrentWeek()
    toggleSlot(MONDAY, "mon", "midday")(doc)
    doc.weeks[MONDAY].menus.push(emptyMenu())

    ensureWeek(addWeeks(MONDAY, 1))(doc)

    const next = doc.weeks[addWeeks(MONDAY, 1)]
    expect(next.days.mon.midday.enabled).toBe(false)
    expect(next.days.mon.evening.enabled).toBe(true)
    expect(next.menus).toEqual([])
  })

  it("leaves an existing week alone, so it is safe to run on every mount", () => {
    const doc = docWithCurrentWeek()
    const menu = emptyMenu({ title: "Gratin" })
    doc.weeks[MONDAY].menus.push(menu)

    ensureWeek(MONDAY)(doc)

    expect(doc.weeks[MONDAY].menus).toHaveLength(1)
  })
})

describe("addNextWeek", () => {
  it("appends the week after the last one on file", () => {
    const doc = docWithCurrentWeek()
    addNextWeek(MONDAY)(doc)
    addNextWeek(MONDAY)(doc)

    expect(weekKeys(doc)).toEqual([MONDAY, addWeeks(MONDAY, 1), addWeeks(MONDAY, 2)])
  })
})

describe("deleteMenu", () => {
  it("clears every slot that referenced the menu", () => {
    const doc = docWithCurrentWeek()
    const menu = emptyMenu({ title: "Gratin" })
    doc.weeks[MONDAY].menus.push(menu)
    assignMenu(MONDAY, "mon", "evening", menu.id)(doc)
    assignMenu(MONDAY, "wed", "midday", menu.id)(doc)

    deleteMenu(MONDAY, menu.id)(doc)

    expect(doc.weeks[MONDAY].menus).toHaveLength(0)
    expect(doc.weeks[MONDAY].days.mon.evening.menuId).toBeNull()
    expect(doc.weeks[MONDAY].days.wed.midday.menuId).toBeNull()
  })
})

describe("toggleSlot", () => {
  it("drops the menu when a filled slot is disabled", () => {
    const doc = docWithCurrentWeek()
    const menu = emptyMenu()
    doc.weeks[MONDAY].menus.push(menu)
    assignMenu(MONDAY, "fri", "midday", menu.id)(doc)

    toggleSlot(MONDAY, "fri", "midday")(doc)

    expect(doc.weeks[MONDAY].days.fri.midday.enabled).toBe(false)
    expect(doc.weeks[MONDAY].days.fri.midday.menuId).toBeNull()
  })
})

describe("planning progress", () => {
  it("reports menus without a slot and slots without a menu", () => {
    const doc = docWithCurrentWeek()
    const placed = emptyMenu({ title: "Soupe" })
    const floating = emptyMenu({ title: "Tarte" })
    doc.weeks[MONDAY].menus.push(placed, floating)
    assignMenu(MONDAY, "tue", "evening", placed.id)(doc)

    expect(unassignedMenus(doc.weeks[MONDAY]).map((m) => m.title)).toEqual(["Tarte"])
    expect(unfilledSlots(doc.weeks[MONDAY])).toHaveLength(13)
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
