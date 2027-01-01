// The alternate seed-42 route deliberately takes Undertow instead of Long draw.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser,mobile,enter,tap,state,start,replay,layout} from './browser.mjs'
import {serve} from '../tools/serve.mjs'

const engine=process.argv[2] || 'webkit'
const host=process.env.TARGET ? {url:process.env.TARGET} : await serve()
const browser=await openBrowser(engine)
const {page:p,errors}=await mobile(browser,375,667)
const shots=process.env.EVIDENCE
async function capture(name) {
  if (!shots) return
  await mkdir(shots,{recursive:true})
  await p.screenshot({path:shots+'/'+engine+'-snare-'+name+'.png',scale:'css'})
}
try {
  await enter(p,host.url)
  await start(p)
  let pins=0,restored=false
  const result=await replay(p,'expedition',0,async(r,prev,op)=>{
    if (r.depth===3 && r.state===1) await capture('choice')
    if (op==='upgrade' && r.depth===4) {
      assert.equal(r.talents,1<<0 | 1<<3 | 1<<7)
      await enter(p)
      await tap(p,'continue')
      assert.deepEqual(await state(p),r)
      await tap(p,'hero')
      await layout(p)
      assert.equal(await p.locator('.line').filter({hasText:'Basic reach'}).locator('span').last().innerText(),'3 tiles')
      assert.match(await p.innerText('#dialog'),/Snare wire/)
      await capture('restored')
      await tap(p,'close')
      restored=true
    }
    if (op==='attack' && restored) {
      for (const e of prev.enemies) {
        const distance=Math.max(Math.abs(e.p%29-r.p%29),Math.abs(Math.floor(e.p/29)-Math.floor(r.p/29)))
        if (distance!==3 || !r.enemies.some(g=>g.p===e.p && g.type===e.type && g.hp<e.hp)) continue
        if (!pins++) await capture('pin')
      }
    }
  },'wire')
  assert.ok(restored && pins>0)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({engine,revision:await p.getAttribute('meta[name=revision]','content'),pins,...result}))
} finally {
  await browser.close()
  host.server?.close()
}
