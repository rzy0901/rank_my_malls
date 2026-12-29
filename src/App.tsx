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
  include,
  validOrder,
} from './lib/model'
import { save, load } from './lib/storage'
import { submitSurvey, download } from './lib/survey'
import { snapshot } from './lib/export'
import { Board } from './views/Board'
import { One } from './views/One'
import type { PlotBuilder } from './views/geometry'
import { Picker } from './components/Picker'
import { ResetPanel } from './components/ResetPanel'
import { ImagePreview } from './components/ImagePreview'
import Guide from './components/Guide'
import { Details, Dimensions, Modal, MallForm, Avatar } from './components/Dialogs'

const defaults = base.map((d) => d.id)
type Dialog = 'mall' | 'editMall' | 'dims' | 'help' | 'image' | 'pick' | 'reset' | null
export default function App() {
  const [city, setCity] = useState(cities[0])
  const [initial] = useState(load)
  const [profile, setProfile] = useState(initial.data)
  const [saved, setSaved] = useState(initial.saved)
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
  const all = useMemo(
    () => [...catalog, ...profile.malls].filter((m) => m.city === city.id),
    [city, profile.malls],
  )
  const selected = useMemo(() => {
    const ids = profile.selection[city.id]
    return ids ? all.filter((m) => ids.includes(m.id)) : all
  }, [profile.selection, city.id, all])
  const malls = useMemo(
    () =>
      (personal ? selected : all.filter((m) => !m.custom)).map((m) => ({
        ...m,
        score: scores(m, profile, personal),
      })),
    [all, selected, personal, profile],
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
  const { percent, worst } = stats(selected, profile)
  const results = menu === 'search' ? malls.filter((m) => matches(m, query)) : []
  const hiddenResults =
    menu === 'search' && query.trim()
      ? all.filter((m) => matches(m, query) && !malls.some((x) => x.id === m.id))
      : []
  const [newName, prefill] = useState('')
  const toggle = (m: string) => open((v) => (m === v ? '' : m))
  function close() {
    show(null)
    prefill('')
    setImage(undefined)
    setError('')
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
  function editMall(m: Mall, s: Scores) {
    personalize(true)
    setProfile((p) => edit(include({ ...p, order: axes }, m), m, s))
  }
  function apply(p: Profile) {
    setProfile(p)
    personalize(true)
    close()
  }
  function resetProfile(everywhere: boolean) {
    apply(everywhere ? empty() : resetCity(profile, city.id))
    if (everywhere) {
      setAxes(defaults)
      setCount(2)
    }
    select('')
    expand(false)
    search('')
    refresh((g) => g + 1)
  }
  function add(m: Mall) {
    apply(include({ ...profile, malls: [...profile.malls, m] }, m))
    locate(m.id)
  }
  function saveSelection(ids: string[]) {
    const selection = { ...profile.selection, [city.id]: ids }
    if (ids.length === all.length) delete selection[city.id]
    apply({ ...profile, selection })
    select('')
    refresh((g) => g + 1)
  }
  function addDim(d: Dimension, slot: number) {
    if (slot + 1 > count) setCount(slot + 1)
    const order = reassign(axes, slot, d.id)
    apply({ ...profile, order, dimensions: [...profile.dimensions, d] })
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
    if (!builtins.includes(d)) personalize(true)
    const order = reassign(axes, i, d.id)
    if (personal || !builtins.includes(d)) setProfile((p) => ({ ...p, order }))
    setAxes(order)
    open('')
  }
  function version(v: boolean) {
    personalize(v)
    if (!v) {
      if (current?.custom) select('')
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
    } catch {
      setError('图片生成失败，请等待图表加载后重试。')
      show('image')
    } finally {
      wait(false)
    }
  }
  const json = () =>
    submitSurvey({ ...profile, version: 1, city: city.id, exportedAt: new Date().toISOString(), axes })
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
            <button
              className={'pick-btn btn ' + (selected.length !== all.length ? 'picking' : '')}
              aria-label="选择商场"
              title="选择商场"
              onClick={() => show('pick')}
            >
              <ListFilter />
              <span>选择商场</span>
              <b>
                {selected.length}/{all.length}
              </b>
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
                    if (e.key === 'Enter' && results[0]) locate(results[0].id)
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
                        apply(include(profile, m))
                        locate(m.id)
                      }}
                    >
                      <Avatar m={m} />
                      <b>{m.name_zh}</b>
                      <span className="reveal">
                        {selected.some((a) => a.id === m.id) ? '查看记忆版' : '加入记忆版'}
                      </span>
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
              <h2>从去过的商场开始</h2>
              <p>勾选已有商场，也可以添加自己的新发现。</p>
              <div>
                <button className="btn primary" onClick={() => show('pick')}>
                  打开商场清单
                </button>
                <button className="btn" onClick={() => show('mall')}>
                  添加商场
                </button>
              </div>
            </div>
          ) : count === 1 ? (
            <One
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
            reset={() => apply(include(reset(profile, current.id), current))}
            hide={() => saveSelection(selected.filter((m) => m.id !== current.id).map((m) => m.id))}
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
          <span>商场清单</span>
          <b>{malls.length}</b>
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
          {saved ? <CheckCheck /> : <InfoIcon />}
          {saved ? '已保存到本机' : '本机存储不可用'}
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
              pick: '选择商场 · ' + city.name,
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
          {dialog === 'pick' && (
            <Picker
              all={all}
              profile={profile}
              chosen={selected}
              save={saveSelection}
              add={() => show('mall')}
            />
          )}
          {dialog === 'help' && (
            <>
              <Guide
                json={json}
                profile={profile}
                apply={(p) => {
                  apply(p)
                  if (validOrder(p.order, [...builtins, ...p.dimensions])) setAxes(p.order)
                }}
              />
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
