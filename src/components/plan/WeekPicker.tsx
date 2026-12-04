import type { KeyboardEvent } from "react"
import type { MenuPlanDoc } from "../../model/types"
import type { Change } from "../../model/mutations"
import { saveWeek } from "../../model/mutations"
import { nextWeekKey, upcomingWeekKeys, weekStartDay } from "../../model/plan"
import { weekTabLabel } from "../../model/weeks"
import { addWeeks, formatWeekRange, planningWeekStart } from "../../model/dates"
import styles from "./WeekPicker.module.css"

type Props = {
  doc: MenuPlanDoc
  changeDoc: (fn: Change) => void
  current: string
  selected: string
  onSelect: (weekKey: string) => void
  panelId: string
}

export function WeekPicker({ doc, changeDoc, current, selected, onSelect, panelId }: Props) {
  const keys = upcomingWeekKeys(doc, current, selected)
  const first = weekStartDay(doc)
  const next = addWeeks(current, 1)

  const navigate = (event: KeyboardEvent<HTMLDivElement>) => {
    const index = keys.indexOf(selected)
    let target: number
    switch (event.key) {
      case "ArrowLeft": target = (index - 1 + keys.length) % keys.length; break
      case "ArrowRight": target = (index + 1) % keys.length; break
      case "Home": target = 0; break
      case "End": target = keys.length - 1; break
      default: return
    }
    event.preventDefault()
    onSelect(keys[target])
    event.currentTarget.querySelectorAll("button")[target]?.focus()
  }

  return (
    <div className={styles.picker}>
      <div className={styles.tabs} role="tablist" aria-label="Semaine à planifier" onKeyDown={navigate}>
        {keys.map((key) => (
          <button
            key={key}
            id={`${panelId}-${key}`}
            role="tab"
            type="button"
            tabIndex={key === selected ? 0 : -1}
            aria-controls={panelId}
            aria-selected={key === selected}
            title={formatWeekRange(planningWeekStart(key, first))}
            className={`${styles.tab} ${key === selected ? styles.active : ""}`}
            onClick={() => onSelect(key)}
          >
            {weekTabLabel(key, current, next, first)}
          </button>
        ))}
      </div>
      <button
        type="button"
        className={styles.add}
        onClick={() => {
          const key = nextWeekKey(doc, selected)
          changeDoc(saveWeek(key))
          onSelect(key)
        }}
      >
        + Nouvelle semaine
      </button>
    </div>
  )
}
