import type { RecipePhoto } from "./types"
import { newId } from "./init"

/**
 * Recipe photos are screenshots, and they live inside the Automerge document so
 * they reach every device. That makes size the thing to watch: downscale to a
 * readable width and re-encode before storing. WebP keeps screenshot text
 * legible at a fraction of a PNG's size; JPEG is the fallback.
 */
const MAX_EDGE = 1600
const QUALITY = 0.85

export const MAX_STORED_BYTES = 1_500_000

export async function importScreenshot(file: File): Promise<RecipePhoto> {
  const bitmap = await createImageBitmap(file)
  try {
    const scale = Math.min(1, MAX_EDGE / Math.max(bitmap.width, bitmap.height))
    const canvas = document.createElement("canvas")
    canvas.width = Math.round(bitmap.width * scale)
    canvas.height = Math.round(bitmap.height * scale)

    const context = canvas.getContext("2d")
    if (!context) throw new Error("Impossible de préparer l'image")
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    const blob = await toBlob(canvas)
    if (blob.size > MAX_STORED_BYTES) {
      throw new Error("Cette image reste trop lourde une fois réduite")
    }
    return {
      id: newId(),
      data: new Uint8Array(await blob.arrayBuffer()),
      mimeType: blob.type,
    }
  } finally {
    bitmap.close()
  }
}

function toBlob(canvas: HTMLCanvasElement): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob)
        else canvas.toBlob((jpeg) => (jpeg ? resolve(jpeg) : reject(new Error("Encodage impossible"))), "image/jpeg", QUALITY)
      },
      "image/webp",
      QUALITY,
    )
  })
}

/** A blob URL for a stored photo. The caller must revoke it when done. */
export function photoObjectUrl(photo: RecipePhoto): string {
  return URL.createObjectURL(new Blob([new Uint8Array(photo.data)], { type: photo.mimeType }))
}
