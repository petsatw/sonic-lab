// A file tab retains the previous storage key. The served tab sends only explicit changes.
const hosted=window.location?.origin===studioURL;
const pendingKey=key+'.pending.';
const uid=()=>Date.now()+'-'+Math.random().toString(36).slice(2);
const queue=new Map();
let busy=false,retryTimer;
let requestedMix=window.location?.search?new URLSearchParams(window.location.search).get('mix'):null;
function statusLabel(label,ok=false){
  $('sync').textContent=label;
  $('sync').classList.toggle('synced',ok);
}
function rememberChoices(){
  try{localStorage.setItem(key,code(store));local=true}
  catch{local=false}
}
function change(action){
  const op={id:uid(),...action};
  store=applyChoice(store,op);
  rememberChoices();
  if(!hosted){
    if(!local)statusLabel('Session only · copy results');
    return;
  }
  queue.set(op.id,op);
  try{localStorage.setItem(pendingKey+op.id,code(op))}catch{local=false}
  statusLabel('Saving to project…');
  syncProject();
}
async function syncProject(){
  if(!hosted||busy)return;
  clearTimeout(retryTimer);
  busy=true;
  try{
    do{
      const op=queue.values().next().value;
      const options=op?{method:'POST',headers:{'Content-Type':'application/json'},body:code(op)}:{};
      const response=await fetch('/api/results',{...options,cache:'no-store',signal:AbortSignal.timeout(8000)});
      if(!response.ok)throw Error('Project unavailable');
      const state=await response.json();
      checked(state.format===resultsFormat);
      const confirmed=readChoices(state);
      if(op){
        queue.delete(op.id);
        try{localStorage.removeItem(pendingKey+op.id)}catch{}
      }
      // Never replace newer edits with a late GET or an earlier acknowledgment.
      if(queue.size===0){
        store=confirmed;
        rememberChoices();
        if(savedId!==null&&!saved())savedId=null;
        if(requestedMix){
          const target=store.saved.find(s=>s.key===requestedMix);
          requestedMix=null;
          if(target&&!playing&&!dirty()&&!savedId){
            tab='Saved';savedId=target.key;p=clone(target.patch);undo=[];comparing=false;
          }else if(!target)toast('Saved mix unavailable.');
        }
        library();update();
        statusLabel('Saved to project',true);
      }
    }while(queue.size);
  }catch{
    statusLabel(queue.size?(local?'Pending · retry':'Keep open · retry'):'Offline · retry');
    retryTimer=setTimeout(syncProject,5000);
  }finally{busy=false}
}
function transfer(){
  const result={format:resultsFormat,...readChoices(store)};
  const fragment=result.liked.length||result.saved.length?'#import='+encodeURIComponent(code(result)):'';
  window.location.replace(studioURL+'/'+fragment);
}
function confirmImport(data){
  checked(data.format===resultsFormat);
  const clean=readChoices(data);
  modal('Bring your choices into Plasma?',
    '<p id="importSummary"></p><p>This adds your choices and keeps existing mixes. The original copy stays in your browser.</p>'+
    '<div class="actions"><button id="notNow">Cancel</button><button class="solid" id="acceptChoices">Import results</button></div>');
  $('importSummary').textContent=clean.liked.length+' liked · '+clean.saved.length+' saved';
  $('notNow').onclick=()=>$('modal').close();
  $('acceptChoices').onclick=()=>{
    try{
      change({type:'import',data:{format:resultsFormat,...clean}});
      $('modal').close();tab=clean.saved.length?'Saved':'Liked';library();heart();
      toast(hosted?'Imported. Check the project status for confirmation.':'Imported into this browser.');
    }catch{$('importSummary').textContent='A different mix has the same ID. Your existing choices are intact.'}
  }
}
function bootResults(){
  $('copyResults').onclick=async()=>{
    const text=code(describe(store));
    try{
      await navigator.clipboard.writeText(text);
      toast('Copied '+store.liked.length+' liked and '+store.saved.length+' saved. Paste into chat.');
    }catch{
      modal('Copy results','<p>Copy this selection and paste it into chat.</p><textarea id="summary" readonly aria-label="Plasma results"></textarea>');
      $('summary').value=text;$('summary').select();
    }
  };
  if(!hosted){
    statusLabel(local?'Browser only':'Session only');
    $('sync').title='Open the local server after starting Start-Plasma.command';
    $('sync').onclick=()=>{
      modal('Connect to your project','<p>Double-click Start-Plasma.command in the Plasma folder. Once it is running, open the workshop to bring over your likes and saved mixes.</p><div class="actions"><button class="solid" id="connect">Open local workshop</button></div>');
      $('connect').onclick=transfer;
    };
    if(window.location?.hash==='#start')transfer();
    return;
  }
  $('sync').onclick=syncProject;
  $('sync').title='Refresh project results or retry pending changes';
  statusLabel('Connecting…');
  try{
    for(const k of Object.keys(localStorage).filter(k=>k.startsWith(pendingKey)).sort()){
      const op=JSON.parse(localStorage.getItem(k));
      if(k===pendingKey+op.id)queue.set(op.id,op);
    }
  }catch{local=false}
  const hash=window.location.hash;
  if(hash.startsWith('#import=')){
    history.replaceState(null,'',window.location.pathname);
    try{confirmImport(JSON.parse(decodeURIComponent(hash.slice(8))))}
    catch{toast('Could not read those results. The original file still has your choices.')}
  }
  window.addEventListener('focus',syncProject);
  window.addEventListener('online',syncProject);
  window.addEventListener('beforeunload',e=>{
    if(queue.size&&!local){e.preventDefault();e.returnValue=true}
  });
  syncProject();
}
bootResults();
