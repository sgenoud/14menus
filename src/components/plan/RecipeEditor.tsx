import { useRef, useState } from "react"
import type { Menu } from "../../model/types"
import type { Change } from "../../model/mutations"
import { addRecipePhoto, removeRecipePhoto, setRecipeLink, setRecipeText } from "../../model/mutations"
import { importScreenshot } from "../../model/photos"
import { hasRecipe, recipeSummary } from "../../model/weeks"
import { RecipePhoto } from "../ui/RecipePhoto"
import styles from "./RecipeEditor.module.css"

type Props = {
  menu: Menu
  changeDoc: (fn: Change) => void
}

/**
 * Link, full text and screenshots can all coexist; fill in whichever applies.
 * Folded away by default — most of the work on this screen is titles, and three
 * open recipe forms turn the menu list into a wall.
 */
export function RecipeEditor({ menu, changeDoc }: Props) {
  const fileInput = useRef<HTMLInputElement>(null)
  const [open, setOpen] = useState(false)
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState("")
  const { link, text, photos } = menu.recipe
  const panelId = `recipe-${menu.id}`

  const importFiles = async (files: FileList | null) => {
    if (!files?.length) return
    setBusy(true)
    setError("")
    const failures: string[] = []
    try {
      for (const file of Array.from(files)) {
        try {
          const photo = await importScreenshot(file)
          changeDoc(addRecipePhoto(menu.id, photo))
        } catch (cause) {
          const message = cause instanceof Error ? cause.message : "Impossible d’ajouter l’image."
          failures.push(`${file.name} : ${message}`)
        }
      }
      setError(failures.join("\n"))
    } finally {
      setBusy(false)
      if (fileInput.current) fileInput.current.value = ""
    }
  }

  if (!open) {
    const summary = recipeSummary(menu)
    return (
      <button
        type="button"
        className={`${styles.disclosure} ${hasRecipe(menu) ? styles.filled : ""}`}
        aria-expanded={false}
        aria-controls={panelId}
        onClick={() => setOpen(true)}
      >
        {summary ? `Recette · ${summary}` : "+ Ajouter une recette"}
      </button>
    )
  }

  return (
    <fieldset className={styles.recipe} id={panelId}>
      <legend className={styles.legend}>Recette</legend>

      <input
        className={styles.field}
        type="url"
        placeholder="Lien vers la recette"
        aria-label="Lien de la recette"
        value={link}
        onChange={(e) => changeDoc(setRecipeLink(menu.id, e.target.value))}
      />

      <textarea
        className={styles.text}
        rows={3}
        placeholder="Ou la recette en toutes lettres"
        aria-label="Texte de la recette"
        value={text}
        onChange={(e) => changeDoc(setRecipeText(menu.id, e.target.value))}
      />

      <div className={styles.photos}>
        {photos.map((photo, index) => (
          <figure className={styles.thumb} key={photo.id}>
            <RecipePhoto
              photo={photo}
              className={styles.thumbImage}
              alt={`Recette, image ${index + 1}`}
            />
            <button
              type="button"
              className={styles.remove}
              aria-label={`Retirer l'image ${index + 1}`}
              onClick={() => changeDoc(removeRecipePhoto(menu.id, photo.id))}
            >
              ×
            </button>
          </figure>
        ))}

        <button
          type="button"
          className={styles.add}
          disabled={busy}
          onClick={() => fileInput.current?.click()}
        >
          {busy ? "Ajout…" : "+ Capture"}
        </button>
        <input
          ref={fileInput}
          className={styles.fileInput}
          type="file"
          accept="image/*"
          multiple
          aria-label="Ajouter des captures de la recette"
          onChange={(e) => void importFiles(e.target.files)}
        />
      </div>

      <p className={styles.error} role="status">{error}</p>

      <button
        type="button"
        className={styles.collapse}
        aria-expanded
        aria-controls={panelId}
        onClick={() => setOpen(false)}
      >
        Replier la recette
      </button>
    </fieldset>
  )
}
