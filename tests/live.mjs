import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {openBrowser,mobile,enter,layout,rotate,tap,state,cell,tick} from './browser.mjs'

const url=process.env.TARGET || 'https://speccy88.github.io/pixel-dungeon-tactics/'
const expected=process.env.EXPECT_SHA || execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const dir=process.env.EVIDENCE || 'build/live'
await mkdir(dir,{recursive:true})
const profiles=[
  ['webkit','phone',440,956,3,0],['webkit','tablet',744,1133,2,1],
  ['chromium','compact',375,667,2,2],['chromium','large',430,932,3,0]
]
for(const [engine,device,w,h,dpr,hero] of profiles) {
  const browser=await openBrowser(engine)
  const {ctx,page:p,errors}=await mobile(browser,w,h,dpr)
  const failed=[]
  p.on('requestfailed',req=>failed.push([req.url(),req.failure()]))
  p.setDefaultTimeout(25000)
  const picture=async name=>{
    await tick(p)
    await p.waitForTimeout(310)
    await p.screenshot({path:dir+'/'+device+(name?'-'+name:'')+'.png',scale:'css'})
  }
  try {
    await enter(p,url)
    assert.equal(await p.locator('meta[name=revision]').getAttribute('content'),expected)
    await layout(p)
    await picture('title')
    await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated')
    const inventory=await p.evaluate(async()=>{
      const worker=await navigator.serviceWorker.ready
      const prefix='io.github.speccy88.tactics:'+location.pathname+':'
      const keys=(await caches.keys()).filter(k=>k.startsWith(prefix))
      const cache=await caches.open(keys[0])
      const paths=(await cache.keys()).map(r=>r.url)
      const script=await (await fetch('./sw.js',{cache:'reload'})).text()
      const manifest=JSON.parse(script.match(/const files = (\{.*\})/)[1])
      const bad=[]
      let bytes=0
      for(const [file,digest] of Object.entries(manifest)) {
        const response=await cache.match(new URL(file,location.href).href)
        if(!response?.ok) {bad.push(file);continue}
        const bytesHere=await response.arrayBuffer()
        bytes+=bytesHere.byteLength
        const got=await crypto.subtle.digest('SHA-256',bytesHere)
        if(Array.from(new Uint8Array(got),n=>n.toString(16).padStart(2,'0')).join('')!==digest)bad.push(file)
      }
      return {scope:worker.scope,keys,bytes,count:paths.length,bad,total:Object.keys(manifest).length,
        thirdParty:paths.filter(u=>!u.startsWith(worker.scope))}
    })
    assert.equal(inventory.scope,url)
    assert.equal(inventory.keys.length,1)
    assert.equal(inventory.count,inventory.total)
    assert.deepEqual(inventory.bad,[])
    assert.deepEqual(inventory.thirdParty,[])
    await tap(p,'settings')
    assert.match(await p.innerText('#offline'),/Ready for offline/)
    await p.fill('#seed','42')
    await tap(p,':credits')
    const link=await p.locator('#content a').first().getAttribute('href')
    assert.equal(link,'https://github.com/speccy88/pixel-dungeon-tactics/tree/'+expected)
    await tap(p,'close');await tap(p,'close')
    await tap(p,'expedition')
    await tap(p,':hero'+hero);await picture('selection')
    await tap(p,':begin');await layout(p)
    const fresh=await state(p)
    assert.equal(fresh.seed,42)
    assert.equal(fresh.turn,0)
    assert.equal(fresh.hero,hero)
    await picture('')
    await tap(p,'skill');await cell(p,fresh.p+1)
    await picture('target')
    await tap(p,'cancel')
    assert.deepEqual(await state(p),fresh)
    await tap(p,'skill');await cell(p,fresh.p+1);await tap(p,'confirm')
    const hit=await state(p)
    assert.equal(hit.turn,1)
    assert.equal(hit.cooldown,3)
    assert.equal(hit.facing,2)
    await enter(p)
    await picture('continue')
    await tap(p,'continue')
    assert.deepEqual(await state(p),hit)
    if(hero===2)await cell(p,fresh.p+1)
    await cell(p,fresh.p+1)
    const moved=await state(p)
    assert.equal(moved.kills,1)
    assert.equal(moved.p,fresh.p+1)
    assert.equal(moved.facing,2)
    await tap(p,'pack');await layout(p);await tap(p,'close')
    await rotate(p)
    await picture('landscape')
    await ctx.setOffline(true)
    await enter(p);await tap(p,'continue')
    assert.deepEqual(await state(p),moved)
    await cell(p,fresh.p)
    const offline=await state(p)
    assert.equal(offline.turn,moved.turn+1)
    assert.equal(offline.facing,6)
    await picture('offline-west')
    await ctx.setOffline(false)
    assert.deepEqual(errors,[])
    assert.deepEqual(failed,[])
    console.log(JSON.stringify({device,engine,version:browser.version(),url,expected,link,
      ...inventory,hp:moved.hp,kills:moved.kills,turnBeforeOffline:moved.turn,errors,failed}))
  } catch(e) {
    console.error(device,errors,failed)
    await picture('failed').catch(()=>{})
    throw e
  } finally {await ctx.close();await browser.close()}
}
