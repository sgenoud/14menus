import type { DayKey, Week } from "../../model/types"
import type { Change } from "../../model/mutations"
import { toggleSlot } from "../../model/mutations"
import { DAY_LABELS, SLOT_LABELS, SLOT_ORDER, enabledSlots } from "../../model/weeks"
import styles from "./SlotConfigGrid.module.css"

type Props = {
  week: Week
  days: DayKey[]
  weekKey: string
  changeDoc: (fn: Change) => void
}

export function SlotConfigGrid({ week, days, weekKey, changeDoc }: Props) {
  const count = enabledSlots(week).length

  return (
    <div className={styles.wrapper}>
      <p className={styles.summary}>
        {count} repas à préparer cette semaine.
      </p>

      <div className={styles.grid} role="group" aria-label="Créneaux de la semaine">
        <span />
        {SLOT_ORDER.map((slot) => (
          <span className={styles.columnHead} key={slot}>
            {SLOT_LABELS[slot]}
          </span>
        ))}

        {days.map((day) => (
          <div className={styles.row} key={day}>
            <span className={styles.dayName}>{DAY_LABELS[day]}</span>
            {SLOT_ORDER.map((slot) => {
              const { enabled, menuId } = week.days[day][slot]
              return (
                <button
                  key={slot}
                  type="button"
                  aria-pressed={enabled}
                  aria-label={`Créneau ${DAY_LABELS[day]} ${SLOT_LABELS[slot].toLowerCase()}`}
                  className={`${styles.toggle} ${enabled ? styles.on : ""}`}
                  onClick={() => {
                    // Turning a slot off drops its menu — say so before it happens.
                    if (
                      enabled &&
                      menuId !== null &&
                      !window.confirm("Ce créneau contient déjà un menu. Le vider ?")
                    ) {
                      return
                    }
                    changeDoc(toggleSlot(weekKey, day, slot, days[0]))
                  }}
                >
                  {enabled ? "Repas" : "—"}
                </button>
              )
            })}
          </div>
        ))}
      </div>
    </div>
  )
}
