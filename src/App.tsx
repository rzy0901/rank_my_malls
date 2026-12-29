import { useEffect, useMemo, useRef, useState } from 'react'
import {
  Sparkles,
  ChevronDown,
  MapPin,
  Download,
  Plus,
  UserRound,
  ArrowLeftRight,
  Box,
  ChartScatter,
  SlidersHorizontal,
  Search,
  Check,
  Store,
  ListFilter,
  ChartNoAxesCombined,
  Zap,
  CircleHelp,
  CheckCheck,
  X,
  FileJson,
  RotateCcw,
  Upload,
  ListPlus,
} from 'lucide-react'
import {
  cities,
  catalog,
  base,
  builtins,
  matches,
  empty,
  resetCity,
  type Dimension,
  type Mall,
  type Scores,
  type Profile,
  edit,
  reset,
  reassign,
  stats,
  scores,
  mallGroups,
  memoryIds,
  withRoster,
  type Scope,
  validOrder,
} from './lib/model'
import { save, load } from './lib/storage'
import { submitSurvey, download } from './lib/survey'
import { snapshot } from './lib/export'
import { chartData, type ImportPlan } from './lib/chartFile'
import { Board } from './views/Board'
import { One } from './views/One'
import type { PlotBuilder } from './views/geometry'
import { Picker } from './components/Picker'
import { ScopeBar } from './components/ScopeBar'
import { ResetPanel } from './components/ResetPanel'
import { Backup } from './components/Backup'
import { ImagePreview } from './components/ImagePreview'
import Guide from './components/Guide'
import { Details, Dimensions, Modal, MallForm, Avatar } from './components/Dialogs'

const defaults = base.map((d) => d.id)
type Dialog = 'mall' | 'editMall' | 'dims' | 'help' | 'image' | 'pick' | 'copy' | 'reset' | 'import' | null
export default function App() {
  const [initial] = useState(load)
  const [profile, setProfile] = useState(initial.data)
  const [city, setCity] = useState(
    () => cities.find((c) => memoryIds(initial.data, c.id).length) ?? cities[0],
  )
  const [saved, setSaved] = useState(initial.saved)
  // AI browsing is a scratch space. Only an edit or an explicit copy commits a personal roster.
  const [views, setViews] = useState<Record<string, Scope | string[]>>({})
  const [drafts, setDrafts] = useState<Mall[]>([])
  const [personal, personalize] = useState(
      () =>
        !!(
          profile.malls.length ||
          profile.dimensions.length ||
          Object.keys(profile.memory).length ||
          Object.keys(profile.extra).length ||
          Object.keys(profile.selection).length ||
          profile.order.length
        ),
    ),
    [count, setCount] = useState(2)
  const three = count === 3
  const [axes, setAxes] = useState(() =>
    validOrder(profile.order, [...builtins, ...profile.dimensions]) ? profile.order : defaults,
  )
  const [target, setTarget] = useState(0)
  const [active, select] = useState('')
  const [menu, open] = useState(''),
    [query, search] = useState('')
  const [dialog, show] = useState<Dialog>(null),
    [image, setImage] = useState<File>(),
    [busy, wait] = useState(false)
  const [error, setError] = useState('')
  const [full, expand] = useState(false),
    [generation, refresh] = useState(0)
  const capture = useRef<PlotBuilder | null>(null)
  const dims = useMemo(() => [...builtins, ...profile.dimensions], [profile.dimensions])
  const chosen = useMemo(() => axes.map((id) => dims.find((d) => d.id === id)!), [axes, dims])
  const groups = useMemo(() => mallGroups(catalog.filter((m) => m.city === city.id)), [city])
  const all = useMemo(
    () => [
      ...groups.all,
      ...profile.malls.filter((m) => m.city === city.id),
      ...drafts.filter((m) => m.city === city.id && !profile.malls.some((x) => x.id === m.id)),
    ],
    [city, groups, profile.malls, drafts],
  )
  const scope = views[city.id] ?? (groups.popular.length ? 'popular' : 'all')
  const ai = useMemo(
    () => (Array.isArray(scope) ? all.filter((m) => scope.includes(m.id)) : groups[scope]),
    [scope, all, groups],
  )
  const selected = useMemo(() => {
    const ids = new Set(memoryIds(profile, city.id))
    return all.filter((m) => ids.has(m.id))
  }, [profile, city.id, all])
  const roster = personal ? selected : ai
  const peek = !personal && !!active && !ai.some((m) => m.id === active) && all.find((m) => m.id === active)
  const malls = useMemo(
    () =>
      (peek ? [...roster, peek] : roster).map((m) => ({
        ...m,
        score: scores(m, profile, personal),
      })),
    [peek, roster, personal, profile],
  )
  const changed = useMemo(
    () =>
      new Set(
        personal
          ? malls
              .filter((m) => m.custom || dims.some((d) => m.score[d.id] !== (m.ai_default[d.id] ?? 50)))
              .map((m) => m.id)
          : [],
      ),
    [personal, malls, dims],
  )
  const current = malls.find((m) => m.id === active)
  const { percent, worst } = stats(
    personal ? selected : selected.filter((m) => ai.some((s) => s.id === m.id)),
    profile,
  )
  const results = menu === 'search' ? malls.filter((m) => matches(m, query)) : []
  const hiddenResults =
    menu === 'search' && query.trim()
      ? all.filter((m) => matches(m, query) && !malls.some((x) => x.id === m.id))
      : []
  const [newName, prefill] = useState('')
  const [pendingIds, setPendingIds] = useState<string[]>()
  const toggle = (m: string) => open((v) => (m === v ? '' : m))
  function close() {
    show(null)
    prefill('')
    setImage(undefined)
    setError('')
    setPendingIds(undefined)
  }
  useEffect(() => {
    if (profile !== initial.data) setSaved(save(profile))
  }, [profile, initial])
  useEffect(() => {
    function outside(e: PointerEvent) {
      if (!(e.target as Element).closest('.dropdown')) open('')
    }
    function key(e: KeyboardEvent) {
      if (e.key === 'Escape' && !dialog) {
        if (menu) open('')
        else if (active) select('')
        else expand(false)
      }
    }
    document.addEventListener('pointerdown', outside)
    document.addEventListener('keydown', key)
    return () => {
      document.removeEventListener('pointerdown', outside)
      document.removeEventListener('keydown', key)
    }
  }, [menu, active, dialog])
  function remember(p: Profile, ids: string[], replace = false, additions: Mall[] = drafts) {
    return withRoster(p, city.id, replace ? ids : [...memoryIds(p, city.id), ...ids], additions)
  }
  function startEditing(p: Profile, id?: string) {
    const ids = !personal && !memoryIds(p, city.id).length ? ai.map((m) => m.id) : []
    if (id) ids.push(id)
    return remember({ ...p, order: axes }, ids)
  }
  function editMall(m: Mall, s: Scores) {
    personalize(true)
    if (!personal && drafts.length) {
      const used = new Set([...(!selected.length ? ai.map((x) => x.id) : []), m.id])
      setDrafts((old) => old.filter((x) => !used.has(x.id)))
    }
    setProfile((p) => edit(startEditing(p, m.id), m, s))
  }
  function apply(p: Profile) {
    setProfile(p)
    setDrafts((old) => old.filter((m) => !p.malls.some((x) => x.id === m.id)))
    personalize(true)
    close()
  }
  function resetProfile(everywhere: boolean) {
    apply(everywhere ? empty() : resetCity(profile, city.id))
    setDrafts((old) => (everywhere ? [] : old.filter((m) => m.city !== city.id)))
    setViews((old) => (everywhere ? {} : { ...old, [city.id]: 'popular' }))
    if (everywhere) {
      personalize(false)
      setAxes(defaults)
      setCount(2)
    }
    select('')
    expand(false)
    search('')
    refresh((g) => g + 1)
  }
  function showAI(set: Scope | string[]) {
    setViews((v) => ({ ...v, [city.id]: set }))
    select('')
    close()
    search('')
    open('')
    refresh((g) => g + 1)
  }
  function saveSelection(ids: string[], toMemory = true) {
    if (!toMemory) return showAI(ids)
    apply(remember({ ...profile, order: axes }, ids, personal && dialog !== 'copy'))
    select('')
    refresh((g) => g + 1)
  }
  function add(m: Mall, rated = false) {
    const fresh = !all.some((x) => x.id === m.id)
    const ids = [...new Set([...(pendingIds ?? roster.map((x) => x.id)), m.id])]
    if (!personal && !rated) {
      if (fresh) setDrafts((old) => [...old, m])
      showAI(ids)
    } else {
      const members = personal || !selected.length ? ids : [m.id]
      apply(remember({ ...profile, order: axes }, members, personal, fresh ? [...drafts, m] : drafts))
    }
    locate(m.id)
  }
  function addDim(d: Dimension, slot: number) {
    if (slot + 1 > count) setCount(slot + 1)
    const order = reassign(axes, slot, d.id)
    apply({ ...startEditing(profile), order, dimensions: [...profile.dimensions, d] })
    setAxes(order)
  }
  function removeDim(id: string) {
    const extra = Object.fromEntries(
      Object.entries(profile.extra).flatMap(([key, v]) => {
        const s = { ...v }
        delete s[id]
        return Object.keys(s).length ? [[key, s] as const] : []
      }),
    )
    const custom = profile.malls.map((m) => {
      const s = { ...m.ai_default }
      delete s[id]
      return { ...m, ai_default: s }
    })
    if (axes.includes(id)) setAxes(defaults)
    setProfile({
      ...profile,
      order: profile.order.includes(id) ? [] : profile.order,
      extra,
      malls: custom,
      dimensions: profile.dimensions.filter((d) => d.id !== id),
    })
  }
  function locate(id: string) {
    select(id)
    refresh((g) => g + 1)
    open('')
    search('')
  }
  function choose(i: number, d: Dimension) {
    const order = reassign(axes, i, d.id)
    if (personal) setProfile((p) => ({ ...p, order }))
    setAxes(order)
    open('')
  }
  function version(v: boolean) {
    personalize(v)
    if (!v) {
      if (!ai.some((m) => m.id === active)) select('')
      if (axes.some((id) => !builtins.some((d) => d.id === id))) setAxes(defaults)
    } else {
      if (!selected.some((m) => m.id === active)) select('')
      if (validOrder(profile.order, dims)) setAxes(profile.order)
    }
  }
  async function png() {
    if (!malls.length || busy) return
    wait(true)
    try {
      const blob = await snapshot(capture.current, count, malls, chosen)
      if (matchMedia('(pointer:coarse)').matches || window.innerWidth < 760) {
        setImage(new File([blob], city.name + '商场罗盘-' + count + 'D.png', { type: 'image/png' }))
        show('image')
      } else download(blob, city.name + '商场罗盘-' + count + 'D.png')
    } catch (err) {
      setError(
        err instanceof Error && err.message.startsWith('当前范围')
          ? err.message
          : '图片生成失败，请等待图表加载后重试。',
      )
      show('image')
    } finally {
      wait(false)
    }
  }
  const json = () =>
    submitSurvey({
      ...profile,
      version: 1,
      city: city.id,
      exportedAt: new Date().toISOString(),
      axes,
      chart:
        !personal && malls.length && !cities.some((c) => memoryIds(profile, c.id).length)
          ? chartData(malls, chosen, count)
          : undefined,
    })
  function importPlan({ profile: p, city: where, mode }: ImportPlan) {
    const to = cities.find((c) => c.id === where) ?? city
    apply(p)
    setCity(to)
    if (validOrder(p.order, [...builtins, ...p.dimensions])) setAxes(p.order)
    if (mode) setCount(mode)
    if (!memoryIds(p, to.id).includes(active)) select('')
    refresh((g) => g + 1)
    search('')
    open('')
  }
  return (
    <main className={'app ' + (full ? 'full' : '')}>
      <header>
        <div className="brand">
          <img src={import.meta.env.BASE_URL + 'compass.svg'} alt="" />
          <h1>城市商场罗盘</h1>
        </div>
        <div className="divider brand-div" />
        <div className="dropdown city">
          <button className="citybtn" onClick={() => toggle('city')} aria-expanded={menu === 'city'}>
            <MapPin size={17} />
            {city.name}
            <span>{city.code}</span>
            <ChevronDown size={14} />
          </button>
          {menu === 'city' && (
            <div className="popup">
              {cities.map((c) => (
                <button
                  key={c.id}
                  onClick={() => {
                    setCity(c)
                    select('')
                    open('')
                    search('')
                  }}
                >
                  {c.name}
                  <span>{c.code}</span>
                  {city === c && <Check />}
                </button>
              ))}
            </div>
          )}
        </div>
        <div className="seg versions">
          <button aria-pressed={!personal} onClick={() => version(false)}>
            <Sparkles />
            AI 默认版
          </button>
          <button aria-pressed={personal} onClick={() => version(true)}>
            <UserRound />
            我的记忆版
          </button>
          {personal && (
            <button
              className="reset-all"
              aria-label="重置记忆版"
              title="重置记忆版"
              onClick={() => show('reset')}
            >
              <RotateCcw />
              <span>重置</span>
            </button>
          )}
        </div>
        <div className="head-actions">
          <button
            className="icon helpbtn"
            aria-label="操作指南"
            title="操作指南"
            onClick={() => show('help')}
          >
            <CircleHelp />
            <span>操作指南</span>
          </button>
          <button className="btn add" aria-label="添加商场" onClick={() => show('mall')}>
            <Plus />
            <span>添加商场</span>
          </button>
          <button
            className="btn bring-in"
            aria-label="导入图片或 JSON"
            title="导入图片或 JSON"
            onClick={() => show('import')}
          >
            <Upload />
            <span>导入</span>
          </button>
          <button
            className="btn primary"
            aria-label="导出图片"
            disabled={busy || !malls.length}
            onClick={png}
          >
            <Download />
            <span>{busy ? '生成中…' : '导出图片'}</span>
          </button>
        </div>
      </header>
      <div className="content">
        <section className="board">
          <div className="toolbar">
            <div className="seg mode">
              <button
                aria-pressed={count === 1}
                onClick={() => {
                  setCount(1)
                  expand(false)
                }}
              >
                <ChartNoAxesCombined />
                1D
              </button>
              <button aria-pressed={count === 2} onClick={() => setCount(2)}>
                <ChartScatter />
                2D
              </button>
              <button aria-pressed={three} onClick={() => setCount(3)}>
                <Box />
                3D
              </button>
            </div>
            <div className="divider mode-div" />
            <div className="axes">
              {chosen.slice(0, count).map((d, i) => (
                <div className="dropdown axis" key={i}>
                  {i === 1 && !three && (
                    <button
                      className="swap icon"
                      title="互换坐标轴"
                      aria-label="互换坐标轴"
                      onClick={() => choose(0, chosen[1])}
                    >
                      <ArrowLeftRight />
                    </button>
                  )}
                  <button
                    className="axisbtn"
                    aria-label={'XYZ'[i] + ' 轴 ' + d.name}
                    onClick={() => toggle('axis' + i)}
                    aria-expanded={menu === 'axis' + i}
                  >
                    <span>
                      {'XYZ'[i]}
                      <em> 轴</em>
                    </span>
                    <b>{d.name}</b>
                    <ChevronDown />
                  </button>
                  {menu === 'axis' + i && (
                    <div className="popup axisoptions">
                      {dims.map((item) => (
                        <button key={item.id} onClick={() => choose(i, item)}>
                          <b>{item.name}</b>
                          <span>
                            {item.low} ↔ {item.high}
                          </span>
                          {item.id === d.id && <Check />}
                        </button>
                      ))}
                      <button
                        className="newdim"
                        onClick={() => {
                          open('')
                          setTarget(i)
                          show('dims')
                        }}
                      >
                        <Plus />
                        添加维度
                      </button>
                      {i > 0 && (
                        <button
                          onClick={() => {
                            setCount(i)
                            expand(false)
                            open('')
                          }}
                        >
                          <X />
                          收起{'XYZ'[i]} 轴{i === 1 && three ? '和 Z 轴' : ''}
                        </button>
                      )}
                    </div>
                  )}
                </div>
              ))}
              {count < 3 && (
                <button
                  className="extend"
                  onClick={() => {
                    open('')
                    setCount(count + 1)
                  }}
                >
                  <Plus /> {'XYZ'[count]} 轴
                </button>
              )}
              {count === 1 && (
                <button
                  className="extend"
                  onClick={() => {
                    open('')
                    setCount(3)
                  }}
                >
                  <Plus /> Z 轴
                </button>
              )}
            </div>
            <button
              className="icon settings"
              aria-label="管理维度"
              title="管理维度"
              onClick={() => {
                setTarget(0)
                show('dims')
              }}
            >
              <SlidersHorizontal />
            </button>
            {!personal || !!selected.length ? (
              <ScopeBar
                groups={groups}
                value={Array.isArray(scope) ? 'custom' : scope}
                set={showAI}
                personal={personal}
                aiCount={ai.length}
                fromAI={() => show('copy')}
              />
            ) : (
              <div className="scope-bar" />
            )}
            <button
              className={'pick-btn btn ' + (!personal && Array.isArray(scope) ? 'picking' : '')}
              aria-label="选择商场"
              title={personal ? '编辑我的商场清单' : '自选 AI 图上的商场'}
              onClick={() => show('pick')}
            >
              <ListFilter />
              <span>{personal ? '我的清单' : '自选'}</span>
              {(personal || Array.isArray(scope)) && <b>{roster.length}</b>}
            </button>
            <div className={'dropdown finder ' + (menu === 'search' ? 'searching' : '')}>
              <div className="searchbox">
                <button
                  className="icon"
                  aria-label="搜索商场"
                  onClick={() => {
                    toggle('search')
                    requestAnimationFrame(() =>
                      document.querySelector<HTMLInputElement>('.finder input')?.focus(),
                    )
                  }}
                >
                  <Search />
                </button>
                <input
                  placeholder="搜索商场"
                  aria-label="搜索商场"
                  value={query}
                  onChange={(e) => {
                    search(e.target.value)
                    open('search')
                  }}
                  onFocus={() => open('search')}
                  onClick={() => open('search')}
                  onKeyDown={(e) => {
                    if (e.nativeEvent.isComposing || e.key !== 'Enter') return
                    if (results[0]) locate(results[0].id)
                    else if (hiddenResults[0]) {
                      if (personal) add(hiddenResults[0])
                      else locate(hiddenResults[0].id)
                    }
                  }}
                />
                {(query || menu === 'search') && (
                  <button
                    className="icon"
                    aria-label="清空搜索"
                    onClick={() => {
                      search('')
                      open('')
                    }}
                  >
                    <X />
                  </button>
                )}
              </div>
              {menu === 'search' && (
                <div className="popup">
                  {results.map((m) => (
                    <button key={m.id} onClick={() => locate(m.id)}>
                      <Avatar m={m} />
                      <b>{m.name_zh}</b>
                      <span>{m.district}</span>
                    </button>
                  ))}
                  {hiddenResults.map((m) => (
                    <button
                      key={m.id}
                      onClick={() => {
                        if (personal) add(m)
                        else locate(m.id)
                      }}
                    >
                      <Avatar m={m} />
                      <b>{m.name_zh}</b>
                      <span className="reveal">{personal ? '加入记忆版' : '临时查看'}</span>
                    </button>
                  ))}
                  {!results.length && !hiddenResults.length && (
                    <button
                      onClick={() => {
                        open('')
                        prefill(query.trim().slice(0, 20))
                        show('mall')
                      }}
                    >
                      未找到，添加商场 <Plus />
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
          {!malls.length ? (
            <div className="empty">
              <Store size={38} />
              <h2>{personal ? '从去过的商场开始' : '选几家商场来比较'}</h2>
              <p>
                {personal
                  ? '沿用当前 AI 图，或自己挑选几家。之后可以随时增减。'
                  : '点击上面的热门、大商场或全部，或自己勾选。'}
              </p>
              <div>
                {personal && !!ai.length && (
                  <button className="btn primary" onClick={() => saveSelection(ai.map((m) => m.id))}>
                    <ListPlus /> 从 AI 图加入 {ai.length} 家
                  </button>
                )}
                <button
                  className={'btn ' + (personal && ai.length ? '' : 'primary')}
                  onClick={() => show('pick')}
                >
                  打开商场清单
                </button>
                {(!personal || !ai.length) && (
                  <button className="btn" onClick={() => show('mall')}>
                    添加商场
                  </button>
                )}
              </div>
            </div>
          ) : count === 1 ? (
            <One
              key={city.id + generation}
              malls={malls}
              dim={chosen[0]}
              active={active}
              onSelect={(m) => select(m.id)}
              onEdit={editMall}
            />
          ) : (
            <Board
              capture={capture}
              key={city.id + three + generation}
              malls={malls}
              dims={chosen}
              three={three}
              active={active}
              changed={changed}
              full={full}
              toggleFull={() => expand(!full)}
              onSelect={(m) => select(m.id)}
              onEdit={editMall}
            />
          )}
        </section>
        {current && (
          <Details
            key={current.id}
            m={current}
            dims={dims}
            close={() => select('')}
            edit={(s) => editMall(current, s)}
            editInfo={() => show('editMall')}
            personal={personal}
            peek={!!peek}
            keep={() => add(current)}
            reset={() => apply(reset(profile, current.id))}
            hide={() =>
              saveSelection(
                roster.filter((m) => m.id !== current.id).map((m) => m.id),
                personal,
              )
            }
            remove={() => {
              apply({
                ...reset(profile, current.id),
                selection: {
                  ...profile.selection,
                  [city.id]: selected.filter((m) => m.id !== current.id).map((m) => m.id),
                },
                malls: profile.malls.filter((m) => m.id !== current.id),
              })
              select('')
            }}
          />
        )}
      </div>
      <footer>
        <button className="metric count-pick" title="商场清单" onClick={() => show('pick')}>
          <Store />
          <span>当前显示</span>
          <b aria-live="polite">{malls.length}</b>
        </button>
        <div className="divider" />
        <button className="metric" title="查看共识度计算方式" onClick={() => show('help')}>
          <ChartNoAxesCombined className="blue" />
          <span>与 AI 共识度</span>
          <b className="blue">{percent === null ? '—' : percent + '%'}</b>
        </button>
        <div className="divider" />
        <button className="metric worst" onClick={() => (worst ? locate(worst.id) : show('help'))}>
          <Zap />
          <span>最大分歧</span>
          <b>{worst?.name_zh || '暂无'}</b>
        </button>
        <div className="save">
          {saved ? personal && <CheckCheck /> : <InfoIcon />}
          {saved ? (personal ? '已保存到本机' : 'AI 预览 · 调分后保存') : '本机存储不可用'}
        </div>
        <button
          className="icon json"
          title="导出个人记录 JSON"
          aria-label="导出个人记录 JSON"
          onClick={json}
        >
          <FileJson />
        </button>
      </footer>
      {dialog && (
        <Modal
          title={
            {
              mall: '添加商场 · ' + city.name,
              editMall: '修改名称与地址',
              dims: '管理维度',
              help: '操作指南',
              pick: (personal ? '我的清单 · ' : '自选 AI 图 · ') + city.name,
              copy: '从 AI 图加入 · ' + city.name,
              import: '导入图片或 JSON',
              reset: '重置我的记忆版',
              image: '保存罗盘图片',
            }[dialog]
          }
          close={close}
        >
          {(dialog === 'mall' || (dialog === 'editMall' && current?.custom)) && (
            <MallForm
              city={city.id}
              initialName={newName}
              dims={dims}
              existing={all}
              original={dialog === 'editMall' ? current : undefined}
              personal={personal}
              pick={(m) => add(m)}
              submit={
                dialog === 'mall'
                  ? add
                  : (updated) =>
                      apply({
                        ...profile,
                        malls: profile.malls.map((m) => (m.id === updated.id ? updated : m)),
                      })
              }
            />
          )}
          {dialog === 'reset' && (
            <ResetPanel city={city} profile={profile} backup={json} reset={resetProfile} cancel={close} />
          )}
          {dialog === 'dims' && (
            <Dimensions
              dims={dims}
              add={addDim}
              remove={removeDim}
              axes={axes}
              choose={choose}
              target={target}
            />
          )}
          {(dialog === 'pick' || dialog === 'copy') && (
            <Picker
              target={dialog === 'copy' ? 'copy' : personal ? 'memory' : 'ai'}
              all={dialog === 'copy' ? ai : all}
              profile={profile}
              chosen={roster}
              save={saveSelection}
              add={(ids) => {
                setPendingIds(ids)
                show('mall')
              }}
            />
          )}
          {dialog === 'import' && <Backup profile={profile} apply={importPlan} city={city.id} />}
          {dialog === 'help' && (
            <>
              <Guide json={json} profile={profile} apply={importPlan} city={city.id} />
            </>
          )}
          {dialog === 'image' && (error ? <p>{error}</p> : image && <ImagePreview file={image} />)}
        </Modal>
      )}
    </main>
  )
}
function InfoIcon() {
  return <CircleHelp className="danger" />
}
