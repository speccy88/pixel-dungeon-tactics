// A separate browser process keeps every profile cold and every save slot empty.
import {spawn} from 'node:child_process'

let failures=0
async function run(engine,size,dpr,hero,mode){
  const args=[engine,size,String(hero),mode]
  const completed=await new Promise((resolve,reject)=>{
    const child=spawn(process.execPath,['tests/gameplay.mjs',...args],{
      env:{...process.env,DPR:String(dpr)},stdio:'inherit'
    })
    child.once('exit',code=>resolve(code===0))
    child.once('error',reject)
  })
  if(!completed)failures++
  console.log(completed?'PASS':'FAIL',...args,'DPR',dpr)
}
async function matrix(engine){
  let i=0
  for(const [w,h,dpr] of [[375,667,2],[430,932,3],[744,1133,2],[440,956,3]]){
    for(const size of [w+'x'+h,h+'x'+w])await run(engine,size,dpr,i++%3,'expedition')
  }
  for(const [hero,size] of ['430x932','744x1133','667x375'].entries()){
    await run(engine,size,2,hero,'classic')
  }
}
await Promise.all(['chromium','webkit'].map(matrix))
process.exitCode=failures?1:0
