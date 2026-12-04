import { useEffect, useState } from "react"
import type { DayKey, Week } from "../../model/types"
import type { Change } from "../../model/mutations"
import { assignMenu } from "../../model/mutations"
import {
  DAY_LABELS,
  SLOT_LABELS,
  SLOT_ORDER,
  menuById,
  slotsUsingMenu,
  unfilledSlots,
} from "../../model/weeks"
import styles from "./AssignmentBoard.module.css"

type Props = {
  week: Week
  days: DayKey[]
  weekKey: string
  changeDoc: (fn: Change) => void
}

/**
 * Assignment is select-then-place rather than drag-and-drop: identical with a
 * mouse and a thumb, and no dependency. Arm a menu, tap a slot to fill it; tap
 * a filled slot with nothing armed to empty it.
 */
export function AssignmentBoard({ week, days, weekKey, changeDoc }: Props) {
  const [armedId, setArmedId] = useState<string | null>(null)

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setArmedId(null)
    }
    window.addEventListener("keydown", onKey)
    return () => window.removeEventListener("keydown", onKey)
  }, [])

  const remaining = unfilledSlots(week).length

  if (week.menus.length === 0) {
    return <p className={styles.hint}>Ajoutez d'abord des menus ci-dessus.</p>
  }

  return (
    <div className={styles.board}>
      <div className={styles.pool} role="group" aria-label="Menus à placer">
        <h4 className={styles.poolHeading}>Menus</h4>
        {week.menus.map((menu) => {
          const uses = slotsUsingMenu(week, menu.id).length
          return (
            <button
              key={menu.id}
              type="button"
              aria-pressed={armedId === menu.id}
              className={`${styles.chip} ${armedId === menu.id ? styles.armed : ""} ${
                uses === 0 ? styles.pending : ""
              }`}
              onClick={() => setArmedId(armedId === menu.id ? null : menu.id)}
            >
              <span className={styles.chipTitle}>{menu.title.trim() || "Sans titre"}</span>
              {uses > 0 && <span className={styles.chipCount}>×{uses}</span>}
            </button>
          )
        })}
      </div>

      <div className={styles.slots}>
        <p className={styles.hint}>
          {armedId
            ? "Choisissez un créneau (Échap pour annuler)."
            : remaining > 0
              ? `${remaining} créneau${remaining > 1 ? "x" : ""} encore vide${remaining > 1 ? "s" : ""}.`
              : "Tous les créneaux sont remplis."}
        </p>

        <div className={styles.grid} role="group" aria-label="Créneaux à remplir">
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
                if (!enabled) {
                  return (
                    <span className={styles.off} key={slot}>
                      —
                    </span>
                  )
                }
                const menu = menuById(week, menuId)
                return (
                  <button
                    key={slot}
                    type="button"
                    aria-label={`${DAY_LABELS[day]} ${SLOT_LABELS[slot].toLowerCase()} : ${
                      menu ? menu.title.trim() || "sans titre" : "vide"
                    }`}
                    className={`${styles.slot} ${menu ? styles.filled : styles.emptySlot}`}
                    onClick={() => changeDoc(assignMenu(weekKey, day, slot, armedId, days[0]))}
                  >
                    {menu ? menu.title.trim() || "Sans titre" : armedId ? "Placer ici" : "vide"}
                  </button>
                )
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}
