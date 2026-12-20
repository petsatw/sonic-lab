'use strict'
const fs=require('node:fs'),path=require('node:path'),crypto=require('node:crypto')
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8')
const discovery=require('./player/discovery.json')
const groups=['vessels','tension','sediment','induction']
const ids=groups.map(group=>fs.readdirSync(path.join(__dirname,group,'voices'))
 .filter(name=>/^\d\d\.js$/.test(name)).sort().map(name=>name.slice(0,2)))
const families=new Map(groups.flatMap((group,i)=>ids[i].map(id=>[id,group])))
function source(id){
 const group=families.get(id)
 if(!group)throw Error('Unknown instrument '+id)
 return read(group+'/voices/'+id+'.js')
}
const bank=i=>ids[i].map(source).join('\n;\n')
const legacy=ids[1].map(id=>read('tension/legacy/'+id+'.js')).join('\n;\n')
// Keep the same synthesis code and ordering in the worklet and offline renders.
const vessels=[read('player/engine.js'),read('vessels/music.js'),bank(0)].join('\n;\n')+'\n;'
const tension=vessels+read('tension/iowa.js')+read('tension/music.js')+'\n;'+bank(1)+
 '\n;\n((register)=>{\n'+legacy+'\n;\n})(archiveVoice);\n'
const core=[tension,read('player/music.js'),bank(2),bank(3)].join('\n;\n')+'\n;'
const digest=crypto.createHash('sha256').update(core).digest('hex')
const processor=read('player/worklet.js'), wave=read('player/wav.js')
const api=new Function(core+wave+'\nreturn {voices,byId,defaults,Player,Rack,readScore,storedVoice,verifyPerformance,wav,audition,fieldStudy,driftScore,fieldPath,checkScore,example,tensionStudy,trio,confluence}')()
function addScenes(lookup,scenes){
 for(const [id,c] of Object.entries(scenes))lookup(id).scenes.push({name:'Discovery',c})
}
addScenes(api.byId,discovery)
const found=';('+addScenes.toString()+')(byId,'+JSON.stringify(discovery)+');'
const catalog=api.voices.map(({id,name,scenes},i)=>{
 if(ids.flat()[i]!==id)throw Error('Instrument ID mismatch '+id)
 return {id,name,family:families.get(id),discovery:discovery[id],scenes:scenes.map(s=>s.name)}
})
function html(){
 const embedded='const coreSource='+JSON.stringify(core)+',processorSource='+JSON.stringify(processor)+',waveSource='+JSON.stringify(wave)+';\n'
 const code=[core,embedded,found,read('player/results.js'),read('player/app.js')].join('\n')
 return read('player/index.html').replace('</body>',()=>'<script>\n'+code.replace(/<\/script/gi,'<\\/script')+'\n</script></body>')
}
module.exports={...api,groups,ids,catalog,source,core,processor,wave,digest,html}
