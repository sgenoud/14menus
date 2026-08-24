import { StrictMode, Suspense } from "react"
import { createRoot } from "react-dom/client"
import { RepoContext, type AutomergeUrl } from "@automerge/react"
import "./styles/tokens.css"
import "./styles/global.css"
import { repo } from "./automerge/repo"
import { resolveDocUrl, startFreshDoc } from "./automerge/docUrl"
import { App } from "./App"
import { Splash } from "./Splash"

const root = createRoot(document.getElementById("root")!)

function renderApp(docUrl: AutomergeUrl) {
  root.render(
    <StrictMode>
      <RepoContext.Provider value={repo}>
        <Suspense fallback={<Splash message="Chargement des menus…" />}>
          <App docUrl={docUrl} />
        </Suspense>
      </RepoContext.Provider>
    </StrictMode>,
  )
}

/**
 * Neither recovery path reloads the page: a freshly created document is not yet
 * flushed to IndexedDB, so reloading would race the write and fail all over
 * again. Re-rendering keeps the in-memory repo, which already has the document.
 */
function renderUnavailable() {
  root.render(
    <Splash
      message="Ce plan de repas est introuvable. Il vient peut-être d'être créé sur un autre appareil et n'a pas fini de se synchroniser."
      actions={[
        { label: "Réessayer", onClick: boot },
        { label: "Repartir de zéro", onClick: () => renderApp(startFreshDoc()) },
      ]}
    />,
  )
}

async function boot() {
  root.render(<Splash message="Chargement des menus…" />)
  try {
    renderApp(await resolveDocUrl())
  } catch (error) {
    console.error(error)
    renderUnavailable()
  }
}

void boot()
