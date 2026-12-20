function wav(score,sr=48000){
  checkScore(score);
  const rack=new Rack(sr),frames=Math.ceil(sr*(score.duration+8)), buf=new ArrayBuffer(44+6*frames);
  const bytes=new Uint8Array(buf);
  let pos=0;
  const text=x=>{for(const ch of x)bytes[pos++]=ch.charCodeAt(0)};
  const int=(x,n=4)=>{for(let i=0;i<n;i++){bytes[pos++]=x&255;x>>=8}};
  text('RIFF');int(buf.byteLength-8);text('WAVEfmt ');int(16);int(1,2);int(2,2);int(sr);int(6*sr);int(6,2);int(24,2);text('data');int(frames*6);
  rack.load(score,false);
  const l=new Float32Array(128),r=l.slice();
  for(let f=0;f<frames;f+=128){
    rack.process(l,r);
    for(let i=0;i<128&&i+f<frames;i++){
      const gain=8388607*Math.min(1,(frames-f-i-1)/sr);
      int(Math.round(l[i]*gain),3);int(Math.round(r[i]*gain),3);
    }
  }
  return buf;
}
