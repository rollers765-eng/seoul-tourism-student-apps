import {classicHandler} from './handler.mjs';

const url=Deno.env.get('SUPABASE_URL');
const key=Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
async function rpc(name:string,params:object){
 if(!url||!key)throw new Error('Missing server configuration');
 const response=await fetch(url+'/rest/v1/rpc/'+name,{
  method:'POST',headers:{apikey:key,Authorization:'Bearer '+key,'Content-Type':'application/json'},
  body:JSON.stringify(params),signal:AbortSignal.timeout(5000)
 });
 if(!response.ok)throw new Error('Rank storage unavailable');
 return response.json();
}

Deno.serve(classicHandler({
 start:(p_game:string,p_player:string,p_seed:number)=>rpc('arcade_classic_start',{p_game,p_player,p_seed}),
 round:(p_game:string,p_token:string,p_player:string)=>rpc('arcade_classic_round',{p_game,p_token,p_player}),
 board:(p_game:string,p_player:string|null)=>rpc('arcade_classic_board',{p_game,p_player}),
 save:(p_game:string,p_token:string,p_player:string,p_nickname:string,p_score:number)=>rpc('arcade_classic_save',{p_game,p_token,p_player,p_nickname,p_score})
}));
