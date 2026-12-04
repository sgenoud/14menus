import { useCallback, useState } from "react"
import type { Week } from "../../model/types"
import type { Change } from "../../model/mutations"
import { addMenu } from "../../model/mutations"
import { emptyMenu } from "../../model/init"
import { enabledSlots } from "../../model/weeks"
import { MenuEditor } from "./MenuEditor"
import styles from "./MenuEditorList.module.css"

type Props = {
  week: Week
  weekKey: string
  changeDoc: (fn: Change) => void
  onBrowseHistory: () => void
}

export function MenuEditorList({ week, weekKey, changeDoc, onBrowseHistory }: Props) {
  const needed = enabledSlots(week).length
  // The card to hand the caret to once React has rendered it.
  const [pendingFocusId, setPendingFocusId] = useState<string | null>(null)
  const clearPendingFocus = useCallback(() => setPendingFocusId(null), [])

  const handleAdd = () => {
    const menu = emptyMenu()
    changeDoc(addMenu(weekKey, menu))
    setPendingFocusId(menu.id)
  }

  return (
    <div className={styles.wrapper}>
      <p className={styles.summary}>
        {week.menus.length} menu{week.menus.length > 1 ? "s" : ""} pour {needed} créneau
        {needed > 1 ? "x" : ""}.
      </p>

      {week.menus.length > 0 && (
        <ul className={styles.list}>
          {week.menus.map((menu) => (
            <MenuEditor
              key={menu.id}
              week={week}
              menu={menu}
              changeDoc={changeDoc}
              takeFocus={menu.id === pendingFocusId}
              onFocusTaken={clearPendingFocus}
            />
          ))}
        </ul>
      )}

      <div className={styles.actions}>
        <button type="button" className={styles.add} onClick={handleAdd}>
          + Ajouter un menu
        </button>
        <button type="button" className={styles.history} onClick={onBrowseHistory}>
          Reprendre un ancien menu
        </button>
      </div>
    </div>
  )
}
