import {mount} from './player.mjs'

// Reuse the standalone controls, canvas and audio worklet. Scope their styles
// and keyboard handlers to the lifetime of this instrument window.
export async function openPearl(session){
  const response=await fetch(new URL('./',import.meta.url))
  if(!response.ok)throw Error('Could not load Pearl Tide.')
  const page=new DOMParser().parseFromString(await response.text(),'text/html')
  const dialog=document.createElement('dialog')
  dialog.id='pearlRoom'
  dialog.setAttribute('aria-label','Pearl Tide · Marbles and mallets')
  dialog.style.cssText='width:100vw;max-width:none;height:100dvh;max-height:none;border:0;margin:0;padding:0;background:#101818;border-radius:0'
  const host=document.createElement('div'),root=host.attachShadow({mode:'open'})
  const $=id=>root.getElementById(id)
  const style=document.createElement('link')
  style.rel='stylesheet';style.href=new URL('./style.css',import.meta.url)
  const shell=document.createElement('div')
  shell.className='basin'
  shell.append(page.querySelector('header'),page.querySelector('main'))
  root.append(style,shell)
  dialog.append(host)
  const back=document.createElement('button')
  back.textContent=session?'← Arrangement':'← Family player'
  $('pearlBack').replaceWith(back)
  $('composePearl').hidden=!!session
  style.onload=()=>window.dispatchEvent(new Event('resize'))
  let recorder
  if(session){
    const {recordingPanel}=await import('./recording.mjs')
    recorder=recordingPanel(root,dialog,session)
  }
  const app=mount(root,recorder)
  recorder?.connect(app)
  function leave(){
    if(!recorder||recorder.canClose())dialog.close()
  }
  back.onclick=leave
  dialog.oncancel=e=>{e.preventDefault();leave()}
  dialog.onclose=()=>{
    recorder?.dispose()
    app.destroy()
    dialog.remove()
  }
  document.body.append(dialog)
  dialog.showModal()
  $('bowl').focus({preventScroll:true})
}
