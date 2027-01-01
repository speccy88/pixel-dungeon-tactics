// Use the fifth-floor saves exported by vanguard.mjs in the other browser.
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'
import {openBrowser,mobile,enter,tap,state,start,cell,rotate,layout} from './browser.mjs'
import {serve} from '../tools/serve.mjs'

const engine=process.argv[2] || 'chromium'
const from=engine==='chromium'?'webkit':'chromium'
const folder=process.env.EVIDENCE || 'build/boss'
const host=process.env.TARGET ? {url:process.env.TARGET} : await serve()
const browser=await openBrowser(engine)
const [header,...route]=(await readFile(new URL('./vanguard.csv',import.meta.url),'utf8')).trim().split(/\r?\n/)
const fields=header.split(',').slice(1)
try {
  for(const turn of [462,474]) {
    const {ctx,page:p,errors}=await mobile(browser,744,1133,2)
    try {
      const path=folder+'/'+from+'-boss-'+turn+'.json'
      const data=JSON.parse(JSON.parse(await readFile(path,'utf8')).body).data
      const original=JSON.parse(data)
      assert.equal(original.turn,turn)
      assert.equal(original.depth,5)
      await enter(p,host.url)
      const revision=await p.getAttribute('meta[name=revision]','content')
      const classic=await start(p,1,'classic',13)
      await tap(p,'menu');await tap(p,':home')
      await tap(p,'settings');await tap(p,':saves')
      await p.setInputFiles('#import',path)
      await p.locator('[data-act=ok]').waitFor()
      await layout(p)
      assert.equal(await p.innerText('#dialog-title'),'Import Expedition?')
      await tap(p,':ok');await tap(p,'continue')
      assert.deepEqual(await state(p),original)
      await rotate(p)
      await enter(p)
      await tap(p,'continue')
      let r=await state(p)
      assert.deepEqual(r,original)
      if(turn===474) assert.match(await p.innerText('#conditions'),/9 incoming/)
      await p.screenshot({path:folder+'/'+engine+'-import-'+turn+'.png',scale:'css'})
      // Repeat the winning attacks on a tablet at its default zoom.
      const index=route.findIndex(row=>row.includes(','+turn+',5,'))
      assert.ok(index>0)
      for(const row of route.slice(index+1)) {
        const [sequence,...values]=row.split(',')
        if(sequence.startsWith('reload'))continue
        for(const input of sequence.split(' ')) {
          if(/^[NSWE]{1,2}$/.test(input)){
            const dx=Number(input.includes('E'))-Number(input.includes('W'))
            const dy=Number(input.includes('S'))-Number(input.includes('N'))
            await cell(p,r.p+dx+dy*29)
          } else await tap(p,input)
        }
        r=await state(p)
        assert.deepEqual(fields.map(k=>r[k]??(k==='facing'?3:null)),values.map(Number),row)
        if(r.state===2)break
      }
      assert.equal(r.turn,479)
      assert.equal(await p.innerText('#dialog-title'),'Victory')
      assert.deepEqual(await state(p,'classic'),classic)
      assert.deepEqual(errors,[])
      console.log(JSON.stringify({engine,from,revision,turn,hp:r.hp,winningTurn:r.turn,classicIntact:true,errors}))
    } finally {await ctx.close()}
  }
} finally {await browser.close();host.server?.close()}
