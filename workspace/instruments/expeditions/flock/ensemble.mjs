import {labels,names} from './engine.mjs'
import {behavior,behaviors,ensemble,sketch,tint,weave} from './behaviors.mjs'
export function panel({host,root,current,visible,title,edit,preview,stamp,tell}){
 const {models,presets,catalog,gestures}=host
 const $=id=>root.getElementById(id)
 const el=(tag,parent,text='',cls='')=>{
  const node=document.createElement(tag)
  node.textContent=text;node.className=cls;parent.append(node);return node
 }
 const name=p=>p.patch?models[p.patch.id].name:labels[p.source]
 let active=0,last,detail=false,clipboard
 function select(parent,label,options,value,change){
  const box=el('select',parent)
  box.setAttribute('aria-label',label)
  for(const [v,n] of options)box.append(new Option(n,v))
  box.value=value;box.onchange=()=>change(box.value);return box
 }
 function button(parent,name,action){
  const b=el('button',parent,name);b.onclick=action;return b
 }
 function knob(parent,label,obj,k,min,max,step,scale=1,unit='',fallback=0){
  const row=el('label',parent,'','knob')
  el('span',row,label)
  const input=el('input',row),out=el('output',row)
  Object.assign(input,{type:'range',min,max,step,value:(obj[k]??fallback)*scale})
  input.setAttribute('aria-label',label)
  input.oninput=()=>out.textContent=Number((+input.value).toFixed(2))+unit
  input.oninput()
  input.onchange=()=>edit(()=>{obj[k]=+input.value/scale})
  return row
 }
 function setup(id){
  if(names.includes(id))return {source:id,weight:1}
  return {source:'lab',patch:structuredClone(presets('lab:'+id)[0]),weight:1}
 }
 const choices=names.map(k=>[k,labels[k]])
 for(const x of catalog)choices.push([x.id,x.name+(x.id==='21'?' · Original':'')])
 const draw=()=>{
  const g=current(),panel=$('ensemble')
  panel.replaceChildren()
  if(!g){el('p',panel,'Choose Draw path, then sweep across the score from left to right. Add players here once you have a line.');return}
  if(g.id!==last){active=0;last=g.id;panel.parentNode.scrollTop=0}
  if(g.kind==='flight'){
   const kind=behavior(g)
   select(panel,'Musical behavior',Object.entries(behaviors).map(([k,[n]])=>[k,n]),kind,k=>edit(()=>{
    g.behavior=k;g.amount=.5
   }))
   el('div',panel,behaviors[kind][1],'blurb')
   knob(panel,behaviors[kind][2],g,'amount',0,100,1,100,'%',.5)
   knob(panel,'Density',g,'rate',2,45,1,1,'/s')
   knob(panel,'Length',g,'size',40,800,5,1000,'ms')
   const others=visible().filter(x=>x!==g&&x.kind==='flight'&&x.at<g.at+g.d&&x.at+x.d>g.at)
   if(others.length||g.link){
    el('h3',panel,'Meet and exchange players')
    select(panel,'Meet and exchange',[['','Fly separately'],...others.map(o=>[o.id,stamp(o.at)+' '+title(o)])],g.link??'',id=>edit(()=>weave(visible(),g,others.find(o=>o.id===id))))
   }
  }else el('div',panel,g.kind==='call'?'A short call follows its notes in sequence.':'Recorded by hand. Change the players without losing the gesture.','blurb')
  if(g.kind==='hand'&&g.trace.length>=2){
   button(panel,'Turn gesture into a path',()=>edit(()=>{
    const line=sketch(g.trace.map(([t,r])=>[t/g.d,r]),false)
    if(!line)return
    g.kind='flight';g.ratios=line.ratios;g.times=line.times;delete g.trace
   }))
  }
  const members=ensemble(g)
  active=Math.min(active,members.length-1)
  const member=members[active],patch=member.patch
  function change(fn){
   edit(()=>{
    g.players=members
    fn()
    g.source=members.find(p=>!p.patch)?.source??'first'
   })
  }
  const heading=el('div',panel,'','rackhead')
  el('h3',heading,'Players · '+members.length)
  button(heading,'＋ Player',()=>change(()=>{
   const id=['04','20','11','38'].find(id=>!members.some(p=>p.patch?.id===id))??'first'
   active=members.length;members.push(setup(id));detail=false
  }))
  const list=el('div',panel,'','members')
  for(const [i,p] of members.entries()){
   const row=el('div',list,'','member')
   const choose=button(row,(i+1)+'  '+name(p)+(p.patch?' · '+p.patch.scene:''),()=>{active=i;draw()})
   choose.style.borderLeft='3px solid '+tint(p,i)
   choose.title=choose.textContent
   choose.setAttribute('aria-pressed',String(i===active))
   const mute=button(row,p.mute?'Off':'On',()=>change(()=>{p.mute=!p.mute}))
   mute.title=(p.mute?'Unmute ':'Mute ')+name(p)
   mute.setAttribute('aria-pressed',String(!p.mute))
  }
  list.scrollTop=Math.max(0,list.children[active].offsetTop-55)
  const instrument=select(panel,'Player instrument',choices,patch?.id??member.source,id=>change(()=>{
   const keep={...member};delete keep.patch;delete keep.source
   members[active]={...setup(id),...keep}
  }))
  instrument.title='Change the selected player'
  const controls=el('div',panel,'','rackhead')
  button(controls,'▶ Hear',()=>preview(member)).title='Hear this source alone before it becomes fragments'
  button(controls,'Clone',()=>change(()=>{members.splice(active+1,0,structuredClone(member));active++}))
  button(controls,'Remove',()=>change(()=>members.splice(active,1))).disabled=members.length===1
  if(members.length>1){
   const order=el('div',panel,'','rackhead')
   function move(delta){
    change(()=>{members.splice(active+delta,0,...members.splice(active,1));active+=delta})
   }
   button(order,'↑ Earlier',()=>move(-1)).disabled=active===0
   button(order,'↓ Later',()=>move(1)).disabled=active===members.length-1
  }
  if(patch){
   const model=models[patch.id],options=presets('lab:'+patch.id)
   el('h3',panel,'Setting and touch')
   const selected=options.findIndex(o=>JSON.stringify(o)===JSON.stringify(patch))
   select(panel,'Player setting',[...(selected<0?[[-1,'Custom · '+patch.scene]]:[]),...options.map((p,i)=>[i,p.scene])],selected,k=>{
    if(+k>=0)change(()=>{member.patch=structuredClone(options[k])})
   })
   select(panel,'Player gesture',gestures(model).map((gesture,i)=>[i,gesture]),patch.method,k=>change(()=>{patch.method=+k}))
  }
  select(panel,'Follow pitch',[['path','Follow the written pitch'],['near','Nearest octave to home'],['home','Follow from home pitch']],member.register??'path',mode=>change(()=>{member.register=mode}))
  const set=(label,k,...args)=>{
   const row=knob(panel,label,member,k,...args)
   if(!g.players){
    const slider=row.querySelector('input')
    slider.onchange=()=>change(()=>{member[k]=+slider.value/args[3]})
   }
   return row
  }
  if(members.length>1)el('div',panel,'Share sets how often this player appears. Level sets how loud it sounds.','blurb')
  set('Share','weight',0,200,1,100,'%',1).title='Relative share of the fragments. Migration uses the same weights to set handoff times.'
  set('Level','gain',0,150,1,100,'%',1)
  const tuning=set('Tuning','cents',-2400,2400,1,1,'¢')
  const exact=el('input',tuning)
  exact.type='number';exact.min=-2400;exact.max=2400;exact.step='any';exact.value=member.cents??0
  exact.setAttribute('aria-label','Exact tuning in cents')
  const out=tuning.querySelector('output')
  out.hidden=true
  const slider=tuning.querySelector('[type=range]')
  slider.addEventListener('input',()=>exact.value=slider.value)
  exact.onchange=()=>{
   if(exact.value&&exact.validity.valid)change(()=>{member.cents=+exact.value})
   else exact.value=member.cents??0
  }
  set('Pan','pan',-100,100,1,100,'%')
  if(patch){
   const show=button(panel,detail?'▾ Chamber and touch':'▸ Chamber and touch',()=>{detail=!detail;draw()})
   show.className='expand';show.setAttribute('aria-expanded',detail)
   if(detail){
    models[patch.id].controls.forEach((c,i)=>{knob(panel,c.name,patch.c,i,0,100,1,100,'%').title=c.hint})
    for(const [label,k,v] of [['Wet','wet',1],['Force','force',.72],['Position','position',.5],['Depth','depth',.5],['Speed','rate',.5]]){
     knob(panel,label,patch,k,k==='force'?1:0,100,1,100,'%',v)
    }
   }
   el('div',panel,'Fragments come from a 3.6 s stereo performance. Hear previews the source at its home pitch.','blurb')
  }
  const tools=el('div',panel,'','rackhead')
  button(tools,'Copy players',()=>{clipboard=structuredClone(members);draw();tell('Select another path and use Paste players to give it this ensemble.')})
  button(tools,'Paste players',()=>edit(()=>{g.players=structuredClone(clipboard);g.source=g.players.find(p=>!p.patch)?.source??'first';active=0})).disabled=!clipboard
  if(visible().length>1)button(panel,'Use players on all visible paths',()=>edit(()=>{
   for(const path of visible()){
    path.players=structuredClone(members)
    path.source=path.players.find(p=>!p.patch)?.source??'first'
   }
  })).className='expand'
  if(members.every(p=>p.mute||!p.weight||p.gain===0))tell('This group has no audible players. Turn one on and raise Share and Level.',true)
 }
 return draw
}
