import { useRef, useState } from 'react'
import { Upload } from 'lucide-react'
import type { Profile } from '../lib/model'
import { mergeBackup } from '../lib/backup'

export function Backup({ profile, apply }: { profile: Profile; apply: (p: Profile) => void }) {
  const file = useRef<HTMLInputElement>(null)
  const [pending, setPending] = useState<Profile>()
  const [message, setMessage] = useState('')
  async function read(f: File) {
    setPending(undefined)
    try {
      if (f.size > 5_000_000) throw Error()
      const { added, merged } = mergeBackup(await f.text(), profile)
      if (!added) {
        setMessage('没有可合并的新记录。')
        return
      }
      setMessage('可合并 ' + added + ' 项记录，已存在的本机评分会保留。')
      setPending(merged)
    } catch {
      setMessage('无法读取这个文件，请选择从商场罗盘导出的 JSON 备份。')
    }
  }
  return (
    <>
      <input
        type="file"
        ref={file}
        accept=".json,application/json"
        hidden
        aria-label="选择备份文件"
        onChange={(e) => {
          const f = e.target.files?.[0]
          if (f) void read(f)
          e.target.value = ''
        }}
      />
      <button className="btn w-full mt-2" onClick={() => file.current?.click()}>
        <Upload />
        导入个人记录 JSON
      </button>
      {message && <p role="status">{message}</p>}
      {pending && (
        <button className="btn primary w-full" onClick={() => apply(pending)}>
          确认合并
        </button>
      )}
    </>
  )
}
