// Conflict-safe merge for a results import or an offline edit.
// If two tabs edit one recipe, keep both versions under separate keys.
function mergeResults(base,incoming,previous){
  if(incoming.format!==base.format||!Array.isArray(incoming.mixes)||!Array.isArray(incoming.reviews))throw Error('Wrong family');
  const next=JSON.parse(JSON.stringify(base));
  const unit=x=>Number.isFinite(x)&&x>=0&&x<=1;
  function validate(p){
    const v=byId(p.id),bowed=!!v?.pluck,flat=bowed||!!v?.actions;
    const bank=bowed?'tension':v?.actions?(+p.id<=30?'sediment':'induction'):'vessels';
    if(!v||base.format!==bank+'.results.1'||bowed&&(!/^(1[1-9]|20)$/.test(p.id)||![undefined,1,2].includes(p.edition))||!Array.isArray(p.c)||p.c.length!==4||!p.c.every(unit)||
       ![p.wet,p.force,p.speed].every(unit)||!Number.isFinite(p.pitch)||p.pitch<.5||p.pitch>2||
       !Number.isInteger(p.m)||p.m<0||p.m>(flat?2:3)||bowed&&p.pitch!==1||flat&&(!unit(p.position)||!unit(p.depth)))throw Error('Invalid settings');
  }
  const same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
  for(const item of incoming.mixes){
    validate(item.patch);
    if(typeof item.name!=='string'||!item.name.trim()||item.name.length>64||typeof item.key!=='string'||!item.key)throw Error('Invalid name');
    const here=next.mixes.find(x=>x.key===item.key),before=previous?.mixes.find(x=>x.key===item.key);
    if(same(before,item)||same(here,item))continue;
    if(here&&same(before,here)){next.mixes[next.mixes.indexOf(here)]=item;continue}
    if(next.mixes.some(x=>x.name===item.name&&same(x.patch,item.patch)))continue;
    const name=here?item.name.slice(0,51)+' (recovered)':item.name;
    if(next.mixes.some(x=>x.name===name&&same(x.patch,item.patch)))continue;
    next.mixes.push(here?{...item,name,key:crypto.randomUUID()}:item);
  }
  for(const r of incoming.reviews){
    validate(r.patch);
    if(typeof r.comment!=='string'||r.comment.length>2000||![0,1,2,3].includes(r.rating))throw Error('Invalid review');
    if(!next.reviews.some(x=>same(x,r)))next.reviews.push(r);
  }
  return next;
}
