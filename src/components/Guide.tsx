import { useState } from 'react'
import { Help } from './Dialogs'
import { Backup } from './Backup'
import type { Profile } from '../lib/model'
import type { ImportPlan } from '../lib/chartFile'
const steps = [
  {
    title: '筛选和我的清单',
    gif: 'pick',
    body: [
      'AI 默认版先展示 28 家热门商场。点「大商场」看体量前 25% 的商场，点「全部」看全城 100 家。热门是首版精选，和实时客流无关。',
      '点「自选」勾选其他商场，或按地区、学校周边、美食筛选。「只选结果」替换勾选，「加入结果」保留原有选择。点「应用到 AI 图」继续预览。',
      '第一次调分会把当前图放进记忆版。也可以先切到「我的记忆版」，点「从 AI 图加入」，或打开「我的清单」只勾选去过的几家。',
      '已有清单时，从 AI 图改分只会加入这家。隐藏商场会保留评分，重新勾选就能找回。',
    ],
  },
  {
    title: '1D 单项排名',
    gif: 'rank',
    body: [
      '点「1D」只看 X 轴，按高分到低分排列。点 X 轴可换成消费、舒适度、美食或自定义维度。',
      '拖动一行里的圆点，松手后重新排序。点商场名可以打开详情。',
      '点「＋ Y 轴」变成 2D，再点「＋ Z 轴」进入 3D。也可以直接点 1D、2D、3D，或在轴菜单底部收起该轴。',
    ],
  },
  {
    title: '设置 X、Y、Z',
    gif: 'axes',
    body: [
      '点 X 轴或 Y 轴选择维度。若选择了另一轴正在使用的维度，两轴会自动互换。',
      '点滑杆图标「管理维度」，可一次设置 X、Y、Z。美食按餐饮选择多少、特色和便利性打分。想比交通可新建「交通」，两端填「不便」「直达」，再选放到哪条轴。',
      '2D 中，第三维由卡片右上角的彩点表示。3D 会同时展示三条轴。自定义维度初始为 50 分。',
    ],
  },
  {
    title: '添加新商场',
    gif: 'add',
    body: [
      '点右上角「＋」，输入商场名。地区、英文名和地址可以不填。有同名分店时，建议填上分店名和街道。',
      '搜到同名商场时，点建议就能加入。没有匹配时可自己创建，头像用英文首字母或中文首字。',
      '在 AI 图里，新建但不调分的商场只会临时显示。想保留它，调分或点「自选」里的「加入记忆版」。在记忆版添加会直接保存，点开还能修改地址和名称。',
    ],
  },
  {
    title: '拖动打分与恢复',
    gif: 'drag',
    body: [
      '在 2D 中按住商场拖动。向右提高 X 分，向上提高 Y 分，第三项保持原值。图下方实时显示分数。',
      '点商场进入详情，拉动任一滑块微调。选「恢复该商场 AI 默认值」可以撤回这家商场的全部改动。',
      '卡片会让开以免重叠。鼠标悬停、手指按住或点选卡片，沿蓝线找到蓝圈标出的真实位置。点露出的坐标点也能选中商场。',
      '拖动空白处平移，滚轮或双指缩放，点右下角取景框复位。',
    ],
  },
  {
    title: '转动 3D 罗盘',
    gif: 'orbit',
    body: [
      '切到 3D，单指或鼠标拖动旋转，双指或滚轮缩放。用等轴测、俯视或正视快速找回方向。',
      '点商场可高亮三个投影方向，拖动详情里的滑块观察位置变化。滚动详情还能看到更多自定义维度。',
      '蓝圈标出真实位置，卡片和蓝圈之间的线会随视角变化。灰色虚线投向底面，方便判断深度。',
    ],
  },
  {
    title: '用地图打开商场',
    gif: 'maps',
    body: [
      '点卡片或 1D 行里的商场名，详情顶部就是地址。也可以用放大镜搜索中英文名、地址或地区。',
      '点 Google 地图、高德地图、苹果地图或百度地图。部分链接会按商场名称和城市搜索，出发前核对分店。',
      '新建时没填地址，可以点「修改名称与地址」补上。保存后地图链接同步更新，原来的分数不变。',
      '在微信里无法跳转时，点地址右边的「复制」，再打开地图粘贴搜索。只有主动打开地图，才会把地点发给该地图服务。',
    ],
  },
  {
    title: '重置记忆版',
    gif: 'reset',
    body: [
      '切到「我的记忆版」，点旁边的重置图标。建议先下载 JSON 备份。',
      '「只重置当前城市」会清除这座城市的评分、隐藏清单和自建商场，保留其他城市和自定义维度。选「所有城市」还会移除自定义维度并恢复默认 2D 视图。',
      '核对将受影响的数量再确认。只想改回一家时，打开它的详情，向下滑动找到恢复按钮即可。',
    ],
  },
  {
    title: '导出与换设备',
    gif: 'import',
    body: [
      '点右上角下载图标导出当前图表。手机可长按保存或分享。想导出所有选中的点，先点取景框复位。',
      '点右上角上传图标导入。新版 PNG 原文件可恢复图中商场、选轴和对应评分。请用原文件传送，转发压缩或存到相册可能丢失数据。',
      '截图先匹配商场图标，普通图片再按需下载文字识别组件。图片不会上传，识别结果只含商场名。请先核对城市和勾选项。',
      '换设备建议导出 JSON 备份。导入会合并清单，保留本机已有评分。',
    ],
  },
]
export default function Guide({
  json,
  profile,
  apply,
  city,
}: {
  json: () => void
  profile: Profile
  apply: (p: ImportPlan) => void
  city: string
}) {
  const [index, show] = useState(0)
  const step = steps[index]
  const [failed, fail] = useState(false)
  return (
    <div className="guide">
      <nav>
        {steps.map((s, i) => (
          <button
            key={s.title}
            aria-pressed={index === i}
            onClick={() => {
              show(i)
              fail(false)
            }}
          >
            {i + 1}. {s.title}
          </button>
        ))}
      </nav>
      <div className={'lesson ' + (step.gif ? 'with-demo' : '')}>
        <div>
          <h3>{step.title}</h3>
          <ol>
            {step.body.map((line, i) => (
              <li key={line}>
                <b>{i + 1}</b>
                <span>{line}</span>
              </li>
            ))}
          </ol>
          {step.gif === 'import' && (
            <>
              <Backup profile={profile} apply={apply} city={city} />
              <button className="btn w-full mt-2" onClick={json}>
                导出个人记录 JSON
              </button>
            </>
          )}
        </div>
        {step.gif && !failed && (
          <img
            key={step.gif}
            src={import.meta.env.BASE_URL + 'guide/' + step.gif + '.gif'}
            onError={() => fail(true)}
            alt={step.title + '的操作演示'}
            width="390"
            height="766"
          />
        )}
      </div>
      <details>
        <summary>评分依据、共识度与个人记录</summary>
        <Help json={json} />
      </details>
    </div>
  )
}
