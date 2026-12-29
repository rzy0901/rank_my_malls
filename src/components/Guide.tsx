import { useState } from 'react'
import { Help } from './Dialogs'
import { Backup } from './Backup'
import type { Profile } from '../lib/model'
const steps = [
  {
    title: '只选去过的商场',
    gif: 'pick',
    body: [
      '点「选择商场」打开清单。可以「清空选择」后手动勾选，也可以按地区、小商场、美食、港科大或南科大周边筛选。',
      '「只选结果」会替换勾选，「加入结果」会保留之前勾选的商场。最后点「应用到记忆版」。未选的商场不参与共识度，也不会出现在分享图里。',
      '想补回时再勾上就行。也可以点一张卡片，选「暂时隐藏」。已保存的评分不会丢。',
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
      '拖动滑块给各项打分，再点「添加商场」。新商场会自动加入当前城市的记忆版清单。',
      '没有图标时用英文首字母或中文首字作头像。点开卡片可调整分数、修改名称与地址，也能删除自建商场。',
    ],
  },
  {
    title: '拖动打分与恢复',
    gif: 'drag',
    body: [
      '在 2D 中按住商场拖动。向右提高 X 分，向上提高 Y 分，第三项保持原值。图下方实时显示分数。',
      '点商场进入详情，拉动任一滑块微调。选「恢复该商场 AI 默认值」可以撤回这家商场的全部改动。',
      '拖动空白处平移，滚轮或双指缩放，点右下角取景框复位。虚线指向商场的实际分数。',
    ],
  },
  {
    title: '转动 3D 罗盘',
    gif: 'orbit',
    body: [
      '切到 3D，单指或鼠标拖动旋转，双指或滚轮缩放。用等轴测、俯视或正视快速找回方向。',
      '点商场可高亮三个投影方向，拖动详情里的滑块观察位置变化。滚动详情还能看到更多自定义维度。',
      '卡片会自动避开彼此。角度比较密集时，看虚线另一端的点确认真实位置。',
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
    body: [
      '先确认当前城市、版本与选轴。若只想分享去过的商场，请切到「我的记忆版」。',
      '点右上角下载图标。电脑下载 PNG，手机可滑动预览、长按保存，支持时可直接分享。图片只保留图表，按手机宽度重新排版。放大后想导出全城请先复位。',
      '评分只保存在当前浏览器。换设备时，先在下方导出 JSON，再在新设备选择该文件并确认合并。',
    ],
  },
]
export default function Guide({
  json,
  profile,
  apply,
}: {
  json: () => void
  profile: Profile
  apply: (p: Profile) => void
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
          {!step.gif && (
            <>
              <Backup profile={profile} apply={apply} />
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
