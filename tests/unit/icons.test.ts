import { execFileSync } from 'node:child_process'
import { mkdtempSync, readdirSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, resolve } from 'node:path'
import sharp from 'sharp'
import { describe, expect, it } from 'vitest'

const root = resolve(import.meta.dirname, '../..')
const icons = join(root, 'resources/icons')

const PNG_SIZES = [16, 24, 32, 48, 64, 128, 256, 512]
const ICO_SIZES = {
  'icon.ico': [16, 20, 24, 32, 40, 48, 64, 128, 256],
  'tray-on-light.ico': [16, 20, 24, 32, 48],
  'tray-on-dark.ico': [16, 20, 24, 32, 48],
}
const FILES = [...PNG_SIZES.map((size) => `icon-${size}.png`), ...Object.keys(ICO_SIZES)].sort()

function icoImages(file: string): Buffer[] {
  const data = readFileSync(join(icons, file))
  return Array.from({ length: data.readUInt16LE(4) }, (_, i) => {
    const entry = 6 + 16 * i
    const offset = data.readUInt32LE(entry + 12)
    return data.subarray(offset, offset + data.readUInt32LE(entry + 8))
  })
}

async function dimensions(image: Buffer | string) {
  const { width, height } = await sharp(image).metadata()
  return [width, height]
}

function luminance([r, g, b]: number[]) {
  const linear = [r, g, b].map((value = 0) => {
    const c = value / 255
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4
  }) as [number, number, number]
  return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]
}

/** Share of pixels that stand out (3:1 or better) once the image sits on `background`. */
async function visibleShare(image: Buffer, background: string) {
  const { data, info } = await sharp(image)
    .flatten({ background })
    .raw()
    .toBuffer({ resolveWithObject: true })
  const behind = luminance([1, 3, 5].map((i) => parseInt(background.slice(i, i + 2), 16)))
  let visible = 0
  for (let i = 0; i < data.length; i += info.channels) {
    const pixel = luminance([...data.subarray(i, i + 3)])
    const [high, low] = pixel > behind ? [pixel, behind] : [behind, pixel]
    if ((high + 0.05) / (low + 0.05) >= 3) visible++
  }
  return visible / (info.width * info.height)
}

describe('generated icons', () => {
  it('has exactly the expected files', () => {
    expect(readdirSync(icons).sort()).toEqual(FILES)
  })

  it.each(PNG_SIZES)('icon-%i.png has that size', async (size) => {
    expect(await dimensions(join(icons, `icon-${size}.png`))).toEqual([size, size])
  })

  it.each(Object.entries(ICO_SIZES))('%s holds every size', async (file, sizes) => {
    const found = await Promise.all(icoImages(file).map(dimensions))

    expect(found).toEqual(sizes.map((size) => [size, size]))
  })

  it('is what npm run icons produces, byte for byte', () => {
    const out = mkdtempSync(join(tmpdir(), 'kothon-icons-'))
    try {
      execFileSync(process.execPath, [join(root, 'scripts/icons.mjs'), out])

      expect(readdirSync(out).sort()).toEqual(FILES)
      for (const file of FILES) {
        expect(readFileSync(join(out, file)).equals(readFileSync(join(icons, file))), file).toBe(
          true,
        )
      }
    } finally {
      rmSync(out, { recursive: true, force: true })
    }
  })

  // Windows 11 taskbar colours.
  it.each([
    ['icon.ico', '#F3F3F3'],
    ['icon.ico', '#202020'],
    ['tray-on-light.ico', '#F3F3F3'],
    ['tray-on-dark.ico', '#202020'],
  ])('%s stands out at 16 px on %s', async (file, background) => {
    const smallest = icoImages(file)[0] as Buffer

    expect(await visibleShare(smallest, background)).toBeGreaterThan(0.08)
  })

  it('is what the installer config ships and uses', () => {
    const { build } = JSON.parse(readFileSync(join(root, 'package.json'), 'utf8')) as {
      build: { files: string[]; win: { icon: string } }
    }

    expect(build.win.icon).toBe('resources/icons/icon.ico')
    expect(build.files).toContain('resources/icons/**')
  })
})
