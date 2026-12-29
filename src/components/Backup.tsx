import { useRef, useState, useEffect } from 'react'
import { FileUp, LoaderCircle } from 'lucide-react'
import { cities, type Profile } from '../lib/model'
import { mergeBackup } from '../lib/backup'
import { restoreChart, readChart, type ImportPlan } from '../lib/chartFile'
import { ImageReview } from './ImageReview'

function readJSON(raw: string, profile: Profile): ImportPlan | undefined {
  const content = JSON.parse(raw)
  if (content?.format === 'city-malls-1') return restoreChart(content, profile)
  const { added, merged } = mergeBackup(raw, profile)
  if (!added && content.chart) return restoreChart(content.chart, profile)
  if (!added) return
  return {
    profile: merged,
    city: cities.find((c) => c.id === content.city)?.id,
    message: '可合并 ' + added + ' 项记录，已存在的本机评分会保留。',
    action: '确认合并',
  }
}
export function Backup({
  profile,
  apply,
  city,
}: {
  profile: Profile
  apply: (plan: ImportPlan) => void
  city: string
}) {
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<ImportPlan>()
  const [message, setMessage] = useState('')
  const [busy, wait] = useState(false)
  const [review, setReview] = useState<{ text: string; source: string; failed: boolean }>()
  const job = useRef<AbortController | null>(null)
  const preview = useRef('')
  function dispose() {
    job.current?.abort()
    if (preview.current) URL.revokeObjectURL(preview.current)
    preview.current = ''
  }
  useEffect(() => () => dispose(), [])
  async function read(f: File) {
    dispose()
    const task = new AbortController()
    job.current = task
    const signal = task.signal
    let isJSON = /\.json$/i.test(f.name) || f.type === 'application/json'
    wait(true)
    setMessage('正在读取文件…')
    setPending(undefined)
    setReview(undefined)
    let timer: number | undefined
    try {
      if (!f.size || f.size > (isJSON ? 5 : 28) * 1024 * 1024) throw Error()
      // Read once before releasing the file picker. Some devices give us a
      // temporary file without a MIME type or an extension.
      const data = await f.arrayBuffer()
      if (signal.aborted) return
      const decoder = new TextDecoder()
      const header = decoder.decode(new Uint8Array(data, 0, Math.min(data.byteLength, 128)))
      isJSON ||= header.trimStart().startsWith('{')
      if (isJSON) {
        if (data.byteLength > 5 * 1024 * 1024) throw Error()
        const plan = readJSON(decoder.decode(data), profile)
        setMessage(plan?.message ?? '没有可合并的新记录。')
        setPending(plan)
        return
      }
      if (f.type === 'image/svg+xml' || /\.svg$/i.test(f.name)) throw Error()
      const chart = readChart(data)
      if (chart !== undefined) {
        const plan = restoreChart(chart, profile)
        setPending(plan)
        setMessage(plan.message)
        return
      }
      const source = URL.createObjectURL(new Blob([data], { type: f.type }))
      preview.current = source
      const image = new Image()
      image.src = source
      await image.decode()
      if (signal.aborted) return
      if (!image.naturalWidth || !image.naturalHeight || image.naturalWidth * image.naturalHeight > 64e6)
        throw Error()
      setMessage('正在本机匹配商场图标…')
      // Native PNGs never reach here. Recognizable screenshots need only the
      // tiny local icon samples; other images fall through to offline OCR.
      const compressed = f.type === 'image/webp' || new Uint8Array(data)[0] === 0xff
      const names = await import('../lib/iconScan')
        .then((m) => m.readBadges(image, city, compressed))
        .catch(() => '')
      if (signal.aborted) return
      if (names) {
        setReview({ text: names, source, failed: false })
        setMessage('')
        return
      }
      setMessage('正在加载本机文字识别，首次约 8 MB…')
      timer = window.setTimeout(() => {
        if (signal.aborted) return
        task.abort()
        wait(false)
        setMessage('')
        setReview({ text: '', source, failed: true })
      }, 90000)
      try {
        const { readNames } = await import('../lib/recognize')
        const text = await readNames(image, signal, setMessage)
        if (!signal.aborted) setReview({ text, source, failed: false })
      } catch {
        if (!signal.aborted) setReview({ text: '', source, failed: true })
      }
      if (!signal.aborted) setMessage('')
    } catch (error) {
      if (!signal.aborted)
        setMessage(
          error instanceof DOMException && error.name === 'NotReadableError'
            ? '暂时无法读取文件，请先存到本机，再重新选择。'
            : isJSON
              ? '无法读取这个文件，请选择本站导出的 JSON 备份。'
              : '无法读取图片，请选择完整的 PNG、JPG 或截图。',
        )
    } finally {
      clearTimeout(timer)
      if (!signal.aborted) wait(false)
    }
  }
  return (
    <section className="import-box">
      {!review && !busy && !pending && <p>支持罗盘 PNG 原图、普通截图和 JSON 备份。文件只在本机读取。</p>}
      <input
        type="file"
        ref={file}
        accept=".json,application/json,image/png,image/jpeg,image/webp,.png,.jpg,.jpeg,.webp"
        hidden
        aria-label="选择备份文件"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void read(f)
        }}
      />
      <button
        className="btn w-full mt-2"
        onClick={() => {
          if (file.current) {
            file.current.value = ''
            file.current.click()
          }
        }}
      >
        <FileUp />
        {busy || pending || review ? '更换文件' : '选择图片或 JSON'}
      </button>
      {message && (
        <p className="import-status" role="status">
          {busy && <LoaderCircle className="animate-spin" />}
          {message}
        </p>
      )}
      {pending && (
        <button className="btn primary w-full" onClick={() => apply(pending)}>
          {pending.action}
        </button>
      )}
      {review && <ImageReview {...review} profile={profile} preferred={city} apply={apply} />}
      {!pending && !review && !busy && (
        <div className="import-types">
          <p>
            <b>PNG 原图</b>还原图中商场、坐标轴和评分。
          </p>
          <p>
            <b>截图</b>识别商场名，核对后加入清单。
          </p>
          <p>
            <b>JSON</b>合并备份，已有评分优先。
          </p>
        </div>
      )}
    </section>
  )
}
