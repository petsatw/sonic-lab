// Shared by the local server, the listening room and the original file edition.
const resultsFormat='sonic.plasma.field02.results.v1';
const studioURL='http://127.0.0.1:8786';
const isId=x=>Number.isInteger(x)&&x>=0&&x<voices.length;
function checked(ok){if(!ok)throw Error('Invalid Plasma data')}
function readMix(s){
  const p=s.patch,four=(a,f)=>Array.isArray(a)&&a.length===4&&a.every(f);
  checked(typeof s.key==='string'&&/^mix-[a-z0-9-]{1,70}$/i.test(s.key));
  checked(typeof s.name==='string'&&s.name.length>0&&s.name.length<=38);
  checked(isId(p.id)&&four(p.source,isId)&&four(p.amount,x=>Number.isInteger(x)&&x>=0&&x<=100));
  checked(four(p.depth,x=>Number.isInteger(x)&&x>=0&&x<=150));
  checked(Number.isInteger(p.odd)&&p.odd>=0&&p.odd<=100&&Number.isFinite(p.speed)&&p.speed>=1&&p.speed<=12);
  return {key:s.key,name:s.name,patch:{id:p.id,source:p.source,amount:p.amount,depth:p.depth,odd:p.odd,speed:p.speed}};
}
function readChoices(data){
  checked(Array.isArray(data.liked)&&data.liked.every(isId)&&Array.isArray(data.saved));
  const top=data.top??[];
  checked(Array.isArray(top)&&top.every(i=>data.liked.includes(i)));
  return {liked:[...new Set(data.liked)],top:[...new Set(top)],saved:data.saved.map(readMix)};
}
function describe(data){
  const clean=readChoices(data);
  return {format:resultsFormat,top:clean.top,topNames:clean.top.map(id=>voices[id][0]),liked:clean.liked,likedNames:clean.liked.map(id=>voices[id][0]),
    saved:clean.saved.map(s=>{
      const p=s.patch;
      const layers=['body','motion','surface','space'].map((part,i)=>{
        const source=voices[p.source[i]];
        return [part,{base:voices[p.id][i+3],from:p.amount[i]?source[0]:null,
          borrowed:p.amount[i]?source[i+3]:null,influence:p.amount[i],level:p.depth[i]}];
      });
      return {...s,base:voices[p.id][0],parts:Object.fromEntries(layers)};
    })};
}
function applyChoice(data,op){
  const next=readChoices(data);
  function save(value){
    const s=readMix(value),prev=next.saved.find(m=>m.key===s.key);
    if(prev)checked(JSON.stringify(prev)===JSON.stringify(s));
    else next.saved.unshift(s);
  }
  switch(op.type){
    case 'like':
      checked(isId(op.study)&&typeof op.on==='boolean');
      next.liked=next.liked.filter(i=>i!==op.study);
      if(op.on)next.liked.push(op.study);
      else next.top=next.top.filter(i=>i!==op.study);
      break;
    case 'top':
      checked(isId(op.study)&&typeof op.on==='boolean');
      next.top=next.top.filter(i=>i!==op.study);
      if(op.on){
        if(!next.liked.includes(op.study))next.liked.push(op.study);
        next.top.push(op.study);
      }
      break;
    case 'save':save(op.mix);break;
    case 'update':{
      const index=next.saved.findIndex(m=>m.key===op.key);
      checked(index!==-1);
      next.saved[index]=readMix({...next.saved[index],patch:op.patch});
      break;
    }
    case 'delete':
      checked(typeof op.key==='string');
      next.saved=next.saved.filter(s=>s.key!==op.key);break;
    case 'import':{
      checked(op.data.format===resultsFormat);
      const old=readChoices(op.data);
      next.liked=[...new Set([...next.liked,...old.liked])];
      next.top=[...new Set([...next.top,...old.top])];
      for(const s of old.saved.reverse()){
        if(!next.saved.some(m=>m.name===s.name&&JSON.stringify(m.patch)===JSON.stringify(s.patch)))save(s);
      }
      break;
    }
    default:throw Error('Unknown action');
  }
  return next;
}
