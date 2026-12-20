'use strict'
const assert=require('node:assert/strict')
const fs=require('node:fs')
const library=require('./library.cjs')
const page=library.html()
const script=page.split('<script>').pop().split('</script>')[0]
new Function(script)
function player(html){
 const core=JSON.parse(html.split('const coreSource=')[1].split(',processorSource=')[0])
 return new Function(core+';return {Player,byId}')()
}
const original=player(process.argv[2]?fs.readFileSync(process.argv[2],'utf8'):page)
assert.equal(JSON.parse(page.split('const coreSource=')[1].split(',processorSource=')[0]),library.core)
assert.equal(library.catalog.length,40)
for(const ids of library.ids)assert.equal(ids.length,10)
const all=[...library.ids.flat(),...library.ids[1].map(id=>'v1-'+id)]
function play(api,id){
 const p=new api.Player(id,48000),l=new Float32Array(96000),r=l.slice()
 for(let i=0;i<l.length;i+=128){
  if(!i)p.apply({hit:[.68,.2,.65,0]})
  if(i===16384)p.apply({rub:.7,rate:.5})
  if(i===64000)p.apply({rub:0})
  p.mix(l,r,i,128,i)
 }
 return Buffer.concat([Buffer.from(l.buffer),Buffer.from(r.buffer)])
}
const changed=[]
for(const id of all){
 const v=library.byId(id)
 assert.equal(original.byId(id).name,v.name)
 assert.equal(v.scenes.at(-1).name,'Discovery')
 const audio=play(library,id),samples=new Float32Array(audio.buffer,audio.byteOffset,audio.length/4)
 assert(samples.every(Number.isFinite)&&samples.some(x=>Math.abs(x)>1e-7),v.name)
 if(!play(original,id).equals(audio))changed.push(v.name)
}
assert.deepEqual(changed,[])
console.log('Matched all '+all.length+' live and archived voices.')
