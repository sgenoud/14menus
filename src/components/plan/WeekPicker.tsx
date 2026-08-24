import type { MenuPlanDoc } from "../../model/types"
import type { Change } from "../../model/mutations"
import { addNextWeek } from "../../model/mutations"
import { upcomingWeekKeys, weekTabLabel } from "../../model/weeks"
import { addWeeks, formatWeekStart, mondayOf } from "../../model/dates"
import styles from "./WeekPicker.module.css"

type Props = {
  doc: MenuPlanDoc
  changeDoc: (fn: Change) => void
  selected: string
  onSelect: (weekKey: string) => void
}

/**
 * Weeks are named by their Monday and roll over on their own, so this is a
 * plain chooser: this week, the ones after it, and a way to add another.
 */
export function WeekPicker({ doc, changeDoc, selected, onSelect }: Props) {
  const monday = mondayOf()
  const keys = upcomingWeekKeys(doc)
  const last = keys[keys.length - 1] ?? monday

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
          changeDoc(addNextWeek(monday))
          onSelect(addWeeks(last, 1))
        }}
      >
        + Nouvelle semaine
      </button>
    </div>
  )
}
