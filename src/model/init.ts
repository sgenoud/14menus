import type { DayKey, Menu, MenuPlanDoc, Slot, SlotKey, Week } from "./types"
import { DAY_ORDER, SLOT_ORDER } from "./weeks"

/**
 * `crypto.randomUUID` only exists in a secure context, so it is missing when the
 * app is opened over plain HTTP on a LAN address — which is exactly how you
 * reach it from a phone on the same network. These ids only have to be unique
 * within one document, so the same 122 bits from `getRandomValues` will do.
 */
export function newId(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID()

  const bytes = crypto.getRandomValues(new Uint8Array(16))
  bytes[6] = (bytes[6] & 0x0f) | 0x40 // version 4
  bytes[8] = (bytes[8] & 0x3f) | 0x80 // variant 1
  const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("")
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`
}

export function emptyMenu(overrides: Partial<Menu> = {}): Menu {
  return {
    id: newId(),
    title: "",
    description: "",
    recipe: { link: "", text: "", photos: [] },
    tags: [],
    ...overrides,
  }
}

/** An empty week view; this object is never stored in a v2 plan. */
export function emptyWeek(startDate: string): Week {
  const days = {} as Record<DayKey, Record<SlotKey, Slot>>
  for (const day of DAY_ORDER) {
    const slots = {} as Record<SlotKey, Slot>
    for (const slot of SLOT_ORDER) {
      slots[slot] = { enabled: true, menuId: null }
    }
    days[day] = slots
  }
  return { startDate, days, menus: [] }
}

export function initialDoc(): MenuPlanDoc {
  return { schemaVersion: 2, weekTemplates: {}, menus: {}, slots: {} }
}
