import { useEffect, useMemo, useState } from "react"
import { useDocument, type AutomergeUrl, type Repo } from "@automerge/react"
import type { MenuPlanDoc } from "./model/types"
import { ensureWeek } from "./model/mutations"
import { mondayOf } from "./model/dates"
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
import { SettingsDialog } from "./components/settings/SettingsDialog"
import styles from "./App.module.css"

type Screen = "week" | "plan"

const TABS: { screen: Screen; label: string }[] = [
  { screen: "week", label: "La semaine" },
  { screen: "plan", label: "Planifier" },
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
  const [relay, setRelay] = useState(initialRelay)
  const [relayOnline, setRelayOnline] = useState(() => repoRelayConnected(repo))
  const [relayPreference, setRelayPreference] = useState(preferredRelay)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [doc, changeDoc] = useDocument<MenuPlanDoc>(docUrl, { suspense: true })

  // Weeks roll over on their own: the current one is whichever starts today's
  // Monday, so it is created on arrival if nobody has made it yet.
  const monday = mondayOf()
  const missing = !doc.weeks[monday]
  useEffect(() => {
    if (missing) changeDoc(ensureWeek(monday))
  }, [missing, monday, changeDoc])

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

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1 className={styles.brand}>14 menus</h1>
        <nav className={styles.nav}>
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

      <main className={styles.main}>
        {screen === "plan" ? (
          <PlanningScreen doc={doc} changeDoc={changeDoc} />
        ) : (
          <CurrentWeekScreen doc={doc} onPlan={() => setScreen("plan")} />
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
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  )
}
