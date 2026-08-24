import { beforeEach, describe, expect, it } from "vitest"
import { DEFAULT_RELAY, applyRelayParam, relayError, relayUrl, setRelayUrl } from "./relay"

const CUSTOM = "wss://sync.chez-nous.example"

/** Puts the page at a query string on whatever origin jsdom is serving. */
function at(search: string) {
  window.history.replaceState({}, "", `${window.location.origin}/${search}`)
}

beforeEach(() => {
  localStorage.clear()
  at("?doc=automerge:abc")
})

describe("relayError", () => {
  it("accepts websocket addresses and nothing else", () => {
    expect(relayError(DEFAULT_RELAY)).toBeUndefined()
    expect(relayError("ws://192.168.1.10:3030")).toBeUndefined()
    // Empty is how syncing is turned off.
    expect(relayError("")).toBeUndefined()
    expect(relayError("   ")).toBeUndefined()

    expect(relayError("https://sync.example")).toContain("wss://")
    expect(relayError("sync.example")).toBeTruthy()
  })
})

describe("applyRelayParam", () => {
  it("leaves the default out, so ordinary links stay clean", () => {
    const url = new URL("http://localhost/?doc=automerge:abc")
    applyRelayParam(url, DEFAULT_RELAY)
    expect(url.searchParams.has("relay")).toBe(false)
  })

  it("carries a custom relay, because the plan is only reachable there", () => {
    const url = new URL("http://localhost/?doc=automerge:abc")
    applyRelayParam(url, CUSTOM)
    expect(url.searchParams.get("relay")).toBe(CUSTOM)
  })

  it("drops a stale parameter when the relay goes back to the default", () => {
    const url = new URL(`http://localhost/?doc=automerge:abc&relay=${CUSTOM}`)
    applyRelayParam(url, DEFAULT_RELAY)
    expect(url.searchParams.has("relay")).toBe(false)
  })

  it("drops it when syncing is switched off", () => {
    const url = new URL(`http://localhost/?doc=automerge:abc&relay=${CUSTOM}`)
    applyRelayParam(url, "")
    expect(url.searchParams.has("relay")).toBe(false)
  })
})

describe("relayUrl", () => {
  it("defaults to the public relay", () => {
    expect(relayUrl()).toBe(DEFAULT_RELAY)
  })

  it("remembers what was chosen", () => {
    setRelayUrl(CUSTOM)
    expect(relayUrl()).toBe(CUSTOM)
  })

  it("adopts the relay a shared link names, since the plan lives there", () => {
    at(`?doc=automerge:abc&relay=${encodeURIComponent(CUSTOM)}`)
    expect(relayUrl()).toBe(CUSTOM)
    // Adopted, so a reload without the parameter still reaches the plan.
    at("")
    expect(relayUrl()).toBe(CUSTOM)
  })

  it("ignores a malformed parameter rather than breaking the repo", () => {
    setRelayUrl(CUSTOM)
    at("?relay=https://not-a-socket.example")
    expect(relayUrl()).toBe(CUSTOM)
  })

  it("ignores an empty parameter: a link should not quietly switch syncing off", () => {
    setRelayUrl(CUSTOM)
    at("?relay=")
    expect(relayUrl()).toBe(CUSTOM)
  })
})
