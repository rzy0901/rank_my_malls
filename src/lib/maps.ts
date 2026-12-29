import { cities, type Mall } from './model'

function link(base: string, params: Record<string, string>) {
  const url = new URL(base)
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value)
  return url.href
}
export function mapLinks(m: Mall) {
  const city = cities.find((c) => c.id === m.city)?.name ?? m.city
  const district = m.district.replaceAll('·', ' ').trim()
  const street =
    m.custom && district && m.address && !m.address.includes(district) && !m.address.startsWith(city)
      ? district + m.address
      : m.address || district
  const address = street.startsWith(city) ? street : city + street
  const query = address + ' ' + m.name_zh
  const keyword = m.custom && street ? street + ' ' + m.name_zh : m.name_zh
  const latlon = m.location && m.location.lat + ',' + m.location.lon
  const source = { src: 'mallCompass', callnative: '1' }
  // Only send WGS84 coordinates when we have verified them. No geolocation or API key required.
  const amap = m.amapId
    ? link('https://uri.amap.com/marker', { poiid: m.amapId, ...source })
    : m.location
      ? link('https://uri.amap.com/marker', {
          position: m.location.lon + ',' + m.location.lat,
          coordinate: 'wgs84',
          name: m.name_zh,
          ...source,
        })
      : link('https://uri.amap.com/search', { keyword, city, view: 'map', ...source })
  const google = link('https://www.google.com/maps/search/', { api: '1', query })
  const apple = link('https://maps.apple.com/', latlon ? { ll: latlon, q: m.name_zh } : { q: query })
  const baidu = link('https://api.map.baidu.com/place/search', {
    query: keyword,
    region: city,
    output: 'html',
    src: 'webapp.mallCompass',
  })
  return { address, query, google, amap, apple, baidu }
}
