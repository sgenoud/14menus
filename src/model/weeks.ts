import type { DayKey, Menu, MenuPlanDoc, SlotKey, Week } from "./types"
import { formatShortDate, formatWeekStart, mondayOf, weeksBetween } from "./dates"

export const DAY_ORDER: DayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]
export const SLOT_ORDER: SlotKey[] = ["midday", "evening"]

export const DAY_LABELS: Record<DayKey, string> = {
  mon: "Lundi",
  tue: "Mardi",
  wed: "Mercredi",
  thu: "Jeudi",
  fri: "Vendredi",
  sat: "Samedi",
  sun: "Dimanche",
}

export const SLOT_LABELS: Record<SlotKey, string> = {
  midday: "Midi",
  evening: "Soir",
}

/**
 * Today's day of week, remapped so the week starts on Monday. This only drives
 * which cards get the spotlight on the current-week screen.
 */
export function todayDayKey(now: Date = new Date()): DayKey {
  return DAY_ORDER[(now.getDay() + 6) % 7]
}

export function nextDayKey(day: DayKey): DayKey {
  return DAY_ORDER[(DAY_ORDER.indexOf(day) + 1) % 7]
}

/** Every week the document holds, oldest first — ISO dates sort chronologically. */
export function weekKeys(doc: MenuPlanDoc): string[] {
  return Object.keys(doc.weeks).sort()
}

/** The weeks worth planning against: this one and anything still to come. */
export function upcomingWeekKeys(doc: MenuPlanDoc, now: Date = new Date()): string[] {
  const monday = mondayOf(now)
  return weekKeys(doc).filter((key) => key >= monday)
}

export function menuById(week: Week, id: string | null): Menu | undefined {
  if (id === null) return undefined
  return week.menus.find((m) => m.id === id)
}

export type SlotRef = { day: DayKey; slot: SlotKey }

/** The fourteen slots of any week, in reading order. */
export const ALL_SLOTS: SlotRef[] = DAY_ORDER.flatMap((day) =>
  SLOT_ORDER.map((slot) => ({ day, slot })),
)

export function enabledSlots(week: Week): SlotRef[] {
  return ALL_SLOTS.filter(({ day, slot }) => week.days[day][slot].enabled)
}

/** Every slot currently filled by this menu — a menu may fill several. */
export function slotsUsingMenu(week: Week, menuId: string): SlotRef[] {
  return ALL_SLOTS.filter(({ day, slot }) => week.days[day][slot].menuId === menuId)
}

export function unassignedMenus(week: Week): Menu[] {
  return week.menus.filter((m) => slotsUsingMenu(week, m.id).length === 0)
}

export function unfilledSlots(week: Week): SlotRef[] {
  return enabledSlots(week).filter(({ day, slot }) => week.days[day][slot].menuId === null)
}

/** Does this menu have anything worth opening the recipe panel for? */
export function hasRecipe(menu: Menu): boolean {
  const { link, text, photos } = menu.recipe
  return link.trim() !== "" || text.trim() !== "" || photos.length > 0
}

/** "lien · texte · 2 captures" — what a collapsed recipe is hiding. */
export function recipeSummary(menu: Menu): string {
  const { link, text, photos } = menu.recipe
  const parts: string[] = []
  if (link.trim()) parts.push("lien")
  if (text.trim()) parts.push("texte")
  if (photos.length) parts.push(`${photos.length} capture${photos.length > 1 ? "s" : ""}`)
  return parts.join(" · ")
}

/** "Cette semaine" while it is worth saying, then the date. */
export function weekTitle(weekKey: string, now: Date = new Date()): string {
  switch (weeksBetween(mondayOf(now), weekKey)) {
    case 0:
      return "Cette semaine"
    case 1:
      return "Semaine prochaine"
    case -1:
      return "Semaine dernière"
    default:
      return formatWeekStart(weekKey, now)
  }
}

/** The same idea, short enough for a row of tabs. */
export function weekTabLabel(weekKey: string, now: Date = new Date()): string {
  switch (weeksBetween(mondayOf(now), weekKey)) {
    case 0:
      return "Cette semaine"
    case 1:
      return "Semaine prochaine"
    default:
      return formatShortDate(weekKey)
  }
}
