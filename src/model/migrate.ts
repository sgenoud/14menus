import { decodeChange } from "@automerge/automerge/slim"
import { getAllChanges, getConflicts, getObjectId, ImmutableString, type DocHandle } from "@automerge/react"
import { initialDoc } from "./init"
import { slotKey, templateMask } from "./plan"
import type { LegacyPlanDoc, Menu, MenuPlanDoc, SlotKeyInPlan, StoredPlan, Week } from "./types"
import { ALL_SLOTS } from "./weeks"

type Variant = { id: string; week: Week }

type Edits = { any: boolean; slots: Set<string> }

function variantsAt(doc: LegacyPlanDoc, monday: string): Variant[] {
  const week = doc.weeks[monday]
  const id = getObjectId(week)!
  const conflicts = getConflicts(doc.weeks, monday) as Record<string, Week> | undefined
  // If several edited variants disagree, prefer the visible one. Sort the others
  // explicitly so migration doesn't depend on object iteration order.
  const alternatives = Object.entries(conflicts ?? {})
    .filter(([key]) => key !== id)
    .sort(([a], [b]) => a < b ? -1 : 1)
    .map(([id, week]) => ({ id, week }))
  return [{ id, week }, ...alternatives]
}

/**
 * The snapshots alone can't distinguish "inherited empty" from "explicitly
 * cleared". For competing weeks, look for writes after each variant's creation
 * change. Track object ancestry (Automerge ops target object IDs, not paths).
 */
function findEdits(doc: LegacyPlanDoc, variants: Set<string>): Map<string, Edits> {
  const result = new Map<string, Edits>()
  if (variants.size === 0) return result
  const objects = new Map<string, { path: string[]; createdIn: string; edits: Edits }>()
  for (const change of getAllChanges(doc)) {
    const { hash, actor, startOp, ops } = decodeChange(change)
    for (const [index, op] of ops.entries()) {
      const id = `${startOp + index}@${actor}`
      if (variants.has(id)) {
        const edits = { any: false, slots: new Set<string>() }
        result.set(id, edits)
        objects.set(id, { path: [], createdIn: hash, edits })
        continue
      }
      const parent = objects.get(op.obj)
      if (!parent) continue
      const path = [...parent.path, op.key ?? ""]
      if (hash !== parent.createdIn) {
        parent.edits.any = true
        if (path[0] === "days" && path.length >= 3) parent.edits.slots.add(`${path[1]}:${path[2]}`)
      }
      if (op.action.startsWith("make")) objects.set(id, { ...parent, path })
    }
  }
  return result
}

function copyMenu(menu: Menu, id: string): Menu {
  const { link, text, photos } = menu.recipe
  return {
    id,
    title: menu.title,
    description: menu.description,
    recipe: {
      link,
      text,
      photos: photos.map(({ id, mimeType, data }) => ({ id, mimeType, data: data.slice() })),
    },
    tags: [...menu.tags],
  }
}

function recoverLegacy(doc: LegacyPlanDoc): MenuPlanDoc {
  const weeks = Object.keys(doc.weeks).sort().map((monday) => ({ monday, variants: variantsAt(doc, monday) }))
  const competing = new Set(weeks.flatMap(({ variants }) =>
    variants.length > 1 ? variants.map(({ id }) => id) : []))
  const edits = findEdits(doc, competing)
  const next = initialDoc()
  const review: SlotKeyInPlan[] = []

  for (const { monday, variants } of weeks) {
    const primary = variants.find(({ id, week }) => edits.get(id)?.any || week.menus.length > 0) ?? variants[0]
    const ordered = [primary, ...variants.filter((variant) => variant !== primary)]
    const template = primary.week.days
    next.weekTemplates[monday] = templateMask((day, slot) => template[day][slot].enabled)

    const menuIds = new Map<Variant, Map<string, string>>()
    let order = 0
    for (const variant of ordered) {
      const ids = new Map<string, string>()
      for (const menu of variant.week.menus) {
        let id = menu.id
        // Keep both copies even if a legacy document reused an ID across variants.
        while (Object.hasOwn(next.menus, id)) id += `:${variant.id}`
        ids.set(menu.id, id)
        next.menus[id] = { ...copyMenu(menu, id), monday, order: order++ }
      }
      menuIds.set(variant, ids)
    }

    for (const { day, slot } of ALL_SLOTS) {
      const key = slotKey(monday, day, slot)
      const candidates = ordered.map((variant) => {
        const { enabled, menuId } = variant.week.days[day][slot]
        const id = menuId === null ? null : menuIds.get(variant)!.get(menuId) ?? null
        const value = enabled ? id : false as const
        return { value, explicit: menuId !== null || edits.get(variant.id)?.slots.has(`${day}:${slot}`) }
      })
      const explicit = candidates.filter((candidate) => candidate.explicit)
      const { value } = explicit[0] ?? candidates[0]
      if (explicit.some((candidate) => candidate.value !== value)) review.push(key)
      if (typeof value === "string") next.slots[key] = new ImmutableString(value)
      else if ((value !== false) !== template[day][slot].enabled) next.slots[key] = value
    }
  }

  if (review.length > 0) next.migrationSlotConflicts = review
  return next
}

/** Run explicitly from one device. The version check prevents repeat upgrades after sync. */
export function migrateV1ToV2(handle: DocHandle<StoredPlan>): void {
  const original = handle.doc()
  if (original.schemaVersion !== undefined || !original.weeks) return
  const next = recoverLegacy(original)
  handle.change((doc) => {
    if (doc.schemaVersion === undefined) Object.assign(doc, next)
  }, { message: "Upgrade meal plan to schema v2 (retain original weeks)" })
}
