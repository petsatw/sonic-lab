import {voices} from '../instruments/models.mjs'
import {renderLine} from './live.mjs'
export const models=Object.fromEntries(voices.map(v=>[v.id,v]))

// Keep offline rendering off both the UI and the real-time audio thread.
if(typeof DedicatedWorkerGlobalScope!=='undefined'&&self instanceof DedicatedWorkerGlobalScope){
 self.onmessage=({data:{id,doc}})=>{
  try{
   const audio=renderLine(models[doc.patch.id],doc)
   self.postMessage({id,audio},[audio.buffer])
  }catch(e){self.postMessage({id,error:e.message})}
 }
}
