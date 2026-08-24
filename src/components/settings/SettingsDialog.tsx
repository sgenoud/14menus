import { useRef, useState } from "react"
import type { AutomergeUrl } from "@automerge/react"
import {
  DEFAULT_RELAY,
  relayError,
  relayUrl,
  setRelayUrl,
  writeRelayToLocation,
} from "../../automerge/relay"
import { openDoc, parseDocRef } from "../../automerge/docUrl"
import { shareLink, type ShareOutcome } from "../../share"
import { Modal } from "../ui/Modal"
import styles from "./SettingsDialog.module.css"

type Props = {
  /** The full page URL, including `?doc=` — what a second device needs. */
  shareUrl: string
  onNewPlan: () => void
  onOpenPlan: (url: AutomergeUrl) => void
  onClose: () => void
}

const OUTCOME_MESSAGE: Record<ShareOutcome, string> = {
  shared: "Lien partagé.",
  copied: "Lien copié.",
  manual: "Le lien est sélectionné : copiez-le (⌘C).",
}

export function SettingsDialog({ shareUrl, onNewPlan, onOpenPlan, onClose }: Props) {
  const linkField = useRef<HTMLInputElement>(null)

  const [outcome, setOutcome] = useState<ShareOutcome>()
  const [openRef, setOpenRef] = useState("")
  const [opening, setOpening] = useState(false)
  const [openError, setOpenError] = useState<string>()
  const [relay, setRelay] = useState(relayUrl)
  // Captured once, to tell "changed" from "as it was" without re-reading storage.
  const [savedRelay] = useState(relayUrl)
  const error = relayError(relay)
  const relayChanged = relay.trim() !== savedRelay

  const openPlan = async () => {
    const url = parseDocRef(openRef)
    if (!url) {
      setOpenError("Ni un lien de plan ni un identifiant")
      return
    }
    setOpening(true)
    setOpenError(undefined)
    try {
      onOpenPlan(await openDoc(url))
      onClose()
    } catch {
      setOpenError("Plan introuvable. Vérifiez le lien, ou la connexion au relais.")
    } finally {
      setOpening(false)
    }
  }

  const applyRelay = () => {
    if (error) return
    const next = relay.trim()
    setRelayUrl(next)
    // Before the restart, so the old parameter is not still there to be adopted.
    writeRelayToLocation(next)
    // Network adapters are fixed when the repo is built, so this needs a restart.
    window.location.reload()
  }

  return (
    <Modal
      label="Réglages"
      closeLabel="Fermer les réglages"
      onClose={onClose}
      header={<h2 className={styles.heading}>Réglages</h2>}
    >
      <div className={styles.content}>
        <section className={styles.section}>
          <h3 className={styles.title}>Partager ce plan</h3>
          <p className={styles.hint}>
            Toute personne ayant ce lien peut lire et modifier le plan. Il n'y a ni compte ni mot de
            passe.
          </p>
          {savedRelay === "" ? (
            <p className={styles.warning}>
              Sans serveur de synchronisation, ce lien ne mènera à rien sur un autre appareil.
            </p>
          ) : (
            savedRelay !== DEFAULT_RELAY && (
              <p className={styles.note}>Le lien indique aussi votre serveur, {savedRelay}.</p>
            )
          )}
          <div className={styles.row}>
            <input
              ref={linkField}
              className={styles.field}
              type="text"
              readOnly
              aria-label="Lien de ce plan"
              value={shareUrl}
              onFocus={(e) => e.currentTarget.select()}
            />
            <button
              type="button"
              className={styles.primary}
              onClick={async () => setOutcome(await shareLink(shareUrl, linkField.current))}
            >
              Partager
            </button>
          </div>
          {outcome && (
            <p className={styles.note} role="status">
              {OUTCOME_MESSAGE[outcome]}
            </p>
          )}
        </section>

        <section className={styles.section}>
          <h3 className={styles.title}>Ouvrir un plan</h3>
          <p className={styles.hint}>
            Collez le lien reçu, ou l'identifiant du plan s'il est seul.
          </p>
          <form
            className={styles.row}
            onSubmit={(e) => {
              e.preventDefault()
              void openPlan()
            }}
          >
            <input
              className={styles.field}
              type="text"
              placeholder="https://… ou automerge:…"
              aria-label="Lien ou identifiant du plan"
              aria-invalid={Boolean(openError)}
              value={openRef}
              onChange={(e) => {
                setOpenRef(e.target.value)
                setOpenError(undefined)
              }}
            />
            <button
              type="submit"
              className={styles.primary}
              disabled={opening || openRef.trim() === ""}
            >
              {opening ? "Recherche…" : "Ouvrir"}
            </button>
          </form>
          {openError && (
            <p className={styles.error} role="alert">
              {openError}
            </p>
          )}
        </section>

        <section className={styles.section}>
          <h3 className={styles.title}>Serveur de synchronisation</h3>
          <p className={styles.hint}>
            Le relais transporte les modifications entre vos appareils. Laissez vide pour ne rien
            synchroniser : le plan restera sur cet appareil.
          </p>
          <div className={styles.row}>
            <input
              className={styles.field}
              type="text"
              inputMode="url"
              placeholder="Aucun (cet appareil uniquement)"
              aria-label="Adresse du relais"
              aria-invalid={Boolean(error)}
              value={relay}
              onChange={(e) => setRelay(e.target.value)}
            />
            <button
              type="button"
              className={styles.primary}
              disabled={Boolean(error) || !relayChanged}
              onClick={applyRelay}
            >
              Appliquer
            </button>
          </div>
          {error ? (
            <p className={styles.error} role="alert">
              {error}
            </p>
          ) : (
            relayChanged && <p className={styles.note}>L'application redémarrera.</p>
          )}
          {relay.trim() !== DEFAULT_RELAY && (
            <button type="button" className={styles.link} onClick={() => setRelay(DEFAULT_RELAY)}>
              Rétablir le relais public
            </button>
          )}
        </section>

        <section className={styles.section}>
          <h3 className={styles.title}>Nouveau plan</h3>
          <p className={styles.hint}>
            Repart d'un plan vide. L'actuel n'est pas supprimé : gardez le lien ci-dessus pour y
            revenir.
          </p>
          <button
            type="button"
            className={styles.danger}
            onClick={() => {
              if (window.confirm("Commencer un nouveau plan vide ?")) {
                onNewPlan()
                onClose()
              }
            }}
          >
            Commencer un nouveau plan
          </button>
        </section>
      </div>
    </Modal>
  )
}
