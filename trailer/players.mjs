import {writeFileSync} from 'node:fs'
import {join} from 'node:path'
import {Tide} from '../expeditions/pearl/tide.mjs'
import {Rift} from '../expeditions/rime/ice.mjs'
import {Mirror} from '../expeditions/tar/engine.mjs'

const rate = 48000
function printTake(name, model, gesture = () => {}) {
  const take = new Float32Array(2 * rate * 2)
  const l = new Float32Array(128), r = new Float32Array(128)
  for (let i = 0; i < take.length / 2; i += 128) {
    gesture(i / 128)
    if (model instanceof Mirror) model.block(l, r)
    else model.render(l, r)
    for (let k = 0; k < l.length; ++k) {
      take[2*(i+k)] = l[k]
      take[2*(i+k)+1] = r[k]
    }
  }
  writeFileSync(join(process.argv[2], name+'.f32'), Buffer.from(take.buffer))
}
for (const [kind, name] of ['felt','rubber','wood','steel'].entries()) {
  const p = new Tide(rate)
  p.hit(.18*kind, -.12, kind, .78)
  printTake(name, p)
}
const sea = new Tide(rate)
sea.tx = .41
printTake('roll', sea, k => {
  if (k < 130 && k%19 === 0) sea.drop(-.44, .16*Math.sin(k), .28)
})
for (const i of [0,1]) {
  const ice = new Rift(rate)
  ice.through(i ? .92 : .28, true)
  ice.touch(.38+i*.3,.94)
  ice.break()
  printTake('ice'+i, ice, k => {if (k===34) ice.touch(.5,.8,false)})
  const tar = new Mirror(rate)
  tar.play([[0,.2,.87],[.09,.32+i*.45,.55],[.22,.54,.3],[.28]])
  printTake('tar'+i,tar)
}
