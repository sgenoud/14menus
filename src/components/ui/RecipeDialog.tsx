import type { Menu } from "../../model/types"
import { Modal } from "./Modal"
import { RecipePhoto } from "./RecipePhoto"
import styles from "./RecipeDialog.module.css"

type Props = {
  menu: Menu
  onClose: () => void
}

/**
 * A recipe is never shown inline — it can be a wall of text or a stack of
 * screenshots. It opens here instead.
 */
export function RecipeDialog({ menu, onClose }: Props) {
  const { link, text, photos } = menu.recipe
  const title = menu.title.trim() || "Sans titre"

  return (
    <Modal
      label={`Recette de ${title}`}
      closeLabel="Fermer la recette"
      tone="viewer"
      size="wide"
      onClose={onClose}
      header={
        <div>
          <p className={styles.eyebrow}>Recette</p>
          <h2 className={styles.title}>{title}</h2>
        </div>
      }
    >
      <div className={styles.content}>
        {link && (
          <a className={styles.link} href={link} target="_blank" rel="noreferrer">
            {link} ↗
          </a>
        )}

        {text && <p className={styles.text}>{text}</p>}

        {photos.length > 0 && (
          <div className={styles.photos}>
            {photos.map((photo, index) => (
              <RecipePhoto
                key={photo.id}
                photo={photo}
                className={styles.photo}
                alt={`Recette, image ${index + 1}`}
              />
            ))}
          </div>
        )}
      </div>
    </Modal>
  )
}
