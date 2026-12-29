import { useState } from 'react'
import { Check, Copy, MapPin, ArrowUpRight } from 'lucide-react'
import type { Mall } from '../lib/model'
import { mapLinks } from '../lib/maps'

export function MapLinks({ mall }: { mall: Mall }) {
  const [state, setState] = useState<'ready' | 'copied' | 'manual'>('ready')
  const links = mapLinks(mall)
  const services = [
    ['google', 'Google 地图'],
    ['amap', '高德地图'],
    ['apple', '苹果地图'],
    ['baidu', '百度地图'],
  ] as const
  async function copy() {
    try {
      await navigator.clipboard.writeText(links.query)
      setState('copied')
      window.setTimeout(() => setState('ready'), 2200)
    } catch {
      setState('manual')
    }
  }
  return (
    <section className="location" aria-label="在地图中打开">
      <div className="place">
        <MapPin size={15} />
        <span>{links.address}</span>
        <button aria-label="复制地址" title="复制地址" onClick={copy}>
          {state === 'copied' ? <Check size={15} /> : <Copy size={15} />}
          {state === 'copied' ? '已复制' : '复制'}
        </button>
      </div>
      {state === 'manual' && (
        <label>
          长按复制地点
          <input readOnly value={links.query} onFocus={(e) => e.target.select()} className="field" />
        </label>
      )}
      <div className="map-links">
        {services.map(([id, name]) => (
          <a href={links[id]} key={id} data-map={id} rel="noopener noreferrer" target="_blank">
            {name}
            <ArrowUpRight size={13} />
          </a>
        ))}
      </div>
    </section>
  )
}
