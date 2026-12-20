const $=id=>document.getElementById(id)
const graphics=document.querySelectorAll('article svg')
function path(i,d,opacity,width=1){
 const el=document.createElementNS('http://www.w3.org/2000/svg','path')
 for(const [k,v] of Object.entries({d,opacity,stroke:'currentColor',fill:'none','stroke-width':width,'stroke-linecap':'round'}))el.setAttribute(k,v)
 graphics[i].append(el)
}
for(let i=0;i<27;i++){
 const angle=.12*i
 const pts=Array.from({length:181},(_,j)=>{
  const t=j*Math.PI/90,r=1+.11*Math.cos(t*3+angle)
  return [180+134*r*Math.cos(t)*Math.sin(.9+angle/2),77+47*r*Math.sin(t)+i-13+12*Math.cos(2*t+angle)]
 })
 path(0,'M'+pts.join('L')+'Z',.16+.48*(i/27))
 path(1,'M'+Array.from({length:181},(_,j)=>[j*2,76+Math.cos(j*.07+i*.067)*Math.sin(Math.PI*j/180)**2*44+Math.sin(.025*j+i*.2)*17+i-13]).join('L'),.17+.38*(i/27))
}
for(let i=0;i<5;i++){
 let x=28-i*7
 for(let k=0;k<6;k++){
  const y=35+i*19,w=25+28*(.5+.5*Math.cos(i*2+k*4))
  path(2,'M'+x+' '+y+'h'+w,.25+.55*Math.cos(k*2+i)**2,6)
  x+=w+16
 }
}
path(2,'M201 15v116',.9,1.4)
function show(id,entries,empty){
 const box=$(id)
 box.replaceChildren()
 if(!entries.length)box.textContent=empty
 for(const [name,url,info] of entries){
  const a=document.createElement('a'),small=document.createElement('small')
  small.textContent=info+'  ↗';a.href='/montage/#'+url;a.textContent=name;a.append(small);box.append(a)
 }
}
async function update(){
 const last=localStorage.getItem('sonic.montage.last')
 if(last&&/^[a-z0-9-]+$/i.test(last)){$('resume').href='/montage/#'+last;$('resume').textContent='Resume Montage →';$('resume').hidden=false}
 const data=async path=>{const r=await fetch('/montage/'+path);if(!r.ok)throw Error();return r.json()}
 data('session').then(s=>show('projects',Object.entries(s.projects).reverse().map(([id,p])=>[p.title,id,p.rows.length+' tracks']),'Edits saved in Montage will appear here.')).catch(()=>$('projects').textContent='Montage is unavailable. Reload to retry.')
 data('melodies').then(items=>show('drafts',items.map(d=>[d.name,d.piece+'~'+d.id,d.notes.length+' notes']),'Save a melody in Montage or send a recording in chat.')).catch(()=>$('drafts').textContent='Drafts are unavailable. Reload to retry.')
}
window.addEventListener('pageshow',update)
window.addEventListener('focus',update)
