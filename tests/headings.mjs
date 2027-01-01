import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser,mobile,enter,start,point,cell,tap,tick,state} from './browser.mjs'
import {serve} from '../tools/serve.mjs'

const host=process.env.TARGET?{url:process.env.TARGET}:await serve()
const dir=process.env.EVIDENCE || 'build/headings'
await mkdir(dir,{recursive:true})
const engine=process.argv[2] || 'webkit'
const browser=await openBrowser(engine)
const names=['n','ne','e','se','s','sw','w','nw']
try {
  for(const hero of [0,1,2]) {
    const {ctx,page:p,errors}=await mobile(browser,440,956,3,{reducedMotion:'reduce'})
    await enter(p,host.url)
    const revision=await p.getAttribute('meta[name=revision]','content')
    const r=await start(p,hero)
    const {x,y,tile}=await point(p,r.p)
    const clip={x:Math.floor(x-tile*.625),y:Math.floor(y-tile*.69),
      width:Math.ceil(tile*1.25),height:Math.ceil(tile*1.25)}
    await tap(p,'skill');await cell(p,r.p+1);await tap(p,'confirm')
    if(hero===2)await cell(p,r.p+1)
    const bat=(await state(p)).enemies.find(e=>e.type===1 && e.p===r.p+1-(hero===2?2:3)*29)
    await tap(p,'pack');await tap(p,':bomb');await cell(p,bat.p);await tap(p,'confirm')
    assert.equal((await state(p)).kills,2)
    const frames=new Set()
    for(const [angle,step] of [-29,-28,1,30,29,28,-1,-30].entries()) {
      await cell(p,r.p-step)
      await cell(p,r.p)
      await tick(p)
      const after=await state(p)
      assert.equal(after.p,r.p)
      assert.equal(after.facing??3,angle)
      const path=dir+'/'+hero+'-'+names[angle]+'.png'
      frames.add((await p.screenshot({clip,path})).toString('base64'))
    }
    assert.equal(frames.size,8)
    await enter(p)
    await tap(p,'continue')
    assert.equal((await state(p)).facing,7)
    assert.deepEqual(errors,[])
    console.log(JSON.stringify({engine,revision,hero,frames:frames.size,errors}))
    await ctx.close()
  }
} finally {await browser.close();host.server?.close()}
