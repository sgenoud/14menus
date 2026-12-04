import { useId } from "react"
import type { MenuPlanDoc } from "../../model/types"
import type { Change } from "../../model/mutations"
import { addWeeks, dayOrderFrom, formatWeekRange } from "../../model/dates"
import { getWeek, weekStartDay } from "../../model/plan"
import { weekTabLabel } from "../../model/weeks"
import { WeekPicker } from "./WeekPicker"
import { SlotConfigGrid } from "./SlotConfigGrid"
import { MenuEditorList } from "./MenuEditorList"
import { AssignmentBoard } from "./AssignmentBoard"
import styles from "./PlanningScreen.module.css"

type Props = {
  doc: MenuPlanDoc
  current: string
  weekKey: string
  changeDoc: (fn: Change) => void
  onSelect: (weekKey: string) => void
  onBrowseHistory: () => void
}

const STEPS = [
  { title: "Les créneaux", blurb: "Quels repas faut-il préparer cette semaine ?" },
  { title: "Les menus", blurb: "Ce qu'il y aura à manger, sans se soucier du jour." },
  { title: "Le placement", blurb: "Chaque menu trouve son créneau." },
]

export function PlanningScreen({ doc, current, weekKey, changeDoc, onSelect, onBrowseHistory }: Props) {
  const panelId = useId()
  const first = weekStartDay(doc)
  const days = dayOrderFrom(first)
  const week = getWeek(doc, weekKey)
  const next = addWeeks(current, 1)
  const title = weekKey <= next ? weekTabLabel(weekKey, current, next, first) : ""

  return (
    <div className={styles.screen}>
      <header className={styles.heading}>
        <h2 className={styles.title}>Planification</h2>
        <p className={styles.subtitle}>{title && `${title} · `}{formatWeekRange(week.startDate)}</p>
      </header>

      <WeekPicker doc={doc} changeDoc={changeDoc} current={current} selected={weekKey} onSelect={onSelect} panelId={panelId} />

      <div className={styles.screen} id={panelId} role="tabpanel" aria-labelledby={`${panelId}-${weekKey}`}>
        <Step index={0}>
          <SlotConfigGrid week={week} days={days} weekKey={weekKey} changeDoc={changeDoc} />
        </Step>
        <Step index={1}>
          <MenuEditorList week={week} weekKey={weekKey} changeDoc={changeDoc} onBrowseHistory={onBrowseHistory} />
        </Step>
        <Step index={2}>
          <AssignmentBoard key={`${weekKey}-${first}`} week={week} days={days} weekKey={weekKey} changeDoc={changeDoc} />
        </Step>
      </div>
    </div>
  )
}

function Step({ index, children }: { index: number; children: React.ReactNode }) {
  const { title, blurb } = STEPS[index]
  return (
    <section className={styles.step}>
      <header className={styles.stepHeader}>
        <span className={styles.stepNumber}>{index + 1}</span>
        <div>
          <h3 className={styles.stepTitle}>{title}</h3>
          <p className={styles.stepBlurb}>{blurb}</p>
        </div>
      </header>
      {children}
    </section>
  )
}
