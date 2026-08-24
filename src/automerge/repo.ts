import {
  BroadcastChannelNetworkAdapter,
  IndexedDBStorageAdapter,
  Repo,
  WebSocketClientAdapter,
} from "@automerge/react"

/** Each active plan gets a repo, so a local plan never inherits another plan's relay. */
export function createRepo(relay?: string): Repo {
  const repo = new Repo({
    storage: new IndexedDBStorageAdapter("menu-planner"),
    network: [new BroadcastChannelNetworkAdapter()],
  })
  if (relay) connectRepo(repo, relay)
  return repo
}

/** Adds syncing when the owner explicitly shares a previously local plan. */
export function connectRepo(repo: Repo, relay: string): WebSocketClientAdapter {
  const canonical = new URL(relay).toString()
  const existing = repo.networkSubsystem.adapters.find(
    (adapter): adapter is WebSocketClientAdapter =>
      adapter instanceof WebSocketClientAdapter && new URL(adapter.url).toString() === canonical,
  )
  if (existing) return existing

  const adapter = new WebSocketClientAdapter(relay)
  repo.networkSubsystem.addNetworkAdapter(adapter)
  return adapter
}

async function waitForRelay(adapter: WebSocketClientAdapter): Promise<void> {
  await new Promise<void>((resolve, reject) => {
    const started = Date.now()
    const check = () => {
      if (adapter.socket?.readyState === 1) resolve()
      else if (Date.now() - started >= 12_000) reject(new Error("Relay connection timed out"))
      else setTimeout(check, 100)
    }
    check()
  })
  // Wait for the Automerge protocol handshake as well as the WebSocket itself.
  await adapter.whenReady()
}

/** Waits for the initial relay connection and cleans up if it cannot be made. */
export async function enableRepoSync(repo: Repo, relay: string): Promise<void> {
  const adapter = connectRepo(repo, relay)
  try {
    await waitForRelay(adapter)
  } catch (error) {
    repo.networkSubsystem.removeNetworkAdapter(adapter)
    throw error
  }
}

/** Connects the replacement before dropping the old relay. */
export async function changeRepoRelay(repo: Repo, relay: string): Promise<void> {
  const previous = repo.networkSubsystem.adapters.filter(
    (adapter): adapter is WebSocketClientAdapter => adapter instanceof WebSocketClientAdapter,
  )
  const next = connectRepo(repo, relay)
  if (previous.includes(next)) return

  try {
    await waitForRelay(next)
    for (const adapter of previous) repo.networkSubsystem.removeNetworkAdapter(adapter)
  } catch (error) {
    repo.networkSubsystem.removeNetworkAdapter(next)
    throw error
  }
}

export function repoRelayConnected(repo: Repo): boolean {
  return repo.networkSubsystem.adapters.some(
    (adapter) => adapter instanceof WebSocketClientAdapter && adapter.socket?.readyState === 1,
  )
}
