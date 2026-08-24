/**
 * Rasterises the source SVGs into the PNGs the manifest, iOS and older browsers
 * need. Run with `npm run icons` after changing either SVG. Chromium comes with
 * Playwright, so there is no image toolchain to install.
 */
import { chromium } from "@playwright/test"
import { readFile, writeFile } from "node:fs/promises"
import { fileURLToPath } from "node:url"

const root = new URL("../", import.meta.url)
const sources = {
  icon: await readFile(new URL("public/icon.svg", root), "utf8"),
  favicon: await readFile(new URL("public/favicon.svg", root), "utf8"),
}

/**
 * `padding` leaves room for the safe zone a maskable icon gets cropped into,
 * and `bleed` fills the square edge to edge — a maskable icon must, while a
 * plain one keeps the SVG's own rounded corners over transparency.
 */
const TARGETS = [
  { file: "public/icon-192.png", from: "icon", size: 192, padding: 0, bleed: false },
  { file: "public/icon-512.png", from: "icon", size: 512, padding: 0, bleed: false },
  { file: "public/icon-maskable-512.png", from: "icon", size: 512, padding: 0.1, bleed: true },
  { file: "public/apple-touch-icon.png", from: "icon", size: 180, padding: 0, bleed: true },
  // Fallback for browsers that will not take an SVG favicon.
  { file: "public/favicon-96.png", from: "favicon", size: 96, padding: 0, bleed: false },
]

const browser = await chromium.launch()
try {
  for (const { file, from, size, padding, bleed } of TARGETS) {
    const page = await browser.newPage({
      viewport: { width: size, height: size },
      deviceScaleFactor: 1,
    })
    const inset = Math.round(size * padding)
    await page.setContent(
      `<style>
         html,body{margin:0;height:100%}
         body{display:grid;place-items:center;background:${bleed ? "#b4531f" : "transparent"}}
         svg{width:${size - inset * 2}px;height:${size - inset * 2}px}
       </style>${sources[from]}`,
    )
    await writeFile(fileURLToPath(new URL(file, root)), await page.screenshot({ omitBackground: !bleed }))
    await page.close()
    console.log(`${file} ${size}×${size}`)
  }
} finally {
  await browser.close()
}
