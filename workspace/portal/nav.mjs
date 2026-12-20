const groups=[
 ['Play', [['Instrument library','library/'],['Family player','instruments/'],['Expeditions','expeditions/'],['Pearl Tide','expeditions/pearl/'],['Rime Rift','expeditions/rime/'],['Tar Mirror','expeditions/tar/'],['Plasma','plasma/'],['Perform Salt Embers','plasma/Perform.html']]],
 ['Behaviors',[['Explore behaviors','montage/#new~behaviors'],['Hear Soundings','expeditions/#trio']]],
 ['Compose',[['New arrangement','montage/#new'],['Montage','montage/']]]
]
const path=location.pathname
if(path==='/'&&/^#[a-z0-9-]+(@[.\d]+|~[a-f\d]{32})?$/i.test(location.hash))location.replace('/montage/'+location.hash)
const root=document.querySelector('sonic-nav').attachShadow({mode:'open'})
const brand='<svg viewBox="0 0 30 24" width="26" height="22" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M2 10v4m5-8v12M12 2v20M17 7v10m5-13v16m5-11v6"/></svg>'
root.innerHTML=`<style>
:host{display:block;position:relative;z-index:9000;flex:none;text-align:left;letter-spacing:0;text-transform:none;color:#ced7df;background:#10151b;font:13px/1.3 system-ui,sans-serif;isolation:isolate}
nav{display:flex;align-items:center;gap:clamp(2px,1.6vw,28px);border-bottom:1px solid #ffffff19;padding:0 clamp(8px,3vw,52px);height:44px;box-sizing:border-box}
a,summary{cursor:pointer;text-decoration:none;color:inherit;display:flex;align-items:center;gap:9px}
nav>a{margin-right:auto;font-weight:600;white-space:nowrap}
svg,a:hover,summary:hover,[aria-current],details[open]{color:#9de6d2}
summary{list-style:none;padding:10px 6px;font-weight:500}
summary::-webkit-details-marker{display:none}
summary:after{content:"";width:5px;height:5px;transform:rotate(45deg);border:solid currentColor;border-width:0 1px 1px 0;margin-top:-3px}
details{position:relative}section{position:absolute;right:0;top:40px;padding:6px;width:200px;border:1px solid #36404a;border-radius:10px;background:#151e27;box-shadow:0 16px 46px #03090f80;color:#e5e8ef}
section a{padding:11px 12px;border-radius:5px}section a:hover{background:#203039}
@media(max-width:600px){nav>a span{display:none}details{position:static}section{top:44px;right:5px}}
</style><nav aria-label="Sonic Laboratory"><a href="/" aria-label="Sonic Laboratory home">${brand}<span>Sonic Laboratory</span></a>
${groups.map(([label,links])=>`<details><summary ${links.some(([,url])=>path==='/'+url)?'aria-current="true"':''}>${label}</summary><section>${links.map(([text,url])=>`<a href="/${url}" ${path==='/'+url?'aria-current="page"':''}>${text}</a>`).join('')}</section></details>`).join('')}
</nav>`
const menus=[...root.querySelectorAll('details')]
const close=except=>menus.forEach(el=>{if(el!==except)el.open=false})
for(const menu of menus)menu.ontoggle=()=>{if(menu.open)close(menu)}
document.addEventListener('click',e=>{if(e.target!==root.host)close()})
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()})
root.addEventListener('click',e=>{
 const link=e.target.closest('a')
 if(!link)return
 close()
 if(path==='/montage/'&&link.pathname===path&&link.hash&&link.hash!==location.hash){
  e.preventDefault();location.href=link.href;location.reload()
 }
})
