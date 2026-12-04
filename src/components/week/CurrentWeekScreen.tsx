import type { MenuPlanDoc } from "../../model/types"
import { addDays, dayOrderFrom, formatWeekRange, fromIso, planningWeekKey, toIso } from "../../model/dates"
import { getWeek, weekStartDay } from "../../model/plan"
import { nextDayKey, todayDayKey } from "../../model/weeks"
import { DayHeroCard } from "./DayHeroCard"
import { WeekStrip } from "./WeekStrip"
import styles from "./CurrentWeekScreen.module.css"

export function CurrentWeekScreen({
  doc,
  onPlan = () => {},
  now = new Date(),
}: {
  doc: MenuPlanDoc
  onPlan?: (weekKey: string) => void
  now?: Date
}) {
  const first = weekStartDay(doc)
  const current = planningWeekKey(now, first)
  const week = getWeek(doc, current)
  const today = todayDayKey(now)
  const tomorrow = nextDayKey(today)
  const tomorrowKey = planningWeekKey(fromIso(addDays(toIso(now), 1)), first)
  const tomorrowWeek = tomorrowKey === current ? week : getWeek(doc, tomorrowKey)

  return (
    <div className={styles.screen}>
      <header className={styles.heading}>
        <h2 className={styles.title}>Cette semaine</h2>
        <p className={styles.subtitle}>{formatWeekRange(week.startDate, now)}</p>
      </header>

      <div className={styles.heroes}>
        <DayHeroCard week={week} day={today} eyebrow="Aujourd'hui" onPlan={() => onPlan(current)} />
        <DayHeroCard week={tomorrowWeek} day={tomorrow} eyebrow="Demain" onPlan={() => onPlan(tomorrowKey)} />
      </div>

      <section className={styles.rest}>
        <h3 className={styles.restHeading}>Toute la semaine</h3>
        <WeekStrip week={week} days={dayOrderFrom(first)} today={today} tomorrow={tomorrowKey === current ? tomorrow : undefined} />
      </section>
    </div>
  )
}
