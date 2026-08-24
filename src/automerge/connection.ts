import { isValidAutomergeUrl, type AutomergeUrl } from "@automerge/react"

export const DEFAULT_RELAY = "wss://sync.automerge.org"
const CONNECTION_PREFIX = "#sync="
const CONNECTIONS_KEY = "14-menus:connections"
const PREFERRED_RELAY_KEY = "14-menus:preferred-relay"

export type SyncConnection = {
  version: 1
  document: AutomergeUrl
  relay: string
}

export function relayError(value: string): string | undefined {
  let url: URL
  try {
    url = new URL(value)
  } catch {
    return "Adresse de relais illisible"
  }
  if (url.protocol !== "ws:" && url.protocol !== "wss:") {
    return "L'adresse du relais doit commencer par wss:// (ou ws://)"
  }
  return undefined
}

function encode(value: string): string {
  const bytes = new TextEncoder().encode(value)
  let binary = ""
  for (const byte of bytes) binary += String.fromCharCode(byte)
  return btoa(binary).replaceAll("+", "-").replaceAll("/", "_").replace(/=+$/, "")
}

function decode(value: string): string {
  const base64 = value.replaceAll("-", "+").replaceAll("_", "/")
  const binary = atob(base64)
  return new TextDecoder().decode(Uint8Array.from(binary, (character) => character.charCodeAt(0)))
}

export function connectionHash(document: AutomergeUrl, relay: string): string {
  if (relayError(relay)) throw new Error("Invalid sync relay")
  const connection: SyncConnection = { version: 1, document, relay: new URL(relay).toString() }
  return `${CONNECTION_PREFIX}${encode(JSON.stringify(connection))}`
}

/** Builds an invitation without putting it in the sender's address bar. */
export function connectionUrl(document: AutomergeUrl, relay: string): string {
  const url = new URL(window.location.origin + window.location.pathname)
  url.hash = connectionHash(document, relay)
  return url.toString()
}

export function parseConnectionHash(hash: string): SyncConnection | undefined {
  if (!hash.startsWith(CONNECTION_PREFIX)) return undefined
  try {
    const value = JSON.parse(decode(hash.slice(CONNECTION_PREFIX.length))) as Partial<SyncConnection>
    if (
      value.version !== 1 ||
      !isValidAutomergeUrl(value.document) ||
      typeof value.relay !== "string" ||
      relayError(value.relay)
    ) {
      return undefined
    }
    return { version: 1, document: value.document, relay: new URL(value.relay).toString() }
  } catch {
    return undefined
  }
}

/** Parses a connection pasted into settings without navigating to it first. */
export function parseConnectionUrl(input: string): SyncConnection | undefined {
  const trimmed = input.trim()
  if (trimmed.startsWith("#")) return parseConnectionHash(trimmed)
  try {
    return parseConnectionHash(new URL(trimmed).hash)
  } catch {
    return undefined
  }
}

/**
 * Invitations are bearer capabilities. Read one once, then remove it before any
 * loading or rendering so it is not left in the address bar or browser history.
 */
export function consumeConnection(): SyncConnection | undefined {
  const hash = window.location.hash
  const connection = parseConnectionHash(hash)
  if (hash || window.location.search) {
    window.history.replaceState({}, "", window.location.pathname)
  }
  return connection
}

function readConnections(): Record<string, string> {
  try {
    const parsed = JSON.parse(localStorage.getItem(CONNECTIONS_KEY) ?? "{}")
    return parsed && typeof parsed === "object" ? (parsed as Record<string, string>) : {}
  } catch {
    return {}
  }
}

export function rememberConnection(document: AutomergeUrl, relay: string): void {
  try {
    const connections = readConnections()
    connections[document] = relay
    localStorage.setItem(CONNECTIONS_KEY, JSON.stringify(connections))
  } catch {
    // The current session still works when storage is blocked.
  }
}

export function rememberedRelay(document: AutomergeUrl): string | undefined {
  const relay = readConnections()[document]
  return typeof relay === "string" && !relayError(relay) ? relay : undefined
}

/** Relay proposed when a local plan is shared; it does not enable sync by itself. */
export function preferredRelay(): string {
  try {
    const relay = localStorage.getItem(PREFERRED_RELAY_KEY)
    return relay && !relayError(relay) ? relay : DEFAULT_RELAY
  } catch {
    return DEFAULT_RELAY
  }
}

export function setPreferredRelay(relay: string): void {
  if (relayError(relay)) throw new Error("Invalid sync relay")
  try {
    localStorage.setItem(PREFERRED_RELAY_KEY, relay)
  } catch {
    // The preference remains effective for the current session via React state.
  }
}
