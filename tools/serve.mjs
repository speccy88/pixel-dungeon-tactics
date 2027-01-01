import {createServer} from 'node:http'
import {readFileSync} from 'node:fs'
import {extname,resolve} from 'node:path'
import {pathToFileURL} from 'node:url'
import {gzipSync} from 'node:zlib'

const types={'.html':'text/html; charset=utf-8','.webmanifest':'application/manifest+json',
  '.ttf':'font/ttf','.png':'image/png','.webp':'image/webp','.css':'text/css','.js':'text/javascript','.txt':'text/plain'}
export async function serve(port=0, dir='web/build/release/webapp') {
  const root=resolve(dir), prefix='/pixel-dungeon-tactics/'
  const server=createServer((req,res)=>{
    try {
      const path=new URL(req.url,'http://localhost/').pathname
      if(!path.startsWith(prefix)) throw Error()
      const p=resolve(root,decodeURIComponent(path.slice(prefix.length)) || 'index.html')
      if(!p.startsWith(root+'/')) throw Error()
      const type=types[extname(p)]
      const compress=/gzip/.test(req.headers['accept-encoding']) && !type.startsWith('image/')
      const body=readFileSync(p), data=compress?gzipSync(body):body
      res.writeHead(200,{'Content-Type':type,'Cache-Control':'no-cache','Content-Length':data.length,
        ...(compress?{'Content-Encoding':'gzip'}:{})})
      res.end(data)
    } catch {res.writeHead(404);res.end('Not found')}
  })
  await new Promise((resolve,reject)=>server.once('error',reject).listen(port,'127.0.0.1',resolve))
  return {server, url:'http://127.0.0.1:'+server.address().port+prefix}
}
if (process.argv[1] && import.meta.url===pathToFileURL(process.argv[1]).href) {
  const {url}=await serve(Number(process.env.PORT)||8080)
  console.log(url)
}
