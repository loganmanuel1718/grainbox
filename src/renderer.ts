import { M, materials, catalog } from './materials'
import { boltTrail, type World } from './engine'
import { drawBackground } from './scenes'

function layer(w: number, h: number) {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return c.getContext('2d')!
}

function blend(a: number, b: number, amount: number) {
  const r = (a >>> 16) * (1 - amount) + (b >>> 16) * amount
  const g = ((a >> 8) & 255) * (1 - amount) + ((b >> 8) & 255) * amount
  const blue = (a & 255) * (1 - amount) + (b & 255) * amount
  return (r << 16) | (g << 8) | blue
}

const colors = new Uint32Array(256)
for (const m of materials) colors[m] = catalog[m][1]
const rainbow = [0xff487f,0xff8b32,0xffea4b,0x4fe5a2,0x43c4ff,0xaa63f9,0xff69cb]
const blaze = [0xff3b19,0xff6520,0xff8c16,0xffb42b,0xffe05c,0xfff0ae]
const water = Array.from({length: 46}, (_, depth) =>
  depth < 7 ? blend(0x48cdfb, 0x277ee6,depth/7) : blend(0x277ee6, 0x19194f,Math.min((depth-7)/35,1)))
const screen = new Uint32Array(256)
for (const m of [M.Fire, M.Lava, M.Ember]) screen[m] = 0xff6216
screen[M.Crystal] = 0x9456ff
screen[M.Plasma] = 0xe367fc
screen[M.Spark] = 0xffde7c
screen[M.Lightning] = 0x8876ff
screen[M.Frost] = 0x32bacc
screen[M.Stardust] = 0x9a6929
screen[M.Aurora] = 0x32c699
screen[M.Void] = 0x5c21a7

export class Renderer {
  glow = true
  background = true
  motion = !matchMedia('(prefers-reduced-motion: reduce)').matches
  private readonly ctx: CanvasRenderingContext2D
  private readonly layer: CanvasRenderingContext2D
  private readonly data: ImageData
  private readonly light: CanvasRenderingContext2D
  private readonly lum: ImageData
  private readonly noise: Uint8Array
  private readonly depth: Uint16Array

  constructor(readonly canvas: HTMLCanvasElement) {
    const {width: w, height: h} = canvas
    this.ctx = canvas.getContext('2d', {alpha: false})!
    this.layer = layer(w,h)
    this.data = this.ctx.createImageData(w,h)
    this.light = layer(Math.ceil(w/4),Math.ceil(h/4))
    this.lum = this.light.createImageData(this.light.canvas.width,this.light.canvas.height)
    this.noise = Uint8Array.from({length:w*h}, (_,i) => {
      let n = Math.imul(i ^ 0x771, 0x45d9f3b)
      n = Math.imul(n ^ (n >>> 16), 0x45d9f3b)
      return n >>> 17
    })
    this.depth = new Uint16Array(w)
  }

  draw(world: World, scene: string): number {
    const { ctx, noise, data, lum, depth } = this
    const { cells, life, colors: custom, width: w, height:h } = world
    const time = this.motion ? world.tick : 0
    drawBackground(ctx, this.background ? scene : 'blank', w, h, time / 60)
    const bytes = data.data
    depth.fill(0)
    if (this.glow) lum.data.fill(0)
    let count = 0, flecks = 0
    for (let i=0; i<cells.length; i++) {
      const m = cells[i], x = i % w, y = (i / w) | 0, p = i*4
      if ((m !== M.Water && m !== M.Brine) || m !== cells[i-w] || life[i]) depth[x] = 0
      if (!m) { bytes[p+3] = 0; continue }
      count++
      const age = life[i], n = noise[i]
      let c = custom[i] || colors[m], alpha = 255, glow = screen[m]
      if (m === M.Water || m === M.Spring) {
        if (m === M.Spring && custom[i] && (cells[i+w] === M.Spring || cells[i-w] === M.Spring)) {
          if (Math.sin(x*.45 - time*.09 + y*17) > .68) c = blend(c,0xd3ffff,.42)
        } else if (age || m === M.Spring) {
          // Columns of falling water move at slightly different rates.
          const line = (y - Math.floor(time * (.53 + noise[x+1]/710)) + noise[x]) & 31
          const streak = noise[x] % 7
          c = custom[i] || (streak < 2 ? 0x398aef : streak < 5 ? 0x54c8fe : 0x8beaff)
          if (line < 7) c = blend(c,0xe6ffff,.65)
          if (line === 7 || line === 27) c = 0xbdffff
          if (age && age - y < (noise[((time>>2)+x) & 255]%6)) c = 0xe4ffff
          // Spray follows the point of impact, even if a player blocks the stream.
          if (this.motion && age && world.gravity && !life[i+w] && cells[i+w] && flecks < 200) {
            const t = (time * .044 + n/255) % 1
            const px = x + Math.round((n % 25 - 12) * t)
            const py = y - Math.round((3 + n % 6) * 4 * t * (1-t))
            if (!world.get(px,py)) {
              ctx.fillStyle = t < .7 ? '#daffffd9' : '#a7ffff7f'
              ctx.fillRect(px,py,1,1)
              flecks++
            }
          }
        } else {
          const d = depth[x]++
          const ripple = Math.sin(x*.14 + time*.039 + y*43) + Math.sin(x*.28 - time*.044 - y*12)
          c = water[Math.min(45,d)]
          if (d === 0) c = ripple > .45 ? 0xf8edff : 0x92ecff
          else if (d < 10 && ripple > 1.32) c = blend(c,0xc0faff,.55-d*.04)
          else if (ripple > 1.4) c = blend(c,0x69b4ff,.15)
          if (scene === 'twilight' && this.background && d < 21 && Math.abs(x - 161 + 6*ripple) < 47 - d && ripple > .68)
            c = blend(c,0xffb2e4,.55 - d*.024)
          if (d < 4 && y > d && life[i-(d+1)*w] && cells[i-(d+1)*w] === M.Water)
            c = blend(c,0xf2ffff,.3 + (noise[(x*17+y+(time>>2))&255]%7)*.09)
        }
      } else if (m === M.Brine) {
        const d = depth[x]++
        const wave = Math.sin(x*.21 + y*11 + time*.045)
        c = d ? blend(0x3dddc5,0x134168,Math.min(.95,d/36)) : 0xb5fff5
        if (wave > .91) c = blend(c,0xbaecff,d < 5 ? .35 : .12)
      } else if (m === M.Fire) {
        const hot = cells[i+w] === M.Fire || cells[i+w] === M.Ember
        c = blaze[Math.min(5, (hot ? 2 : 0) + (age > 6 ? 1 : 0) + n%3)]
        if (age < 4) alpha = age*60
      } else if (m === M.Lava || m === M.Ember || (m === M.Coal && age)) {
        const flicker = Math.sin(time*.075 + x*.41 + Math.sin(y*.57)*2) * .13 + n/520
        c = blend(0xe82b10,0xffde33,Math.max(0, flicker + (cells[i-w] !== m ? .38 : 0)))
        glow = 0xff5a0b
        if (this.motion && world.reactions && cells[i-w] === M.Fire && flecks < 200) {
          const t = (time*(.012 + n/52000) + n*.012) % 1
          const px = Math.round(x + 3*Math.sin(t*6 + n) + t*world.wind*12)
          const py = Math.round(y - t*(18 + n%12))
          ctx.fillStyle = t < .55 ? '#ffdc81' : '#ff8552a8'
          ctx.fillRect(px,py,1,1)
          flecks++
        }
      } else if (m === M.Rainbow) {
        const pos = (time*.026 + (x + y)*.045 + n*.0009) % rainbow.length
        c = blend(rainbow[Math.floor(pos)], rainbow[(Math.floor(pos)+1)%rainbow.length], pos%1)
      } else if (m === M.Metal && age) {
        c = 0xfffbc5
        glow = 0xfbdf86
      } else if (m === M.Aurora) {
        const band = Math.sin(time*.075 + x*.23 + Math.sin(y*.14)*1.5)
        c = band < 0 ? blend(0x38e7ed,0xb05fff,-band) : blend(0x38e7ed,0x7eff9e,band)
        glow = c
        alpha = Math.min(215,age*9)
      } else if (m === M.Lightning) {
        c = blend(0x9474ff,0xffffff,Math.min(1,age/boltTrail))
        alpha = Math.min(255,Math.round(age*360/boltTrail))
        if (age < boltTrail/3) glow = 0
      } else if (m === M.Void) {
        const edge = cells[i-w] !== m || cells[i+w] !== m || cells[i-1] !== m || cells[i+1] !== m
        c = edge ? blend(0x692cde,0xdca8ff,.45+.4*Math.sin(time*.15+x*.4+y*.3)) : 0x110922
        if (!edge) glow = 0
      } else if (m === M.Prism || m === M.Bubble) {
        const phase = ((x+y)*.095 + time*.019) % rainbow.length
        const sheen = blend(rainbow[Math.floor(phase)],rainbow[(Math.floor(phase)+1)%rainbow.length],phase%1)
        const edge = cells[i-w] !== m || cells[i-1] !== m
        c = blend(sheen,0xeaffff,edge ? .68 : .3)
        alpha = edge ? 237 : m === M.Prism ? 155 : 88
      } else if (!custom[i]) {
        c = blend(c, n>127 ? 0xffffff : 0x000000, Math.abs(n-127)*.00142)
        if (m === M.Gas) alpha = 148
        if (m === M.Smoke || m === M.Steam) alpha = Math.min(m === M.Smoke ? 102 : 154, age*5)
        if (m === M.Glass) alpha = cells[i-w] !== m || cells[i-1] !== m ? 195 : 90
        if (m === M.Wax && age) c = 0xffb839
        if (m === M.Acid && cells[i-w] !== m) c = 0xe9ff87
        if (m === M.Mist) alpha = Math.min(122,age*4)
        if (m === M.Neon) alpha = 163
        if (m === M.Bamboo && y%6 === 0) c = 0x528935
        if (m === M.Brick && (y%5 === 0 || (x+(Math.floor(y/5)%2)*5)%10 === 0)) c = 0x7b3935
        if (m === M.Bread && (cells[i-w] !== m || cells[i+w] !== m)) c = 0x984c21
        if (m === M.Foam && (n < 44 || cells[i-w] !== m)) c = 0xf7ffff
        if (m === M.Stardust || m === M.Frost || m === M.Quartz || m === M.Amber) {
          const gleam = Math.sin(n + time*.085)
          if (gleam > .82) c = blend(c,0xfffcff,(gleam-.82)*5)
        }
      }
      bytes[p]=c>>16; bytes[p+1]=(c>>8)&255; bytes[p+2]=c&255; bytes[p+3]=alpha
      if (glow && this.glow) {
        const k = ((y>>2)*lum.width + (x>>2))*4
        lum.data[k]=glow>>16; lum.data[k+1]=(glow>>8)&255; lum.data[k+2]=glow&255
        lum.data[k+3] = Math.min(m === M.Crystal ? 88 : 235, lum.data[k+3] + 37)
      }
    }
    this.layer.putImageData(data,0,0)
    ctx.drawImage(this.layer.canvas,0,0)
    if (this.glow) {
      this.light.putImageData(lum,0,0)
      ctx.save()
      ctx.globalCompositeOperation = 'lighter'
      ctx.globalAlpha = .62
      if ('filter' in ctx) {
        ctx.filter = 'blur(6px)'
        ctx.drawImage(this.light.canvas,0,0,w,h)
      } else {
        // Older WebKit has no canvas filters. Blend softened offset masks.
        this.ctx.globalAlpha = .065
        for (let dy=-5;dy<=5;dy+=5) for (let dx=-5;dx<=5;dx+=5)
          this.ctx.drawImage(this.light.canvas,dx,dy,w,h)
      }
      ctx.restore()
    }
    return count
  }

  image(multiplier = 1) {
    const out = layer(this.canvas.width*multiplier, this.canvas.height*multiplier)
    out.imageSmoothingEnabled = false
    out.drawImage(this.canvas,0,0,out.canvas.width,out.canvas.height)
    return out.canvas.toDataURL('image/png')
  }
}
