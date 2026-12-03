const f=require('fs');f.mkdirSync('dist',{recursive:true});
let head=f.readFileSync('head.html','utf8').replace('__STYLE_V2__',f.readFileSync('v2.css','utf8')).replace('__POP_STYLE__',f.readFileSync('pop.css','utf8')).replace('</main><script>','</main><script src="./audio.js"></script><script>');
f.writeFileSync('dist/index.html',head+f.readFileSync('game.cjs','utf8')+f.readFileSync('rank-ui.js','utf8')+f.readFileSync('ui.js','utf8')+f.readFileSync('pop-game.cjs','utf8')+f.readFileSync('pop-ui.js','utf8')+'\n</script></body></html>\n');
