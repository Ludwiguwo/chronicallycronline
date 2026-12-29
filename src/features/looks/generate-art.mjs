// Optional offline rebuild. Run from the repository root with Node and Pillow.
// No browser, downloaded model, textures, or third-party game assets are used.
import { spawnSync } from 'node:child_process'
import { mkdirSync } from 'node:fs'
import { classNames } from '@/lib/classes'
import { createMannequin } from './mannequin'
import { disposeModel } from './geometry'
import { template, cameraDefaults, scenery, sets, setNames } from './lookModel'
import { getCamera, rasterize } from './renderer'

const encode = String.raw`
import math,sys,random
from PIL import Image,ImageDraw,ImageFilter,ImageColor,ImageChops
target,width,height,color,background,light=sys.argv[1:]
w,h=int(width),int(height)
art=Image.frombytes("RGBA",(w,h),sys.stdin.buffer.read())
# Paint a soft key light and a restrained grain at low resolution.
sky=Image.new("RGB",(144,180))
a,b,c=[ImageColor.getrgb(x) for x in (color,background,light)]
rng=random.Random(80)
for x in range(144):
  for y in range(180):
    weight=max(0,1-math.hypot((x-77)/122,(y-67)/129))
    fill=max(0,1-math.hypot((x-16)/114,(y-40)/116))**2
    sky.putpixel((x,y),tuple(round(i*weight+j*(1-weight)+k*.31*fill) for i,j,k in zip(a,b,c)))
sky=sky.resize((w,h),Image.Resampling.BICUBIC)
draw=ImageDraw.Draw(sky,"RGBA")
for i in range(95):
  x=rng.random()*w
  y=rng.random()*h
  r=w*rng.uniform(.0005,.0029)
  draw.ellipse([x-r,y-r,x+r,y+r],fill=(*c,rng.randint(30,120)))
sky.paste(art,(0,0),art)
sky.resize((w//2,h//2),Image.Resampling.LANCZOS).save(target,"WEBP",quality=91,method=6)
`
mkdirSync('public/looks', { recursive: true })
function render(look, path, width, height, settings) {
  const model = createMannequin(look)
  const camera = getCamera(look, settings, width / height)
  const data = rasterize(model, camera, width, height)
  disposeModel(model)
  const result = spawnSync(
    'python3',
    ['-c', encode, 'public/looks/' + path + '.webp', String(width), String(height), ...scenery[look.scene]],
    { input: data },
  )
  if (result.status !== 0) throw new Error(result.stderr.toString())
}
for (const [i, name] of classNames.entries()) {
  const look = template(name)
  const angle = [-25, 24, -14, 22, 18, -16][i % 6]
  render(look, name.toLowerCase().replaceAll(' ', '-'), 840, 1008, {
    ...cameraDefaults,
    angle,
    view: 'Upper',
    zoom: 104,
  })
}
for (const [i, name] of setNames.entries()) {
  const example = classNames
    .map(template)
    .find((look) => look.gear.head === sets[name].head && look.gear.weapon === sets[name].weapon)
  render(example, 'set-' + i, 598, 520, { ...cameraDefaults, angle: 14, zoom: 100 })
}
