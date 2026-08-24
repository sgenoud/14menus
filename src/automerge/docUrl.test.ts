import { describe, expect, it } from "vitest"
import { generateAutomergeUrl } from "@automerge/react"
import { parseDocRef } from "./docUrl"

describe("parseDocRef", () => {
  const url = generateAutomergeUrl()
  const id = url.replace("automerge:", "")

  it("accepts a full share link", () => {
    expect(parseDocRef(`https://menus.example/?doc=${encodeURIComponent(url)}`)).toBe(url)
    expect(parseDocRef(`http://192.168.1.10:5173/?doc=${url}#/plan`)).toBe(url)
  })

  it("accepts a bare automerge URL", () => {
    expect(parseDocRef(url)).toBe(url)
  })

  it("accepts the document id on its own", () => {
    expect(parseDocRef(id)).toBe(url)
  })

  it("ignores surrounding whitespace, as a paste often carries", () => {
    expect(parseDocRef(`  ${url}\n`)).toBe(url)
  })

  it("rejects anything else", () => {
    for (const input of [
      "",
      "   ",
      "bonjour",
      "https://menus.example/",
      "https://menus.example/?doc=automerge:not-a-real-id",
      "automerge:",
    ]) {
      expect(parseDocRef(input), input).toBeUndefined()
    }
  })
})
