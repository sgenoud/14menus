import { ImmutableString, updateText } from "@automerge/react"
import type { DayKey, Menu, MenuPlanDoc, RecipePhoto, SlotKey } from "./types"
import { getSlot, slotKey, weekMenus, weekTemplate } from "./plan"
import { ALL_SLOTS } from "./weeks"

export type Change = (doc: MenuPlanDoc) => void

/** Only save the template, never a week container or empty slot values. */
export const saveWeek =
  (monday: string): Change =>
  (d) => {
    if (d.weekTemplates[monday] === undefined) d.weekTemplates[monday] = weekTemplate(d, monday)
  }

export const toggleSlot =
  (w: string, day: DayKey, slot: SlotKey): Change =>
  (d) => {
    saveWeek(w)(d)
    d.slots[slotKey(w, day, slot)] = getSlot(d, w, day, slot).enabled ? false : null
  }

export const addMenu =
  (w: string, menu: Menu): Change =>
  (d) => {
    if (d.menus[menu.id]) return
    saveWeek(w)(d)
    const order = weekMenus(d, w).reduce((last, item) => Math.max(last, item.order + 1), 0)
    d.menus[menu.id] = { ...menu, monday: w, order }
  }

/** Use IDs, not positions that can change when another device adds or deletes a menu. */
export const setMenuText =
  (id: string, field: "title" | "description", value: string): Change =>
  (d) => {
    if (d.menus[id]) updateText(d, ["menus", id, field], value)
  }

export const setRecipeText =
  (id: string, value: string): Change =>
  (d) => {
    if (d.menus[id]) updateText(d, ["menus", id, "recipe", "text"], value)
  }

export const setRecipeLink =
  (id: string, value: string): Change =>
  (d) => {
    if (d.menus[id]) d.menus[id].recipe.link = value
  }

export const addRecipePhoto =
  (id: string, photo: RecipePhoto): Change =>
  (d) => {
    d.menus[id]?.recipe.photos.push(photo)
  }

export const removeRecipePhoto =
  (id: string, photoId: string): Change =>
  (d) => {
    const photos = d.menus[id]?.recipe.photos
    if (!photos) return
    const index = photos.findIndex((p) => p.id === photoId)
    if (index !== -1) photos.splice(index, 1)
  }

/** Removing a menu clears every slot we know to be pointing at it. */
export const deleteMenu =
  (id: string): Change =>
  (d) => {
    const menu = d.menus[id]
    if (!menu) return
    for (const { day, slot } of ALL_SLOTS) {
      const key = slotKey(menu.monday, day, slot)
      const value = d.slots[key]
      if (value && value.val === id) d.slots[key] = null
    }
    delete d.menus[id]
  }

export const assignMenu =
  (w: string, day: DayKey, slot: SlotKey, menuId: string | null): Change =>
  (d) => {
    if (menuId !== null && d.menus[menuId]?.monday !== w) return
    const target = getSlot(d, w, day, slot)
    if (!target.enabled || target.menuId === menuId) return
    saveWeek(w)(d)
    d.slots[slotKey(w, day, slot)] = menuId === null ? null : new ImmutableString(menuId)
  }
