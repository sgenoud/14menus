import type { DayKey, Week } from "../../model/types"
import { DAY_LABELS, SLOT_LABELS, SLOT_ORDER, menuById } from "../../model/weeks"
import { MenuCard } from "../ui/MenuCard"
import { navigate } from "../../useHashRoute"
import styles from "./DayHeroCard.module.css"

type Props = {
  week: Week
  day: DayKey
  /** "Aujourd'hui" / "Demain" — what makes this day worth the spotlight. */
  eyebrow: string
}

export function DayHeroCard({ week, day, eyebrow }: Props) {
  const enabled = SLOT_ORDER.filter((slot) => week.days[day][slot].enabled)

  return (
    <article className={styles.card}>
      <header className={styles.header}>
        <p className={styles.eyebrow}>{eyebrow}</p>
        <h3 className={styles.day}>{DAY_LABELS[day]}</h3>
      </header>

      {enabled.length === 0 ? (
        <p className={styles.nothing}>Aucun repas prévu ce jour.</p>
      ) : (
        <div className={styles.slots}>
          {enabled.map((slot) => {
            const menu = menuById(week, week.days[day][slot].menuId)
            return (
              <section className={styles.slot} key={slot}>
                <h4 className={styles.slotLabel}>{SLOT_LABELS[slot]}</h4>
                {menu ? (
                  <MenuCard menu={menu} variant="hero" />
                ) : (
                  <button className={styles.empty} type="button" onClick={() => navigate("plan")}>
                    Rien de prévu — planifier
                  </button>
                )}
              </section>
            )
          })}
        </div>
      )}
    </article>
  )
}
