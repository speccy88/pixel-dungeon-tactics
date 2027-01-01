import {test,before,after} from 'node:test'
import assert from 'node:assert/strict'
import {readFile,writeFile,mkdtemp,cp,rm} from 'node:fs/promises'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {serve} from '../tools/serve.mjs'
import {SaveStore} from '../web/src/main/site/storage.js'
import {forecastText} from '../web/src/main/site/board.js'
import {prefix,openBrowser,mobile,enter,tick,layout,start,freeActions,defeat,
        tap,cell,point,state,rotate,replay} from './browser.mjs'

let browser, host
before(async()=>{
  browser=await openBrowser(process.env.ENGINE || 'chromium')
  host=await serve()
})
after(async()=>{
  host?.server.close()
  await browser?.close()
})
async function launch(t,width=430,height=932,dpr=2,url=host.url) {
  const {ctx,page,errors}=await mobile(browser,width,height,dpr)
  t.after(async()=>{await ctx.close();assert.deepEqual(errors,[])})
  await enter(page,url)
  await layout(page)
  return page
}
async function menu(p){
  await tap(p,'menu')
  await tap(p,':settings')
  await tap(p,':saves')
}
test('one physical tap and a browser compatibility click spend exactly one turn',async t=>{
  const p=await launch(t,375,667)
  const r=await start(p)
  await freeActions(p)
  await cell(p,r.p+1,.34)
  const after=await state(p)
  assert.equal(after.turn,1)
  assert.equal(after.enemies.find(e=>e.p===r.p+1).hp,3)
  await p.dispatchEvent('#touch','pointerup',{pointerId:1,pointerType:'touch'})
  await p.dispatchEvent('#touch','click',{detail:1})
  await tick(p)
  assert.deepEqual(await state(p),after)
  await cell(p,r.p+1,-.34)
  assert.equal((await state(p)).turn,2)
  assert.equal((await state(p)).kills,1)
  await rotate(p)
  await cell(p,r.p+1,.28)
  assert.equal((await state(p)).p,r.p+1)
  assert.equal((await state(p)).turn,3)
  await p.keyboard.press('ArrowLeft')
  assert.equal((await state(p)).p,r.p)
  await p.keyboard.press('q');await p.keyboard.press('Escape')
  assert.equal((await state(p)).turn,4)
})
test('a lethal first hit does not hide the second target’s burn or pin',()=>{
  const hits=[0,1].map(pos=>({pos,damage:8,burn:3,pin:2,trap:-1}))
  const plan={hits,trail:[],guard:3}
  const foe=pos=>({hp:pos===0?4:13})
  assert.equal(forecastText(plan,foe),'2 hits · 16 damage · pin 2 turns · burn up to 6 · +3 guard')
  hits.reverse()
  assert.match(forecastText(plan,foe),/burn up to 6/)
  hits[0].burn=0
  assert.doesNotMatch(forecastText(plan,foe),/burn/)
})
test('all eight headings render distinctly on the same tile and survive reload',async t=>{
  const p=await launch(t,390,844)
  await p.emulateMedia({reducedMotion:'reduce'})
  await enter(p)
  const r=await start(p)
  const {x,y,tile}=await point(p,r.p)
  const clip={x:Math.floor(x-tile*.55),y:Math.floor(y-tile*.7),
    width:Math.ceil(tile*1.1),height:Math.ceil(tile*1.25)}
  const sprite=async()=>{
    await tick(p)
    return (await p.screenshot({clip})).toString('base64')
  }
  const original=await sprite()
  await tap(p,'skill');await cell(p,r.p+1);await tap(p,'cancel')
  assert.deepEqual(await state(p),r)
  assert.equal(await sprite(),original)
  await tap(p,'skill');await cell(p,r.p+1);await tap(p,'confirm')
  assert.equal((await state(p)).facing,2)
  await tap(p,'pack');await tap(p,':bomb');await cell(p,r.p-3*29+1);await tap(p,'confirm')
  assert.equal((await state(p)).facing,0)
  assert.equal((await state(p)).kills,2)
  const frames=new Set()
  for(const [angle,step] of [-29,-28,1,30,29,28,-1,-30].entries()){
    await cell(p,r.p-step)
    await cell(p,r.p)
    const after=await state(p)
    assert.equal(after.p,r.p)
    assert.equal(after.facing??3,angle)
    frames.add(await sprite())
  }
  assert.equal(frames.size,8)
  const nw=await sprite()
  await enter(p)
  await tap(p,'continue')
  assert.equal((await state(p)).facing,7)
  assert.equal(await sprite(),nw)
})
test('cast prediction, cancel, commit and browser interruption preserve every field',async t=>{
  const p=await launch(t,744,1133)
  const r=await start(p)
  await tap(p,'skill');await cell(p,r.p+1)
  assert.match(await p.innerText('#message'),/Range 1.*2 focus.*3 turn/)
  assert.match(await p.innerText('#prediction'),/13 damage.*push 2.*spikes/)
  await tap(p,'cancel');assert.deepEqual(await state(p),r)
  await tap(p,'skill');await cell(p,r.p+1);await tap(p,'confirm')
  const saved=await state(p)
  assert.equal(saved.kills,1)
  assert.equal(saved.cooldown,3)
  assert.equal(saved.tiles[r.p+3],'.')
  assert.equal(saved.turn,1)
  await tap(p,'skill')
  assert.equal(await p.isEnabled('#confirm'),false)
  await p.close()
  const again=await p.context().newPage()
  await enter(again,host.url)
  await tap(again,'continue')
  assert.deepEqual(await state(again),saved)
  assert.equal(await again.innerText('#cooldown'),'3')
  await rotate(again)
  await cell(again,r.p+1)
  assert.equal((await state(again)).turn,2)
})
test('losing WebGL over a dialog freezes input, keeps an export and offers a reachable offline reload',async t=>{
  const p=await launch(t,440,956,3)
  await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated')
  const r=await start(p,2)
  await tap(p,'skill');await cell(p,r.p+1);await tap(p,'confirm')
  const saved=await state(p)
  assert.equal(saved.turn,1)
  assert.equal(saved.facing,2)
  assert.equal(saved.cooldown,3)
  await tap(p,'pack')
  await p.context().setOffline(true)
  await p.evaluate(()=>{
    const c=document.querySelector('#canvas')
    const gl=c.getContext('webgl2') || c.getContext('webgl')
    gl.getExtension('WEBGL_lose_context').loseContext()
  })
  const reload=p.locator('#startup .gold')
  await reload.waitFor()
  assert.equal(await p.isVisible('dialog'),false)
  assert.equal(await p.isVisible('#game'),false)
  await p.keyboard.press('Space')
  await p.evaluate(()=>window.dispatchEvent(new StorageEvent('storage',{key:'io.github.speccy88.tactics.v1.classic'})))
  assert.deepEqual(await state(p),saved)
  await layout(p)
  const promised=p.waitForEvent('download')
  await p.locator('#startup .frame').tap()
  const raw=await readFile(await (await promised).path(),'utf8')
  assert.deepEqual(JSON.parse(JSON.parse(JSON.parse(raw).body).data),saved)
  await rotate(p)
  await reload.tap()
  await tap(p,'continue')
  assert.deepEqual(await state(p),saved)
  await cell(p,r.p+1)
  assert.equal((await state(p)).turn,2)
})
test('long press, drag, pinch and cancellation are free',async t=>{
  const p=await launch(t)
  const r=await start(p)
  const {x,y}=await point(p,r.p+1)
  if(browser.browserType().name()==='chromium'){
    const cdp=await p.context().newCDPSession(p)
    const send=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
    const a={x,y,id:1}, b={x:x-110,y,id:2}
    await send('touchStart',a)
    await p.waitForSelector('dialog[open][data-screen=inspect]')
    await send('touchEnd')
    await tap(p,'close')
    const before=await point(p,r.p+1)
    await send('touchStart',a,b)
    await send('touchMove',{...a,x:x+36},{...b,x:x-146})
    await send('touchEnd')
    const after=await point(p,r.p+1)
    assert.ok(after.tile>before.tile)
    await send('touchStart',a)
    await send('touchCancel')
    await tap(p,'recenter')
  } else {
    await p.mouse.move(x,y);await p.mouse.down()
    await p.waitForSelector('dialog[open][data-screen=inspect]')
    await p.mouse.up();await tap(p,'close')
    // Playwright's mobile WebKit exposes only single-finger taps. Exercise
    // multi-pointer handling with DOM events, not a physical Safari claim.
    const before=await point(p,r.p+1)
    const emit=(type,id,dx)=>p.dispatchEvent('#touch',type,{pointerId:id,pointerType:'touch',
      button:0,buttons:1,clientX:x+dx,clientY:y})
    await emit('pointerdown',91,0)
    await emit('pointerdown',92,-110)
    await emit('pointermove',91,42)
    await emit('pointerup',91,42)
    await emit('pointercancel',92,-110)
    assert.ok((await point(p,r.p+1)).tile>before.tile)
    await tap(p,'recenter')
  }
  const pos=await point(p,r.p)
  await p.mouse.move(pos.x,pos.y);await p.mouse.down()
  await p.mouse.move(pos.x+68,pos.y+54,{steps:4});await p.mouse.up()
  assert.ok((await point(p,r.p)).x>pos.x+40)
  await tap(p,'recenter')
  assert.deepEqual(await state(p),r)
})
test('independent slots, import rejection, file round trip and recovery from a damaged primary',async t=>{
  const p=await launch(t)
  await p.evaluate(()=>localStorage.setItem('another-project','keep'))
  const r=await start(p,1,'classic')
  await cell(p,r.p+1)
  const classic=await state(p,'classic')
  assert.equal(classic.food,84)
  await tap(p,'menu');await tap(p,':home')
  const initial=await start(p)
  await cell(p,initial.p+1)
  const backup=await state(p)
  await cell(p,initial.p+1)
  const original=await state(p)
  assert.deepEqual(await state(p,'expedition.good'),backup)
  await menu(p)
  const promised=p.waitForEvent('download')
  await tap(p,':exportexpedition')
  const download=await promised
  const text=await readFile(await download.path(),'utf8')
  const send=file=>p.setInputFiles('#import',{name:'test.json',mimeType:'application/json',buffer:Buffer.from(file)})
  const invalid=new SaveStore(null,()=>null).wrap(JSON.stringify({...original,hp:999}),0)
  for(const wrong of ['{',text.slice(3),invalid,'0'.repeat(56001)]) {
    await send(wrong)
    await p.waitForFunction(()=>document.querySelector('#dialog-title').textContent==='Invalid save')
    assert.deepEqual(await state(p),original)
    await tap(p,'close')
  }
  await tap(p,'close');await tap(p,'close');await tap(p,':home')
  await p.evaluate(key=>localStorage.setItem(key,'bad data'),prefix+'expedition')
  await enter(p)
  await tap(p,'continue')
  assert.deepEqual(await state(p),backup)
  assert.match(await p.innerText('#report'),/Recovered/)
  await menu(p)
  await send(text);await tap(p,':ok')
  await tap(p,'continue')
  assert.deepEqual(await state(p),original)
  assert.deepEqual(await state(p,'classic'),classic)
  await tap(p,'menu');await tap(p,':home')
  await tap(p,'classic');await tap(p,':resume')
  assert.deepEqual(await state(p,'classic'),classic)
  assert.equal(await p.evaluate(()=>localStorage.getItem('another-project')),'keep')
})
test('a stale tab cannot silently overwrite an active run',async t=>{
  const a=await launch(t)
  const r=await start(a)
  const b=await a.context().newPage()
  await enter(b,host.url)
  await tap(b,'continue')
  await cell(b,r.p+1)
  const active=await state(b)
  await a.bringToFront()
  await tap(a,'wait')
  assert.deepEqual(await state(a),active)
  assert.match(await a.innerText('#report'),/Another tab/)
})
test('death, quick restart and complete Expedition via the released controls', {timeout:300000},async t=>{
  const p=await launch(t,430,932)
  await start(p)
  await defeat(p)
  t.diagnostic(JSON.stringify(await replay(p,'expedition',0)))
})

async function ready(p) {
  await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated')
}
test('scoped installation caches a complete playable game and retains saves offline',async t=>{
  const p=await launch(t)
  await ready(p)
  const origin=host.url
  const report=await p.evaluate(async()=>{
    const reg=await navigator.serviceWorker.ready
    const manifest=await (await fetch(document.querySelector('link[rel=manifest]').href)).json()
    const keys=await caches.keys()
    const app=keys.filter(k=>k.startsWith('io.github.speccy88.tactics:/pixel-dungeon-tactics/:'))
    const files=(await (await caches.open(app[0])).keys()).map(k=>k.url)
    return {scope:reg.scope,manifest,app,files}
  })
  assert.equal(report.scope,origin)
  assert.equal(report.app.length,1)
  assert.equal(report.manifest.display,'standalone')
  for(const field of ['start_url','scope','id'])assert.equal(new URL(report.manifest[field],origin).href,origin)
  assert.ok(report.files.every(f=>f.startsWith(origin)))
  const sw=await readFile('web/build/release/webapp/sw.js','utf8')
  const list=Object.keys(JSON.parse(sw.match(/const files = (\{.*\})/)[1]))
  assert.deepEqual(report.files.sort(),list.map(f=>origin+f).sort())
  assert.ok(report.files.every(f=>!/\.(ogg|mp3|wav|m4a|flac)/.test(f)))
  await p.context().setOffline(true)
  await enter(p)
  const r=await start(p,2)
  await cell(p,r.p+1)
  const stepped=await state(p)
  assert.equal(stepped.turn,1)
  await enter(p);await tap(p,'continue')
  assert.deepEqual(await state(p),stepped)
  await rotate(p)
  await tap(p,'skill');await cell(p,r.p+1);await tap(p,'confirm')
  assert.equal((await state(p)).kills,1)
  await p.context().setOffline(false)
})

test('a partial update fails closed and a complete one waits for the session to end',{timeout:40000},async t=>{
  const {execFileSync}=await import('node:child_process')
  const root=await mkdtemp(join(tmpdir(),'tactics-test-'))
  const dir=join(root,'web/build/release/webapp')
  const ephemeral=await serve(0,dir)
  t.after(async()=>{ephemeral.server.close();await rm(root,{recursive:true,force:true})})
  for(const path of ['web/build/compiler/webapp','web/src/main/site','licenses','LICENSE','NOTICE']){
    await cp(path,join(root,path),{recursive:true})
  }
  const assemble=char=>execFileSync(process.execPath,[join(process.cwd(),'tools/package.mjs'),char.repeat(40)],{cwd:root})
  assemble('1')
  const p=await launch(t,375,667,2,ephemeral.url)
  const ctx=p.context()
  await ready(p)
  const other='io.github.speccy88.tactics:/different-project/:canary'
  const first=await p.evaluate(async other=>{
    await caches.open(other)
    return (await caches.keys()).find(x=>x!==other)
  },other)
  const update=()=>p.evaluate(async()=>{
    const reg=await navigator.serviceWorker.ready
    return new Promise((done,fail)=>{
      reg.addEventListener('updatefound',()=>{
        const worker=reg.installing
        worker.addEventListener('statechange',()=>{
          if(['installed','redundant'].includes(worker.state))done(worker.state)
        })
      },{once:true})
      reg.update().catch(fail)
    })
  })
  const r=await start(p)
  await cell(p,r.p+1)
  const saved=await state(p)
  assemble('2')
  await writeFile(join(dir,'art/hero0.webp'),'Incomplete edge response')
  assert.equal(await update(),'redundant')
  assert.deepEqual((await p.evaluate(()=>caches.keys())).sort(),[first,other].sort())
  assemble('3')
  assert.equal(await update(),'installed')
  await p.waitForFunction(async()=>!!(await navigator.serviceWorker.ready).waiting)
  const version=page=>page.locator('meta[name=revision]').getAttribute('content')
  assert.equal(await version(p),'1'.repeat(40))
  const otherTab=await ctx.newPage()
  await enter(otherTab,ephemeral.url)
  assert.equal(await version(otherTab),'1'.repeat(40))
  await otherTab.close();await p.close()
  const again=await ctx.newPage()
  await enter(again,ephemeral.url)
  await ready(again)
  assert.equal(await version(again),'3'.repeat(40))
  await tap(again,'continue')
  assert.deepEqual(await state(again),saved)
  const keys=await again.evaluate(()=>caches.keys())
  assert.equal(keys.length,2)
  assert.ok(keys.includes(other) && !keys.includes(first))
})

test('a touch retargeted to an edge marker still selects the tile under the finger',async t=>{
  const p=await launch(t,667,375,3)
  const r=await start(p)
  assert.equal(await p.isVisible('#find'),true)
  const tile=await p.locator('#find span').evaluate(el=>{
    const css=getComputedStyle(el)
    return {p:Number(el.parentNode.dataset.cell),width:el.offsetWidth,height:el.offsetHeight,
      size:css.backgroundSize,offset:css.backgroundPosition.split(' ').map(v=>-parseFloat(v)/el.offsetWidth)}
  })
  const index=20+r.enemies.find(e=>e.p===tile.p).type
  assert.equal(tile.width,tile.height)
  assert.match(tile.size,/^800%( auto)?$/)
  assert.deepEqual(tile.offset,[index%8,Math.floor(index/8)])
  const {x,y}=await point(p,r.p+1)
  const opts={pointerId:95,pointerType:'touch',clientX:x,clientY:y,button:0,buttons:1}
  await p.dispatchEvent('#find','pointerdown',opts)
  await p.dispatchEvent('#stage','pointerup',{...opts,buttons:0})
  await p.dispatchEvent('#find','click',{detail:1})
  const hit=await state(p)
  assert.equal(hit.turn,1)
  assert.equal(hit.enemies.find(e=>e.p===r.p+1).hp,3)
  assert.equal(await p.isVisible('#recenter'),false)
})

test('simulated cutouts, toolbar changes and rotation preserve input and visible exits',async t=>{
  const p=await launch(t,440,956,3)
  // CSS overrides stand in for hardware insets. These do not emulate Safari UI.
  await p.addStyleTag({content:[
    ':root{--t:62px;--b:34px;--l:0px;--r:0px}',
    '@media (orientation:landscape){:root{--t:0px;--b:22px;--l:62px;--r:62px}}'
  ].join('\n')})
  async function inset(){
    await layout(p)
    const errors=await p.evaluate(()=>{
      const style=getComputedStyle(document.documentElement)
      const edge=id=>parseInt(style.getPropertyValue('--'+id))
      const root=document.querySelector('dialog').open?'dialog':'main'
      return [...document.querySelectorAll(root+' button')].filter(b=>{
        const r=b.getBoundingClientRect()
        return r.width>0 && !b.closest('#content') && (r.left<edge('l')-1 || r.top<edge('t')-1 ||
          r.bottom>visualViewport.height-edge('b')+1 || r.right>innerWidth-edge('r')+1)
      }).map(b=>b.id || b.dataset.act)
    })
    assert.deepEqual(errors,[])
  }
  await inset()
  await tap(p,'help');await inset();await tap(p,'close')
  const initial=await start(p,1)
  for(const [width,height] of [[440,788],[440,956],[956,440],[956,366],[440,784]]){
    await p.setViewportSize({width,height})
    await inset()
    await tap(p,'skill');await cell(p,initial.p+1);await inset();await tap(p,'cancel')
    await tap(p,'pack');await inset();await tap(p,'close')
    assert.deepEqual(await state(p),initial)
  }
  await cell(p,initial.p+1)
  assert.equal((await state(p)).turn,1)
})

test('desktop mouse, keyboard, zoom and reduced motion',async t=>{
  const {page:p,ctx,errors}=await mobile(browser,1280,800,1,{hasTouch:false,isMobile:false,reducedMotion:'reduce'})
  t.after(async()=>{await ctx.close();assert.deepEqual(errors,[])})
  await enter(p,host.url)
  await p.click('#settings');await p.fill('#seed','42');await p.click('#close')
  await p.click('#expedition');await p.click('[data-act=begin]')
  const r=await state(p)
  const before=await point(p,r.p+1)
  await p.mouse.move(before.x,before.y);await p.mouse.wheel(0,-225)
  await p.waitForSelector('#recenter')
  const after=await point(p,r.p+1)
  assert.ok(after.tile>before.tile)
  await p.mouse.click(after.x,after.y,{button:'right'})
  await p.click('#close')
  await p.keyboard.press('q');await p.keyboard.press('ArrowRight')
  await p.keyboard.press('Escape')
  assert.deepEqual(await state(p),r)
  await p.mouse.click(after.x,after.y)
  assert.equal((await state(p)).turn,1)
  await p.keyboard.press('d')
  assert.equal((await state(p)).kills,1)
  await p.keyboard.press('ArrowLeft')
  assert.equal((await state(p)).p,r.p-1)
  await p.keyboard.press('i');await p.keyboard.press('Escape')
  assert.equal((await state(p)).turn,3)
  await p.keyboard.press('m')
  assert.equal(await p.isVisible('#minimap'),true)
})

test('save failure warns the player and keeps the running game exportable',async t=>{
  const {page:p,ctx,errors}=await mobile(browser)
  t.after(async()=>{await ctx.close();assert.deepEqual(errors,[])})
  await p.addInitScript(()=>{
    const write=Storage.prototype.setItem
    Storage.prototype.setItem=function(k,v) {
      if(k.startsWith('io.github.speccy88.tactics.v1.'))throw new DOMException('Storage full','QuotaExceededError')
      return write.call(this,k,v)
    }
  })
  await enter(p,host.url)
  await tap(p,'expedition');await tap(p,':begin')
  assert.match(await p.innerText('#report'),/Storage unavailable/)
  await tap(p,'wait')
  await menu(p)
  const promise=p.waitForEvent('download')
  await tap(p,':exportexpedition')
  const file=await promise
  const text=await readFile(await file.path(),'utf8')
  const own=new SaveStore(null,data=>data).decode(text)
  assert.equal(own.state.turn,1)
  assert.equal(await state(p),null)
})

test('keyboard movement into an aimed shot requires consent and Cancel is free',async t=>{
  const p=await launch(t)
  const r=await start(p,0,'expedition',16)
  await cell(p,r.p+1);await p.keyboard.press('d')
  const before=await state(p)
  assert.equal(before.turn,2)
  await p.keyboard.press('ArrowLeft')
  assert.equal(await p.getAttribute('dialog','data-screen'),'hazard')
  await tap(p,'close')
  assert.deepEqual(await state(p),before)
  await p.keyboard.press('ArrowLeft');await tap(p,':yes')
  const after=await state(p)
  assert.equal(after.p,r.p-1)
  assert.equal(after.turn,3)
  assert.ok(after.hp<before.hp)
})

test('retargeting into fog clears a valid attack before a confirm can be sent',async t=>{
  const p=await launch(t)
  const r=await start(p)
  await tap(p,'skill')
  await cell(p,r.p+1)
  assert.equal(await p.isEnabled('#confirm'),true)
  const fog=r.p-3-29*3
  assert.equal(r.seen[fog],'0')
  await cell(p,fog)
  assert.equal(await p.isEnabled('#confirm'),false)
  assert.equal(await p.locator('#forecast b').count(),0)
  await p.keyboard.press('Enter')
  assert.deepEqual(await state(p),r)
  await tap(p,'cancel')
})
