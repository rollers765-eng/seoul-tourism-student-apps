import {configureStage, configureRules, replay} from './core.mjs';
export function verifiedStage(week,stage,log,mode){
 if(!Number.isInteger(stage)||stage<1||stage>5||!Array.isArray(log)||log.length>360)return null;
 configureRules(mode);
 configureStage(stage);
 const sim=replay(week,log);
 if(!sim||sim.done!=='success'||(mode>=26?sim.tick<sim.end||sim.tick>sim.deadline:sim.tick!==sim.end)||!Number.isSafeInteger(sim.score)||!Number.isSafeInteger(sim.clear))return null;
 return {score:sim.score,clear:sim.clear};
}
export function campaignTotal(stages){
 let score=0,clear=0;
 for(const s of stages){if(!s)return null;score+=s.score;clear+=s.clear;}
 return score>=1&&score<=250000&&clear>=1&&clear<=500?{score,clear}:null;
}
export function verifiedCampaign(week,logs,taxiRevision,legacy=0,previous=1,modes){
 if(!Array.isArray(logs)||logs.length!==5||logs.some(log=>!Array.isArray(log)||log.length>360))return null;
 const stages=[];
 for(let i=0;i<5;i++){
  const s=verifiedStage(week,i+1,logs[i],modes?.[i]??(i<legacy?previous:taxiRevision));
  if(!s)return null;
  stages.push(s);
 }
 return campaignTotal(stages);
}
