import type { DayKey } from "./types"

// ISO date strings are calendar dates, not timestamps. Use local calendar
// arithmetic so adding a day still reaches the next date across DST.
export const DAY_ORDER: readonly DayKey[] = ["mon", "tue", "wed", "thu", "fri", "sat", "sun"]

const MS_PER_DAY = 24 * 60 * 60 * 1000

export function toIso(date: Date): string {
  const month = `${date.getMonth() + 1}`.padStart(2, "0")
  const day = `${date.getDate()}`.padStart(2, "0")
  return `${date.getFullYear()}-${month}-${day}`
}

export function fromIso(iso: string): Date {
  const [year, month, day] = iso.split("-").map(Number)
  return new Date(year, month - 1, day)
}

/** The Monday of the week containing `date`, as an ISO date. */
export function mondayOf(date: Date = new Date()): string {
  const monday = new Date(date.getFullYear(), date.getMonth(), date.getDate())
  // getDay() is Sunday-first; shift so Monday is 0.
  monday.setDate(monday.getDate() - ((date.getDay() + 6) % 7))
  return toIso(monday)
}

export function addDays(iso: string, count: number): string {
  const date = fromIso(iso)
  date.setDate(date.getDate() + count)
  return toIso(date)
}

export function addWeeks(iso: string, count: number): string {
  return addDays(iso, count * 7)
}

function dayOffset(first: DayKey, day: DayKey): number {
  return (DAY_ORDER.indexOf(day) - DAY_ORDER.indexOf(first) + 7) % 7
}

export function dayOrderFrom(first: DayKey): DayKey[] {
  const index = DAY_ORDER.indexOf(first)
  return [...DAY_ORDER.slice(index), ...DAY_ORDER.slice(0, index)]
}

/** A planning week keeps the existing Monday key of its Thursday, even when the start changes. */
export function planningWeekKey(date: Date, first: DayKey): string {
  const day = DAY_ORDER[(date.getDay() + 6) % 7]
  return addDays(toIso(date), dayOffset(first, "thu") - dayOffset(first, day) - 3)
}

export function planningWeekStart(key: string, first: DayKey): string {
  return addDays(key, 3 - dayOffset(first, "thu"))
}

/** The storage bucket for a dated slot can differ from its planning week's key. */
export function slotMonday(key: string, first: DayKey, day: DayKey): string {
  const offset = dayOffset(first, day) - dayOffset(first, "thu") + 3
  return offset < 0 ? addWeeks(key, -1) : offset >= 7 ? addWeeks(key, 1) : key
}

/** Whole weeks from `from` to `to`; rounded, so a DST hour cannot skew it. */
export function weeksBetween(from: string, to: string): number {
  return Math.round((fromIso(to).getTime() - fromIso(from).getTime()) / (MS_PER_DAY * 7))
}

const dayMonth = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "long" })
const dayMonthYear = new Intl.DateTimeFormat("fr-FR", {
  day: "numeric",
  month: "long",
  year: "numeric",
})
const shortDayMonth = new Intl.DateTimeFormat("fr-FR", { day: "numeric", month: "short" })

/** "24 août", or "24 août 2027" once the year stops being the obvious one. */
export function formatDate(iso: string, today: Date = new Date()): string {
  const date = fromIso(iso)
  return date.getFullYear() === today.getFullYear()
    ? dayMonth.format(date)
    : dayMonthYear.format(date)
}

export function formatShortDate(iso: string): string {
  return shortDayMonth.format(fromIso(iso))
}

export function formatWeekRange(start: string, today: Date = new Date()): string {
  return `Du ${formatDate(start, today)} au ${formatDate(addDays(start, 6), today)}`
}
