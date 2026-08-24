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
  /** ISO date (YYYY-MM-DD) of the Monday this week starts on; also its key. */
  startDate: string
  days: Record<DayKey, Record<SlotKey, Slot>>
  /** Week-owned menu pool, in entry order. */
  menus: Menu[]
}

/**
 * Weeks are keyed by their Monday rather than held in a list: two devices that
 * both open the app on a Monday then create the same key instead of two
 * duplicate weeks, and ISO dates sort chronologically for free.
 */
export type MenuPlanDoc = {
  weeks: Record<string, Week>
}
