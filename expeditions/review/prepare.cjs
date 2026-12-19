// Independent listening test. Read the legacy synth build without rebuilding or starting the lab.
const fs=require('node:fs'),path=require('node:path'),{spawnSync}=require('node:child_process');
const here=__dirname,root=path.dirname(here);
const R=48000,N=16*R;
const ids={pearl:'21',rime:'24',tar:'35'};
function ff(args,input) {
  const run=spawnSync('ffmpeg',['-hide_banner','-nostats','-y',...args],{input,maxBuffer:16e6});
  if(run.status) throw Error(run.error||run.stderr.toString());
  return run.stderr.toString();
}
function baseline(k) {
  const id=ids[k];
  const {Player,byId,fieldPath,digest}=require(path.resolve(root,'../ideation/workshop/build.cjs'));
  const p=new Player(id,R),v=byId(id),mix=new Float32Array(N*2);
  const frames=[0,3*R,6*R,13*R,N];
  for(let i=0;i<4;i++){
    if(i<2) p.apply({hit:i?[.83,1.25,.75,1]:[.63,-.95,.46,0]});
    if(i===3)p.s.rub=0;
    for(let f=frames[i];f<frames[i+1];){
      if(i===2)Object.assign(p.s,fieldPath(v,(f-frames[2])/(R*7)));
      const n=Math.min(128,frames[i+1]-f);
      p.voice.process(p.l,p.r,n,p.s);
      for(let j=0;j<n;j++) {
        mix[2*(f+j)]=p.l[j]; mix[2*(f+j)+1]=p.r[j];
      }
      f+=n;
    }
  }
  if(!mix.every(Number.isFinite))throw Error(k+' legacy invalid');
  ff(['-f','f32le','-ar',R,'-ac',2,'-i','-','-c:a','pcm_f32le',path.join(here,k+'-original.wav')],Buffer.from(mix.buffer));
  fs.writeFileSync(path.join(here,'source.txt'),digest+'\n');
}
function measure(file) {
  const info=ff(['-i',file,'-af','loudnorm=I=-22:TP=-2:print_format=json','-f','null','-']);
  if(!/48000 Hz, stereo/.test(info)||!info.includes('Duration: 00:00:16.00'))throw Error(info.slice(0,450));
  const m=JSON.parse(info.slice(info.lastIndexOf('{'),info.lastIndexOf('}')+1));
  if(!isFinite(+m.input_i+ +m.input_tp))throw Error(file);
  return {lufs:+m.input_i,truePeak:+m.input_tp};
}
function pair(k) {
  const input=[path.join(here,k+'-original.wav'),path.join(root,k,'study.wav')];
  const before=input.map(measure);
  const target=Math.min(-22,...before.map(m=>m.lufs-2-m.truePeak));
  const report=input.map((file,i)=>{
    const out=path.join(here,k+i+'.wav');
    let gain=target-before[i].lufs, after;
    for(let attempt=0;attempt<3;attempt++){
      ff(['-i',file,'-af','volume='+gain+'dB,afade=t=out:d=0.10:st=15.90','-c:a','pcm_s24le',out]);
      after=measure(out);
      if(Math.abs(after.lufs-target)<.15)break;
      gain+=target-after.lufs;
    }
    if(after.truePeak> -1 || Math.abs(after.lufs-target)>.3)throw Error(JSON.stringify({k,i,after,target}));
    return {before:before[i],gainDB:+gain.toFixed(2),after};
  });
  console.log(k,report);
  fs.writeFileSync(path.join(here,k+'.json'),JSON.stringify(report,null,2)+'\n');
}
for(const k of Object.keys(ids)){
  if(process.argv.includes('--baseline'))baseline(k);
  if(process.argv.includes(k)||process.argv.includes('--all'))pair(k);
}
