const RELAY_KEY = "14-menus:relay"
const RELAY_PARAM = "relay"

/**
 * The public relay anyone can use. It is a plain message relay: whoever holds a
 * document URL can read and write it, which is why this is worth being able to
 * change or switch off.
 */
export const DEFAULT_RELAY = "wss://sync.automerge.org"

function stored(): string {
  try {
    const value = localStorage.getItem(RELAY_KEY)
    return value === null ? DEFAULT_RELAY : value
  } catch {
    return DEFAULT_RELAY
  }
}

/**
 * "" means no relay at all: this device only, plus other tabs on it.
 *
 * A `relay` in the query string wins and is adopted, because a plan shared from
 * somewhere other than the public server is reachable only through that server
 * — a link without it would just fail to find the document. An empty parameter
 * is ignored rather than read as "switch syncing off", which is not something a
 * link should be able to do quietly.
 */
export function relayUrl(): string {
  const fromLocation = new URL(window.location.href).searchParams.get(RELAY_PARAM)
  if (fromLocation && !relayError(fromLocation)) {
    const adopted = fromLocation.trim()
    if (adopted !== stored()) setRelayUrl(adopted)
    return adopted
  }
  return stored()
}

/** Keeps `relay` in a URL true to the relay in use — absent when it is the default. */
export function applyRelayParam(url: URL, relay: string = relayUrl()): void {
  if (relay && relay !== DEFAULT_RELAY) url.searchParams.set(RELAY_PARAM, relay)
  else url.searchParams.delete(RELAY_PARAM)
}

/**
 * Rewrites the address bar for a relay change. It has to happen before the
 * restart: otherwise the old parameter is still there to be adopted again.
 */
export function writeRelayToLocation(relay: string): void {
  const next = new URL(window.location.href)
  applyRelayParam(next, relay)
  window.history.replaceState({}, "", next)
}

export function setRelayUrl(url: string): void {
  try {
    localStorage.setItem(RELAY_KEY, url)
  } catch {
    // Blocked storage: the choice cannot be remembered, so leave the default.
  }
}

/** Empty is valid — it is how you turn syncing off. */
export function relayError(url: string): string | undefined {
  const trimmed = url.trim()
  if (trimmed === "") return undefined
  let parsed: URL
  try {
    parsed = new URL(trimmed)
  } catch {
    return "Adresse illisible"
  }
  if (parsed.protocol !== "ws:" && parsed.protocol !== "wss:") {
    return "L'adresse doit commencer par wss:// (ou ws://)"
  }
  return undefined
}
