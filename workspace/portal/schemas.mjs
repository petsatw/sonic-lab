// One set of argument descriptions for /api and stdio clients.
const str={type:'string'},num={type:'number'},bool={type:'boolean'}
const index={type:'integer',minimum:0}
const rows={type:'array',items:index,minItems:1,uniqueItems:true}
const object=(properties,required=[])=>({type:'object',properties,required,additionalProperties:false})
const range={project:str,start:num,end:num,rows}
const required=['project','start','end']
const passage=object(range,required)
const fork={project:str,title:str,rev:index,borrowFields:str,
 fields:{type:'object',additionalProperties:{type:'array',items:{type:'array',minItems:2,maxItems:2,items:num}}}}
const performance={
 at:num,name:str,voice:{oneOf:[{enum:[2,3,4]},{type:'string',pattern:'^lab:(0[1-9]|[1-3][0-9]|40)$'}]},
 phrase:{type:'object',description:'{project,row,start,end}, {draft}, or {seconds,notes:[{at,dur,hz,force,curve?,hand?,join?}]}'},
 patch:{type:'object'},cents:num,bind:object({field:str,cents:num,force:num,control:index,target:num},['field'])
}
const step=(type,properties,keys)=>object({type:{const:type},...properties},['type',...keys])
const selection={start:num,end:num,rows}
const steps={type:'array',maxItems:64,items:{oneOf:[
 step('perform_phrase',performance,['at','phrase']),
 step('layer',{...range,at:num},[...required,'at']),
 step('adjust',{...selection,db:num,fadeIn:num,fadeOut:num},['start','end']),
 step('remove',selection,['start','end']),
 step('mix',{row:index,gainDb:num,mute:bool,solo:bool},['row'])
]}}
export const schemas={
 inventory:object({}),inspect_selection:object(range),
 extract_phrase:object({project:str,row:index,start:num,end:num,draft:str}),
 fork_arrangement:object({...fork,steps},['rev','project','title']),
 perform_phrase:object({...fork,...performance},['rev','project','title','at','phrase']),
 render_passage:object({...range,gainDb:num},required),
 analyze_passage:object({...range,otherRows:rows},required),
 compare_variations:object({a:passage,b:passage},['a','b']),
 record_observation:object({...range,rev:index,note:str,tags:{type:'array',items:str},hypothesis:str,evidence:str,
  kind:{enum:['measurement','prediction','agent','director']}},[...required,'rev','note']),
 recall:object({query:str}),lineage:object({project:str},['project'])
}
