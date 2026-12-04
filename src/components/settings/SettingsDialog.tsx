import { useEffect, useId, useRef, useState } from "react"
import { DAY_ORDER, DAY_LABELS } from "../../model/weeks"
import type { DayKey } from "../../model/types"
import {
  DEFAULT_RELAY,
  parseConnectionUrl,
  relayError,
  type SyncConnection,
} from "../../automerge/connection"
import { canShareLinks, copyLink, shareLink, type ShareOutcome } from "../../share"
import { Modal } from "../ui/Modal"
import styles from "./SettingsDialog.module.css"

type Props = {
  /** A transient invitation whose hash contains both the document and its relay. */
  shareUrl: string
  activeRelay?: string
  relayPreference: string
  onRelayChange: (relay: string) => Promise<void>
  onEnableSharing: () => Promise<void>
  onImport: (connection: SyncConnection) => Promise<void>
  onNewPlan: () => void
  weekStart: DayKey
  onWeekStartChange: (day: DayKey) => void
  onClose: () => void
}

const OUTCOME_MESSAGE: Record<ShareOutcome, string> = {
  shared: "Invitation partagée.",
  copied: "Lien copié.",
  unavailable: "Cette action n'est pas disponible dans ce navigateur.",
}

export function SettingsDialog({
  shareUrl,
  activeRelay,
  relayPreference,
  onRelayChange,
  onEnableSharing,
  onImport,
  onNewPlan,
  weekStart,
  onWeekStartChange,
  onClose,
}: Props) {
  const weekStartId = useId()
  const [draftWeekStart, setDraftWeekStart] = useState<DayKey>()
  const [savedWeekStart, setSavedWeekStart] = useState<DayKey>()
  const linkField = useRef<HTMLInputElement>(null)
  const [outcome, setOutcome] = useState<ShareOutcome>()
  const [showLink, setShowLink] = useState(false)
  const [nativeShareAvailable] = useState(canShareLinks)
  const [preparing, setPreparing] = useState(false)
  const [sharingError, setSharingError] = useState<string>()
  const configuredRelay = activeRelay ?? relayPreference
  const [relay, setRelay] = useState(configuredRelay)
  const [savingRelay, setSavingRelay] = useState(false)
  const [relaySaveError, setRelaySaveError] = useState<string>()
  const relayValidation = relayError(relay.trim())
  const relayChanged = relay.trim() !== configuredRelay
  const [importValue, setImportValue] = useState("")
  const [importing, setImporting] = useState(false)
  const [importError, setImportError] = useState<string>()

  const enableSharing = async () => {
    setPreparing(true)
    setSharingError(undefined)
    try {
      await onEnableSharing()
    } catch {
      setSharingError("Impossible de joindre le relais. Vérifiez la connexion ou son adresse.")
    } finally {
      setPreparing(false)
    }
  }

  const send = async (method: "share" | "copy") => {
    const result = await (method === "share" ? shareLink(shareUrl) : copyLink(shareUrl))
    if (result) setOutcome(result)
  }

  const saveRelay = async () => {
    if (relayValidation) return
    setSavingRelay(true)
    setRelaySaveError(undefined)
    try {
      await onRelayChange(relay.trim())
    } catch {
      setRelaySaveError("Impossible de joindre ce relais. Le plan reste sur le relais actuel.")
    } finally {
      setSavingRelay(false)
    }
  }

  const importLink = async () => {
    const connection = parseConnectionUrl(importValue)
    if (!connection) {
      setImportError("Ce lien ne contient pas une invitation valide.")
      return
    }
    setImporting(true)
    setImportError(undefined)
    try {
      await onImport(connection)
    } catch {
      setImportError("Impossible d'ouvrir ce plan. Vérifiez le lien et la connexion au relais.")
      setImporting(false)
    }
  }

  useEffect(() => {
    if (showLink) {
      linkField.current?.focus()
      linkField.current?.select()
    }
  }, [showLink])

  return (
    <Modal
      label="Réglages"
      closeLabel="Fermer les réglages"
      onClose={onClose}
      header={<h2 className={styles.heading}>Réglages</h2>}
    >
      <div className={styles.content}>
        <form
          className={styles.section}
          aria-labelledby={`${weekStartId}-label`}
          onSubmit={(event) => {
            event.preventDefault()
            if (!draftWeekStart || draftWeekStart === weekStart) return
            onWeekStartChange(draftWeekStart)
            setSavedWeekStart(draftWeekStart)
            setDraftWeekStart(undefined)
          }}
        >
          <h3 className={styles.title} id={`${weekStartId}-label`}>
            <label htmlFor={weekStartId}>Premier jour de la semaine</label>
          </h3>
          <p className={styles.hint} id={`${weekStartId}-hint`}>
            Ce réglage s’applique à tout le plan. Les repas déjà placés gardent leur date.
          </p>
          <div className={styles.row}>
            <select
              id={weekStartId}
              name="weekStart"
              className={`${styles.field} ${styles.weekStart}`}
              aria-describedby={`${weekStartId}-hint`}
              value={draftWeekStart ?? weekStart}
              onChange={(event) => {
                setDraftWeekStart(DAY_ORDER.find((day) => day === event.target.value))
                setSavedWeekStart(undefined)
              }}
            >
              {DAY_ORDER.map((day) => <option key={day} value={day}>{DAY_LABELS[day]}</option>)}
            </select>
            <button type="submit" className={styles.primary} disabled={!draftWeekStart || draftWeekStart === weekStart}>
              Appliquer
            </button>
          </div>
          <p className={styles.note} aria-live="polite">{savedWeekStart === weekStart ? `Début de semaine : ${DAY_LABELS[weekStart]}.` : ""}</p>
        </form>

        <section className={`${styles.section} ${styles.importSection}`}>
          <h3 className={styles.title}>Ouvrir un plan partagé</h3>
          <p className={styles.hint}>
            Collez une invitation reçue. Votre plan actuel peut rester local : il n'est pas
            nécessaire de le rendre partageable avant d'en ouvrir un autre.
          </p>
          <form
            className={styles.row}
            onSubmit={(event) => {
              event.preventDefault()
              void importLink()
            }}
          >
            <input
              className={styles.field}
              type="url"
              inputMode="url"
              placeholder="https://…/#sync=…"
              aria-label="Lien de plan reçu"
              aria-invalid={Boolean(importError)}
              value={importValue}
              onChange={(event) => {
                setImportValue(event.target.value)
                setImportError(undefined)
              }}
            />
            <button
              type="submit"
              className={styles.primary}
              disabled={importing || importValue.trim() === ""}
            >
              {importing ? "Ouverture…" : "Ouvrir ce plan"}
            </button>
          </form>
          {importError && (
            <p className={styles.error} role="alert">
              {importError}
            </p>
          )}
        </section>

        <section className={styles.section}>
          <h3 className={styles.title}>Partager ce plan</h3>
          {activeRelay ? (
            <>
              <p className={styles.syncOn}>
                Plan partagé <span className={styles.relayAddress}>via {activeRelay}</span>
              </p>
              <p className={styles.hint}>
                Toute personne ayant le lien peut lire et modifier les menus.
              </p>
              <div className={styles.row}>
                <button type="button" className={styles.primary} onClick={() => void send("copy")}>
                  Copier le lien
                </button>
                {nativeShareAvailable && (
                  <button
                    type="button"
                    className={styles.secondary}
                    onClick={() => void send("share")}
                  >
                    Partager…
                  </button>
                )}
                <button
                  type="button"
                  className={styles.link}
                  onClick={() => setShowLink((visible) => !visible)}
                >
                  {showLink ? "Masquer le lien" : "Afficher le lien"}
                </button>
              </div>
              {showLink && (
                <input
                  ref={linkField}
                  className={`${styles.field} ${styles.linkField}`}
                  type="url"
                  readOnly
                  aria-label="Invitation à ce plan"
                  value={shareUrl}
                  onFocus={(event) => event.currentTarget.select()}
                />
              )}
              {outcome && (
                <p className={styles.note} role="status">
                  {OUTCOME_MESSAGE[outcome]}
                </p>
              )}
            </>
          ) : (
            <>
              <p className={styles.syncLocal}>Plan local — enregistré sur cet appareil uniquement.</p>
              <p className={styles.hint}>
                Le rendre partageable l'enverra au relais configuré. Toute personne ayant ensuite
                le lien pourra le modifier.
              </p>
              <button
                type="button"
                className={styles.primary}
                disabled={preparing}
                onClick={() => void enableSharing()}
              >
                {preparing ? "Préparation du partage…" : "Rendre partageable"}
              </button>
              {sharingError && (
                <p className={styles.error} role="alert">
                  {sharingError}
                </p>
              )}
            </>
          )}
        </section>

        <details className={styles.advanced}>
          <summary>Options avancées</summary>
          <section className={styles.advancedContent}>
            <h3 className={styles.title}>Relais de synchronisation</h3>
            <p className={styles.hint}>
              {activeRelay
                ? "Enregistrer une autre adresse déplace le partage de ce plan vers ce relais."
                : "Ce relais sera utilisé lorsque ce plan local sera rendu partageable."}
            </p>
            <div className={styles.row}>
              <input
                className={styles.field}
                type="text"
                inputMode="url"
                aria-label="Adresse du relais"
                aria-invalid={Boolean(relayValidation)}
                value={relay}
                onChange={(event) => setRelay(event.target.value)}
              />
              <button
                type="button"
                className={styles.primary}
                disabled={Boolean(relayValidation) || !relayChanged || savingRelay}
                onClick={() => void saveRelay()}
              >
                {savingRelay ? "Connexion…" : "Enregistrer"}
              </button>
            </div>
            {relayValidation && (
              <p className={styles.error} role="alert">
                {relayValidation}
              </p>
            )}
            {relaySaveError && (
              <p className={styles.error} role="alert">
                {relaySaveError}
              </p>
            )}
            {relay.trim() !== DEFAULT_RELAY && (
              <button type="button" className={styles.link} onClick={() => setRelay(DEFAULT_RELAY)}>
                Utiliser le relais par défaut
              </button>
            )}
          </section>
        </details>

        <section className={styles.section}>
          <h3 className={styles.title}>Nouveau plan</h3>
          <p className={styles.hint}>
            Repart d'un plan local vide. L'actuel reste enregistré sur cet appareil.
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
