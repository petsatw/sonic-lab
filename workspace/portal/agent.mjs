// JSON in, JSON or a WAV on stdout. No shell or filesystem access from requests.
import {createInterface} from 'node:readline'
const origin='http://127.0.0.1:'+Number(process.env.SONIC_PORT||8801)
async function invoke(command){
 const r=await fetch(origin+(command?'/api/commands':'/api'),command?{
  method:'POST',headers:{Origin:origin,'Content-Type':'application/json'},body:JSON.stringify(command)
 }:{})
 if(r.status===404)throw Error('This portal has no command API. Save edits and restart the studio.')
 if(!r.ok)throw Error(await r.text())
 if(r.headers.get('content-type')==='audio/wav')return Buffer.from(await r.arrayBuffer())
 return r.json()
}
async function mcp(){
 const catalog=await invoke()
 const tools=Object.entries(catalog.commands).map(([name,description])=>({
  name,description:description+(name==='fork_arrangement'?' '+JSON.stringify(catalog.steps)+' '+catalog.fields:''),
  inputSchema:catalog.schemas[name],annotations:{readOnlyHint:!['fork_arrangement','perform_phrase','record_observation'].includes(name),destructiveHint:false}
 }))
 tools.push({name:'catalog',description:'List commands, units and instruments.',inputSchema:{type:'object'}})
 const send=obj=>console.log(JSON.stringify({jsonrpc:'2.0',...obj}))
 for await(const line of createInterface({input:process.stdin})){
  let id=null
  try{
   const request=JSON.parse(line)
   id=request.id
   if(id===undefined)continue
   const {method,params}=request
   if(method==='initialize')send({id,result:{protocolVersion:'2025-06-18',capabilities:{tools:{}},serverInfo:{name:'sonic-laboratory',version:'1.0.0'}}})
   else if(method==='ping')send({id,result:{}})
   else if(method==='tools/list')send({id,result:{tools}})
   else if(method==='tools/call'){
    const {name,arguments:args={}}=params
    if(!tools.some(t=>t.name===name))throw Error('Unknown tool')
    const result=name==='catalog'?catalog:await invoke({...args,command:name})
    const content=Buffer.isBuffer(result)?{type:'audio',mimeType:'audio/wav',data:result.toString('base64')}:{type:'text',text:JSON.stringify(result)}
    send({id,result:{content:[content]}})
   }else send({id,error:{code:-32601,message:'Unknown method'}})
  }catch(e){send({id,error:{code:-32602,message:e.message}})}
 }
}
try{
 const arg=process.argv[2]
 if(arg==='--mcp')await mcp()
 else{
  let raw=arg
  if(arg==='-'){raw='';for await(const chunk of process.stdin)raw+=chunk}
  const result=await invoke(raw?JSON.parse(raw):undefined)
  if(Buffer.isBuffer(result)){
   if(process.stdout.isTTY)throw Error('Redirect stdout to a .wav file')
   process.stdout.write(result)
  }else console.log(JSON.stringify(result,null,2))
 }
}catch(e){console.error(e.message,e.cause?.message??'');process.exitCode=1}
