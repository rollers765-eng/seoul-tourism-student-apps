const f=require('fs'),path=require('path');const types={'.html':'text/html; charset=utf-8','.js':'text/javascript; charset=utf-8','.webp':'image/webp','.mp3':'audio/mpeg'};
const assets={};
for(const r of ['index.html','audio.js','art/arcade-front.webp','audio/start.mp3','audio/perfect.mp3','audio/end.mp3','audio/record.mp3']){
 const item=[types[path.extname(r)],f.readFileSync('dist/'+r).toString('base64')]; assets['/'+r]=item;if(r==='index.html')assets['/']=item;
}
f.mkdirSync('dist/server',{recursive:true});f.writeFileSync('dist/server/index.js',f.readFileSync('game.cjs','utf8')+'\n'+f.readFileSync('rank-core.cjs','utf8')+'\nconst ASSETS = '+JSON.stringify(assets)+';\n'+f.readFileSync('rank-worker.mjs','utf8'));
