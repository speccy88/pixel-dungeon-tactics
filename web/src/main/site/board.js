// The engine supplies the hit list in map order. A lethal first hit should
// never hide what will happen to the rest of a cluster.
export function forecastText({hits,trail,guard},foe) {
  const total=hits.reduce((n,h)=>n+h.damage,0)
  const live=hits.filter(h=>h.damage<foe(h.pos).hp)
  const burn=Math.max(0,...live.map(h=>h.burn))
  const pin=Math.max(0,...live.map(h=>h.pin))
  return [
    hits.length>1?hits.length+' hits':'',
    total+' damage',
    trail.length?'push '+trail.length+' to star':'',
    hits.some(h=>h.trap>=0)?'spikes':'',
    live.some(h=>h.stun)?'stagger':'',
    !trail.length && pin?'pin '+pin+' turns':'',
    burn?'burn up to '+burn*2:'',
    guard?'+'+guard+' guard':''
  ].filter(Boolean).join(' · ')
}

// One coordinate transform for drawing and picking. CSS client points pass through
// the current bounding rect, then the integer drawing-buffer camera.
export class Camera {
  constructor(surface, canvas, cols, rows, paint) {
    Object.assign(this,{surface,canvas,cols,rows,paint,zoom:1,x:0,y:0,motion:true})
    this.resize()
  }
  resize() {
    const {width,height} = this.surface.getBoundingClientRect()
    if (width < 2 || height < 2) return
    this.height=this.surface.clientHeight
    const scale = Math.min(3,devicePixelRatio || 1,Math.sqrt(4400000/(width*height)))
    const w = Math.round(width*scale), h = Math.round(height*scale)
    if (this.canvas.width !== w) this.canvas.width = w
    if (this.canvas.height !== h) this.canvas.height = h
    this.scale = w/width
    this.base = Math.max(44,Math.min(78,Math.max(width/9, height/16),height/7))
    this.update()
  }
  update() {
    const {width:w,height:h} = this.canvas
    this.x = Math.max(0,Math.min(this.cols,this.x))
    this.y = Math.max(0,Math.min(this.rows,this.y))
    this.tile = Math.round(this.base*this.scale*this.zoom)
    this.left = Math.round(w/2 - this.x*this.tile)
    this.top = Math.round(h/2 - this.y*this.tile)
    this.paint(this.left,this.top,this.tile,this.motion)
    this.surface.dataset.camera = [this.left,this.top,this.tile].join(',')
    this.onUpdate?.()
  }
  center(p,other=null) {
    this.x = p%this.cols+.5
    this.y = Math.floor(p/this.cols)+.5
    if(other!=null) {
      // Keep the hero near centre, but include the boss when the viewport allows.
      const adjust=(d,len)=>{
        const room=Math.max(0,len/(2*this.tile)-.96)
        return Math.sign(d)*Math.min(room,Math.max(0,Math.abs(d)-room))
      }
      this.x+=adjust(other%this.cols-p%this.cols,this.canvas.width)
      this.y+=adjust(Math.floor(other/this.cols)-Math.floor(p/this.cols),this.canvas.height)
    }
    this.update()
  }
  buffer(x,y) {
    const r=this.surface.getBoundingClientRect()
    return [(x-r.left)*this.canvas.width/r.width,(y-r.top)*this.canvas.height/r.height]
  }
  cell(x,y) {
    const [bx,by]=this.buffer(x,y)
    const i=Math.floor((bx-this.left)/this.tile), j=Math.floor((by-this.top)/this.tile)
    return i>=0 && i<this.cols && j>=0 && j<this.rows ? i+j*this.cols : -1
  }
  point(c) {
    return [(this.left+(c%this.cols+.5)*this.tile)/this.scale,
      (this.top+(Math.floor(c/this.cols)+.5)*this.tile)/this.scale]
  }
  pan(dx,dy) {
    this.x-=dx*this.scale/this.tile
    this.y-=dy*this.scale/this.tile
    this.update()
  }
  magnify(z,x,y) {
    const [bx,by]=this.buffer(x,y)
    const ax=(bx-this.left)/this.tile,ay=(by-this.top)/this.tile
    this.zoom=Math.min(2.25,Math.max(.6,z))
    const t=Math.round(this.base*this.scale*this.zoom)
    this.x=ax-(bx-this.canvas.width/2)/t
    this.y=ay-(by-this.canvas.height/2)/t
    this.update()
  }
}

export function gestures(surface, camera, events) {
  const points=new Map()
  let timer, consumed=false, origin, pinch, first
  const pair=()=>{
    const [a,b]=[...points.values()]
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(2,Math.hypot(b.x-a.x,b.y-a.y))}
  }
  const cancel=()=>{ clearTimeout(timer); points.clear(); consumed=true; pinch=null }
  surface.addEventListener('pointerdown',e=>{
    if (!events.owns(e) || (e.button!==0 && e.button!==2)) return
    e.preventDefault()
    if (points.has(e.pointerId)) return
    // An interrupted pointer may already have left WebKit's active pointer table.
    try { surface.setPointerCapture?.(e.pointerId) }
    catch(error) { if(error.name!=='NotFoundError') throw error }
    const pos={x:e.clientX,y:e.clientY}
    points.set(e.pointerId,pos)
    clearTimeout(timer)
    if (points.size===1) {
      consumed=events.interrupt()
      origin=pos
      first=e.pointerId
      const inspect=()=>{
        if (consumed || points.size!==1) return
        consumed=true
        events.inspect(camera.cell(origin.x,origin.y))
      }
      if(e.button===2) inspect()
      else timer=setTimeout(inspect,475)
    } else {
      consumed=true
      pinch=pair()
    }
  })
  surface.addEventListener('pointermove',e=>{
    const prev=points.get(e.pointerId)
    if (!prev) return
    const next={x:e.clientX,y:e.clientY}
    points.set(e.pointerId,next)
    if (points.size>1) {
      const p=pair()
      if (pinch) {
        camera.pan(p.x-pinch.x,p.y-pinch.y)
        camera.magnify(camera.zoom*p.d/pinch.d,p.x,p.y)
        events.pan()
      }
      pinch=p
    } else if (consumed || Math.hypot(next.x-origin.x,next.y-origin.y)>8) {
      clearTimeout(timer)
      consumed=true
      camera.pan(next.x-prev.x,next.y-prev.y)
      events.pan()
    }
  })
  surface.addEventListener('pointerup',e=>{
    if(!points.delete(e.pointerId)) return
    clearTimeout(timer)
    if (!consumed && e.pointerId===first && !points.size && Math.hypot(e.clientX-origin.x,e.clientY-origin.y)<=8) {
      consumed=true
      events.tap(camera.cell(e.clientX,e.clientY))
    }
    pinch=null
  })
  for (const type of ['pointercancel','lostpointercapture']) {
    surface.addEventListener(type,e=>{ if(points.has(e.pointerId)) cancel() })
  }
  surface.addEventListener('contextmenu',e=>e.preventDefault())
  surface.addEventListener('wheel',e=>{
    e.preventDefault(); e.stopPropagation(); events.interrupt()
    camera.magnify(camera.zoom*Math.exp(-e.deltaY*.0015),e.clientX,e.clientY)
    events.pan()
  },{passive:false})
  return cancel
}
