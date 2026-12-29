import { useEffect, useRef, useState, type ReactNode, type CSSProperties } from 'react'
import { X, RotateCcw, Trash2, Plus, Download, Info, Sparkles, Check, EyeOff, Pencil } from 'lucide-react'
import {
  type Dimension,
  type Mall,
  type PointMall,
  type Scores,
  builtins,
  uid,
  matches,
} from '../lib/model'
import { MapLinks } from './MapLinks'
import { useLogo, swatch, initial } from './Badge'

export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const dialog = useRef<HTMLDialogElement>(null)
  useEffect(() => {
    dialog.current?.showModal()
  }, [])
  return (
    <dialog
      ref={dialog}
      onCancel={close}
      aria-label={title}
      onClick={(e) => {
        if (e.target === dialog.current) close()
      }}
    >
      <div className="modal">
        <div className="panel-head">
          <h2>{title}</h2>
          <button className="icon" aria-label="关闭" onClick={close}>
            <X />
          </button>
        </div>
        {children}
      </div>
    </dialog>
  )
}

function Slider({
  dim,
  value,
  set,
  defaultScore,
}: {
  dim: Dimension
  value: number
  defaultScore?: number
  set: (value: number) => void
}) {
  return (
    <label className="slider">
      <div className="flex justify-between items-center">
        <b>{dim.name}</b>
        <div className="flex items-center gap-2">
          {defaultScore !== undefined && <span>AI {defaultScore}</span>}
          <output>{value}</output>
        </div>
      </div>
      <input
        aria-label={dim.name}
        type="range"
        min={0}
        max={100}
        step="1"
        value={value}
        style={{ '--value': value + '%' } as CSSProperties}
        onChange={(e) => set(e.target.valueAsNumber)}
      />
      <div className="flex justify-between">
        <span>{dim.low}</span>
        <span>{dim.high}</span>
      </div>
    </label>
  )
}
export function Avatar({ m }: { m: Mall }) {
  const src = useLogo(m)
  return src ? (
    <img className="avatar" src={src} alt="" />
  ) : (
    <span className="avatar" style={{ background: swatch(m) }}>
      {initial(m)}
    </span>
  )
}
export function Details({
  m,
  dims,
  close,
  edit,
  editInfo,
  personal,
  peek,
  keep,
  reset,
  hide,
  remove,
}: {
  m: PointMall
  dims: Dimension[]
  close: () => void
  edit: (s: Scores) => void
  editInfo: () => void
  personal: boolean
  peek: boolean
  keep: () => void
  reset: () => void
  hide: () => void
  remove: () => void
}) {
  const [ask, confirm] = useState(false)
  return (
    <aside className="details" aria-label="商场详情">
      <div className="panel-head">
        <div className="flex items-center gap-3 min-w-0">
          <Avatar m={m} />
          <div>
            <h2>{m.name_zh}</h2>
            <span className="sub">{m.name_en}</span>
          </div>
        </div>
        <button className="icon" aria-label="关闭详情" onClick={close}>
          <X />
        </button>
      </div>
      <MapLinks key={m.name_zh + '|' + m.address + '|' + m.district} mall={m} />
      {peek && (
        <button className="btn w-full keep-mall" onClick={keep}>
          <Plus />
          加到当前 AI 图
        </button>
      )}
      {m.custom && personal && (
        <button className="btn w-full" onClick={editInfo}>
          <Pencil /> 修改名称与地址
        </button>
      )}
      {!m.custom && (
        <div className="note">
          <b>
            <Sparkles size={15} /> AI 点评
          </b>
          {m.ai_note}
        </div>
      )}
      <div className="sliders">
        {dims.map((d) => (
          <Slider
            key={d.id}
            dim={d}
            value={m.score[d.id]}
            defaultScore={m.custom ? undefined : m.ai_default[d.id]}
            set={(v) => edit({ [d.id]: v })}
          />
        ))}
      </div>
      <p className="fine">
        {personal
          ? '评分已在本机记忆版中，调整后自动保存。'
          : '拖动评分将切换至「我的记忆版」，AI 默认分不变。'}
      </p>
      {personal && (
        <button className="btn w-full" onClick={reset}>
          <RotateCcw />
          {m.custom ? '恢复添加时的评分' : '恢复该商场 AI 默认值'}
        </button>
      )}
      {!peek && (
        <button className="btn w-full" onClick={hide}>
          <EyeOff />
          {personal ? '在记忆版暂时隐藏' : '从当前 AI 图移除'}
        </button>
      )}
      {m.custom && personal && (
        <button className="danger btn w-full" onClick={() => (ask ? remove() : confirm(true))}>
          <Trash2 />
          {ask ? '再次点击确认删除' : '删除这家商场'}
        </button>
      )}
    </aside>
  )
}
export function MallForm({
  city,
  initialName,
  dims,
  existing,
  original,
  personal,
  pick,
  submit,
}: {
  city: string
  initialName: string
  dims: Dimension[]
  existing: Mall[]
  original?: Mall
  personal: boolean
  pick: (m: Mall) => void
  submit: (m: Mall, rated?: boolean) => void
}) {
  const [name, setName] = useState(original?.name_zh ?? initialName),
    [english, setEn] = useState(original?.name_en ?? ''),
    [address, setAddress] = useState(original?.address ?? ''),
    [district, setDistrict] = useState(original?.district ?? '')
  const [score, set] = useState<Scores>(() => Object.fromEntries(dims.map((d) => [d.id, 50])))
  const rated = Object.values(score).some((n) => n !== 50)
  const suggestions =
    !original && name.trim() ? existing.filter((m) => matches(m, name.trim())).slice(0, 4) : []
  const exists = existing.some(
    (m) => m.id !== original?.id && m.name_zh.toLowerCase() === name.trim().toLowerCase(),
  )
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        if (exists || !name.trim()) return
        submit(
          {
            id: original?.id ?? uid(city + '_local'),
            city,
            name_zh: name.trim(),
            name_en: english.trim(),
            district: district.trim(),
            address: address.trim(),
            logo_url: '',
            ai_default: original?.ai_default ?? score,
            ai_note: '',
            updated_at: new Date().toISOString().slice(0, 10),
            custom: true,
          },
          rated,
        )
      }}
    >
      <label>
        商场名称
        <input
          autoFocus={!original}
          className="field"
          placeholder="例如：邻里中心"
          required
          maxLength={20}
          value={name}
          onChange={(e) => setName(e.target.value)}
        />
      </label>
      {!!suggestions.length && (
        <div className="suggestions">
          {suggestions.map((m) => (
            <button key={m.id} type="button" onClick={() => pick(m)}>
              <Avatar m={m} />
              <b>{m.name_zh}</b>
              <span>{personal ? '加入记忆版' : '加到 AI 图'}</span>
            </button>
          ))}
        </div>
      )}
      {exists && (
        <p className="fine">
          {original ? '已有同名商场，请换一个名字。' : '点上面的商场即可使用已有资料。'}
        </p>
      )}
      <div className="pair">
        <label>
          英文名
          <input
            className="field"
            placeholder="选填"
            maxLength={40}
            value={english}
            onChange={(e) => setEn(e.target.value)}
          />
        </label>
        <label>
          所在地区
          <input
            className="field"
            placeholder="选填"
            maxLength={20}
            value={district}
            onChange={(e) => setDistrict(e.target.value)}
          />
        </label>
      </div>
      <label>
        地图地址
        <input
          className="field"
          maxLength={80}
          placeholder="选填，街道和门牌号能帮助地图定位"
          value={address}
          onChange={(e) => setAddress(e.target.value)}
        />
      </label>
      {!original && (
        <div className="sliders">
          {dims.map((d) => (
            <Slider key={d.id} dim={d} value={score[d.id]} set={(v) => set({ ...score, [d.id]: v })} />
          ))}
        </div>
      )}
      <p className="fine">
        {original
          ? '保存后地图链接会更新，现有评分和初始评分都会保留。'
          : personal || rated
            ? '保存到本机记忆版。头像使用英文首字母或中文首字。'
            : '未评分时以 50 分临时放到 AI 图。调整评分或加入记忆版后保存。'}
      </p>
      <button className="btn primary w-full" disabled={exists || !name.trim()}>
        {original ? <Check /> : <Plus />}
        {original ? '保存修改' : personal || rated ? '添加到记忆版' : '添加到 AI 图'}
      </button>
    </form>
  )
}
export function Dimensions({
  dims,
  add,
  remove,
  axes,
  choose,
  target,
}: {
  dims: Dimension[]
  axes: string[]
  choose: (slot: number, d: Dimension) => void
  target: number
  add: (d: Dimension, slot: number) => void
  remove: (id: string) => void
}) {
  const [slot, setSlot] = useState(target)
  const [name, set] = useState(''),
    [low, setLow] = useState(''),
    [high, setHigh] = useState('')
  const [ask, confirm] = useState('')
  const valid =
    name.trim() &&
    low.trim() &&
    high.trim() &&
    low.trim() !== high.trim() &&
    !dims.some((d) => d.name === name.trim())
  return (
    <>
      <div className="axis-editor">
        {axes.map((id, i) => (
          <label key={i}>
            {'XYZ'[i]} 轴
            <select
              aria-label={'设置' + 'XYZ'[i] + '轴'}
              value={id}
              onChange={(e) =>
                choose(
                  i,
                  dims.find((d) => d.id === e.target.value)!,
                )
              }
            >
              {dims.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </label>
        ))}
      </div>
      <div className="dimlist">
        {dims.map((d) => (
          <div key={d.id}>
            <b>{d.name}</b>
            <span>
              {d.low} ↔ {d.high}
            </span>
            {!builtins.includes(d) && (
              <button
                aria-label={'删除' + d.name}
                className="danger icon"
                onClick={() => {
                  if (ask === d.id) {
                    remove(d.id)
                    confirm('')
                  } else confirm(d.id)
                }}
              >
                {ask === d.id ? '确认删除评分' : <Trash2 size={15} />}
              </button>
            )}
          </div>
        ))}
      </div>
      <form
        onSubmit={(e) => {
          e.preventDefault()
          if (valid) add({ id: uid('dim'), name: name.trim(), low: low.trim(), high: high.trim() }, slot)
        }}
      >
        <label>
          新维度名称
          <input
            className="field"
            value={name}
            onChange={(e) => set(e.target.value)}
            required
            maxLength={6}
            placeholder="例如：交通"
          />
        </label>
        <div className="pair">
          <label>
            0 分
            <input
              className="field"
              placeholder="不便"
              required
              maxLength={9}
              value={low}
              onChange={(e) => setLow(e.target.value)}
            />
          </label>
          <label>
            100 分
            <input
              className="field"
              placeholder="直达"
              required
              maxLength={9}
              value={high}
              onChange={(e) => setHigh(e.target.value)}
            />
          </label>
        </div>
        <div className="slot">
          放到哪一轴？
          {[0, 1, 2].map((i) => (
            <button key={i} type="button" aria-pressed={slot === i} onClick={() => setSlot(i)}>
              {'XYZ'[i]} 轴
            </button>
          ))}
        </div>
        <p className="fine">初始分为 50，香港和深圳都能用。自定义评分不计入 AI 共识度。</p>
        <button className="btn primary w-full" disabled={!valid}>
          <Plus />
          添加维度
        </button>
      </form>
    </>
  )
}
export function Help({ json }: { json: () => void }) {
  return (
    <div className="help">
      <h3>
        <Info />
        怎样调整评分
      </h3>
      <p>
        在 2D
        拖动商场，或点击商场用滑块精调。彩点显示第三维，虚线连回实际分数。选中已占用的维度，两轴会自动交换。
      </p>
      <p>拖动空白处平移，双指或滚轮缩放。3D 中拖动旋转，点击卡片查看三轴投影。搜索可定位商场。</p>
      <h3>
        <Sparkles />
        AI 评分与共识度
      </h3>
      <p>
        商场特色参考
        <a
          href="https://www.discoverhongkong.com/tc/shopping.html?categories=dhkv2%3Acore-experience%2Fshopping%2Fmalls-and-outlets"
          target="_blank"
          rel="noreferrer"
        >
          香港旅发局
        </a>
        和
        <a
          href="https://qh.sz.gov.cn/en/life-in-qianhai/malls-and-places-for-leisure/content/post_10660073.html"
          target="_blank"
          rel="noreferrer"
        >
          深圳前海管理局
        </a>
        等公开介绍。体量、消费门槛、逛街舒适度和美食由 AI 估计，在每个城市内分别按排名换算为 0 到 100
        分。美食侧重餐饮选择的丰富程度、特色和就餐便利性，分数不代表口味或食品安全评价。图标为简化示意。
      </p>
      <p>
        共识度 = 100% − 本城记忆版已选内置商场的体量、消费和舒适度的平均绝对差值（百分点）。在 AI
        版只比较两张图共有的商场。未修改的商场按一致计算。美食、自定义维度和自建商场不参与对比，分歧最大取三项平均差最高的商场。
      </p>
      <h3>
        <Check />
        你的数据留在本机
      </h3>
      <p>
        修改自动存入记忆版。换设备或网址时，可导出 JSON
        后在新设备上导入。合并仅补充缺失的记录，保留本机已有评分。文件不会上传。
      </p>
      <button onClick={json} className="btn w-full">
        <Download />
        导出个人记录 JSON
      </button>
    </div>
  )
}
