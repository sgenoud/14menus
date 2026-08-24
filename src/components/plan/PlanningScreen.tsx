import { useState } from "react"
import type { MenuPlanDoc } from "../../model/types"
import type { Change } from "../../model/mutations"
import { mondayOf } from "../../model/dates"
import { weekTitle } from "../../model/weeks"
import { WeekPicker } from "./WeekPicker"
import { SlotConfigGrid } from "./SlotConfigGrid"
import { MenuEditorList } from "./MenuEditorList"
import { AssignmentBoard } from "./AssignmentBoard"
import styles from "./PlanningScreen.module.css"

type Props = {
  doc: MenuPlanDoc
  changeDoc: (fn: Change) => void
}

const STEPS = [
  { title: "Les créneaux", blurb: "Quels repas faut-il préparer cette semaine ?" },
  { title: "Les menus", blurb: "Ce qu'il y aura à manger, sans se soucier du jour." },
  { title: "Le placement", blurb: "Chaque menu trouve son créneau." },
]

export function PlanningScreen({ doc, changeDoc }: Props) {
  const monday = mondayOf()
  const [selected, setSelected] = useState(monday)
  // A week can vanish under us if another device is editing; fall back to now.
  const weekKey = doc.weeks[selected] ? selected : monday
  const week = doc.weeks[weekKey]

  return (
    <div className={styles.screen}>
      <header className={styles.heading}>
        <h2 className={styles.title}>Planification</h2>
        <p className={styles.subtitle}>{weekTitle(weekKey)}</p>
      </header>

      <WeekPicker doc={doc} changeDoc={changeDoc} selected={weekKey} onSelect={setSelected} />

      {week && (
        <>
          <Step index={0}>
            <SlotConfigGrid week={week} weekKey={weekKey} changeDoc={changeDoc} />
          </Step>
          <Step index={1}>
            <MenuEditorList week={week} weekKey={weekKey} changeDoc={changeDoc} />
          </Step>
          <Step index={2}>
            <AssignmentBoard week={week} weekKey={weekKey} changeDoc={changeDoc} />
          </Step>
        </>
      )}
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
