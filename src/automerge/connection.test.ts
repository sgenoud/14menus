import { beforeEach, describe, expect, it } from "vitest"
import { generateAutomergeUrl } from "@automerge/react"
import {
  connectionHash,
  connectionUrl,
  consumeConnection,
  DEFAULT_RELAY,
  parseConnectionHash,
  parseConnectionUrl,
  preferredRelay,
  rememberedRelay,
  rememberConnection,
  setPreferredRelay,
} from "./connection"

beforeEach(() => {
  localStorage.clear()
  window.history.replaceState({}, "", "/")
})

describe("sync invitations", () => {
  it("round-trips the document and relay in the hash", () => {
    const document = generateAutomergeUrl()
    expect(parseConnectionHash(connectionHash(document, DEFAULT_RELAY))).toEqual({
      version: 1,
      document,
      relay: `${DEFAULT_RELAY}/`,
    })
  })

  it("builds a separate URL and leaves the current address untouched", () => {
    const document = generateAutomergeUrl()
    const before = window.location.href
    const shared = new URL(connectionUrl(document, DEFAULT_RELAY))
    expect(parseConnectionHash(shared.hash)?.document).toBe(document)
    expect(window.location.href).toBe(before)
    expect(shared.search).toBe("")
  })

  it("consumes the invitation and immediately cleans the address", () => {
    const document = generateAutomergeUrl()
    window.history.replaceState({}, "", `/?legacy=yes${connectionHash(document, DEFAULT_RELAY)}`)
    expect(consumeConnection()?.document).toBe(document)
    expect(window.location.pathname).toBe("/")
    expect(window.location.search).toBe("")
    expect(window.location.hash).toBe("")
  })

  it("parses a full invitation pasted into settings", () => {
    const document = generateAutomergeUrl()
    const invitation = connectionUrl(document, DEFAULT_RELAY)
    expect(parseConnectionUrl(`  ${invitation}  `)?.document).toBe(document)
  })

  it("rejects malformed capabilities", () => {
    expect(parseConnectionHash("#sync=not-base64-json")).toBeUndefined()
    expect(parseConnectionHash("#/week")).toBeUndefined()
    expect(parseConnectionUrl("not a link")).toBeUndefined()
  })
})

describe("relay preference", () => {
  it("defaults to the public relay and accepts a custom websocket relay", () => {
    expect(preferredRelay()).toBe(DEFAULT_RELAY)
    setPreferredRelay("wss://sync.example.test")
    expect(preferredRelay()).toBe("wss://sync.example.test")
  })
})

describe("remembered connections", () => {
  it("associates a relay with its document", () => {
    const document = generateAutomergeUrl()
    rememberConnection(document, DEFAULT_RELAY)
    expect(rememberedRelay(document)).toBe(DEFAULT_RELAY)
    expect(rememberedRelay(generateAutomergeUrl())).toBeUndefined()
  })
})
