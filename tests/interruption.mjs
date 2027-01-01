// Run only in a new isolated Playwright browser, from the checked-out game directory.
// This test interrupts its own game renderer on purpose. No existing browser is contacted.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {execFileSync} from 'node:child_process'
import {openBrowser,mobile,enter,tap,start,cell,state,tick,layout,replay,prefix} from './browser.mjs'
import {serve} from '../tools/serve.mjs'
const revision=process.env.EXPECT_SHA || execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const {url,server}=process.env.TARGET?{url:process.env.TARGET}:await serve()
const engine=process.argv[2] || 'webkit'
const folder=process.env.EVIDENCE || 'build/interruption'
await mkdir(folder,{recursive:true})
const browser=await openBrowser(engine)
const {page,ctx,errors}=await mobile(browser,440,956,3)
let current=page,interrupted=false
const classicData=p=>p.evaluate(prefix=>['classic','classic.good'].map(mode=>localStorage.getItem(prefix+mode)),prefix)
const screenshot=async name=>{
  await tick(current)
  await current.screenshot({path:folder+'/'+engine+'-'+name+'.png',scale:'css'})
}
ctx.setDefaultTimeout(20000)
try{
  await enter(page,url)
  assert.equal(await page.getAttribute('meta[name=revision]','content'),revision)
  await page.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated')
  const c=await start(page,0,'classic',80)
  await cell(page,c.p+1)
  await tap(page,'menu');await tap(page,':home')
  const classic=await classicData(page)
  assert.ok(classic.every(x=>x))
  assert.notEqual(classic[0],classic[1])
  await start(page,2,'expedition',42)
  const result=await replay(page,'expedition',2,async r=>{
    if(r.turn!==163||interrupted)return
    assert.equal(r.depth,3)
    assert.equal(r.talents,10)
    assert.equal(r.facing,7)
    assert.equal(r.cooldown,3)
    assert.ok(r.enemies.some(e=>e.aim!==-1 && e.burn))
    interrupted=true
    await ctx.setOffline(true)
    if(engine==='chromium'){
      const session=await ctx.newCDPSession(page)
      const crash=page.waitForEvent('crash')
      session.send('Page.crash').catch(()=>{})
      await crash
      current=await ctx.newPage()
      await page.close()
      await enter(current,url)
    }else{
      const simulated=await page.evaluate(()=>{
        const canvas=document.getElementById('canvas')
        const gl=canvas.getContext('webgl2')||canvas.getContext('webgl')
        const ext=gl?.getExtension('WEBGL_lose_context')
        if(!ext)return false
        ext.loseContext()
        return true
      })
      assert.ok(simulated)
      await page.waitForSelector('#startup .gold')
      await screenshot('interrupted')
      await page.locator('#startup .gold').tap()
      await page.waitForSelector('#continue')
    }
    await layout(current)
    assert.equal(await current.getAttribute('meta[name=revision]','content'),revision)
    await screenshot('interrupted-picker')
    await tap(current,'continue')
    await layout(current)
    assert.deepEqual(await state(current),r)
    assert.deepEqual(await classicData(current),classic)
    await screenshot('resumed')
    console.log(JSON.stringify({revision,engine,version:browser.version(),offline:true,
      interruption:engine==='webkit'?'WebGL context lost':'isolated renderer crash',
      restored:true,turn:r.turn,fields:Object.keys(r).length,depth:r.depth,hp:r.hp,talents:r.talents,face:r.facing,cd:r.cooldown,guard:r.guard,
      foes:r.enemies.filter(e=>e.aim!==-1||e.burn),errors}))
    return {resumeOn:current}
  })
  assert.ok(interrupted)
  assert.deepEqual(await classicData(current),classic)
  assert.equal(result.turns,376)
  assert.equal((await state(current)).turn,0)
  console.log(JSON.stringify({revision,engine,wonOffline:true,classicIntact:true,restarted:true,...result,errors}))
  assert.deepEqual(errors,[])
}finally{await ctx.close();await browser.close();server?.close()}
