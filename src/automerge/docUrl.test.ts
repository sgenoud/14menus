import { beforeEach, describe, expect, it } from "vitest"
import { generateAutomergeUrl } from "@automerge/react"
import { recalledDoc, rememberDoc } from "./docUrl"

describe("remembering the active local document", () => {
  beforeEach(() => localStorage.clear())

  it("remembers a valid Automerge URL without exposing it in the page URL", () => {
    const document = generateAutomergeUrl()
    rememberDoc(document)
    expect(recalledDoc()).toBe(document)
  })

  it("ignores malformed stored values", () => {
    localStorage.setItem("14-menus:last-doc", "not a document")
    expect(recalledDoc()).toBeUndefined()
  })
})
