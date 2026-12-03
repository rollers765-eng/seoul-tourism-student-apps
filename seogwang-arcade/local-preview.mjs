import {createServer} from 'node:http';
import worker from './dist/server/index.js';
import {database} from './sqlite-fixture.mjs';
const env={DB:database()};
const port=Number(process.env.PORT)||4173;
createServer(async(req,res)=>{
 try{const origin='http://'+req.headers.host;const chunks=[];for await(const chunk of req)chunks.push(chunk);
 const body=chunks.length?Buffer.concat(chunks):undefined;
 const result=await worker.fetch(new Request(origin+req.url,{method:req.method,headers:req.headers,...(body?{body}:{})}),env);
 res.writeHead(result.status,Object.fromEntries(result.headers));res.end(Buffer.from(await result.arrayBuffer()));
 }catch(e){res.writeHead(500);res.end(String(e));}
}).listen(port,'0.0.0.0',()=>console.log('Local rank preview '+port));
