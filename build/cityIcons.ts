import { createHash } from 'node:crypto'
import { readFile } from 'node:fs/promises'
import { join } from 'node:path'
import type { Plugin } from 'vite'

// Keep public PNGs as the development source and fallback on older WebViews.
export function cityIcons(): Plugin {
  const assets = new Map<string, string>()
  return {
    name: 'city-icon-packs',
    async config(_, env) {
      const packs: Record<string, string> = {}
      assets.clear()
      if (env.command === 'build') {
        const { default: sharp } = await import('sharp')
        const cities: { id: string }[] = JSON.parse(await readFile('src/data/cities.json', 'utf8'))
        for (const { id } of cities) {
          const malls: { logo_url?: string }[] = JSON.parse(
            await readFile(join('src/data/malls', id + '.json'), 'utf8'),
          )
          const prefix = '/logos/' + id + '/'
          const urls = [
            ...new Set(
              malls
                .map((m) => m.logo_url)
                .filter(
                  (url): url is string =>
                    !!url && url.startsWith(prefix) && /^[^/\\]+\.png$/i.test(url.slice(prefix.length)),
                ),
            ),
          ]
          const bundle: Record<string, string> = {}
          for (const url of urls) {
            try {
              const image = await sharp(join('public', url.slice(1)))
                .resize(240, 240, { fit: 'inside', withoutEnlargement: true })
                .webp({ lossless: true })
                .toBuffer()
              bundle[url] = 'data:image/webp;base64,' + image.toString('base64')
            } catch {
              // Invalid or absent artwork is intentionally supported by the text badge.
            }
          }
          if (!Object.keys(bundle).length) continue
          const source = JSON.stringify(bundle)
          const version = createHash('sha256').update(source).digest('hex').slice(0, 12)
          const fileName = 'assets/icons-' + id + '-' + version + '.json'
          packs[id] = fileName
          assets.set(fileName, source)
        }
      }
      return { define: { __CITY_ICONS__: JSON.stringify(packs) } }
    },
    buildStart() {
      for (const [fileName, source] of assets) this.emitFile({ type: 'asset', fileName, source })
    },
  }
}
