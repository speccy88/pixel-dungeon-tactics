import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {chromium,webkit} from 'playwright'

export const prefix='io.github.speccy88.tactics.v1.'
export const openBrowser=(engine='chromium')=>({chromium,webkit})[engine].launch({
  args:engine==='chromium'?['--enable-unsafe-swiftshader']:[]
})
export async function mobile(browser,width=430,height=932,dpr=2,options={}) {
  const ctx=await browser.newContext({
    viewport:{width,height},isMobile:true,hasTouch:true,deviceScaleFactor:dpr,locale:'en-US',...options
  })
  ctx.setDefaultTimeout(10000)
  const errors=[]
  ctx.on('page',p=>{
    p.on('pageerror',err=>errors.push(String(err.stack || err)))
    p.on('response',r=>{if(r.status()>=400)errors.push([r.url(),r.status()])})
    p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,200))})
  })
  const page=await ctx.newPage()
  return {page,ctx,errors}
}
export async function enter(p,url) {
  if(url) await p.goto(url)
  else await p.reload()
  await p.waitForSelector('#expedition')
  await p.evaluate(()=>document.fonts.ready)
}
export async function tick(p) {
  await p.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(()=>done()))))
}
export async function layout(p) {
  await tick(p)
  const bad=await p.evaluate(()=>{
    const failures=[],w=window.innerWidth,h=visualViewport.height
    if(document.documentElement.scrollHeight>innerHeight+1 || document.documentElement.scrollWidth>w+1) failures.push('page scroll')
    const dialog=document.getElementById('dialog')
    if(dialog.open && !document.getElementById('close').getBoundingClientRect().height) failures.push('no exit')
    for(const el of (dialog.open?dialog:document).querySelectorAll('button')) {
      const r=el.getBoundingClientRect()
      if(!r.width || !r.height)continue
      if(r.width<43.95 || r.height<43.95 || r.left<-.5 || r.right>w+.5 ||
         (!el.closest('#content') && (r.bottom>h+1 || r.top<-.5))){
        failures.push([el.id || el.dataset.act,r.x,r.y,r.width,r.height,w,h])
      }
    }
    if(dialog.open && document.getElementById('content').scrollWidth>document.getElementById('content').clientWidth+1)
      failures.push('dialog overflows horizontally')
    const board=document.getElementById('touch').getBoundingClientRect()
    if(board.width && board.height<122) failures.push('board is too short')
    return failures
  })
  assert.deepEqual(bad,[])
}
export async function rotate(p) {
  const {width,height}=p.viewportSize()
  await p.setViewportSize({width:height,height:width})
  await layout(p)
}
const selector=id=>id[0]===':'?'[data-act="'+id.slice(1)+'"]':'#'+id
export function tap(p,id){return p.locator(selector(id)).tap()}
export async function start(p,hero=0,mode='expedition',seed=42){
  await tap(p,'settings')
  await p.fill('#seed',String(seed))
  await tap(p,'close')
  await tap(p,mode)
  await layout(p)
  await tap(p,':hero'+hero)
  await tap(p,':begin')
  await layout(p)
  const r=await state(p,mode)
  assert.equal(r.hero,hero)
  assert.equal(r.seed,seed)
  assert.equal(r.classic,mode==='classic')
  assert.equal(r.turn,0)
  return r
}
export async function state(p,mode='expedition'){
  const raw=await p.evaluate(key=>localStorage.getItem(key),prefix+mode)
  return raw?JSON.parse(JSON.parse(JSON.parse(raw).body).data):null
}
// Only observe the on-screen camera and the public save. No test hooks in the game.
export async function point(p,cell){
  return p.evaluate(z=>{
    const surface=document.getElementById('touch'),canvas=document.getElementById('canvas')
    const [left,top,u]=surface.dataset.camera.split(',').map(Number)
    const r=surface.getBoundingClientRect()
    const x=r.left+(left+(z%29+.5)*u)*r.width/canvas.width
    const y=r.top+(top+(Math.floor(z/29)+.5)*u)*r.height/canvas.height
    const cx=r.left+r.width/2,cy=r.top+r.height/2
    const inside=x>r.left+4 && x<r.right-4 && y>r.top+4 && y<r.bottom-4 && document.elementFromPoint(x,y)===surface
    const find=document.getElementById('find')
    return {x,y,cx,cy,w:r.width,h:r.height,tile:u*r.width/canvas.width,inside,
      marked:!find.hidden && z===Number(find.dataset.cell)}
  },cell)
}
export async function cell(p,z,offset=0) {
  for(let i=0;i<9;i++){
    const {x,y,cx,cy,w,h,tile,inside,marked}=await point(p,z)
    if(inside) {
      await p.touchscreen.tap(x+offset*tile,y-offset*tile)
      return i
    }
    if(marked){await tap(p,'find');continue}
    // Drag using the shared pointer handler if the selected cell is outside a short viewport.
    const scale=Math.min(1,w*.42/Math.abs(cx-x),h*.42/Math.abs(cy-y))
    const dx=(cx-x)*scale,dy=(cy-y)*scale
    await p.mouse.move(cx,cy)
    await p.mouse.down()
    await p.mouse.move(cx+dx,cy+dy,{steps:3})
    await p.mouse.up()
  }
  throw Error('Unable to bring cell '+z+' into view')
}
export async function freeActions(p,mode='expedition') {
  const before=await state(p,mode)
  const t=before.p+1
  await tap(p,'skill')
  await cell(p,t)
  await layout(p)
  assert.equal(await p.isEnabled('#confirm'),true)
  assert.match(await p.innerText('#message'),/Range .*focus.*turn/)
  assert.match(await p.innerText('#prediction'),/damage/)
  if(before.hero===0)assert.match(await p.innerText('#prediction'),/13 damage.*push 2.*spikes/)
  await tap(p,'cancel')
  await tap(p,'look');await cell(p,t)
  assert.equal(await p.innerText('#dialog-title'),'Lime drop')
  await tap(p,'close')
  for(const id of ['map','hero','pack']){
    await tap(p,id)
    await layout(p)
    await tap(p,'close')
  }
  await tap(p,'pack');await tap(p,':bomb')
  await cell(p,t);await tap(p,'cancel')
  assert.deepEqual(await state(p,mode),before)
}
async function closeDecision(p,title,mode) {
  const before=await state(p,mode)
  await tap(p,'close')
  await layout(p)
  assert.equal(await p.isVisible('#actions'),false)
  assert.equal(await p.isVisible('#conditions .threat'),false)
  assert.equal(await p.isVisible('#review'),true)
  assert.equal(await p.isVisible('#toTitle'),true)
  await tap(p,'review')
  assert.equal(await p.innerText('#dialog-title'),title)
  assert.deepEqual(await state(p,mode),before)
}
export async function defeat(p,mode='expedition'){
  for(let i=0;i<40 && !(await p.isVisible('#dialog'));i++) await tap(p,'wait')
  assert.equal((await state(p,mode)).state,3)
  assert.equal(await p.innerText('#dialog-title'),'Defeat')
  await layout(p)
  await closeDecision(p,'Defeat',mode)
  await tap(p,':retry')
  const fresh=await state(p,mode)
  assert.equal(fresh.turn,0)
  assert.equal(fresh.hp,fresh.max)
  return fresh
}
export async function replay(p,mode,hero,hook=async()=>{},route=mode) {
  const stem='core/build/replay/'+route+'/route-'+hero
  const lines=(await readFile(stem+'.txt','utf8')).trim().split(/\r?\n/)
  const checkpoints=(await readFile(stem+'.jsonl','utf8')).trim().split(/\r?\n/)
  let r=await state(p,mode), pans=0, casts=0, upgrades=0, resumed=0
  const begin=Date.now()
  assert.equal(r.turn,0)
  for(const [i,line] of lines.entries()) {
    const [op,n]=line.split(' '), v=+n
    const prev=r
    try {
      switch(op){
        case 'cast':case 'bomb':
          if(op==='cast')await tap(p,'skill')
          else {await tap(p,'pack');await tap(p,':bomb')}
          await tick(p)
          pans+=await cell(p,v)
          assert.equal(await p.isEnabled('#confirm'),true,await p.innerText('#prediction'))
          await tap(p,'confirm');casts++;break
        case 'attack':case 'walk':pans+=await cell(p,v);break
        case 'risk':pans+=await cell(p,v);await tap(p,':yes');break
        case 'wait':case 'descend':await tap(p,op);break
        case 'upgrade':
          assert.equal(await p.locator('[data-act^=pick]').count(),3)
          await closeDecision(p,'Choose an upgrade',mode)
          await layout(p);await tap(p,':pick'+v)
          upgrades++;break
        case 'eat':case 'heal':await tap(p,'pack');await tap(p,':'+op);break
        default:throw Error('unknown replay command '+line)
      }
      r=await state(p,mode)
      const advanced=!['descend','upgrade'].includes(op)
      assert.equal(r.turn,prev.turn+Number(advanced))
      if(op==='walk')assert.equal(r.p,v)
      if(op==='upgrade') assert.ok(r.talents&(1<<v))
      if(op==='cast')assert.equal(r.skills,prev.skills+1)
      if(op==='bomb')assert.equal(r.bombs,prev.bombs-1)
      if(op==='attack' || op==='cast' || op==='bomb') {
        const foe=prev.enemies.find(e=>e.p===v)
        if(foe && op==='attack')assert.ok(r.kills>prev.kills || !r.enemies.some(e=>e.p===v && e.hp===foe.hp))
      }
      if(r.depth!==prev.depth)await layout(p)
      if(r.depth===3 && r.cooldown>0 && !resumed) {
        resumed=r.turn
        await enter(p)
        await tap(p,'continue')
        await layout(p)
        assert.deepEqual(await state(p,mode),r)
      }
      const expected=JSON.parse(checkpoints[i])
      for(const field of Object.keys(expected)) {
        if(field==='seen' || field==='tiles') {
          const diff=[]
          for(let j=0;j<expected[field].length;j++)if(r[field][j]!==expected[field][j])diff.push(j)
          assert.deepEqual(diff,[],field+' is different on JVM and TeaVM at '+diff.slice(0,12))
        } else assert.deepEqual(r[field],expected[field])
      }
      // A terminated renderer needs a new page in the same storage context.
      const next=await hook(r,prev,op,i)
      if(next?.resumeOn) p=next.resumeOn
    } catch (err) {
      console.error({index:i,line,source:prev.p,turn:prev.turn,hp:prev.hp,depth:prev.depth,
        panel:await p.locator('body').innerText().catch(()=>''),camera:await point(p,v).catch(()=>null)})
      throw err
    }
  }
  assert.ok(resumed>0)
  assert.equal(upgrades,mode==='classic'?0:4)
  assert.equal(r.state,2)
  assert.equal(await p.innerText('#dialog-title'),'Victory')
  await layout(p)
  await closeDecision(p,'Victory',mode)
  const ms=Date.now()-begin
  const summary={mode,hero,turns:r.turn,kills:r.kills,casts,upgrades,resumed,pans,ms}
  await tap(p,':retry')
  assert.equal((await state(p,mode)).turn,0)
  return summary
}
