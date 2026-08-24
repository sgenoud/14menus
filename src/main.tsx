import { StrictMode, Suspense } from "react"
import { createRoot } from "react-dom/client"
import { RepoContext, type AutomergeUrl, type Repo } from "@automerge/react"
import "./styles/tokens.css"
import "./styles/global.css"
import {
  consumeConnection,
  rememberedRelay,
  rememberConnection,
  type SyncConnection,
} from "./automerge/connection"
import { createDoc, findDoc, recalledDoc, rememberDoc } from "./automerge/docUrl"
import { createRepo } from "./automerge/repo"
import { App } from "./App"
import { Splash } from "./Splash"

const root = createRoot(document.getElementById("root")!)
// Consume this before rendering or doing network work. Retrying uses the locally
// remembered connection rather than putting the capability back in the URL.
const invitation = consumeConnection()

type Session = {
  repo: Repo
  document: AutomergeUrl
  relay?: string
}

async function loadSession(): Promise<Session> {
  const document = invitation?.document ?? recalledDoc()
  const relay = invitation?.relay ?? (document ? rememberedRelay(document) : undefined)

  if (invitation) {
    rememberDoc(invitation.document)
    rememberConnection(invitation.document, invitation.relay)
  }

  const repo = createRepo(relay)
  if (document) return { repo, document: await findDoc(repo, document), relay }
  return { repo, document: createDoc(repo) }
}

function renderApp(session: Session) {
  root.render(
    <StrictMode>
      <RepoContext.Provider value={session.repo}>
        <Suspense fallback={<Splash message="Chargement des menus…" />}>
          <App
            key={session.document}
            docUrl={session.document}
            repo={session.repo}
            initialRelay={session.relay}
            onNewPlan={() => void startNewPlan(session.repo)}
            onImport={(connection) => importConnection(session.repo, connection)}
          />
        </Suspense>
      </RepoContext.Provider>
    </StrictMode>,
  )
}

async function importConnection(previousRepo: Repo, connection: SyncConnection): Promise<void> {
  // Two repos using the same IndexedDB and BroadcastChannel at once discover
  // each other's half-loaded handles. A later flush can then wait forever on an
  // unavailable document. Quiesce the current repo before opening the candidate.
  await previousRepo.shutdown()
  const repo = createRepo(connection.relay)
  try {
    const document = await findDoc(repo, connection.document)
    rememberConnection(document, connection.relay)
    renderApp({ repo, document, relay: connection.relay })
  } catch (error) {
    // An unavailable handle cannot be flushed safely; only tear down networking.
    repo.networkSubsystem.disconnect()
    previousRepo.networkSubsystem.reconnect()
    throw error
  }
}

async function startNewPlan(previousRepo: Repo) {
  root.render(<Splash message="Création d'un nouveau plan…" />)
  await previousRepo.flush()
  await previousRepo.shutdown()
  const repo = createRepo()
  renderApp({ repo, document: createDoc(repo) })
}

function renderUnavailable() {
  root.render(
    <Splash
      message="Ce plan de repas est introuvable. Il vient peut-être d'être partagé et n'a pas fini de se synchroniser."
      actions={[
        { label: "Réessayer", onClick: boot },
        { label: "Repartir de zéro", onClick: () => void startNewPlan(createRepo()) },
      ]}
    />,
  )
}

async function boot() {
  root.render(
    <Splash message={invitation ? "Connexion au plan partagé…" : "Chargement des menus…"} />,
  )
  try {
    renderApp(await loadSession())
  } catch (error) {
    console.error(error)
    renderUnavailable()
  }
}

void boot()
