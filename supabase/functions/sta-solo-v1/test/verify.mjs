import {configureStage, configureRules, replay} from '../core.mjs';
export function verifiedCampaign(week,logs,taxiRevision,legacy=0,previous=1,modes){
 if(!Array.isArray(logs)||logs.length!==5||logs.some(log=>!Array.isArray(log)||log.length>360))return null;
 let score=0,clear=0;
 for(let i=0;i<5;i++){
  const mode=modes?.[i]??(i<legacy?previous:taxiRevision);
  configureRules(mode);
  configureStage(i+1);
  const sim=replay(week,logs[i]);
  if(!sim||sim.done!=='success'||(mode>=26?sim.tick<sim.end||sim.tick>sim.deadline:sim.tick!==sim.end)||!Number.isSafeInteger(sim.score)||!Number.isSafeInteger(sim.clear))return null;
  score+=sim.score;clear+=sim.clear;
 }
 return score>=1&&score<=250000&&clear>=1&&clear<=500?{score,clear}:null;
}
