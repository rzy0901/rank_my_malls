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
  ChartNoAxesCombined,
  Zap,
  CircleHelp,
  CheckCheck,
  X,
  FileJson,
} from 'lucide-react'
import {
  cities,
  catalog,
  base,
  type Dimension,
  type Mall,
  type Scores,
  type Profile,
  edit,
  reset,
  reassign,
  stats,
  scores,
} from './lib/model'
import { save, load } from './lib/storage'
import { submitSurvey, download } from './lib/survey'
import { snapshot } from './lib/export'
import { Board } from './views/Board'
import { Backup } from './components/Backup'
import { Details, Dimensions, Modal, AddMall, Avatar, Help } from './components/Dialogs'

const defaults = base.map((d) => d.id)
type Dialog = 'mall' | 'dims' | 'help' | 'image' | null
export default function App() {
  const [city, setCity] = useState(cities[0])
  const [initial] = useState(load)
  const [profile, setProfile] = useState(initial.data)
  const [saved, setSaved] = useState(initial.saved)
  const [personal, personalize] = useState(
      () => !!(profile.malls.length || profile.dimensions.length || Object.keys(profile.memory).length),
    ),
    [three, setThree] = useState(false)
  const [axes, setAxes] = useState(defaults)
  const [active, select] = useState('')
  const [menu, open] = useState(''),
    [query, search] = useState('')
  const [dialog, show] = useState<Dialog>(null),
    [image, setImage] = useState(''),
    [busy, wait] = useState(false)
  const [error, setError] = useState('')
  const [full, expand] = useState(false),
    [generation, refresh] = useState(0)
  const chart = useRef<HTMLDivElement>(null)
  const dims = useMemo(() => [...base, ...profile.dimensions], [profile.dimensions])
  const chosen = useMemo(() => axes.map((id) => dims.find((d) => d.id === id)!), [axes, dims])
  const all = useMemo(
    () => [...catalog, ...profile.malls].filter((m) => m.city === city.id),
    [city, profile.malls],
  )
  const malls = useMemo(
    () =>
      all.filter((m) => personal || !m.custom).map((m) => ({ ...m, score: scores(m, profile, personal) })),
    [all, personal, profile],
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
  const { percent, worst } = stats(all, profile)
  const results = malls.filter((m) =>
    [m.name_zh, m.name_en, m.district].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  const toggle = (m: string) => open((v) => (m === v ? '' : m))
  function close() {
    show(null)
    setImage('')
    setError('')
  }
  useEffect(() => {
    if (profile !== initial.data) setSaved(save(profile))
  }, [profile, initial])
  useEffect(
    () => () => {
      if (image) URL.revokeObjectURL(image)
    },
    [image],
  )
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
    setProfile((p) => edit(p, m, s))
  }
  function apply(p: Profile) {
    setProfile(p)
    personalize(true)
    close()
  }
  function add(m: Mall) {
    apply({ ...profile, malls: [...profile.malls, m] })
    locate(m.id)
  }
  function addDim(d: Dimension) {
    apply({ ...profile, dimensions: [...profile.dimensions, d] })
    setAxes(reassign(axes, 0, d.id))
  }
  function removeDim(id: string) {
    const extra = Object.fromEntries(
      Object.entries(profile.extra).map(([key, v]) => {
        const s = { ...v }
        delete s[id]
        return [key, s]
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
    if (!base.includes(d)) personalize(true)
    setAxes(reassign(axes, i, d.id))
    open('')
  }
  function version(v: boolean) {
    personalize(v)
    if (!v) {
      if (current?.custom) select('')
      if (axes.some((id) => !defaults.includes(id))) setAxes(defaults)
    }
  }
  async function png() {
    if (!chart.current || busy) return
    wait(true)
    try {
      const blob = await snapshot(chart.current, {
        city: city.name,
        personal,
        count: malls.length,
        percent,
        worst: worst?.name_zh,
        dims: chosen,
      })
      if (matchMedia('(pointer:coarse)').matches || window.innerWidth < 760) {
        setImage(URL.createObjectURL(blob))
        show('image')
      } else download(blob, city.name + '商场罗盘-' + (three ? '3D' : '2D') + '.png')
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
        </div>
        <div className="head-actions">
          <button
            className="icon helpbtn"
            aria-label="使用说明"
            title="使用说明与数据"
            onClick={() => show('help')}
          >
            <CircleHelp />
          </button>
          <button className="btn add" aria-label="添加商场" onClick={() => show('mall')}>
            <Plus />
            <span>添加商场</span>
          </button>
          <button className="btn primary" aria-label="导出图片" disabled={busy} onClick={png}>
            <Download />
            <span>{busy ? '生成中…' : '导出图片'}</span>
          </button>
        </div>
      </header>
      <div className="content">
        <section className="board" ref={chart}>
          <div className="toolbar">
            <div className="seg mode">
              <button aria-pressed={!three} onClick={() => setThree(false)}>
                <ChartScatter />
                2D
              </button>
              <button aria-pressed={three} onClick={() => setThree(true)}>
                <Box />
                3D
              </button>
            </div>
            <div className="divider mode-div" />
            <div className="axes">
              {chosen.slice(0, three ? 3 : 2).map((d, i) => (
                <div className="dropdown axis" key={i}>
                  {i === 1 && !three && (
                    <button
                      className="swap icon"
                      title="互换坐标轴"
                      aria-label="互换坐标轴"
                      onClick={() => setAxes(reassign(axes, 0, axes[1]))}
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
                          show('dims')
                        }}
                      >
                        <Plus />
                        添加维度
                      </button>
                    </div>
                  )}
                </div>
              ))}
            </div>
            <button
              className="icon settings"
              aria-label="管理维度"
              title="管理维度"
              onClick={() => show('dims')}
            >
              <SlidersHorizontal />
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
                  {!results.length && (
                    <button
                      onClick={() => {
                        open('')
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
          <Board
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
        </section>
        {current && (
          <Details
            key={current.id}
            m={current}
            dims={dims}
            close={() => select('')}
            edit={(s) => editMall(current, s)}
            reset={() => apply(reset(profile, current.id))}
            remove={() => {
              apply({
                ...reset(profile, current.id),
                malls: profile.malls.filter((m) => m.id !== current.id),
              })
              select('')
            }}
          />
        )}
      </div>
      <footer>
        <div className="metric">
          <Store />
          <span>商场</span>
          <b>{malls.length}</b>
        </div>
        <div className="divider" />
        <button className="metric" title="查看共识度计算方式" onClick={() => show('help')}>
          <ChartNoAxesCombined className="blue" />
          <span>与 AI 共识度</span>
          <b className="blue">{percent}%</b>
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
              dims: '管理维度',
              help: '使用说明与数据',
              image: '保存罗盘图片',
            }[dialog]
          }
          close={close}
        >
          {dialog === 'mall' && <AddMall city={city.id} dims={dims} existing={all} add={add} />}
          {dialog === 'dims' && <Dimensions dims={dims} add={addDim} remove={removeDim} />}
          {dialog === 'help' && (
            <>
              <Help json={json} />
              <Backup profile={profile} apply={apply} />
            </>
          )}
          {dialog === 'image' &&
            (error ? (
              <p>{error}</p>
            ) : (
              <>
                <img className="preview" src={image} alt="商场罗盘分享图" />
                <p className="fine">长按图片即可保存或发送给朋友。</p>
                <a className="btn primary" download={city.name + '商场罗盘.png'} href={image}>
                  <Download />
                  下载 PNG
                </a>
              </>
            ))}
        </Modal>
      )}
    </main>
  )
}
function InfoIcon() {
  return <CircleHelp className="danger" />
}
