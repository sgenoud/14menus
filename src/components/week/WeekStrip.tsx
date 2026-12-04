import type { DayKey, Week } from "../../model/types"
import { DAY_LABELS, SLOT_LABELS, SLOT_ORDER, menuById } from "../../model/weeks"
import { MenuCard } from "../ui/MenuCard"
import styles from "./WeekStrip.module.css"

type Props = {
  week: Week
  days: DayKey[]
  today: DayKey
  tomorrow?: DayKey
}

export function WeekStrip({ week, days, today, tomorrow }: Props) {
  return (
    <ol className={styles.strip} role="list" aria-label="Toute la semaine">
      {days.map((day) => {
        const highlight = day === today ? styles.today : day === tomorrow ? styles.tomorrow : ""
        return (
          <li className={`${styles.day} ${highlight}`} key={day}>
            <h3 className={styles.dayName}>{DAY_LABELS[day]}</h3>
            {SLOT_ORDER.map((slot) => {
              const { enabled, menuId } = week.days[day][slot]
              const menu = menuById(week, menuId)
              return (
                <div className={styles.slot} key={slot}>
                  <span className={styles.slotLabel}>{SLOT_LABELS[slot]}</span>
                  {/* Disabled slots keep their row so the week keeps its shape. */}
                  {!enabled ? (
                    <span className={styles.disabled}>—</span>
                  ) : menu ? (
                    <MenuCard menu={menu} />
                  ) : (
                    <span className={styles.empty}>à définir</span>
                  )}
                </div>
              )
            })}
          </li>
        )
      })}
    </ol>
  )
}
