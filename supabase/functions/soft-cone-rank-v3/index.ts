import {rankHandler} from './handler.mjs';

const url=Deno.env.get('SUPABASE_URL');
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
async function rpc(name:string,params:object){
 if(!url||!key)throw new Error('Missing server configuration');
 const response=await fetch(url+'/rest/v1/rpc/'+name,{
  method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:JSON.stringify(params),signal:AbortSignal.timeout(7000)
 });
 if(!response.ok)throw new Error('Rank storage unavailable');
 return response.json();
}

Deno.serve(rankHandler({
 top:(period:string,startsOn:string)=>rpc('softcone_public_board',{p_period:period,p_start:startsOn}),
 save:(record:object)=>rpc('softcone_public_save_drawing',record)
}));
