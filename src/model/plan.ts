import { addWeeks, DAY_ORDER, planningWeekStart, slotMonday } from "./dates"
import { emptyWeek } from "./init"
import type { DayKey, MenuPlanDoc, Slot, SlotKey, SlotKeyInPlan, StoredMenu, Week } from "./types"
import { ALL_SLOTS, hasRecipe } from "./weeks"

const ALL_ENABLED = (1 << ALL_SLOTS.length) - 1

export function slotKey(monday: string, day: DayKey, slot: SlotKey): SlotKeyInPlan {
  return `${monday}:${day}:${slot}`
}

export function templateMask(isEnabled: (day: DayKey, slot: SlotKey) => boolean): number {
  return ALL_SLOTS.reduce((mask, { day, slot }, index) =>
    isEnabled(day, slot) ? mask | (1 << index) : mask, 0)
}

export function weekStartDay(doc: MenuPlanDoc): DayKey {
  return DAY_ORDER[doc.weekStartOffset ?? 0] ?? "mon"
}

export function planningSlotKey(doc: MenuPlanDoc, weekKey: string, day: DayKey, slot: SlotKey): SlotKeyInPlan {
  return slotKey(slotMonday(weekKey, weekStartDay(doc), day), day, slot)
}

export function nextWeekKey(doc: MenuPlanDoc, monday: string): string {
  const last = Object.keys(doc.weekTemplates).sort().at(-1)
  return addWeeks(last && last > monday ? last : monday, 1)
}

/** The current and selected weeks are available even if they aren't saved yet. */
export function upcomingWeekKeys(doc: MenuPlanDoc, current: string, selected = current): string[] {
  return [...new Set([current, selected, ...Object.keys(doc.weekTemplates)])]
    .filter((key) => key >= current).sort()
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
  const override = doc.slots[planningSlotKey(doc, monday, day, slot)]
  if (override === undefined) {
    const index = ALL_SLOTS.findIndex((ref) => ref.day === day && ref.slot === slot)
    return { enabled: Boolean(template & (1 << index)), menuId: null }
  }
  if (override === false) return { enabled: false, menuId: null }
  const id = override?.val
  // A concurrent assignment can arrive after the menu it refers to was deleted.
  return { enabled: true, menuId: id && Object.hasOwn(doc.menus, id) ? id : null }
}

export function weekMenus(doc: MenuPlanDoc, monday: string): StoredMenu[] {
  return Object.values(doc.menus).filter((menu) => menu.monday === monday)
}

function byMenuOrder(a: StoredMenu, b: StoredMenu): number {
  return a.order - b.order || (a.id < b.id ? -1 : a.id > b.id ? 1 : 0)
}

/** Project a saved or virtual week without mutating the document. */
export function getWeek(doc: MenuPlanDoc, weekKey: string): Week {
  const week = emptyWeek(planningWeekStart(weekKey, weekStartDay(doc)))
  const template = weekTemplate(doc, weekKey)
  const menus = new Map(weekMenus(doc, weekKey).sort(byMenuOrder).map((menu) => [menu.id, menu]))
  for (const { day, slot } of ALL_SLOTS) {
    const target = getSlot(doc, weekKey, day, slot, template)
    week.days[day][slot] = target
    // Changing the start can put an assignment in a different week than its pool.
    if (target.menuId) menus.set(target.menuId, doc.menus[target.menuId])
  }
  week.menus = [...menus.values()]
  return week
}

export function menuSourceId(menu: StoredMenu): string {
  return menu.sourceMenuId?.val ?? menu.id
}

/** The newest previously planned menu lists come first, including unused ideas. */
export function pastMenuGroups(doc: MenuPlanDoc, before: string): { weekKey: string; menus: StoredMenu[] }[] {
  const groups = new Map<string, StoredMenu[]>()
  for (const menu of Object.values(doc.menus)) {
    if (menu.monday >= before || (!menu.title.trim() && !menu.description.trim() && !hasRecipe(menu))) continue
    const menus = groups.get(menu.monday)
    if (menus) menus.push(menu)
    else groups.set(menu.monday, [menu])
  }
  return [...groups.entries()].sort(([a], [b]) => b.localeCompare(a))
    .map(([weekKey, menus]) => ({ weekKey, menus: menus.sort(byMenuOrder) }))
}
