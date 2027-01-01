// Probe the target at 25 interior points after inspection, zoom and a canceled gesture.
import {execFileSync} from 'node:child_process'
import assert from 'node:assert/strict'
import {openBrowser,mobile,enter,tap,start,state,tick,layout,point,rotate} from './browser.mjs'
import {serve} from '../tools/serve.mjs'
const sha=process.env.EXPECT_SHA || execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim()
const {url,server}=process.env.TARGET?{url:process.env.TARGET}:await serve()
try {
  for(const engine of ['webkit','chromium']){
    const browser=await openBrowser(engine)
    try {
      for(const [w,h,ratio] of [[375,667,2],[430,932,3],[744,1133,2],[440,956,3]]) {
        const {page:p,ctx,errors}=await mobile(browser,w,h,ratio)
        try {
          await enter(p,url)
          assert.equal(await p.getAttribute('meta[name=revision]','content'),sha)
          await layout(p)
          const fresh=await start(p)
          const target=fresh.p+1
          let total=0
          const cdp=engine==='chromium'?await ctx.newCDPSession(p):null
          const touch=(type,...touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
          const dispatch=(type,id,x,y)=>p.dispatchEvent('#touch',type,{pointerId:id,pointerType:'touch',button:0,buttons:1,clientX:x,clientY:y})
          for(let rotation=0;rotation<2;rotation++){
            if(rotation)await rotate(p)
            const {width,height}=p.viewportSize()
            const {x,y,tile}=await point(p,target)
            if(cdp)await touch('touchStart',{x,y,id:4})
            else await dispatch('pointerdown',4,x,y)
            await p.waitForSelector('dialog[open][data-screen=inspect]')
            if(cdp)await touch('touchEnd')
            else await dispatch('pointerup',4,x,y)
            assert.equal(await p.innerText('#dialog-title'),'Lime drop')
            await tap(p,'close')
            if(cdp) {
              await touch('touchStart',{x,y,id:4},{x:x-100,y,id:5})
              await touch('touchMove',{x:x+20,y,id:4},{x:x-120,y,id:5})
              await touch('touchEnd')
              await touch('touchStart',{x,y,id:4})
              await touch('touchCancel')
            }else{
              await dispatch('pointerdown',4,x,y)
              await dispatch('pointerdown',5,x-100,y)
              await dispatch('pointermove',4,x+40,y)
              await dispatch('pointerup',4,x+40,y)
              await dispatch('pointercancel',5,x-100,y)
            }
            await tick(p)
            assert.ok((await point(p,target)).tile>tile)
            await tap(p,'recenter')
            await tap(p,'skill')
            await tick(p)
            const pt=await point(p,target)
            let taps=0
            for(const dx of [-.43,-.22,0,.22,.43]) for(const dy of [-.43,-.22,0,.22,.43]){
              const other=await point(p,fresh.p-1)
              await p.touchscreen.tap(other.x,other.y)
              assert.ok(!await p.isEnabled('#confirm'))
              await p.touchscreen.tap(pt.x+dx*pt.tile,pt.y+dy*pt.tile)
              assert.match(await p.innerText('#prediction'),/13 damage.*push 2.*spikes/)
              assert.ok(await p.isEnabled('#confirm'))
              taps++
            }
            total+=taps
            await tap(p,'cancel')
            await layout(p)
            assert.deepEqual(await state(p),fresh)
            console.log(JSON.stringify({engine,version:browser.version(),width,height,ratio,taps,invalid:taps,initial:tile,zoom:pt.tile,turn:0,errors}))
          }
          const final=await point(p,target)
          await p.touchscreen.tap(final.x+final.tile*.42,final.y-final.tile*.42)
          await p.dispatchEvent('#touch','click',{detail:1})
          await tick(p)
          assert.equal((await state(p)).turn,1)
          assert.equal((await state(p)).enemies.find(e=>e.p===target).hp,3)
          assert.deepEqual(errors,[])
          console.log(JSON.stringify({engine,w,h,total,singleAttack:true,turn:1,revision:sha}))
        } finally {await ctx.close()}
      }
    }finally{await browser.close()}
  }
} finally {server?.close()}
