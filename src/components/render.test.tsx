import { describe, expect, it } from "vitest"
import { renderToStaticMarkup } from "react-dom/server"
import { emptyMenu, initialDoc } from "../model/init"
import { addMenu, assignMenu, toggleSlot } from "../model/mutations"
import { mondayOf } from "../model/dates"
import { DAY_ORDER } from "../model/weeks"
import { CurrentWeekScreen } from "./week/CurrentWeekScreen"
import { PlanningScreen } from "./plan/PlanningScreen"

/**
 * A smoke test, not a UI test: the screens must render a realistic document
 * without throwing. It is the cheapest guard against a broken prop contract.
 * The screens read the real clock, so the fixture is keyed on today's Monday.
 */
function planned() {
  const doc = initialDoc()
  const week = mondayOf()
  const gratin = emptyMenu({
    title: "Gratin de courgettes",
    description: "Du jardin",
    recipe: { link: "https://example.com/gratin", text: "", photos: [] },
  })
  const soupe = emptyMenu({ title: "Soupe de potiron" })
  addMenu(week, gratin)(doc)
  addMenu(week, soupe)(doc)
  toggleSlot(week, "tue", "midday")(doc)
  for (const day of DAY_ORDER) {
    assignMenu(week, day, "evening", gratin.id)(doc)
  }
  assignMenu(week, "mon", "midday", soupe.id)(doc)
  return doc
}

describe("screens", () => {
  it("renders the current week", () => {
    const html = renderToStaticMarkup(<CurrentWeekScreen doc={planned()} />)
    expect(html).toContain("Gratin de courgettes")
    expect(html).toContain("Aujourd&#x27;hui")
    expect(html).toContain("Demain")
  })

  it("offers the recipe behind a button rather than inline", () => {
    const html = renderToStaticMarkup(<CurrentWeekScreen doc={planned()} />)
    expect(html).toContain("Recette")
    // The link itself must not be on the week screen.
    expect(html).not.toContain("https://example.com/gratin")
  })

  it("renders the planning screen", () => {
    const html = renderToStaticMarkup(<PlanningScreen doc={planned()} current={mondayOf()} weekKey={mondayOf()} changeDoc={() => {}} onSelect={() => {}} onBrowseHistory={() => {}} />)
    expect(html).toContain("Soupe de potiron")
    expect(html).toContain("Cette semaine")
  })

  it("renders an untouched document", () => {
    const doc = initialDoc()
    expect(() => renderToStaticMarkup(<CurrentWeekScreen doc={doc} />)).not.toThrow()
    expect(() => renderToStaticMarkup(<PlanningScreen doc={doc} current={mondayOf()} weekKey={mondayOf()} changeDoc={() => {}} onSelect={() => {}} onBrowseHistory={() => {}} />)).not.toThrow()
  })
})
