import { poses } from './figure.js'
import { views } from './photo.js'

// Each of the first three rows maps left to right onto one row of atlas.webp.
const characters = [
  ['Mina', 'Mina, a quick, compact city courier', '身形轻巧、动作敏捷的城市信使米娜'],
  ['Idris', 'Idris, a tall, broad-shouldered curator', '身材高挑、肩膀宽阔的策展人伊德里斯'],
  ['Rowan', 'Rowan, a long-limbed botanical illustrator', '四肢修长的植物插画师罗文'],
  ['Leon', 'Leon, a mature architect with a stately bearing', '气质沉稳的资深建筑师莱昂'],
]
const portraits = [
  [
    'Blunt bob',
    'a glossy black bob, straight bangs and small gold hoops',
    '黑色齐耳短发、齐刘海和小金耳环',
  ],
  [
    'Tight curls',
    'short tight black curls and a closely trimmed beard',
    '黑色短卷发和修剪整齐的短胡须',
  ],
  ['Copper waves', 'long wavy copper hair and freckles', '铜红色长卷发和雀斑'],
  [
    'Brushed silver',
    'swept-back silver hair and a salt-and-pepper beard',
    '向后梳的银发和灰白胡须',
  ],
]
const outfits = [
  [
    'Signal red',
    'a red anorak, ivory cargo trousers, silver trainers and a crossbody bag',
    '红色冲锋衣、米白工装裤、银色运动鞋和斜挎包',
  ],
  [
    'Midnight suit',
    'a double-breasted navy pinstripe suit, cream tee and black loafers',
    '深蓝细条纹双排扣西装、米色上衣和黑色乐福鞋',
  ],
  [
    'Olive pleats',
    'an olive pleated dress with a slim leather belt and brown boots',
    '橄榄绿百褶连衣裙、细皮带和棕色短靴',
  ],
  [
    'Camel trench',
    'a camel trench coat, black turtleneck, charcoal trousers and a briefcase',
    '驼色风衣、黑色高领衫和深灰长裤，手提公文包',
  ],
]
const gestures =
  '双臂放松 双手叉腰 挥手 双臂伸展 单手指向侧面 双手前伸 拳击防御姿势 出拳 冲刺摆臂 双臂平举 双手高举呈V形 双臂托物 双手摊开 敬礼 双臂向上和侧面伸展 单手递物 前后摆臂 双臂向前上方伸直 投掷 双手举起 一手高举一手叉腰 手臂横过身体 双肘外展 双臂斜向下张开'.split(
    ' ',
  )
const stances =
  '自然站立 两腿分开站立 重心偏向一侧 双腿并拢 走路 迈大步 奔跑 高抬膝 前踢 侧踢 弓步 下蹲 芭蕾站姿 坐在椅子上 坐在长凳上 席地而坐 屈腿休息 双膝跪地 单膝跪地 仰卧 屈膝仰卧 仰卧抬腿'.split(
    ' ',
  )
const angles = ['正面', '斜侧面', '侧面', '俯视', '仰视']

export const slots = ['Character', 'Portrait', 'Outfit', 'Pose']
export const options = [
  characters,
  portraits,
  outfits,
  poses.map((p) => [p.gesture + ' · ' + p.stance]),
]
export const keys = ['character', 'portrait', 'outfit', 'pose', 'view', 'lang']
export const limits = [...options.map((o) => o.length), views.length, 2]
export const initial = [0, 0, 0, 97, 1, 0]

export function parseRecipe(hash, fallback = initial) {
  const query = new URLSearchParams(hash.split('?')[1] || '')
  return keys.map((key, i) => {
    const value = query.get(key)
    return /^\d+$/.test(value) && +value < limits[i] ? +value : fallback[i]
  })
}

export function recipeHash(values) {
  return '#atlas?' + new URLSearchParams(keys.map((key, i) => [key, values[i]]))
}

export function promptFor([who, face, look, pose, angle, zh]) {
  const [character, hair, outfit] = [characters[who], portraits[face], outfits[look]].map(
    (x) => x[zh + 1],
  )
  const p = poses[pose]
  if (zh)
    return `全身时装摄影。人物为${character}，采用人像参考中的${hair}。造型参考为${outfit}。姿势为${stances[Math.floor(pose / gestures.length)]}，${gestures[pose % gestures.length]}。${angles[angle]}角度，柔和的侧光，浅色摄影棚背景，写实布料褶皱，双手和双脚完整入镜。`
  return `Full-length fashion portrait of ${character}. Use the portrait reference for ${hair}. Style the figure in ${outfit}. Follow the pose reference (${p.gesture.toLowerCase()}, ${p.stance.toLowerCase()} stance). ${views[angle]} view, soft directional light, neutral studio backdrop, realistic fabric folds. Keep hands and feet in frame.`
}
