import fs from 'node:fs'
import {folder,render,ident} from './storage.mjs'
const id=process.argv[2]
if(!ident.test(id))throw Error('id')
const {v,m,a,b}=JSON.parse(fs.readFileSync(folder+'/'+id+'.mix'))
const f=fs.openSync(folder+'/'+id+'.pcm','wx')
render(v,m,a,b,d=>fs.writeSync(f,d))
fs.closeSync(f)
