import { useEffect, useMemo, useRef, useState } from "react"
import { useDocHandle, useDocument, type AutomergeUrl, type Repo } from "@automerge/react"
import type { DayKey, SlotKey, StoredPlan } from "./model/types"
import { setWeekStartDay, type Change } from "./model/mutations"
import { weekStartDay } from "./model/plan"
import { migrateV1ToV2 } from "./model/migrate"
import { formatDate, planningWeekKey } from "./model/dates"
import { DAY_LABELS, SLOT_LABELS } from "./model/weeks"
import { Splash } from "./Splash"
import {
  connectionUrl,
  preferredRelay,
  rememberConnection,
  setPreferredRelay,
  type SyncConnection,
} from "./automerge/connection"
import { changeRepoRelay, enableRepoSync, repoRelayConnected } from "./automerge/repo"
import { CurrentWeekScreen } from "./components/week/CurrentWeekScreen"
import { PlanningScreen } from "./components/plan/PlanningScreen"
import { MenuHistoryScreen } from "./components/plan/MenuHistoryScreen"
import { SettingsDialog } from "./components/settings/SettingsDialog"
import styles from "./App.module.css"

type Screen = "week" | "plan" | "history"

const TABS: { screen: Screen; label: string }[] = [
  { screen: "week", label: "La semaine" },
  { screen: "plan", label: "Planifier" },
  { screen: "history", label: "Anciens menus" },
]

type Props = {
  docUrl: AutomergeUrl
  repo: Repo
  initialRelay?: string
  onNewPlan: () => void
  onImport: (connection: SyncConnection) => Promise<void>
}

export function App({ docUrl, repo, initialRelay, onNewPlan, onImport }: Props) {
  // These are views of one document, not destinations worth putting in history.
  const [screen, setScreen] = useState<Screen>("week")
  const [selectedWeek, setSelectedWeek] = useState<string>()
  const [relay, setRelay] = useState(initialRelay)
  const [relayOnline, setRelayOnline] = useState(() => repoRelayConnected(repo))
  const [relayPreference, setRelayPreference] = useState(preferredRelay)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [upgradeError, setUpgradeError] = useState<string>()
  // App is keyed by docUrl. Keep this preference local to this browser and plan.
  const reviewStorageKey = `14-menus:dismissed-migration-review:${docUrl}`
  const [dismissedReview, setDismissedReview] = useState(() => {
    try {
      return localStorage.getItem(reviewStorageKey) === "1"
    } catch {
      return false
    }
  })
  const [doc, changeDoc] = useDocument<StoredPlan>(docUrl, { suspense: true })
  const handle = useDocHandle<StoredPlan>(docUrl, { suspense: true })
  const mainRef = useRef<HTMLElement>(null)
  const wasWaitingForUpgrade = useRef(false)
  const previousScreen = useRef(screen)
  const version = doc.schemaVersion

  useEffect(() => {
    if (previousScreen.current !== screen) {
      mainRef.current?.focus({ preventScroll: true })
      window.scrollTo(0, 0)
    }
    previousScreen.current = screen
  }, [screen])

  useEffect(() => {
    if (version === 2 && wasWaitingForUpgrade.current) mainRef.current?.focus()
    wasWaitingForUpgrade.current = version !== 2
  }, [version])

  useEffect(() => {
    if (!relay) return
    const update = () => setRelayOnline(repoRelayConnected(repo))
    update()
    const interval = window.setInterval(update, 1_000)
    return () => window.clearInterval(interval)
  }, [relay, repo])

  // The invitation is generated separately; the sender's own URL stays clean.
  const invitationUrl = useMemo(
    () => connectionUrl(docUrl, relay ?? relayPreference),
    [docUrl, relay, relayPreference],
  )

  const enableSync = async () => {
    if (relay) return
    const nextRelay = relayPreference
    await enableRepoSync(repo, nextRelay)
    rememberConnection(docUrl, nextRelay)
    setRelayOnline(true)
    setRelay(nextRelay)
  }

  if (doc.schemaVersion !== 2) {
    if (doc.schemaVersion !== undefined || !doc.weeks) {
      return <Splash message="Cette version du plan n’est pas prise en charge par l’application." />
    }
    return (
      <Splash
        title="Mise à niveau du plan"
        message={relay
          ? "Laissez d’abord vos appareils synchroniser leurs dernières modifications. Lancez la mise à niveau sur un seul appareil, puis utilisez la version à jour de l’application sur les autres. Le lien de partage reste le même."
          : "Mettez votre plan à niveau pour retrouver vos semaines et continuer à les modifier."}
        error={upgradeError}
        actions={[{
          label: "Mettre à niveau le plan",
          onClick: () => {
            setUpgradeError(undefined)
            try {
              migrateV1ToV2(handle)
            } catch (error) {
              console.error(error)
              setUpgradeError("La mise à niveau a échoué. Vous pouvez réessayer.")
            }
          },
        }]}
      />
    )
  }

  const changePlan = (mutation: Change) => changeDoc((draft) => {
    if (draft.schemaVersion === 2) mutation(draft)
  })
  const review = doc.migrationSlotConflicts
  const now = new Date()
  const first = weekStartDay(doc)
  const current = planningWeekKey(now, first)
  const weekKey = selectedWeek && selectedWeek >= current ? selectedWeek : current
  const selectWeek = (key: string) => setSelectedWeek(key === current ? undefined : key)

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1 className={styles.brand}>14 menus</h1>
        <nav className={styles.nav} aria-label="Vues du plan">
            {TABS.map(({ screen: target, label }) => (
              <button
                key={target}
                type="button"
                aria-pressed={screen === target}
                className={`${styles.tab} ${screen === target ? styles.active : ""}`}
                onClick={() => setScreen(target)}
              >
                {label}
              </button>
            ))}
        </nav>
        <button
          type="button"
          className={`${styles.settings} ${relay ? (relayOnline ? styles.connected : styles.offline) : styles.local}`}
          aria-label="Réglages"
          title={relay ? `Relais : ${relay}` : "Ce plan ne quitte pas cet appareil"}
          onClick={() => setSettingsOpen(true)}
        >
          <span className={styles.syncStatus}>
            {relay ? (relayOnline ? "Plan partagé" : "Plan partagé · hors ligne") : "Plan local"}
          </span>
            <svg
              className={styles.settingsIcon}
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M12.22 2h-.44a2 2 0 0 0-2 2v.18a2 2 0 0 1-1 1.73l-.43.25a2 2 0 0 1-2 0l-.15-.08a2 2 0 0 0-2.73.73l-.22.38a2 2 0 0 0 .73 2.73l.15.09a2 2 0 0 1 1 1.74v.5a2 2 0 0 1-1 1.74l-.15.09a2 2 0 0 0-.73 2.73l.22.38a2 2 0 0 0 2.73.73l.15-.08a2 2 0 0 1 2 0l.43.25a2 2 0 0 1 1 1.73V20a2 2 0 0 0 2 2h.44a2 2 0 0 0 2-2v-.18a2 2 0 0 1 1-1.73l.43-.25a2 2 0 0 1 2 0l.15.08a2 2 0 0 0 2.73-.73l.22-.38a2 2 0 0 0-.73-2.73l-.15-.09a2 2 0 0 1-1-1.74v-.5a2 2 0 0 1 1-1.74l.15-.09a2 2 0 0 0 .73-2.73l-.22-.38a2 2 0 0 0-2.73-.73l-.15.08a2 2 0 0 1-2 0l-.43-.25a2 2 0 0 1-1-1.73V4a2 2 0 0 0-2-2Z" />
              <circle cx="12" cy="12" r="3" />
            </svg>
        </button>
      </header>

      <main ref={mainRef} tabIndex={-1} className={styles.main}>
        {!dismissedReview && !!review?.length && (
          <aside className={styles.upgradeReview} aria-labelledby="upgrade-review-heading">
            <h2 id="upgrade-review-heading">Créneaux à vérifier après la mise à niveau</h2>
            <p>Ces créneaux différaient entre les versions. Tous les menus ont été conservés.</p>
            <ul>
              {review.map((key) => {
                const [monday, day, slot] = key.split(":") as [string, DayKey, SlotKey]
                return <li key={key}>Semaine du {formatDate(monday)} : {DAY_LABELS[day]} {SLOT_LABELS[slot].toLowerCase()}</li>
              })}
            </ul>
            <button type="button" onClick={() => {
              setDismissedReview(true)
              try {
                localStorage.setItem(reviewStorageKey, "1")
              } catch {
                // Still dismiss for this session if browser storage is blocked.
              }
              mainRef.current?.focus()
            }}>Masquer ce résumé</button>
          </aside>
        )}
        {screen === "plan" ? (
          <PlanningScreen
            doc={doc} current={current} weekKey={weekKey} changeDoc={changePlan}
            onSelect={selectWeek} onBrowseHistory={() => setScreen("history")}
          />
        ) : screen === "history" ? (
          <MenuHistoryScreen key={weekKey} doc={doc} weekKey={weekKey} changeDoc={changePlan} onBack={() => setScreen("plan")} />
        ) : (
          <CurrentWeekScreen doc={doc} now={now} onPlan={(key) => {
            selectWeek(key)
            setScreen("plan")
          }} />
        )}
      </main>

      {settingsOpen && (
        <SettingsDialog
          shareUrl={invitationUrl}
          activeRelay={relay}
          relayPreference={relayPreference}
          onRelayChange={async (nextRelay) => {
            if (relay && new URL(relay).toString() !== new URL(nextRelay).toString()) {
              await changeRepoRelay(repo, nextRelay)
              rememberConnection(docUrl, nextRelay)
              setRelayOnline(true)
              setRelay(nextRelay)
            }
            setPreferredRelay(nextRelay)
            setRelayPreference(nextRelay)
          }}
          onEnableSharing={enableSync}
          onImport={onImport}
          onNewPlan={onNewPlan}
          weekStart={first}
          onWeekStartChange={(day) => changePlan(setWeekStartDay(day))}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  )
}
