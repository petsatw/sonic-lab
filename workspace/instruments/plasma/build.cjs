const fs=require('fs');
const load=path=>fs.readFileSync(__dirname+'/src/'+path,'utf8');
const engine=load('voices.js')+'\n'+load('sound.js')+'\n'+load('encode.js');
const stats=JSON.parse(fs.readFileSync(__dirname+'/measurements.json')).map(({lufs,bars})=>({trim:Math.min(0,-23.6-lufs),bars}));
const script='const engine='+JSON.stringify(engine)+', stats='+JSON.stringify(stats)+';\n'+load('voices.js')+'\n'+load('results.js')+'\n'+load('app.js')+'\n'+load('sync.js');
new Function(script);
const html=load('page.html').replace('/*CSS*/',()=>load('theme.css')).replace('/*DATA*/','').replace('/*APP*/',()=>script);
const studio=__dirname+'/../../';
const player='const engineSource='+JSON.stringify(fs.readFileSync(studio+'studio/plasma.cjs','utf8'))+';\n'+
 'const examples='+fs.readFileSync(studio+'instruments/plasma/gestures.json','utf8')+';\n'+
 load('performance-data.js')+'\n'+load('perform.js');
new Function(player);
const perform=load('perform.html').replace('/*SCRIPTS*/',()=>player);
module.exports={'Plasma.html':html,'Perform.html':perform};
