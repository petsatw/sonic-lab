import {voices,defaults} from './models.mjs'
const $=id=>document.getElementById(id)
const extras={
 '21':['pearl','Drop or pour marbles, tilt the bronze gong and strike it with felt, rubber, wood or metal.'],
 '24':['rime','Build pressure in a sheet of ice and follow a fracture underwater.'],
 '35':['tar','Stir magnetic oil and draw out resonances as the surface moves.']
}
const search=$('search'), filter=$('filters')
const params=new URLSearchParams(location.search)
const families=['All','Vessels','Tension','Sediment','Induction','Expeditions','Plasma','My mixes']
let selected=families.includes(params.get('show'))?params.get('show'):'All'
search.value=params.get('q')||''
const make=(tag,text,cls='')=>{
 const e=document.createElement(tag)
 e.textContent=text;e.className=cls
 return e
}
const link=(text,url,cls)=>{
 const a=make('a',text,cls);a.href=url;return a
}
for(const name of families){
 const button=make('button',name)
 button.onclick=()=>{selected=name;update()}
 filter.append(button)
}
const cards=[]
function card(name,group,url,description,color,draw,options,terms=''){
 const box=make('article',''),main=link('',url,'feature'),title=make('h2',name)
 box.style.setProperty('--tone',color)
 const art=make('div','','art'),canvas=make('canvas','')
 canvas.width=400;canvas.height=300;canvas.setAttribute('aria-hidden','true')
 art.append(canvas)
 const g=canvas.getContext('2d')
 g.scale(.5,.5)
 draw(g)
 title.append(make('span','↗'))
 main.append(make('p',group,'over'),art,title,make('p',description))
 const links=make('div','','links')
 for(const args of options)links.append(link(...args))
 box.append(main,links);$('grid').append(box)
 cards.push({box,group,links,terms})
 return cards.at(-1)
}
function update(){
 let n=0
 const words=search.value.toLowerCase().trim().split(/\s+/)
 for(const btn of filter.children)btn.setAttribute('aria-pressed',btn.textContent===selected)
 for(const {box,group,terms,links} of cards){
  const match=selected==='All'||selected===group||selected==='Expeditions'&&extras[box.dataset.id]||
    selected==='My mixes'&&links.querySelector('.mix')
  if(extras[box.dataset.id]){
   const pearl=box.dataset.id==='21',expedition=pearl||selected==='Expeditions'
   const main=box.querySelector('.feature'),alt=links.querySelector('.special:not(.mix)')
   const [key,description]=extras[box.dataset.id]
   const original=(pearl?'/instruments/?original=1#':'/instruments/#')+box.dataset.id,other='/expeditions/'+key+'/'
   main.lastChild.textContent=expedition?description:box.dataset.original
   main.href=expedition?other:original
   alt.href=expedition?original:other
   alt.textContent=pearl?'Original · pitched ↗':expedition?'Original ↗':'Expedition ↗'
   main.querySelector('.over').textContent=pearl?'Sediment · Marbles & mallets':expedition?'Expedition':group
   for(const scene of links.querySelectorAll('a:not(.special)'))scene.hidden=expedition&&!(pearl&&scene.classList.contains('compose'))
  }
  const text=[box.textContent,terms,...(extras[box.dataset.id]||[])].join(' ').toLowerCase()
  box.hidden=!match||!words.every(w=>text.includes(w))
  if(!box.hidden)n++
 }
 $('count').textContent=n?n+(n===1?' instrument':' instruments')+' · Choose a name to play or a setting to start there.':
    'No matches. Try a different family or search term.'
 const query=new URLSearchParams()
 if(selected!=='All')query.set('show',selected)
 if(search.value)query.set('q',search.value)
 history.replaceState(null,'',location.pathname+(query.size?'?'+query:''))
}
async function data(url){
 const r=await fetch(url)
 if(!r.ok)throw Error(url)
 return r.json()
}
async function mixes(){
 const results=await Promise.allSettled([...families.slice(1,5),'Plasma'].map(async name=>{
  if(name==='Plasma')return (await data('/plasma/api/results')).saved
  const key=name==='Vessels'?'results':name.toLowerCase()
  return (await data('/instruments/api/'+key)).mixes
 }))
 for(const {box,links} of cards){
  links.querySelectorAll('.mix').forEach(a=>a.remove())
  for(const {value} of results)for(const mix of value||[]){
   if(box.dataset.id==='plasma'&&typeof mix.patch.id==='number')
    links.prepend(link('★ '+mix.name,'/plasma/?mix='+encodeURIComponent(mix.key),'special mix'))
   else if(mix.patch.id===box.dataset.id)
    links.prepend(link('★ '+mix.name,'/instruments/?mix='+encodeURIComponent(mix.key)+'#'+mix.patch.id,'special mix'))
  }
 }
 $('status').textContent=results.some(r=>r.status==='rejected')?'Some saved mixes could not be loaded. Reload to retry.':''
 update()
}
try{
 const catalog=await data('/instruments/catalog.json')
 for(const {id,name,family,scenes} of catalog){
  const v=voices.find(x=>x.id===id),group=family[0].toUpperCase()+family.slice(1)
  const options=scenes.map((label,i)=>[label,'/instruments/?scene='+i+'#'+id])
  options.push(['Compose ↗','/montage/#new-'+id,'compose'])
  if(extras[id])options.unshift(['Expedition ↗','/expeditions/'+extras[id]+'/','special'])
  const item=card(name,group,'/instruments/#'+id,v.description,v.color,g=>v.draw(g,defaults(v),0,.3),
   options,[v.cue,v.pluck,...v.controls.map(c=>c.name),...(v.actions||[])].join(' '))
  if(id==='21'){
   const canvas=item.box.querySelector('canvas')
   canvas.style.width=canvas.style.height='146px'
   import('/expeditions/pearl/face.mjs').then(m=>m.preview(canvas)).catch(()=>{})
  }
  item.box.dataset.id=id
  item.box.dataset.original=v.description
 }
 card('Plasma','Plasma','/plasma/','Blend four layers of a slowly changing drone, then shape its movement over time.','#d0b9fc',g=>{
  g.strokeStyle='#d0b9fc80';g.lineWidth=2
  for(let i=0;i<30;i++){
   g.beginPath();g.ellipse(400,300,240,74,i*.103,0,2*Math.PI);g.stroke()
  }
 },[['Perform','/plasma/Perform.html']]).box.dataset.id='plasma'
 search.oninput=update
 update()
 await mixes()
 window.addEventListener('pageshow',e=>{if(e.persisted)mixes()})
}catch(e){$('count').textContent='Could not open the library. Reload to retry.';console.error(e)}
