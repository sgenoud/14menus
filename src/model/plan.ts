import { addWeeks } from "./dates"
import { emptyWeek } from "./init"
import type { DayKey, MenuPlanDoc, Slot, SlotKey, SlotKeyInPlan, StoredMenu, Week } from "./types"
import { ALL_SLOTS } from "./weeks"

const ALL_ENABLED = (1 << ALL_SLOTS.length) - 1

export function slotKey(monday: string, day: DayKey, slot: SlotKey): SlotKeyInPlan {
  return `${monday}:${day}:${slot}`
}

export function templateMask(isEnabled: (day: DayKey, slot: SlotKey) => boolean): number {
  return ALL_SLOTS.reduce((mask, { day, slot }, index) =>
    isEnabled(day, slot) ? mask | (1 << index) : mask, 0)
}

export function nextWeekKey(doc: MenuPlanDoc, monday: string): string {
  const last = Object.keys(doc.weekTemplates).sort().at(-1)
  return addWeeks(last && last > monday ? last : monday, 1)
}

/** The current Monday is always available to plan, even if it isn't saved yet. */
export function upcomingWeekKeys(doc: MenuPlanDoc, monday: string): string[] {
  return [monday, ...Object.keys(doc.weekTemplates).filter((key) => key > monday).sort()]
}

/** Inherit the closest earlier week's effective layout, but never its assignments. */
export function weekTemplate(doc: MenuPlanDoc, monday: string): number {
  const saved = doc.weekTemplates[monday]
  if (saved !== undefined) return saved
  const previous = Object.keys(doc.weekTemplates).filter((key) => key < monday).sort().at(-1)
  if (!previous) return ALL_ENABLED
  const template = doc.weekTemplates[previous]
  return templateMask((day, slot) => getSlot(doc, previous, day, slot, template).enabled)
}

export function getSlot(
  doc: MenuPlanDoc,
  monday: string,
  day: DayKey,
  slot: SlotKey,
  template = weekTemplate(doc, monday),
): Slot {
  const override = doc.slots[slotKey(monday, day, slot)]
  if (override === undefined) {
    const index = ALL_SLOTS.findIndex((ref) => ref.day === day && ref.slot === slot)
    return { enabled: Boolean(template & (1 << index)), menuId: null }
  }
  if (override === false) return { enabled: false, menuId: null }
  const id = override?.val
  // A concurrent assignment can arrive after the menu it refers to was deleted.
  return { enabled: true, menuId: id && doc.menus[id]?.monday === monday ? id : null }
}

export function weekMenus(doc: MenuPlanDoc, monday: string): StoredMenu[] {
  return Object.values(doc.menus).filter((menu) => menu.monday === monday)
}

/** Project a saved or virtual week without mutating the document. */
export function getWeek(doc: MenuPlanDoc, monday: string): Week {
  const week = emptyWeek(monday)
  const template = weekTemplate(doc, monday)
  for (const { day, slot } of ALL_SLOTS) {
    week.days[day][slot] = getSlot(doc, monday, day, slot, template)
  }
  week.menus = weekMenus(doc, monday).sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0))
  return week
}
