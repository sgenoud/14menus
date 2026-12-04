import type { MenuPlanDoc } from "../../model/types"
import { mondayOf, formatWeekStart } from "../../model/dates"
import { getWeek } from "../../model/plan"
import { nextDayKey, todayDayKey } from "../../model/weeks"
import { DayHeroCard } from "./DayHeroCard"
import { WeekStrip } from "./WeekStrip"
import styles from "./CurrentWeekScreen.module.css"

export function CurrentWeekScreen({
  doc,
  onPlan = () => {},
}: {
  doc: MenuPlanDoc
  onPlan?: () => void
}) {
  const monday = mondayOf()
  const week = getWeek(doc, monday)
  const today = todayDayKey()
  const tomorrow = nextDayKey(today)

  return (
    <div className={styles.screen}>
      <header className={styles.heading}>
        <h2 className={styles.title}>Cette semaine</h2>
        <p className={styles.subtitle}>{formatWeekStart(monday)}</p>
      </header>

      <div className={styles.heroes}>
        <DayHeroCard week={week} day={today} eyebrow="Aujourd'hui" onPlan={onPlan} />
        <DayHeroCard week={week} day={tomorrow} eyebrow="Demain" onPlan={onPlan} />
      </div>

      <section className={styles.rest}>
        <h3 className={styles.restHeading}>Toute la semaine</h3>
        <WeekStrip week={week} today={today} tomorrow={tomorrow} />
      </section>
    </div>
  )
}
