// Recorded from the public touch UI, using only tiles visible to the player.
import assert from 'node:assert/strict'
import {readFile,mkdir} from 'node:fs/promises'
import {openBrowser,mobile,enter,tap,state,start,cell,tick,layout} from './browser.mjs'
import {serve} from '../tools/serve.mjs'

const engine=process.argv[2] || 'webkit'
const shots=process.env.EVIDENCE
const [header,...steps]=(await readFile(new URL('./vanguard.csv',import.meta.url),'utf8')).trim().split(/\r?\n/)
const fields=header.split(',').slice(1)
const host=process.env.TARGET ? {url:process.env.TARGET} : await serve()
const browser=await openBrowser(engine)
const {page:p,errors}=await mobile(browser,440,956,3)
const pictures=new Set([7,57,79,80,110,111,112,170,171,224,225,262,264,330,331,336,337,360,368,369,373,374,378,379,380,381,382])

// Exercise export at the stairs and again during an enemy windup. The exported
// files can be loaded via Manage saves in a different browser for practice.
async function exportTurn(r) {
  await tap(p,'menu');await tap(p,':settings');await tap(p,':saves')
  const download=p.waitForEvent('download')
  await tap(p,':exportexpedition')
  const path=shots+'/'+engine+'-boss-'+r.turn+'.json'
  await (await download).saveAs(path)
  const file=JSON.parse(await readFile(path,'utf8'))
  assert.deepEqual(JSON.parse(JSON.parse(file.body).data),r)
  for(let i=0;i<3;i++)await tap(p,'close')
  assert.deepEqual(await state(p),r)
}

async function pinch() {
  const send=(event,id,x)=>p.dispatchEvent('#touch',event,{
    pointerId:id,pointerType:'touch',button:0,buttons:1,clientX:x,clientY:397
  })
  await send('pointerdown',80,94); await send('pointerdown',81,294)
  await send('pointermove',80,121); await send('pointermove',81,267)
  await send('pointerup',81,267); await send('pointerup',80,121)
}
async function action(input,r) {
  if (input==='start') return start(p,0,'expedition',17017)
  if (input==='zoom73') return pinch()
  if (input==='reload') return enter(p)
  if (input[0]==='@' || /^[NSWE]{1,2}$/.test(input)) {
    const [x,y]=input[0]==='@' ? input.slice(1).split(':').map(Number) :
      [Number(input.includes('E'))-Number(input.includes('W')),Number(input.includes('S'))-Number(input.includes('N'))]
    return cell(p,r.p+x+29*y)
  }
  await tap(p,input)
}
try {
  if (shots) await mkdir(shots,{recursive:true})
  await enter(p,host.url)
  let r,won
  for (const [index,row] of steps.entries()) {
    const [sequence,...values]=row.split(',')
    const step=index+1
    const previous=r
    try {
      for (const input of sequence.split(' ')) {
        await action(input,r)
        if (sequence.includes(' ')) await tick(p)
      }
      r=await state(p)
      // A travel tap may play multiple steps, stopping early on a threat.
      for (let i=0;r.turn<Number(values[0]) && i<24;i++) {
        await p.waitForTimeout(85)
        r=await state(p)
      }
      assert.deepEqual(fields.map(k=>r[k]??(k==='facing'?3:null)),values.map(Number),row)
      if (sequence.includes('reload')) assert.deepEqual(r,previous)
      // This archer's ray passes a corner. The guard column must reflect its hit.
      if (step===212) assert.match(await p.innerText('#conditions'),/7 incoming/)
      if (step===373 || step===374) assert.match(await p.innerText('#conditions'),/9 incoming/)
      if (step===368) assert.match(await p.innerText('#prediction'),/11 damage · stagger · \+8 guard/)
      if (step===380) {
        assert.equal(await p.innerText('#dialog-title'),'Victory')
        won=r
      }
      if (step===381) {
        assert.equal(await p.isVisible('#conditions .threat'),false)
        assert.match(await p.innerText('#message'),/Victory/)
        assert.equal(await p.isVisible('#review'),true)
        await layout(p)
      }
      if (pictures.has(step) && shots) {
        await p.waitForTimeout(310)
        await p.screenshot({path:shots+'/'+engine+'-'+step+'.png',scale:'css'})
      }
      if (shots && (step===360 || step===373)) await exportTurn(r)
    } catch(err) {
      console.error({step,row,previous:previous?.turn,turn:r?.turn,message:await p.innerText('#message')})
      throw err
    }
  }
  assert.ok(won && won.turn===479 && r.turn===0)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({engine,revision:await p.getAttribute('meta[name=revision]','content'),
    steps:steps.length,seed:won.seed,turns:won.turn,hp:won.hp,kills:won.kills,casts:won.skills,
    chests:won.treasures,restart:r.turn}))
} finally {
  await browser.close()
  host.server?.close()
}
