import { useState } from "react"
import type { Menu } from "../../model/types"
import { hasRecipe } from "../../model/weeks"
import { RecipeDialog } from "./RecipeDialog"
import styles from "./MenuCard.module.css"

type Props = {
  menu: Menu
  /** "hero" adds the description; "compact" is the title alone. */
  variant?: "hero" | "compact"
}

/**
 * A recipe never renders inline — it opens in a viewer. The whole card is the
 * target rather than a small button on it: there is nothing else to click on a
 * menu, and screenshots are the point of opening it.
 */
export function MenuCard({ menu, variant = "compact" }: Props) {
  const [recipeOpen, setRecipeOpen] = useState(false)
  const title = menu.title.trim() || "Sans titre"
  const openable = hasRecipe(menu)
  const dialog = recipeOpen && <RecipeDialog menu={menu} onClose={() => setRecipeOpen(false)} />

  if (variant === "compact") {
    if (!openable) return <span className={styles.compactTitle}>{title}</span>
    return (
      <>
        <button
          type="button"
          className={styles.compactLink}
          aria-label={`Recette de ${title}`}
          onClick={() => setRecipeOpen(true)}
        >
          {title}
        </button>
        {dialog}
      </>
    )
  }

  const body = (
    <>
      <span className={styles.title}>{title}</span>
      {menu.description && <span className={styles.description}>{menu.description}</span>}
    </>
  )

  if (!openable) return <div className={styles.hero}>{body}</div>

  return (
    <>
      <button
        type="button"
        className={`${styles.hero} ${styles.openable}`}
        aria-label={`Recette de ${title}`}
        onClick={() => setRecipeOpen(true)}
      >
        {body}
        <span className={styles.recipeHint}>Recette →</span>
      </button>
      {dialog}
    </>
  )
}
