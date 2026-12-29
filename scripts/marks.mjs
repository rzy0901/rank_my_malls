// Original shorthand artwork for the chart. Existing user PNGs are never replaced.
import { chromium } from 'playwright'
import { mkdirSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
const text = (word, color, size = 22, font = 'Arial', weight = 800, y = 25) =>
  '<text x="18" y="' +
  y +
  '" font-size="' +
  size +
  '" font-weight="' +
  weight +
  '" font-family="' +
  font +
  '" letter-spacing="-1" text-anchor="middle" fill="' +
  color +
  '">' +
  word +
  '</text>'
const path = (d, fill) => '<path d="' + d + '" fill="' + fill + '"/>'
const tile = (c, word, size = 22) =>
  '<rect x="1" y="1" width="34" height="34" rx="8" fill="' + c + '"/>' + text(word, 'white', size)
const flower = (colors, count = 6, s = 5) =>
  Array.from(
    { length: count },
    (_, i) =>
      '<ellipse rx="' +
      s +
      '" ry="9" cx="18" cy="9.5" transform="rotate(' +
      (i * 360) / count +
      ' 18 18)" fill="' +
      colors[i % colors.length] +
      '" opacity=".92"/>',
  ).join('')
const ribbon = (a, b, c) =>
  path('M1 28 15 2 20 11 11 28Z', a) + path('M12 28 22 10 27 19 22 28Z', b) + path('M23 28 29 18 35 28Z', c)
const sail =
  path('M0 27Q12 22 15 3L16 25Z', '#008cc9') +
  path('M18 1Q20 19 33 24L19 25Z', '#173985') +
  path('M1 30Q10 26 19 28T36 26Q30 34 19 32T1 30', '#00b4ce')
const star = (c) => path('M18 0 22 12 34 9 26 19 35 28 22 25 18 36 14 25 1 28 10 18 2 9 14 12Z', c)
const mix = (c) => text('M', c, 29, 'Georgia', 500, 24) + text('M I X C', c, 8, 'Arial', 600, 34)
const marks = {
  festival_walk: flower(['#873ca6', '#d33c82', '#f8982c', '#7cba44', '#00a9ae', '#2869a9'], 6, 4.5),
  harbour_city: sail,
  elements:
    flower(['#b98b43', '#ce3937', '#eaa030', '#4fa496', '#5667ae'], 5, 6) +
    '<circle cx="18" cy="18" r="5" fill="white"/>',
  ifc: text('ifc', '#16191f', 32, 'Georgia', 500, 28),
  k11_musea: text('K11', '#a07734', 21, 'Georgia', 600, 22) + text('MUSEA', '#886228', 8, 'Arial', 700, 31),
  airside: ribbon('#014f43', '#26836b', '#8bb537'),
  langham_place: path('M7 2H17V24H32L27 33H7Z', '#e3226d') + path('M20 2C38 6 35 19 20 21Z', '#753893'),
  stanley_plaza: flower(['#008693', '#58bd97', '#e9ad49'], 8, 3.4),
  dragon_centre:
    path('M18 1 35 18 18 35 1 18Z', '#ef392f') + text('龍', 'white', 18, 'Microsoft YaHei', 700, 24),
  landmark: text('L', '#1c1710', 34, 'Georgia', 500, 29) + path('M5 32H32V34H5Z', '#af905b'),
  pacific_place: text('PP', '#947850', 24, 'Georgia', 500, 26),
  hysan_place: tile('#242320', 'H', 25),
  times_square:
    path('M2 3H34V10H22V34H14V10H2Z', '#c82334') + path('M2 12H12V20H2ZM24 12H34V20H24Z', '#ef9b2d'),
  new_town_plaza: flower(['#018e85', '#66b143', '#b7ca3b', '#f5992a'], 8, 3.8),
  apm: text('apm', '#71258b', 18, 'Arial', 900, 23) + path('M5 27Q20 34 33 23Q22 38 5 27', '#e7147f'),
  plaza_hollywood: star('#593e92') + text('H', 'white', 16, 'Arial', 900, 24),
  cityplaza:
    path('M32 5A16 16 0 1 0 32 30L25 22A7 7 0 1 1 25 13Z', '#0a77b7') + path('M20 14H35V21H20Z', '#78c043'),
  mega_box: '<g transform="rotate(-9 18 18)">' + tile('#e52f30', 'M', 24) + '</g>',
  tmtplaza: tile('#00847c', 'tm', 19),
  golden: tile('#ef9f15', '高', 21),
  sino_centre: tile('#225da7', '信', 21),
  isquare: tile('#e33b74', 'i²', 24),
  fashion_walk: text('FW', '#191919', 20),
  pmq: tile('#22242a', 'PMQ', 14),
  fortune: flower(['#e04247', '#feb026'], 4, 7),
  kwai_chung: tile('#ee5221', '葵', 21),
  olympian: flower(['#cf2241', '#ed822a', '#fead16'], 7, 4.6),
  the_peak: ribbon('#3b7ca4', '#87c945', '#ef9930'),
  mixc_bay: mix('#30333b'),
  mixc_world: mix('#8e6435'),
  upperhills: ribbon('#f5af21', '#e0552f', '#ab392b'),
  uniwalk: tile('#df3338', 'U', 24),
  one_avenue: text('1', '#d32638', 35, 'Georgia', 700, 30),
  coco_park: flower(['#f35c38', '#f29917', '#dc1765', '#982778'], 8, 4),
  k11_ecoast:
    text('K11', '#086b60', 21, 'Georgia', 600, 22) + text('ECOAST', '#086b60', 8, 'Arial', 700, 31),
  luohu_mixc: mix('#986e46'),
  kkmall: text('KK', '#bd1637', 23),
  kkone: tile('#323135', 'KK', 19),
  kingglory: flower(['#e8ae41', '#d27933'], 6, 5.8),
  coastal_city: sail,
  sea_world: tile('#197ab7', '海', 21),
  oct_bay: flower(['#17a98a', '#1782bf', '#67b435'], 7, 4),
  yitian: star('#b08644'),
  raffles: text('R', '#007977', 33, 'Georgia', 700, 29),
  uniworld: tile('#f36435', 'U', 22),
  maxland: tile('#6831aa', '仟', 20),
  eastpacific: ribbon('#3779bd', '#10a8a9', '#e8b038'),
  linkcity: tile('#63b138', 'L', 25),
  luohu_city: tile('#278589', '罗', 20),
  maoye: tile('#b81a31', 'M', 23),
  seg: text('SEG', '#0e56a0', 17),
  dongmen: tile('#ec502c', '町', 23),
  cococity: flower(['#8b46a0', '#f2417a', '#f6ae25'], 6, 5),
  garden: tile('#333c63', 'G', 22),
  haiya: flower(['#0082b5', '#03bab3'], 5, 6),
  central_walk: tile('#1e9670', 'C', 24),
}
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined })
const page = await browser.newPage()
for (const city of ['hk', 'sz']) {
  mkdirSync('public/logos/' + city, { recursive: true })
  for (const m of JSON.parse(readFileSync('src/data/malls/' + city + '.json'))) {
    const target = 'public' + m.logo_url
    if (existsSync(target)) continue
    const palette = [
      '#127a74',
      '#ba4155',
      '#197297',
      '#8664aa',
      '#ca6f29',
      '#128a59',
      '#355CB2',
      '#A3884C',
      '#303149',
      '#bb546a',
    ]
    const color = palette[[...m.id].reduce((v, c) => v + c.charCodeAt(0), 0) % palette.length]
    const mark = marks[m.id.slice(3)] || tile(color, [...m.name_zh][0].toUpperCase(), 20)
    const url = await page.evaluate(async (mark) => {
      const c = document.createElement('canvas')
      c.width = c.height = 180
      const img = new Image()
      img.src =
        'data:image/svg+xml;charset=utf-8,' +
        encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="180" height="180" viewBox="0 0 36 36">' +
            mark +
            '</svg>',
        )
      await img.decode()
      c.getContext('2d').drawImage(img, 0, 0)
      return c.toDataURL()
    }, mark)
    writeFileSync(target, Buffer.from(url.split(',')[1], 'base64'))
  }
}
await browser.close()
