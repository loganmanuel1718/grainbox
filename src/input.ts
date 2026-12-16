import type { World } from './engine'
import { M, type Material } from './materials'
import type { Tool } from './layout'
import { dab, fill, stroke, type Point } from './paint'

export class Input {
  size = 6
  tool: Tool = 'brush'
  material: Material = M.Sand
  overwrite = false
  private hover?: Point
  private drag?: { tool:Tool, start:Point, last:Point, id:number, material:M, replace:boolean }
  private overlay: CanvasRenderingContext2D

  constructor(private world: World, private canvas: HTMLCanvasElement, preview: HTMLCanvasElement,
    private record: () => void, private redraw: () => void, private pick: (m: M) => void) {
    this.overlay = preview.getContext('2d')!
    new ResizeObserver(() => {
      preview.width = Math.round(canvas.clientWidth * devicePixelRatio)
      preview.height = Math.round(canvas.clientHeight * devicePixelRatio)
      this.cursor()
    }).observe(canvas)
    canvas.onpointerdown = e => {
      if (this.drag || (e.button !== 0 && e.button !== 2)) return
      e.preventDefault()
      canvas.focus({preventScroll:true})
      const tool = e.button === 2 ? 'eraser' : e.altKey ? 'pick' : this.tool
      const p = this.position(e)
      this.hover = p
      if (tool === 'pick') {
        this.pick(world.get(p.x,p.y))
      } else if (tool === 'fill') {
        this.record()
        fill(world,p,this.material)
        this.redraw()
      } else {
        canvas.setPointerCapture(e.pointerId)
        this.drag = {tool,start:p,last:p,id:e.pointerId,material:tool === 'eraser' ? M.Empty : this.material,replace:this.overwrite || e.shiftKey}
        if (tool === 'brush' || tool === 'eraser') {
          this.record()
          this.emit()
          this.redraw()
        }
      }
      this.cursor()
    }
    canvas.onpointermove = e => {
      const drag = this.drag
      if (drag && drag.id !== e.pointerId) return
      const p = this.position(e)
      this.hover = p
      if (drag) {
        if (drag.tool === 'brush' || drag.tool === 'eraser') {
          stroke(world,drag.last,p,this.size,drag.material,drag.replace || e.shiftKey)
          this.redraw()
        }
        drag.last = p
      }
      this.cursor()
    }
    canvas.onpointerup = e => {
      const drag = this.drag
      if (drag?.id !== e.pointerId) return
      const p = this.position(e)
      const shape = drag.tool === 'line' || drag.tool === 'box'
      if (shape) this.record()
      stroke(world,shape ? drag.start : drag.last,p,this.size,drag.material,drag.replace || e.shiftKey,drag.tool==='box')
      this.cancel(e.pointerType === 'touch')
      this.redraw()
    }
    canvas.onpointerleave = () => { if (!this.drag) this.cancel(true) }
    canvas.onpointercancel = () => this.cancel(true)
    canvas.oncontextmenu = e => e.preventDefault()
    window.addEventListener('blur', () => this.cancel(true))
  }

  private position(e: PointerEvent) {
    const rect = this.canvas.getBoundingClientRect()
    return {
      x: Math.max(0, Math.min(this.world.width-1,Math.floor((e.clientX-rect.left)/rect.width*this.world.width))),
      y: Math.max(0, Math.min(this.world.height-1,Math.floor((e.clientY-rect.top)/rect.height*this.world.height))),
    }
  }

  cancel(clear = false) {
    if (this.drag && this.canvas.hasPointerCapture(this.drag.id)) this.canvas.releasePointerCapture(this.drag.id)
    this.drag = undefined
    if (clear) this.hover = undefined
    this.cursor()
  }

  // Holding a brush continues to pour moving materials on each simulation tick.
  emit() {
    const d = this.drag
    if (d && (d.tool === 'brush' || d.tool === 'eraser')) dab(this.world,d.last,this.size,d.material,d.replace)
  }

  cursor() {
    const ctx = this.overlay, {width,height} = ctx.canvas
    ctx.clearRect(0,0,width,height)
    if (!this.hover) return
    const sx = width/this.world.width, sy = height/this.world.height
    const d = this.drag
    const tool = d?.tool || this.tool
    const radius = tool === 'pick' || tool === 'fill' ? 1 : this.size
    const x = (this.hover.x + (radius%2 ? .5 : 1))*sx
    const y = (this.hover.y + (radius%2 ? .5 : 1))*sy
    ctx.beginPath()
    if (d && (tool === 'line' || tool === 'box')) {
      const x0 = (d.start.x + (radius%2 ? .5 : 1))*sx, y0 = (d.start.y + (radius%2 ? .5 : 1))*sy
      if (tool === 'box') ctx.rect(x0,y0,x-x0,y-y0)
      else { ctx.moveTo(x0,y0); ctx.lineTo(x,y) }
      ctx.lineWidth = Math.max(1,sx*radius)
      ctx.lineJoin = ctx.lineCap = 'round'
      ctx.strokeStyle = '#ded4ff99'
      ctx.stroke()
      ctx.beginPath()
    }
    ctx.ellipse(x,y,Math.max(3*devicePixelRatio,radius*sx/2),Math.max(3*devicePixelRatio,radius*sy/2),0,0,2*Math.PI)
    ctx.lineWidth = 2.8*devicePixelRatio
    ctx.strokeStyle = '#0007'
    ctx.stroke()
    ctx.lineWidth = 1.2*devicePixelRatio
    ctx.strokeStyle = tool === 'eraser' ? '#ffaaaa' : '#fff'
    ctx.stroke()
    ctx.fillStyle = '#fff'
    ctx.fillRect(x-1,y-1,2,2)
  }
}
