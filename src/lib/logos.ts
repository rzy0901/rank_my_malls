declare const __CITY_ICONS__: Record<string, string>
type Pack = Record<string, string>
const packs = new Map<string, Promise<Pack>>()
const images = new Map<string, Promise<string>>()

async function fetchAsset(path: string) {
  const controller = new AbortController()
  const deadline = setTimeout(() => controller.abort(), 12000)
  try {
    const r = await fetch(import.meta.env.BASE_URL + path.replace(/^\//, ''), { signal: controller.signal })
    if (!r.ok) throw Error('Artwork unavailable')
    return await r.blob()
  } finally {
    clearTimeout(deadline)
  }
}
async function unpack(file: string): Promise<Pack> {
  try {
    const blob = await fetchAsset(file)
    return JSON.parse(await blob.text()) ?? {}
  } catch {
    return {}
  }
}
async function valid(src: string) {
  const image = new Image()
  image.src = src
  await image.decode()
  return src
}
async function resolve(url: string) {
  const city = /^\/logos\/([^/]+)\//.exec(url)?.[1]
  const file = city && __CITY_ICONS__[city]
  if (file) {
    if (!packs.has(file)) packs.set(file, unpack(file))
    const item = (await packs.get(file)!)[url]
    if (typeof item === 'string' && item.startsWith('data:image/webp;base64,')) {
      const result = await valid(item).catch(() => '')
      if (result) return result
    }
  }
  const blob = await fetchAsset(url)
  const data = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader()
    reader.onload = () => resolve(String(reader.result))
    reader.onerror = reject
    reader.readAsDataURL(blob)
  })
  return valid(data)
}
export function logoData(url: string) {
  if (!images.has(url))
    images.set(
      url,
      resolve(url).catch(() => ''),
    )
  return images.get(url)!
}
