/**
 * Weeks are identified by the date of their Monday. Everything here works in
 * local time on whole days — no time zones, no clock arithmetic beyond
 * counting days.
 */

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

export function addWeeks(iso: string, count: number): string {
  const date = fromIso(iso)
  date.setDate(date.getDate() + count * 7)
  return toIso(date)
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

export function formatWeekStart(iso: string, today: Date = new Date()): string {
  return `Semaine du ${formatDate(iso, today)}`
}
