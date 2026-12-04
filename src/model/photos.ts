import type { RecipePhoto } from "./types"
import { newId } from "./init"

// Preserve the width of tall phone screenshots so small recipe text survives.
// Bound both dimensions to keep the canvas manageable on mobile browsers.
const MAX_WIDTH = 1600
const MAX_HEIGHT = 4096
const QUALITY_STEPS = [0.9, 0.82, 0.74]
const SIZE_STEPS = [1, 0.8, 0.64, 0.512]

// Photos sync inside the Automerge document, so the encoded size is what counts.
export const MAX_STORED_BYTES = 1_500_000

export async function importScreenshot(file: File): Promise<RecipePhoto> {
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new Error("Image illisible ou format non pris en charge.")
  })
  try {
    const blob = await compressScreenshot(bitmap)
    return {
      id: newId(),
      data: new Uint8Array(await blob.arrayBuffer()),
      mimeType: blob.type,
    }
  } finally {
    bitmap.close()
  }
}

async function compressScreenshot(bitmap: ImageBitmap): Promise<Blob> {
  const canvas = document.createElement("canvas")
  const context = canvas.getContext("2d")
  if (!context) throw new Error("Impossible de préparer l’image.")

  const scale = Math.min(1, MAX_WIDTH / bitmap.width, MAX_HEIGHT / bitmap.height)
  let format = "image/webp"

  for (const step of SIZE_STEPS) {
    canvas.width = Math.max(1, Math.round(bitmap.width * scale * step))
    canvas.height = Math.max(1, Math.round(bitmap.height * scale * step))
    // Give transparent pixels a readable background even with JPEG.
    context.fillStyle = "white"
    context.fillRect(0, 0, canvas.width, canvas.height)
    context.imageSmoothingQuality = "high"
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height)

    // Try less aggressive compression first, then shrink only if needed.
    for (const quality of QUALITY_STEPS) {
      let blob = await encode(canvas, format, quality)
      // An unsupported MIME type normally yields a PNG, not a null blob.
      if (format === "image/webp" && blob?.type !== format) {
        format = "image/jpeg"
        blob = await encode(canvas, format, quality)
      }
      if (!blob?.size) throw new Error("Impossible de compresser l’image.")
      if (blob.size <= MAX_STORED_BYTES) return blob
      if (blob.type !== format) break // PNG ignores the quality setting.
    }
  }

  throw new Error("Capture trop lourde après compression. Recadrez-la autour du texte, puis réessayez.")
}

function encode(canvas: HTMLCanvasElement, format: string, quality: number): Promise<Blob | null> {
  return new Promise((resolve) => canvas.toBlob(resolve, format, quality))
}

/** A blob URL for a stored photo. The caller must revoke it when done. */
export function photoObjectUrl(photo: RecipePhoto): string {
  return URL.createObjectURL(new Blob([new Uint8Array(photo.data)], { type: photo.mimeType }))
}
