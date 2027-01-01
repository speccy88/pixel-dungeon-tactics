import assert from 'node:assert/strict'
import {serve} from '../tools/serve.mjs'
import {openBrowser,mobile,state,cell,tap,tick} from './browser.mjs'

const engine=process.argv[2] || 'chromium'
const dpr=Number(process.env.DPR || 2)
const host=process.env.TARGET?{url:process.env.TARGET}:await serve()
const browser=await openBrowser(engine)
const width=430,height=932
const samples=[]
try {
  for(let i=1;i<=Number(process.env.TRIALS || 3);i++) {
    const {ctx,page:p,errors}=await mobile(browser,width,height,dpr)
    // Same repeated 115 ms touch probe as the two isolated reference builds.
    await p.addInitScript(()=>{
      performance.setResourceTimingBufferSize(3000)
      window.probe={taps:[]}
      window.addEventListener('touchstart',()=>probe.taps.push(performance.now()),true)
      new MutationObserver(()=>{
        if(!probe.start && document.querySelector('dialog[open][data-screen=select]'))probe.start=performance.now()
      }).observe(document,{attributes:true,subtree:true,attributeFilter:['open']})
    })
    await p.goto(host.url,{waitUntil:'domcontentloaded'})
    for(let j=0;j<160;j++){
      await p.touchscreen.tap(215,742)
      await p.waitForTimeout(115)
      if(await p.evaluate(()=>!!probe.start))break
    }
    const collected=await p.evaluate(()=>{
      const resources=['navigation','resource'].flatMap(k=>performance.getEntriesByType(k)).filter(a=>a.startTime<=probe.start)
      return {
        revision:document.querySelector('meta[name=revision]').content,
        ready:performance.getEntriesByName('title-ready')[0]?.startTime,
        accepted:probe.start,
        lastTap:probe.taps.filter(v=>v<=probe.start).at(-1),
        requests:resources.length,
        transfer:resources.reduce((n,x)=>n+x.transferSize,0),
        encoded:resources.reduce((n,x)=>n+x.encodedBodySize,0)
      }
    })
    assert.ok(collected.accepted>0)
    await tap(p,':begin')
    await tick(p)
    collected.entered=await p.evaluate(()=>performance.now())
    let r=await state(p)
    const start=r.p
    // Clear the two initial foes and move down the open aisle.
    await cell(p,start+1);await cell(p,start+1)
    await tap(p,'wait')
    r=await state(p)
    const bat=r.enemies.find(e=>e.type===1 && Math.abs(e.p%29-14)<=1 && Math.abs(Math.floor(e.p/29)-23)<=1)
    if(bat){await cell(p,bat.p);await cell(p,bat.p)}
    await p.evaluate(()=>{
      let t0
      probe.gaps=[]
      const frame=now=>{
        if(!t0)t0=now
        if(probe.prev)probe.gaps.push(now-probe.prev)
        probe.prev=now
        if(now-t0<996)requestAnimationFrame(frame)
        else probe.end=true
      }
      document.querySelector('#stage').addEventListener('pointerup',()=>requestAnimationFrame(frame),{once:true})
    })
    const before=await state(p)
    await cell(p,start+29*4)
    await p.waitForFunction(()=>probe.end)
    const after=await state(p)
    assert.ok(after.turn>before.turn)
    const frame=await p.evaluate(()=>{
      const gaps=probe.gaps.sort((a,b)=>a-b)
      const pct=n=>gaps[Math.max(0,Math.ceil(gaps.length*n)-1)]
      return {intervals:gaps.length,p50:pct(.50),p95:pct(.95),max:pct(1)}
    })
    await p.waitForFunction(()=>navigator.serviceWorker.controller?.state==='activated')
    const offline=await p.evaluate(async()=>{
      const keys=await caches.keys()
      const name=keys.find(k=>k.includes('io.github.speccy88.tactics:'))
      return {name,files:(await (await caches.open(name)).keys()).length}
    })
    assert.deepEqual(errors,[])
    const report={trial:i,engine,version:browser.version(),width,height,dpr,...collected,walk:after.turn-before.turn,...frame,...offline}
    samples.push(report)
    console.log(JSON.stringify(report))
    await ctx.close()
  }
  const stats={}
  for(const k of ['ready','accepted','entered','requests','transfer','encoded','p50','p95','max']) {
    const list=samples.map(r=>r[k]).sort((a,b)=>a-b)
    stats[k]=list[Math.floor(list.length/2)]
  }
  console.log(JSON.stringify({median:stats}))
} finally {await browser.close();host.server?.close()}
