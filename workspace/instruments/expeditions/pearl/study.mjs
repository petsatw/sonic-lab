export function study(m,t){
  if(!t) m.drop(-.31,-.19,.38)
  if(t===.5) m.tx=.88
  if(t===1.5) m.ty=.44
  if(t===2.5) m.flow=52
  if(t===4.5) { m.flow=0;m.tx=.45;m.ty=-.78 }
  if(t===6) { m.tx=-.94;m.ty=-.25 }
  if(t===8) {m.tx=-.8;m.ty=.6}
  if(t===9) m.tx=.69
  if(t===10) {m.tx=.6;m.ty=-.8}
  if(t===11) m.tx=-.42
  if(t===12) { m.tx=m.ty=0 }
}
