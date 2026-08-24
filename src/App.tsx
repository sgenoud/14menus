import { useEffect, useMemo, useState } from "react"
import { useDocument, type AutomergeUrl } from "@automerge/react"
import type { MenuPlanDoc } from "./model/types"
import { ensureWeek } from "./model/mutations"
import { mondayOf } from "./model/dates"
import { startFreshDoc } from "./automerge/docUrl"
import { CurrentWeekScreen } from "./components/week/CurrentWeekScreen"
import { PlanningScreen } from "./components/plan/PlanningScreen"
import { SettingsDialog } from "./components/settings/SettingsDialog"
import { navigate, useHashRoute, type Route } from "./useHashRoute"
import styles from "./App.module.css"

const TABS: { route: Route; label: string }[] = [
  { route: "week", label: "La semaine" },
  { route: "plan", label: "Planifier" },
]

export function App({ docUrl: initialDocUrl }: { docUrl: AutomergeUrl }) {
  const route = useHashRoute()
  // Held in state so starting a new plan can swap documents in place. Reloading
  // instead would race the new document's write to IndexedDB.
  const [docUrl, setDocUrl] = useState(initialDocUrl)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [doc, changeDoc] = useDocument<MenuPlanDoc>(docUrl, { suspense: true })

  // Weeks roll over on their own: the current one is whichever starts today's
  // Monday, so it is created on arrival if nobody has made it yet.
  const monday = mondayOf()
  const missing = !doc.weeks[monday]
  useEffect(() => {
    if (missing) changeDoc(ensureWeek(monday))
  }, [missing, monday, changeDoc])

  // What another device needs: built from the document actually open, without
  // this session's current screen tacked on.
  const shareUrl = useMemo(() => {
    const url = new URL(window.location.href)
    url.hash = ""
    url.searchParams.set("doc", docUrl)
    return url.toString()
  }, [docUrl])

  return (
    <div className={styles.app}>
      <header className={styles.header}>
        <h1 className={styles.brand}>14 menus</h1>
        <div className={styles.controls}>
          <nav className={styles.nav}>
            {TABS.map(({ route: target, label }) => (
              <button
                key={target}
                type="button"
                aria-current={route === target ? "page" : undefined}
                className={`${styles.tab} ${route === target ? styles.active : ""}`}
                onClick={() => navigate(target)}
              >
                {label}
              </button>
            ))}
          </nav>
          <button
            type="button"
            className={styles.settings}
            aria-label="Réglages"
            onClick={() => setSettingsOpen(true)}
          >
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
        </div>
      </header>

      <main className={styles.main}>
        {route === "plan" ? (
          <PlanningScreen doc={doc} changeDoc={changeDoc} />
        ) : (
          <CurrentWeekScreen doc={doc} />
        )}
      </main>

      {settingsOpen && (
        <SettingsDialog
          shareUrl={shareUrl}
          onNewPlan={() => setDocUrl(startFreshDoc())}
          onOpenPlan={setDocUrl}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </div>
  )
}
