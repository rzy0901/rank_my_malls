import { Flame, ListPlus } from 'lucide-react'
import type { Scope, mallGroups } from '../lib/model'

const presets = [
  ['popular', '热门', '首版精选的代表商场'],
  ['large', '大商场', '按本城默认体量取前 25%'],
  ['all', '全部', '全城内置商场'],
] as const

export function ScopeBar({
  groups,
  value,
  set,
  personal,
  fromAI,
  aiCount,
}: {
  groups: ReturnType<typeof mallGroups>
  value: Scope | 'custom'
  set: (scope: Scope) => void
  personal: boolean
  fromAI: () => void
  aiCount: number
}) {
  if (personal)
    return (
      <button
        className="from-ai"
        onClick={fromAI}
        disabled={!aiCount}
        title="预选当前 AI 图中的商场，确认后加入我的清单"
      >
        <ListPlus /> 从 AI 图加入 <small>{aiCount}</small>
      </button>
    )
  return (
    <div className="scope-bar" role="group" aria-label="AI 图快捷筛选">
      {presets.map(([id, label, explain]) => (
        <button
          key={id}
          data-scope={id}
          aria-pressed={value === id}
          title={explain}
          aria-label={label + '，' + groups[id].length + ' 家'}
          onClick={() => set(id)}
        >
          {id === 'popular' && <Flame />}
          <span>{label}</span>
          <small>{groups[id].length}</small>
        </button>
      ))}
    </div>
  )
}
