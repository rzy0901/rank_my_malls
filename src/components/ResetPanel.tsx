import { useState } from 'react'
import { Download, RotateCcw } from 'lucide-react'
import type { Profile } from '../lib/model'

export function ResetPanel({
  city,
  profile,
  backup,
  reset,
  cancel,
}: {
  city: { id: string; name: string }
  profile: Profile
  backup: () => void
  reset: (all: boolean) => void
  cancel: () => void
}) {
  const [all, set] = useState(false)
  const changes = [...new Set([...Object.keys(profile.memory), ...Object.keys(profile.extra)])].filter(
    (id) => all || id.startsWith(city.id + '_'),
  ).length
  const added = profile.malls.filter((m) => all || m.city === city.id).length
  return (
    <div className="reset-panel">
      <div className="seg">
        <button aria-pressed={!all} onClick={() => set(false)}>
          只重置{city.name}
        </button>
        <button aria-pressed={all} onClick={() => set(true)}>
          所有城市
        </button>
      </div>
      <p>
        将清空{all ? '所有城市' : city.name}的个人清单，让 AI 图回到热门筛选，清除{' '}
        <strong>{changes}</strong> 家商场的个人评分，并删除 <strong>{added}</strong> 家自建商场。
      </p>
      <p>
        {all
          ? '同时删除所有自定义维度，恢复默认 2D 视图。'
          : '保留其他城市的记录、当前坐标轴和所有自定义维度。'}
      </p>
      <p className="fine">重置后无法直接撤销。建议先备份个人记录。</p>
      <button className="btn w-full" onClick={backup}>
        <Download />
        下载 JSON 备份
      </button>
      <div className="flex gap-2">
        <button className="btn" onClick={cancel}>
          取消
        </button>
        <button className="btn clear-profile flex-1" onClick={() => reset(all)}>
          <RotateCcw />
          确认重置{all ? '所有城市' : city.name}
        </button>
      </div>
    </div>
  )
}
