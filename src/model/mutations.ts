import { updateText } from "@automerge/react"
import type { DayKey, Menu, MenuPlanDoc, RecipePhoto, SlotKey } from "./types"
import { emptyWeek } from "./init"
import { ALL_SLOTS, weekKeys } from "./weeks"
import { addWeeks } from "./dates"

/**
 * Every write is a named change function of `(doc) => void`, so components stay
 * free of document surgery and the invariants below can be unit-tested against
 * a plain object. `w` is always a week key: the ISO date of its Monday.
 */
export type Change = (doc: MenuPlanDoc) => void

/**
 * Creates the week starting on `monday` if the document has not got it yet,
 * inheriting the slot configuration of the closest earlier week. Idempotent, so
 * it is safe to run on every mount.
 */
export const ensureWeek =
  (monday: string): Change =>
  (d) => {
    if (d.weeks[monday]) return
    const previous = weekKeys(d)
      .filter((key) => key < monday)
      .pop()
    d.weeks[monday] = emptyWeek(monday, previous ? d.weeks[previous] : undefined)
  }

/** The Monday after the last week on file — what "+ Nouvelle semaine" adds. */
export const addNextWeek =
  (monday: string): Change =>
  (d) => {
    const last = weekKeys(d).pop()
    const next = addWeeks(last && last > monday ? last : monday, 1)
    ensureWeek(next)(d)
  }

export const toggleSlot =
  (w: string, day: DayKey, slot: SlotKey): Change =>
  (d) => {
    const target = d.weeks[w].days[day][slot]
    target.enabled = !target.enabled
    // A disabled slot must not keep holding a menu.
    if (!target.enabled) target.menuId = null
  }

export const addMenu =
  (w: string, menu: Menu): Change =>
  (d) => {
    d.weeks[w].menus.push(menu)
  }

/** Text fields go through `updateText` so concurrent typing merges instead of clobbering. */
export const setMenuText =
  (w: string, menuIndex: number, field: "title" | "description", value: string): Change =>
  (d) => {
    updateText(d, ["weeks", w, "menus", menuIndex, field], value)
  }

export const setRecipeText =
  (w: string, menuIndex: number, value: string): Change =>
  (d) => {
    updateText(d, ["weeks", w, "menus", menuIndex, "recipe", "text"], value)
  }

export const setRecipeLink =
  (w: string, menuIndex: number, value: string): Change =>
  (d) => {
    d.weeks[w].menus[menuIndex].recipe.link = value
  }

export const addRecipePhoto =
  (w: string, menuIndex: number, photo: RecipePhoto): Change =>
  (d) => {
    d.weeks[w].menus[menuIndex].recipe.photos.push(photo)
  }

export const removeRecipePhoto =
  (w: string, menuIndex: number, photoId: string): Change =>
  (d) => {
    const photos = d.weeks[w].menus[menuIndex].recipe.photos
    const index = photos.findIndex((p) => p.id === photoId)
    if (index !== -1) photos.splice(index, 1)
  }

/** Removing a menu must also clear every slot pointing at it. */
export const deleteMenu =
  (w: string, menuId: string): Change =>
  (d) => {
    const week = d.weeks[w]
    for (const { day, slot } of ALL_SLOTS) {
      if (week.days[day][slot].menuId === menuId) week.days[day][slot].menuId = null
    }
    const index = week.menus.findIndex((m) => m.id === menuId)
    if (index !== -1) week.menus.splice(index, 1)
  }

export const assignMenu =
  (w: string, day: DayKey, slot: SlotKey, menuId: string | null): Change =>
  (d) => {
    d.weeks[w].days[day][slot].menuId = menuId
  }
