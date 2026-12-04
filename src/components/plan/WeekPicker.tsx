import type { MenuPlanDoc } from "../../model/types"
import type { Change } from "../../model/mutations"
import { saveWeek } from "../../model/mutations"
import { nextWeekKey, upcomingWeekKeys } from "../../model/plan"
import { weekTabLabel } from "../../model/weeks"
import { formatWeekStart } from "../../model/dates"
import styles from "./WeekPicker.module.css"

type Props = {
  doc: MenuPlanDoc
  changeDoc: (fn: Change) => void
  monday: string
  selected: string
  onSelect: (weekKey: string) => void
}

/**
 * Weeks are named by their Monday and roll over on their own, so this is a
 * plain chooser: this week, the ones after it, and a way to add another.
 */
export function WeekPicker({ doc, changeDoc, monday, selected, onSelect }: Props) {
  const keys = upcomingWeekKeys(doc, monday)

  return (
    <div className={styles.picker} role="tablist" aria-label="Semaine à planifier">
      {keys.map((key) => (
        <button
          key={key}
          role="tab"
          type="button"
          aria-selected={key === selected}
          title={formatWeekStart(key)}
          className={`${styles.tab} ${key === selected ? styles.active : ""}`}
          onClick={() => onSelect(key)}
        >
          {weekTabLabel(key)}
        </button>
      ))}
      <button
        type="button"
        className={styles.add}
        onClick={() => {
          const next = nextWeekKey(doc, monday)
          changeDoc(saveWeek(next))
          onSelect(next)
        }}
      >
        + Nouvelle semaine
      </button>
    </div>
  )
}
