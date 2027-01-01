// Assemble from an allowlist. Never patch the JavaScript emitted by TeaVM.
import {cpSync, mkdirSync, readFileSync, writeFileSync, rmSync, readdirSync, statSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {join} from 'node:path'

const revision = process.argv[2] || 'main'
if (!/^(main|[0-9a-f]{40})$/.test(revision)) throw Error('Invalid revision')
const dir = 'web/build/release/webapp', input='web/build/compiler/webapp'
rmSync(dir,{recursive:true,force:true})
mkdirSync(dir,{recursive:true})
function copy(src,dst) { cpSync(src,join(dir,dst),{recursive:true}) }
copy('web/src/main/site','.')
for(const p of ['assets/vault.png','scripts/gdx.wasm.js','tactics.js']) copy(join(input,p),p)
copy('licenses','licenses')
copy('LICENSE','licenses/GPL-3.0.txt')
copy('NOTICE','licenses/NOTICE.txt')
const index=join(dir,'index.html')
writeFileSync(index,readFileSync(index,'utf8').replaceAll('@REVISION@',revision))
const hash = body => createHash('sha256').update(body).digest('hex')
const urls = {}
let bytes=0
for(const file of readdirSync(dir,{recursive:true}).sort()){
  if (file==='sw.js' || !statSync(join(dir,file)).isFile()) continue
  if(!/\.(html|css|png|webp|json|webmanifest|js|ttf|txt)$/.test(file)) throw Error('Unreviewed file '+file)
  const data=readFileSync(join(dir,file))
  urls[file.replaceAll('\\','/')]=hash(data)
  bytes+=data.length
}
const worker=join(dir,'sw.js')
const template=readFileSync(worker,'utf8')
const version=hash(template+JSON.stringify(urls)).slice(0,20)
writeFileSync(worker,template.replace('__CACHE_ID__',version).replace("'__FILES__'",JSON.stringify(urls)))
console.log('Offline version', version, 'revision', revision, 'files', Object.keys(urls).length, 'bytes', bytes)
