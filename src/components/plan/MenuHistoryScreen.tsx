import { useEffect, useRef, useState } from "react"
import type { MenuPlanDoc } from "../../model/types"
import { reuseMenu, type Change } from "../../model/mutations"
import { formatWeekRange, planningWeekStart } from "../../model/dates"
import { getWeek, menuSourceId, pastMenuGroups, weekStartDay } from "../../model/plan"
import { MenuCard } from "../ui/MenuCard"
import styles from "./MenuHistoryScreen.module.css"

const PAGE_SIZE = 3

type Props = {
  doc: MenuPlanDoc
  weekKey: string
  changeDoc: (fn: Change) => void
  onBack: () => void
}

export function MenuHistoryScreen({ doc, weekKey, changeDoc, onBack }: Props) {
  const [limit, setLimit] = useState(PAGE_SIZE)
  const [lastAdded, setLastAdded] = useState<{ origin: string; title: string }>()
  const newHeading = useRef<HTMLHeadingElement>(null)
  const first = weekStartDay(doc)
  const groups = pastMenuGroups(doc, weekKey)
  const destination = getWeek(doc, weekKey)
  const inPlan = new Set(destination.menus.map((menu) => menuSourceId(doc.menus[menu.id])))

  useEffect(() => {
    if (limit > PAGE_SIZE) newHeading.current?.focus()
  }, [limit])

  return (
    <div className={styles.screen}>
      <header className={styles.heading}>
        <h2>Menus des semaines précédentes</h2>
        <p>Semaine à remplir : {formatWeekRange(destination.startDate).toLowerCase()}</p>
        <p>Choisissez un menu pour en ajouter une copie, avec sa recette. Il restera à placer.</p>
        <button type="button" className={styles.button} onClick={onBack}>Retour à la planification</button>
      </header>

      <p className={styles.status} role="status">
        {lastAdded && inPlan.has(lastAdded.origin) ? `« ${lastAdded.title} » ajouté aux menus à placer.` : ""}
      </p>

      {groups.length === 0 && <p>Aucun menu des semaines précédentes pour le moment.</p>}
      {groups.slice(0, limit).map(({ weekKey: sourceWeek, menus }, index) => (
        <section key={sourceWeek} className={styles.group}>
          <h3 tabIndex={-1} ref={index === limit - PAGE_SIZE ? newHeading : undefined}>
            {formatWeekRange(planningWeekStart(sourceWeek, first))}
          </h3>
          <ul className={styles.list} role="list">
            {menus.map((menu) => {
              const origin = menuSourceId(menu)
              const added = inPlan.has(origin)
              const title = menu.title.trim() || "Sans titre"
              return (
                <li key={menu.id} className={styles.menu}>
                  <MenuCard menu={menu} variant="hero" />
                  <button
                    type="button"
                    className={styles.button}
                    aria-disabled={added}
                    aria-label={`${added ? "Déjà dans le plan" : "Ajouter au plan"} : ${title}`}
                    onClick={() => {
                      if (added) return
                      changeDoc(reuseMenu(weekKey, menu.id))
                      setLastAdded({ origin, title })
                    }}
                  >
                    {added ? "Déjà dans le plan" : "Ajouter au plan"}
                  </button>
                </li>
              )
            })}
          </ul>
        </section>
      ))}
      {groups.length > limit && (
        <button type="button" className={styles.button} onClick={() => setLimit(limit + PAGE_SIZE)}>
          Afficher les semaines plus anciennes
        </button>
      )}
    </div>
  )
}
