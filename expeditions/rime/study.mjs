export function study(a,t) {
  if(t===Math.round(3.28*a.sr/128))a.break(.72)
  t=t*128/a.sr
  if(t<.18) a.touch(.16,.12)
  else if(t<2.12) a.touch(.16,.12,false)
  else if(t<3.45) a.touch(.72,.92)
  else if(t<5.6) a.touch(.72,.92,false)
  else if(t<6.9) a.touch(.32+.48*(t-5.6)/1.3,.4)
  else if(t<11.5) a.touch(.8+.045*Math.sin(2.6*(t-6.9)),.78+.19*Math.sin(5*(t-7)))
  else if(t<12.8) a.touch(.8-.38*(t-11.5),.59)
  else a.touch(.3,.59,false)
  a.dive=t<4?.21:Math.min(.97,.21+(t-4)*.13)
}
