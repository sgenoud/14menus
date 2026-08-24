import { useEffect, useRef, type ReactNode } from "react"
import styles from "./Modal.module.css"

type Props = {
  /** Names the dialog for assistive tech. */
  label: string
  closeLabel: string
  /** Rendered on the left of the header bar. */
  header: ReactNode
  children: ReactNode
  /** "viewer" is the dark ground the recipe screenshots sit on. */
  tone?: "surface" | "viewer"
  /** "wide" lets a recipe screenshot use the room it deserves. */
  size?: "default" | "wide"
  onClose: () => void
}

let openModals = 0
let lockedScrollY = 0

/**
 * Locks the page behind the modal. `<dialog>` blocks pointer interaction on its
 * own, but the page underneath still scrolls on a wheel or a touch drag, which
 * is disorienting — and on a phone it drags the sheet's backdrop about.
 *
 * Hiding the root's overflow would do it, but the browser then forgets where
 * the page was and reopens it at the top. Pinning the body at a negative offset
 * keeps it exactly where it was, and the offset is scrolled back on release.
 */
function useScrollLock() {
  useEffect(() => {
    if (openModals === 0) {
      lockedScrollY = window.scrollY
      document.body.style.position = "fixed"
      document.body.style.insetInline = "0"
      document.body.style.top = `${-lockedScrollY}px`
    }
    openModals += 1

    return () => {
      openModals -= 1
      if (openModals > 0) return
      document.body.style.position = ""
      document.body.style.insetInline = ""
      document.body.style.top = ""
      // Force layout: until the document has its height back, the scroll below
      // clamps to zero, and a remount would then read that as the resting
      // position and drop the page at the top.
      void document.body.offsetHeight
      window.scrollTo({ top: lockedScrollY, behavior: "instant" })
    }
  }, [])
}

/**
 * A centred panel on a wide screen, a sheet rising from the bottom edge on a
 * narrow one — where a card within thumb's reach beats a box in the middle.
 */
export function Modal({
  label,
  closeLabel,
  header,
  children,
  tone = "surface",
  size = "default",
  onClose,
}: Props) {
  const ref = useRef<HTMLDialogElement>(null)
  useScrollLock()

  useEffect(() => {
    ref.current?.showModal()
  }, [])

  return (
    <dialog
      ref={ref}
      className={`${styles.dialog} ${styles[tone]} ${size === "wide" ? styles.wide : ""}`}
      aria-label={label}
      onClose={onClose}
      onClick={(e) => {
        // Clicking the backdrop lands on the dialog element itself.
        if (e.target === ref.current) ref.current?.close()
      }}
    >
      <div className={styles.handle} aria-hidden="true" />
      <header className={styles.header}>
        {header}
        <button
          type="button"
          className={styles.close}
          aria-label={closeLabel}
          onClick={() => ref.current?.close()}
        >
          ×
        </button>
      </header>
      <div className={styles.body} data-testid="modal-scroll">
        {children}
      </div>
    </dialog>
  )
}
