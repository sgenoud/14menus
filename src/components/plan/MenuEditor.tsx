import { useEffect, useRef } from "react"
import type { Menu, Week } from "../../model/types"
import type { Change } from "../../model/mutations"
import { deleteMenu, setMenuText } from "../../model/mutations"
import { DAY_LABELS, SLOT_LABELS, slotsUsingMenu } from "../../model/weeks"
import { RecipeEditor } from "./RecipeEditor"
import styles from "./MenuEditor.module.css"

type Props = {
  week: Week
  weekKey: string
  menu: Menu
  menuIndex: number
  changeDoc: (fn: Change) => void
  /** Set on a menu that has just been added, so typing can start straight away. */
  takeFocus?: boolean
  onFocusTaken?: () => void
}

export function MenuEditor({
  week,
  weekKey,
  menu,
  menuIndex,
  changeDoc,
  takeFocus = false,
  onFocusTaken,
}: Props) {
  const uses = slotsUsingMenu(week, menu.id)
  const titleRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!takeFocus) return
    titleRef.current?.focus()
    onFocusTaken?.()
  }, [takeFocus, onFocusTaken])

  return (
    // Named so a list of otherwise identical cards can be navigated and told apart.
    <li className={styles.card} aria-label={`Menu : ${menu.title.trim() || "sans titre"}`}>
      <input
        ref={titleRef}
        className={styles.title}
        type="text"
        placeholder="Titre du menu"
        aria-label="Titre du menu"
        value={menu.title}
        onChange={(e) => changeDoc(setMenuText(weekKey, menuIndex, "title", e.target.value))}
      />

      {/* One line to start with; `field-sizing: content` grows it as you type. */}
      <textarea
        className={styles.description}
        rows={1}
        placeholder="Description (optionnel)"
        aria-label="Description"
        value={menu.description}
        onChange={(e) => changeDoc(setMenuText(weekKey, menuIndex, "description", e.target.value))}
      />

      <RecipeEditor weekKey={weekKey} menu={menu} menuIndex={menuIndex} changeDoc={changeDoc} />

      <footer className={styles.footer}>
        {uses.length === 0 ? (
          <span className={styles.unassigned}>Pas encore placé</span>
        ) : (
          <span className={styles.assigned}>
            {uses
              .map(({ day, slot }) => `${DAY_LABELS[day]} ${SLOT_LABELS[slot].toLowerCase()}`)
              .join(" · ")}
          </span>
        )}
        <button
          type="button"
          className={styles.delete}
          onClick={() => {
            if (window.confirm(`Supprimer « ${menu.title || "ce menu"} » ?`)) {
              changeDoc(deleteMenu(weekKey, menu.id))
            }
          }}
        >
          Supprimer
        </button>
      </footer>
    </li>
  )
}
