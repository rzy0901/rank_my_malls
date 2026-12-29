# 城市商场罗盘 · City Malls 3D Compass

香港、深圳各 28 家商场。拖动卡片给商场打分，在 2D 和 3D 间切换，生成一张可以发群的白底 PNG。网页无需账号和后端，个人记录保存在当前浏览器。

[腾讯云网页版](https://renzhenyu.site/malls/) · [GitHub Pages 备用入口](https://rzy0901.github.io/rank_my_malls/)

手机可扫描下图打开腾讯云网页版。两个入口独立存储，可在页面的问号菜单中导出、导入 JSON。

<img src="docs/open-on-phone.png" alt="手机扫码打开商场罗盘" width="176"/>

## 目录

```text
public/
  compass.svg             应用标志
  logos/{hk,sz}/*.png     可独立替换的透明底示意图标
src/
  data/cities.json        城市选择器
  data/malls/*.json       商场资料和 AI 默认评分
  components/Badge.tsx    图片解码与文字回退
  components/Dialogs.tsx  详情、个人商场、维度与说明
  views/Board.tsx         指针手势、缩放与视角工具
  views/geometry.ts       二维坐标变换、标签尺寸
  views/Scene.tsx         Three.js 相机、立方体与屏幕投影
  views/Layer.tsx         共享 SVG 坐标轴、引导线、商场层
  lib/layout.ts           三维最小间距、屏幕矩形避让
  lib/model.ts            数据合并、换轴和共识计算
  lib/storage.ts          本地持久化
  lib/survey.ts           JSON 导出与写入适配器
  lib/export.ts           PNG 合成
  App.tsx                 版本、城市、搜索和编辑状态
scripts/marks.mjs         生成初始示意图标，跳过已有图片
tests/                    Node 布局测试和 Playwright 交互测试
.github/workflows/        Pages 构建发布
```

## 本地运行

使用 Node.js 24 和 npm。

```sh
npm install
npm run dev
```

手机与电脑在同一可信局域网时，可运行 `npm run dev -- --host 0.0.0.0` 并打开终端显示的 Network 地址。生产环境只需托管静态目录 `dist/`。相对资源路径允许挂到任意子路径，入口网址要带结尾斜杠。

```sh
npm run build
npm run preview
npm test
npx playwright install chromium
npm run test:e2e
```

本地端到端测试自动启动或复用端口 5173。设置 `TEST_URL` 为待验收网址可复测部署产物。浏览器测试使用临时用户环境，不修改正常浏览器的记录。

## 使用方式

- X、Y 任选维度，点到已用维度时自动换轴。2D 拖卡片改两项，拖空白平移，滚轮或双指缩放，取景框按钮复位。角标按 0–33、34–66、67–100 给第三维着色。
- 3D 支持三轴换位。拖动旋转，点选查看投影与评分，详情滑块可实时调整。正视看 X/Y，俯视看 X/Z。默认等轴测为略偏转的斜视角，便于分辨前后。
- 添加商场或自定义维度会进入记忆版。个人维度在两座城市通用，默认 50 分。可在管理维度中删除，删除会同时清掉该维度全部本地评分。自建商场的重置基准为创建时的评分。
- 版本切换不会改写历史。默认版只呈现内置商场与基础维度。移动端生成分享图后可长按图片，桌面直接下载。画布截图保留当前缩放和视角，导出全图前可先复位。

## 数据与扩展

初始资料参考[香港旅发局购物指南](https://www.discoverhongkong.com/tc/shopping.html?categories=dhkv2%3Acore-experience%2Fshopping%2Fmalls-and-outlets)、[K11 MUSEA](https://www.k11musea.com/zh-hk/about-k11-musea/)、[前海管理局商场介绍](https://qh.sz.gov.cn/en/life-in-qianhai/malls-and-places-for-leisure/content/post_10660073.html)和[新世界中国 K11 ECOAST](https://nwcl.com.cn/property/developments/shenzhenk11-ecoasthaibinwenhuayishuqu)。商场定位、动线与人流体感是主观估计，点评为原创。未采集实时客流、消费或问卷样本。PNG 是自行绘制的简化识别标记，商场名称归各自权利人所有。

每个城市按商业体量、消费门槛、通行舒适度独立估计顺序，按 `round(100 × 从零起算的名次 / (样本数 - 1))` 拉开到 0–100。城市间分值不可直接当作绝对面积或物价比较。共识度取 100 减去当前城市所有默认商场、三个基础维度的平均绝对分差，保留两位小数。分歧最大取平均绝对分差最高者。新增个人商场与个人维度不参加计算。

1. 在 `src/data/cities.json` 追加城市的 `id / code / name / name_en`。
2. 在 `src/data/malls/<id>.json` 按现有格式提供商场数组，Vite 在构建时自动发现。保持每个商场 id 全局唯一且稳定。增加数据后可以按城市重排默认分，无需重写个人数据。
3. 在 `public/logos/<id>/` 放与 `logo_url` 一致的 PNG。缺图或解码失败时回退到白底双语卡。个人新增商场自动取英文首字母或中文首字。静态站换图后重新部署并刷新。不要在配置中放第三方图片地址。
4. `localStorage` 前缀为 `mall-compass.v1.`。其中 `memory` 严格按商场 ID 保存 `{big, rich, chill, updatedAt}`，`dimensions`、`malls`、`extra` 分开保存维度定义、个人商场和额外分数。内置 JSON 始终只读。浏览器、域名、协议和端口不同会使用独立记录。
5. 在使用说明中导出 JSON，换设备可选同一文件导入，预览后确认合并。只补入缺失的记录，原有本机评分优先。默认的 `submitSurvey(payload)` 仅生成本地下载。若未来接入已有 Supabase 客户端，可给第二参数传入写入函数。在服务端配置表权限与 RLS，网页只用公开客户端密钥，获得用户同意后再调用写入逻辑。

```ts
await submitSurvey(payload, async (survey) => {
  const { error } = await supabase.from('mall_surveys').insert({ payload: survey })
  if (error) throw error
})
```

## 布局和渲染

三维使用 React Three Fiber、Drei OrbitControls、正交相机和按需渲染的 WebGL 线框。无 WebGL 2 的浏览器可用同一相机矩阵及 Three.js 控制器投影到 SVG。原始点与显示点分离，三维点距目标为 12，重合点使用确定性方向解开，边界簇用格点复核。底部投影线来自真实坐标。

两种模式共用屏幕空间矩形检测。弹簧松弛后逐个求解相邻占用区的最近空位。空间不足时自动切换更紧凑的网格，牺牲部分位置精度并用引导线保留真实位置。极小屏或超大自建数据量建议放大查看。PNG 合成使用当前 WebGL 帧和内嵌 PNG 的 SVG，底部加入城市、版本、选轴、分歧和图例。

## GitHub Pages

在仓库 Settings → Pages 选择 GitHub Actions，再手动运行 Deploy City Malls Compass。私有仓库需要支持 Pages 的方案，可把仓库 Actions 变量 `MALLS_PAGES` 设为 `true` 以启用以后每次推送到 main 自动发布。公开仓库默认开启推送发布。构建产物不含任何浏览器记录或服务器凭据。参见 [GitHub Pages 发布源配置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。
