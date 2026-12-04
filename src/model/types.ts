import type { ImmutableString } from "@automerge/react"

export type DayKey = "mon" | "tue" | "wed" | "thu" | "fri" | "sat" | "sun"
export type SlotKey = "midday" | "evening"

/** A screenshot of a recipe, downscaled and kept in the document so it syncs. */
export type RecipePhoto = {
  id: string
  data: Uint8Array
  mimeType: string
}

/**
 * How to actually make the dish. Any combination is allowed — a link plus a
 * couple of screenshots is a normal recipe. Never rendered inline: it lives
 * behind the "Recette" button on a menu.
 */
export type Recipe = {
  link: string
  text: string
  photos: RecipePhoto[]
}

export type Menu = {
  id: string
  title: string
  /** "" when absent — keeps the Automerge map shape stable across edits. */
  description: string
  recipe: Recipe
  /** Reserved for the tagging feature; always present, often empty. */
  tags: string[]
}

export type Slot = {
  /** Does this slot need filling this week? */
  enabled: boolean
  menuId: string | null
}

export type Week = {
  /** ISO date (YYYY-MM-DD) of the first displayed day. */
  startDate: string
  days: Record<DayKey, Record<SlotKey, Slot>>
  /** Week-owned menu pool, in entry order. */
  menus: Menu[]
}

export type LegacyPlanDoc = {
  schemaVersion?: undefined
  weeks: Record<string, Week>
}

export type StoredMenu = Menu & {
  /** Monday of the canonical week containing the planning week's Thursday. */
  monday: string
  order: number
  sourceMenuId?: ImmutableString
}
export type SlotKeyInPlan = `${string}:${DayKey}:${SlotKey}`

/** Absent inherits the template; false disables; null explicitly enables without a menu. */
export type SlotOverride = false | null | ImmutableString

/** These maps are initialized once, not once per peer or once per week. */
export type MenuPlanDoc = {
  schemaVersion: 2
  /** Shared planning preference as a Monday-based index; absent means Monday. */
  weekStartOffset?: number
  weekTemplates: Record<string, number>
  menus: Record<string, StoredMenu>
  slots: Partial<Record<SlotKeyInPlan, SlotOverride>>
  /** Kept after upgrading for recovery. Never written by v2. */
  weeks?: LegacyPlanDoc["weeks"]
  migrationSlotConflicts?: SlotKeyInPlan[]
}

export type StoredPlan = LegacyPlanDoc | MenuPlanDoc
