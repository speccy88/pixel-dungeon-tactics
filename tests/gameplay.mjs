import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser,mobile,enter,layout,rotate,start,freeActions,defeat,replay} from './browser.mjs'
import {serve} from '../tools/serve.mjs'

const [engine='chromium',size='430x932',kit='0',mode='expedition']=process.argv.slice(2)
const [width,height]=size.split('x').map(Number), hero=+kit
const host=process.env.TARGET?{url:process.env.TARGET}:await serve()
const browser=await openBrowser(engine)
const {ctx,page:p,errors}=await mobile(browser,width,height,Number(process.env.DPR || 2))
const folder=process.env.EVIDENCE
const shot=async name=>{
  if(!folder)return
  await mkdir(folder,{recursive:true})
  await p.waitForTimeout(360)
  await p.screenshot({path:folder+'/'+engine+'-'+size+'-'+name+'.png',scale:'css'})
}
try {
  console.log(engine,browser.version(),size,host.url,mode,hero)
  await enter(p,host.url)
  await layout(p);await shot('title')
  await start(p,hero,mode)
  await freeActions(p,mode)
  await shot('opening')
  await defeat(p,mode)
  await rotate(p);await freeActions(p,mode)
  if(!process.env.LANDSCAPE) await rotate(p)
  const result=await replay(p,mode,hero,async(r,prev,op)=>{
    if(r.state===1 && r.depth===1)await shot('upgrades')
    if(r.depth!==prev.depth) {
      await rotate(p)
      if(r.depth===2 || r.depth===5)await shot('floor'+r.depth)
    }
    if(r.state===2)await shot('victory')
  })
  assert.deepEqual(errors,[])
  console.log(JSON.stringify(result))
} catch(error) {
  await mkdir('build',{recursive:true})
  await p.screenshot({path:'build/failed-'+engine+'-'+size+'.png',scale:'css'}).catch(()=>{})
  console.error(errors)
  throw error
} finally {
  await ctx.close();await browser.close();host.server?.close()
}
