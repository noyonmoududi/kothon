// Generates every icon in resources/icons from resources/logo.svg. Run: npm run icons
// Optional argument: another output folder (the tests use it).
import { mkdir, readFile, writeFile } from 'node:fs/promises'
import { join, resolve } from 'node:path'
import sharp from 'sharp'

const root = resolve(import.meta.dirname, '..')
const outDir = resolve(process.argv[2] ?? join(root, 'resources/icons'))

const PNG_SIZES = [16, 24, 32, 48, 64, 128, 256, 512]
const APP_ICO_SIZES = [16, 20, 24, 32, 40, 48, 64, 128, 256]
const TRAY_ICO_SIZES = [16, 20, 24, 32, 48]

// The tray shows the glyph without the tile, coloured for the taskbar it sits on.
const TRAY_THEMES = {
  'tray-on-light': { glyph: '#0F766E', caret: '#B45309' },
  'tray-on-dark': { glyph: '#FFFFFF', caret: '#FBBF24' },
}

const logo = await readFile(join(root, 'resources/logo.svg'), 'utf8')
const logoWidth = Number(/viewBox="0 0 (\d+) \1"/.exec(logo)?.[1])
if (!logoWidth) throw new Error('logo.svg needs a square viewBox starting at 0 0')

function swap(svg, pattern, replacement) {
  if (svg.search(pattern) === -1) throw new Error(`logo.svg no longer matches ${pattern}`)
  return svg.replace(pattern, replacement)
}

const render = (svg, size) =>
  sharp(Buffer.from(svg), { density: (72 * size) / logoWidth })
    .resize(size, size)
    .ensureAlpha()
    .png({ compressionLevel: 9 })
    .toBuffer()

async function glyphRenderer({ glyph, caret }) {
  let svg = swap(logo, /<rect [^>]*fill="url\(#g\)"\/>/, '')
  svg = swap(svg, /#fff\b/g, glyph)
  svg = swap(svg, /#FBBF24/g, caret)
  // Crop to the drawn shapes so the glyph fills the small tray slot.
  const trimmed = await sharp(await render(svg, 1024))
    .trim()
    .toBuffer()
  return (size) =>
    sharp(trimmed)
      .resize(size, size, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
      .png({ compressionLevel: 9 })
      .toBuffer()
}

/** An .ico is a 6 byte header, one 16 byte entry per image, then the PNG images. */
async function ico(sizes, renderSize) {
  const images = await Promise.all(sizes.map(renderSize))
  const header = Buffer.alloc(6 + 16 * sizes.length)
  header.writeUInt16LE(1, 2)
  header.writeUInt16LE(sizes.length, 4)
  let offset = header.length
  sizes.forEach((size, i) => {
    const entry = 6 + 16 * i
    header.writeUInt8(size % 256, entry) // 0 means 256
    header.writeUInt8(size % 256, entry + 1)
    header.writeUInt16LE(1, entry + 4)
    header.writeUInt16LE(32, entry + 6)
    header.writeUInt32LE(images[i].length, entry + 8)
    header.writeUInt32LE(offset, entry + 12)
    offset += images[i].length
  })
  return Buffer.concat([header, ...images])
}

await mkdir(outDir, { recursive: true })
const appIcon = (size) => render(logo, size)
for (const size of PNG_SIZES) {
  await writeFile(join(outDir, `icon-${size}.png`), await appIcon(size))
}
await writeFile(join(outDir, 'icon.ico'), await ico(APP_ICO_SIZES, appIcon))
for (const [name, colors] of Object.entries(TRAY_THEMES)) {
  await writeFile(join(outDir, `${name}.ico`), await ico(TRAY_ICO_SIZES, await glyphRenderer(colors)))
}
