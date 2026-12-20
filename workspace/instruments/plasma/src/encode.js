function renderWave(p,gain=1){
 const e=new Field(p),len=LEN*RATE,L=new Float32Array(len),R=new Float32Array(len);
 e.render(L,R);
 const bytes=new ArrayBuffer(44+len*6),v=new DataView(bytes);
 function word(i,s){for(let j=0;j<s.length;j++)v.setUint8(i+j,s.charCodeAt(j))}
 function u(i,x){v.setUint32(i,x,true)}
 word(0,'RIFF');u(4,36+len*6);word(8,'WAVEfmt ');u(16,16);u(20,131073);u(24,RATE);u(28,RATE*6);u(32,24*65536+6);word(36,'data');u(40,len*6);
 let peak=0,ss=0,pos=44;
 const bars=[];
 for(let i=0;i<len;i++){
   let high=0;
   for(let c=0;c<2;c++){
     const a=(c?R[i]:L[i])*gain;
     high=max(high,abs(a));ss+=a*a;
     const x=Math.round(a*8388607);
     v.setUint8(pos++,x);v.setUint8(pos++,x>>8);v.setUint8(pos++,x>>16);
   }
   peak=max(peak,high);const bin=Math.floor(i*100/len);
   bars[bin]=max(bars[bin]||0,high);
 }
 if(!(peak<1 && ss>0))throw Error('Invalid output');
 return {bytes,bars:bars.map(b=>Math.round(b/peak*100)),rms:10*Math.log10(ss/(2*len)),peak:20*Math.log10(peak)};
}
function audition(p,gain){
 const e=new Field(p),len=LEN*RATE,L=new Float32Array(len),R=new Float32Array(len);
 e.render(L,R);
 const bars=Array(180).fill(0);
 for(let i=0;i<len;i++){
    L[i]*=gain; R[i]*=gain;
    const col=Math.floor(i*180/len);
    bars[col]=max(bars[col],abs(L[i]),abs(R[i]));
 }
 const peak=max(.00001,...bars);
 return {L,R,bars:bars.map(x=>100*x/peak)};
}
