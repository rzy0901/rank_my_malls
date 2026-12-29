# 城市商场罗盘 · City Malls 3D Compass

香港、深圳各 100 家商场。从全城清单勾选自己去过的商场，用体量、消费、舒适度、美食或自定义维度画出 1D 排名、2D 罗盘或 3D 罗盘。网页无需账号和后端，个人记录保存在当前浏览器。

[腾讯云网页版](https://renzhenyu.site/malls/) · [GitHub Pages 备用入口](https://rzy0901.github.io/rank_my_malls/)

手机可扫描下图打开腾讯云网页版。两个入口独立存储，可在页面的问号菜单中导出、导入 JSON。

<img src="docs/open-on-phone.png" alt="手机扫码打开商场罗盘" width="176"/>

## 目录

```text
public/
  guide/*.gif             八段手机操作演示
  compass.svg             应用标志
  logos/{hk,sz}/*.png     可独立替换的透明底示意图标
src/
  data/cities.json        城市选择器
  data/malls/*.json       商场资料和 AI 默认评分
  components/Badge.tsx    图片解码与文字回退
  components/Dialogs.tsx  详情、个人商场、维度与说明
  components/Guide.tsx    操作指南与 GIF
  components/Picker.tsx   城市清单与范围筛选
  components/ScopeBar.tsx 快捷筛选与从 AI 图加入
  components/Backup.tsx   本地文件导入与确认
  components/ImageReview.tsx 截图核对
  components/MapLinks.tsx 地图选择与地址复制
  components/ResetPanel.tsx  重置范围与备份确认
  components/ImagePreview.tsx  手机长图预览、下载与分享
  views/One.tsx           单维排名与排序
  views/Board.tsx         指针手势、缩放与视角工具
  views/geometry.ts       二维坐标变换、标签尺寸
  views/Scene.tsx         Three.js 相机、立方体与屏幕投影
  views/Wireframe.tsx     按需加载的 WebGL 线框
  views/Layer.tsx         共享 SVG 坐标轴、引导线、商场层
  lib/layout.ts           三维最小间距、屏幕矩形避让
  lib/maps.ts             地图链接与坐标参数
  lib/backup.ts           校验及合并个人备份
  lib/model.ts            数据合并、换轴和共识计算
  lib/storage.ts          本地持久化
  lib/survey.ts           JSON 导出与写入适配器
  lib/export.ts           PNG 合成
  lib/chartFile.ts        PNG iTXt 图表读写和导入校验
  lib/recognize.ts        按需加载本地文字识别
  lib/imageMatches.ts     按城市、别名和中英文名称匹配
  App.tsx                 版本、城市、搜索和编辑状态
build/cityIcons.ts        为每座城市打包可替换的图标
scripts/marks.mjs         生成初始示意图标，跳过已有图片
scripts/capture-guide.mjs 从本地预览录制演示动图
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
npx playwright install chromium webkit
npm run test:e2e
```

本地端到端测试自动启动或复用端口 5173。设置 `TEST_URL` 为待验收网址可复测部署产物。浏览器测试使用临时用户环境，不修改正常浏览器的记录。WebKit 测试按 iPhone 尺寸模拟竖屏、横屏与安全区。

更新演示时先运行构建和预览，在另一终端运行 `node scripts/capture-guide.mjs`。脚本需要 Playwright Chromium 和 FFmpeg，可指定 `GUIDE_URL` 更换预览地址。动图写入 `public/guide`，重新构建后发布。

## 使用方式

网页右上角问号提供九段操作演示和备份入口。可预览从「热门」分组导出的[香港 2D 示例](docs/hong-kong-compass.png)和[香港 3D 示例](docs/hong-kong-3d.png)。

- AI 默认版每城先展示 28 家首版精选。点「大商场」查看默认体量前 25% 的 25 家，或点「全部」显示本城内置的 100 家。「热门」不使用实时客流数据。
- 「自选」可按地区、小商场、美食、港科大或南科大周边筛选。「只选结果」替换当前勾选，「加入结果」保留已有勾选。点「应用到 AI 图」继续预览。在搜索框点「临时查看」可以只看一家，关闭详情后自动移出，点「加到当前 AI 图」则保留到下次切换筛选。
- 仅调整 AI 图不会改写本机清单。首次改分时，以这份筛选结果开始记忆版。已有清单时只追加本次改分的商场。也可切到「我的记忆版」，从 AI 图加入全部或部分商场，或点「我的清单」自己挑。隐藏不删除评分。刷新后 AI 筛选恢复为热门，个人清单和打分仍然保留。
- 卡片为避让可能偏离真实坐标。鼠标悬停、手指按住或点击卡片会高亮对应的蓝色坐标点和连线，点击露出的点也能选中商场。选中后的标记会随轴、评分、缩放和视角更新。
- 只开 X 轴即为 1D，单项按分数降序。拖动圆点改分，松手排序。添加 Y 轴进入 2D，添加 Z 轴开启完整 3D。在下拉项里可以收起后续坐标轴。
- X、Y 任选维度，点到已用维度时自动换轴。2D 拖卡片改两项，拖空白平移，滚轮或双指缩放，取景框按钮复位。角标按 0–33、34–66、67–100 给第三维着色。
- 3D 支持三轴换位。拖动旋转，点选查看投影与评分，详情滑块可实时调整。正视看 X/Y，俯视看 X/Z。默认等轴测为略偏转的斜视角，便于分辨前后。
- 点「＋」可搜到内置商场，也能自己创建。AI 图里未调分的新增商场只供本次预览，调分、加入记忆版或新建维度后才保存。个人维度在两座城市通用，默认 50 分。可在管理维度中删除，删除会同时清掉该维度全部本地评分。自建商场的重置基准为创建时的评分。
- 点商场名称或卡片，详情提供 Google 地图、高德地图、苹果地图、百度地图和复制地址。微信中如无法拉起地图，可把复制的地点粘贴到地图里再确认分店。自建商场建议填写包含地区、街道及门牌的完整地址。点「修改名称与地址」可以补填或修正资料，保留原来的分数。
- 一家商场的分数可以在详情底部恢复。「我的记忆版」旁的重置可清除当前城市的评分、清单和自建商场。保留其他城市与通用维度。全部重置会一并删除自定义维度和轴顺序。确认前可下载完整备份。
- 导出只含白底坐标图或排名，按手机宽度重新排版。电脑直接下载 PNG，手机可滑动预览、长按保存或调用系统分享。保留当前角度和缩放，想包含所有点位请先复位。请用原文件传输，微信压缩或相册转换可能移除图表信息。
- 顶栏上传按钮支持导入 JSON、PNG、JPEG 和 WebP。新版原始 PNG 内嵌可见的商场名、展示维度、分数和图表模式。1D 只含 X，2D 含 X、Y 和彩点所示维度，3D 含 XYZ。不包含地址和其他城市的记录。导入时会合并到记忆版，已有评分优先。
- 普通截图优先在本地比对卡片图标，匹配不足时用 Tesseract.js 提取中英文商场名。核对城市及候选项，可取消和补选。小字、繁体和相似图标可能误识别，普通截图不推断坐标或评分。首次文字识别时，浏览器从本站按需加载识别引擎和中英文数据。识别失败时仍可手动选择。
- 要在两台设备或不同网址之间迁移全部个人记录，请用问号内的「导出与换设备」导出 JSON。尚无个人清单时，JSON 也可带上当前筛选图供初始化。

<img src="public/guide/pick.gif" width="222" alt="从城市清单选择商场"/> <img src="public/guide/axes.gif" width="222" alt="管理轴和维度"/> <img src="public/guide/orbit.gif" width="222" alt="转动三维罗盘"/>

## 数据与扩展

初始资料参考[香港旅发局购物指南](https://www.discoverhongkong.com/tc/shopping.html?categories=dhkv2%3Acore-experience%2Fshopping%2Fmalls-and-outlets)、[K11 MUSEA](https://www.k11musea.com/zh-hk/about-k11-musea/)、[前海管理局商场介绍](https://qh.sz.gov.cn/en/life-in-qianhai/malls-and-places-for-leisure/content/post_10660073.html)和[新世界中国 K11 ECOAST](https://nwcl.com.cn/property/developments/shenzhenk11-ecoasthaibinwenhuayishuqu)。商场定位、动线与人流体感是主观估计，点评为原创。未采集实时客流、消费或问卷样本。PNG 是自行绘制的简化识别标记，商场名称归各自权利人所有。

扩充清单参考[港铁商场](https://www.mtr.com.hk/ch/corporate/properties/mtrshopping_centres.html)、[科大会议大楼周边](https://www.conferencelodge.hk/sc/discovery/shopping-dining.html)、[东港城交通指南](https://www.eastpointcity.com.hk/sc/find-us-3/)、[香港十八区黄埔天地介绍](https://www.gohk.gov.hk/tc/spots/spot_detail.php?spot=The+Whampoa)、[南科手册](https://sustech.online/surroundings/)、[深圳地铁塘朗城](https://www.szmc.net/shentieshangye/shangyejingying/zht/202506/104969.html)、[宝安区商圈](https://www.baoan.gov.cn/mlba/bagk/msgw/index.html)、[龙岗区商场介绍](https://www.lg.gov.cn/zjlg/qwlg/cy/sh/content/post_12930873.html)和[深圳购物指南](https://www.amazingshenzhen.com.cn/content/2024-07/22/content_31098138.htm)。校区周边是便于快速勾选的常用生活圈，部分需乘车到达。

香港地点参考[香港特别行政区政府地理资讯地图](https://www.map.gov.hk/)，以公开地点记录转换成 WGS84 商场或所在建筑的位置，未指定入口。深圳分店信息交叉参考高德地点页和商场公开资料。地图链接按各家格式生成，优先使用匹配的坐标或高德 POI 编号，其余链接按店名、城市或地址检索。地图结果、营业信息和地址可能变化，出发前请核对。参见 [Google 地图链接](https://developers.google.com/maps/documentation/urls/get-started)、[高德单点标注](https://lbs.amap.com/api/uri-api/guide/mobile-web/point)、[高德搜索](https://lbs.amap.com/api/uri-api/guide/search/search)、[苹果地图](https://developer.apple.com/documentation/mapkit/unified-map-urls)和[百度地图](https://lbsyun.baidu.com/docs/webapi/mapadjustment/uri/web)。

每个城市按商业体量、消费门槛、通行舒适度和餐饮选择独立估计顺序，按 `round(100 × 从零起算的名次 / (样本数 - 1))` 拉开到 0–100。城市间分值不可直接当作绝对面积或物价比较。美食侧重餐饮丰富度、特色和就餐便利性。共识度取 100 减去记忆版当前城市已选内置商场三个基础维度的平均绝对分差，保留两位小数。AI 图上只比较与本机记忆版共有的商场。分歧最大取平均绝对分差最高者。未修改的已选商场按一致计，隐藏商场、自建商场、美食和自定义维度不参加计算。

1. 在 `src/data/cities.json` 追加城市的 `id / code / name / name_en`。
2. 在 `src/data/malls/<id>.json` 按现有格式提供商场数组，Vite 在构建时自动发现。保持每个商场 id 全局唯一且稳定，以城市 id 和下划线开头。商场数据中的 `region`、`campus`、`featured` 控制快捷分组，`aliases` 为搜索别名，`address`、`location`（WGS84 纬度、经度）、`amapId` 为地图补充信息。增加数据后可以按城市重排默认分，无需重写个人数据。
3. 在 `public/logos/<id>/` 放与 `logo_url` 一致的 PNG。缺图或解码失败时回退到白底双语卡。个人新增商场自动取英文首字母或中文首字。开发模式直接加载 PNG。生产构建把每个城市的图标压缩为一个带内容指纹的 WebP 图标包，兼容子路径部署。包加载或解码失败时逐个回退到 PNG。静态站换图后重新构建、部署并刷新。不要在配置中放第三方图片地址。
4. `localStorage` 前缀为 `mall-compass.v1.`。其中 `memory` 严格按商场 ID 保存 `{big, rich, chill, updatedAt}`，`dimensions`、`malls`、`extra` 分开保存维度定义、个人商场和额外分数。美食存入 `extra`，不会改变基础三项的数据格式。`selection` 按城市保存显示清单，`order` 记录记忆版轴顺序。内置 JSON 始终只读。浏览器、域名、协议和端口不同会使用独立记录。
5. 在使用说明中导出 JSON，换设备可选同一文件导入，预览后确认合并。只补入缺失的记录，原有本机评分优先。默认的 `submitSurvey(payload)` 仅生成本地下载。若未来接入已有 Supabase 客户端，可给第二参数传入写入函数。在服务端配置表权限与 RLS，网页只用公开客户端密钥，获得用户同意后再调用写入逻辑。

```ts
await submitSurvey(payload, async (survey) => {
  const { error } = await supabase.from('mall_surveys').insert({ payload: survey })
  if (error) throw error
})
```

## 地点核对

地图会把部分综合体的出入口和整个商业区分开标注。例如高德的[红山 6979 南区南门](https://www.amap.com/place/B0LKPBYYM4)和[宝安福城万达广场](https://ditu.amap.com/place/B0FFMDR781)使用地点编号。地址补充参考[红山 6979](https://m.bendibao.com/show853496.html)、[宝安万达](https://sz.bendibao.com/wangdian/dian/5858617.shtm)、[云城万科里](https://m.bendibao.com/wangdian/dian/5898789.shtm)、[方大城](https://sz.bendibao.com/wangdian/dian/5898624.shtm)和[麟恒中心广场](https://sz.bendibao.com/wangdian/dian/5784755.shtm)。没有可靠坐标或地点编号时，高德按城市和名称检索，避免将附近其他商户误作目的地。

## 布局和渲染

三维使用 Three.js 正交相机和 OrbitControls，优先提供可交互的 SVG 投影，再异步加载 React Three Fiber 和 Drei Line 的 WebGL 网格。没有 WebGL 2 或增强层加载失败时仍可旋转、缩放、编辑及导出。原始点与显示点分离，三维点距目标为 12，重合点使用确定性方向解开，边界簇用格点复核。底部投影线来自真实坐标。

2D 和 3D 共用屏幕空间矩形检测。弹簧松弛后逐个求解相邻占用区的最近空位。空间不足时自动切换更紧凑的网格，牺牲部分位置精度并用引导线保留真实位置。极小屏或超大自建数据量建议放大查看。导出按当前相机重新投影到高清 Canvas，单独计算字号、避让和引导线。生成的 PNG 画面仅含图表。iTXt 数据块用 CRC32 检测损坏，读取后再校验城市、维度和分数。

## GitHub Pages

在仓库 Settings → Pages 选择 GitHub Actions，再手动运行 Deploy City Malls Compass。私有仓库需要支持 Pages 的方案，可把仓库 Actions 变量 `MALLS_PAGES` 设为 `true` 以启用以后每次推送到 main 自动发布。公开仓库默认开启推送发布。构建产物不含任何浏览器记录或服务器凭据。参见 [GitHub Pages 发布源配置](https://docs.github.com/en/pages/getting-started-with-github-pages/configuring-a-publishing-source-for-your-github-pages-site)。
