// The Ranger angles from a live playtest. Travel and attacks use the public controls.
import assert from 'node:assert/strict'
import {mkdir} from 'node:fs/promises'
import {openBrowser,mobile,enter,tap,start,state,cell,prefix,tick} from './browser.mjs'
import {serve} from '../tools/serve.mjs'

const engine=process.argv[2] || 'webkit'
const shots=process.env.EVIDENCE
const host=process.env.TARGET?{url:process.env.TARGET}:await serve()
const browser=await openBrowser(engine)
const {page:p,errors}=await mobile(browser,744,1133,2)
async function picture(n){
  if(!shots)return
  await mkdir(shots,{recursive:true})
  await tick(p)
  await p.screenshot({path:shots+'/'+engine+'-angle-'+n+'.png',scale:'css'})
}
async function aim(dx,dy) {
  const r=await state(p)
  await tap(p,'skill')
  await cell(p,r.p+dx+29*dy)
  assert.ok(await p.isEnabled('#confirm'),await p.innerText('#prediction'))
  assert.deepEqual(await state(p),r)
}
async function cast(dx,dy) {await aim(dx,dy);await tap(p,'confirm')}
async function select(dx,dy,turn) {
  const r=await state(p)
  await cell(p,r.p+dx+29*dy)
  await p.waitForFunction(([key,n])=>JSON.parse(JSON.parse(JSON.parse(localStorage[key]).body).data).turn>=n,
    [prefix+'expedition',turn],{timeout:3500})
  assert.equal((await state(p)).turn,turn)
}
try {
  await enter(p,host.url)
  const revision=await p.getAttribute('meta[name=revision]','content')
  await start(p,1,'expedition',7441133)
  await cast(1,0)
  for(const step of [[1,-3,2],[1,-2,3],[3,2,4],[2,2,6],[5,-2,10]]) await select(...step)
  await cast(1,1)
  for(const step of [[3,0,14],[-7,0,21],[-7,-1,26]]) await select(...step)
  await cast(-5,-2)
  for(const step of [[-5,-2,30],[-4,-1,34],[-1,-4,37],[-1,-7,38]]) await select(...step)
  await cast(1,-1)
  for(const step of [[-1,-6,45],[0,-3,48],[1,-4,49]]) await select(...step)
  assert.match(await p.innerText('#conditions'),/6 incoming/)
  await aim(-2,-6)
  assert.match(await p.innerText('#prediction'),/2 hits · 16 damage/)
  await picture(49)
  const before=await state(p)
  await tap(p,'confirm')
  assert.equal((await state(p)).hp,before.hp-6)
  for(const step of [[0,-1,51],[-2,-5,52],[0,-3,53],[0,-2,55],[3,1,58],[0,-1,59],[5,0,61],[-1,0,62]])await select(...step)
  const ready=await state(p)
  assert.equal(ready.p,9+4*29)
  await aim(6,1)
  assert.match(await p.innerText('#prediction'),/8 damage/)
  await picture(62)
  await tap(p,'cancel')
  assert.deepEqual(await state(p),ready)
  await select(1,0,63)
  await tap(p,'pack');await tap(p,':bomb');await cell(p,ready.p+5-2*29);await tap(p,'confirm')
  const saved=await state(p)
  assert.equal(saved.turn,64)
  await enter(p);await tap(p,'continue')
  assert.deepEqual(await state(p),saved)
  await aim(3,1)
  assert.match(await p.innerText('#prediction'),/8 damage/)
  await picture(64)
  await tap(p,'confirm')
  const done=await state(p)
  assert.equal(done.turn,65)
  assert.equal(done.kills,saved.kills+2)
  assert.equal(done.hp,saved.hp)
  assert.equal(done.facing,2)
  assert.deepEqual(errors,[])
  console.log(JSON.stringify({engine,revision,seed:done.seed,turn:done.turn,hp:done.hp,kills:done.kills,errors}))
} catch(error) {
  console.error('At turn', (await state(p))?.turn,await p.innerText('#message'))
  throw error
} finally {await browser.close();host.server?.close()}
