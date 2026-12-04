import { afterEach, describe, expect, it, vi } from "vitest"
import { importScreenshot, MAX_STORED_BYTES } from "./photos"

const input = new File([], "capture.png", { type: "image/png" })

/** Stub the canvas encoder so size and codec support don't depend on a browser. */
function mockEncoder(encoded: (type: string, quality: number, width: number) => [string, number]) {
  const close = vi.fn()
  vi.stubGlobal("createImageBitmap", vi.fn(async () => ({ width: 1200, height: 2800, close })))
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockReturnValue({
    drawImage: vi.fn(),
    fillRect: vi.fn(),
  } as unknown as CanvasRenderingContext2D)
  const attempts: [string, number, number][] = []
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation(function (
    this: HTMLCanvasElement, callback, type = "image/png", quality = 1,
  ) {
    attempts.push([type, quality, this.width])
    const [mimeType, size] = encoded(type, quality, this.width)
    callback(new Blob([new Uint8Array(size)], { type: mimeType }))
  })
  return { attempts, close }
}

const tooBig = MAX_STORED_BYTES + 1

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
})

describe("importScreenshot", () => {
  it("tries lower quality before reducing the width of a tall screenshot", async () => {
    const { attempts, close } = mockEncoder((type, quality) => [type, quality > 0.85 ? tooBig : 32])

    const photo = await importScreenshot(input)

    expect(attempts).toEqual([["image/webp", 0.9, 1200], ["image/webp", 0.82, 1200]])
    expect(photo.mimeType).toBe("image/webp")
    expect(photo.data.byteLength).toBe(32)
    expect(close).toHaveBeenCalledOnce()
  })

  it("shrinks only after the quality retries fail and starts again at high quality", async () => {
    const { attempts } = mockEncoder((type, _quality, width) => [type, width < 1200 ? 32 : tooBig])

    await importScreenshot(input)

    expect(attempts).toEqual([
      ["image/webp", 0.9, 1200], ["image/webp", 0.82, 1200], ["image/webp", 0.74, 1200],
      ["image/webp", 0.9, 960],
    ])
  })

  it("switches to JPEG rather than mistaking the browser's PNG for WebP", async () => {
    const { attempts } = mockEncoder((type, quality) =>
      type === "image/webp" ? ["image/png", tooBig] : [type, quality > 0.85 ? tooBig : 32],
    )

    const photo = await importScreenshot(input)

    expect(attempts.map(([type]) => type)).toEqual(["image/webp", "image/jpeg", "image/jpeg"])
    expect(photo.mimeType).toBe("image/jpeg")
    expect(photo.data.byteLength).toBe(32)
  })

  it("rejects an image that never comes under the storage cap", async () => {
    const { close } = mockEncoder((type) => [type, tooBig])

    await expect(importScreenshot(input)).rejects.toThrow(/Recadrez-la autour du texte/)
    expect(close).toHaveBeenCalledOnce()
  })
})
