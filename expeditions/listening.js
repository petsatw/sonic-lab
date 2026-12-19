'use strict';
const $=s=>document.getElementById(s);
let key='pearl',ctx,nodes=[],startAt=0,offset=0,side=0,serial=0,playing=false,busy=false;
const states={},cache=new Map();
for(const k in studies){
  states[k]={first:crypto.getRandomValues(new Uint8Array(1))[0]&1,revealed:false,comment:'',vote:''};
  const btn=document.createElement('button');btn.textContent=studies[k][0];btn.onclick=()=>select(k);btn.id=k;$('tabs').append(btn);
}
function tell(t){$('notice').textContent=t}
function setSide(i){
  side=i;for(let j=0;j<2;j++){
    $(j?'b':'a').setAttribute('aria-pressed',j===i);
    if(nodes[j])nodes[j].gain.gain.setTargetAtTime(j===i?.78:0,ctx.currentTime,.008)
  }
}
function position(){return playing?Math.min(16,Math.max(0,ctx.currentTime-startAt)):offset}
function showTime(){
  const t=position();
  $('time').value=t;
  $('readout').textContent=t.toFixed(1)+' / 16 s'
}
function stop(reset=false){
  ++serial;offset=reset?0:position();playing=busy=false;
  for(const {source,gain} of nodes){
    gain.gain.setTargetAtTime(0,ctx.currentTime,.004);source.stop(ctx.currentTime+.024)
  }
  nodes=[];$('start').textContent='▶ Play';showTime()
}
function tick(token){if(token!==serial||!playing)return;if(position()>=16){stop(true);return}showTime();requestAnimationFrame(()=>tick(token))}
async function load(k){
  if(!cache.has(k))cache.set(k,Promise.all([0,1].map(async i=>{
    const res=await fetch('review/'+k+i+'.wav');
    if(!res.ok)throw Error('Audio unavailable');
    return ctx.decodeAudioData(await res.arrayBuffer());
  })).catch(err=>{cache.delete(k);throw err}));
  return cache.get(k)
}
async function play(){
  trio.pause();
  const token=++serial;busy=true;
  $('start').textContent='…';
  try{
    ctx??=new AudioContext();await ctx.resume();if(token!==serial)return;
    const pair=await load(key);if(token!==serial)return;
    const t=ctx.currentTime+.025;
    for(let j=0;j<2;j++){
      const source=ctx.createBufferSource(),gain=ctx.createGain();
      source.buffer=pair[states[key].first^j];gain.gain.value=side===j?.78:0;
      source.connect(gain).connect(ctx.destination);source.start(t,offset);nodes.push({source,gain});
    }
    busy=false;playing=true;startAt=t-offset;$('start').textContent='Ⅱ Pause';tick(token);
  }catch{if(token===serial){stop();tell('Could not load the pair. Reopen from the local server and try again.')}}
}
function select(k){
  stop(true);key=k;setSide(0);
  for(const id in studies)$(id).setAttribute('aria-pressed',id===key);
  const s=states[key];$('pref').value=s.vote;$('comment').value=s.comment;
  tell('Votes stay on this Mac.');reveal(s.revealed)
}
function reveal(on){
  const s=states[key];s.revealed=on;
  $('answer').textContent=on?(s.first?'A is new · B is original':'A is original · B is new'):'';
  $('reveal').disabled=on;$('reveal').textContent=on?'Revealed':'Reveal'
}
$('start').onclick=()=>playing||busy?stop():play();
$('a').onclick=() => setSide(0);$('b').onclick=() => setSide(1);
$('time').oninput=e=>{const value=Number(e.target.value),resume=playing||busy;stop();offset=value;showTime();if(resume)play()};
$('reveal').onclick=()=>reveal(true);
$('comment').oninput=()=>states[key].comment=$('comment').value;
$('pref').onchange=()=>states[key].vote=$('pref').value;
$('save').onclick=async()=>{
  const k=key,{first,vote,comment,revealed}=states[k];
  if(!vote){tell('Choose A, B, both or neither first.');return}
  $('save').disabled=true;
  try{
    const res=await fetch('api/listening',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({key:k,first,vote,blind:!revealed,comment})});
    if(!res.ok)throw Error();
    if(key===k)tell('Vote saved on this Mac.');historyList()
  }catch{if(key===k)tell('Save failed. Your note is still here.')}
  finally{$('save').disabled=false}
};
async function historyList(){
  const box=$('history');
  try{
    const rows=await (await fetch('api/listening')).json();
    box.replaceChildren();if(!rows.length)box.textContent='No votes saved yet.';
    for(const row of rows.reverse()){
      const p=document.createElement('p');p.textContent=[new Date(row.at).toLocaleString(),studies[row.key][0],row.blind?'Blind':'Revealed',row.choice,row.comment].filter(Boolean).join(' · ');box.append(p)
    }
  }catch{box.textContent='Could not read local votes.'}
}
window.addEventListener('pagehide',()=>stop(true));
window.addEventListener('keydown',e=>{if(e.key==='Escape')stop(true)});
select(key);historyList()
const trio=document.querySelector('audio');
trio.addEventListener('play',()=>stop(true));
window.addEventListener('keydown',e=>{if(e.key==='Escape')trio.pause()});
window.addEventListener('pagehide',()=>trio.pause());
