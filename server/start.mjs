import { createServer } from 'node:http'
import { readFileSync } from 'node:fs'
import { createArena } from './arena.mjs'

const app=readFileSync(new URL('../dist/index.html',import.meta.url))
const arena=createArena()
createServer((req,res)=>{
  const path=req.url.split('?')[0]
  if(path==='/api/arena')return arena(req,res)
  if(!['GET','HEAD'].includes(req.method)||!['/','/index.html'].includes(path)){
    res.writeHead(404).end()
    return
  }
  res.writeHead(200,{'Content-Type':'text/html; charset=utf-8','Content-Length':app.length,'Cache-Control':'no-cache'})
  res.end(app)
}).listen(Number(process.env.PORT||3000),process.env.HOST||'0.0.0.0')
