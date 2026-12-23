import {configureStage,configureRules,replay} from './core.mjs';
export function verifiedSolo(week,airport,log,rules=26){
 if(!Number.isInteger(airport)||airport<1||airport>5||!Array.isArray(log)||!log.length||log.length>360)return null;
 configureRules(rules);
 configureStage(airport);
 const sim=replay(week,log);
 if(!sim||sim.done!=='success'||sim.tick<sim.end||sim.tick>sim.deadline||!Number.isSafeInteger(sim.score)||sim.score<1||sim.score>50000||!Number.isSafeInteger(sim.clear)||sim.clear<1||sim.clear>100)return null;
 return {score:sim.score,clear:sim.clear,ticks:sim.tick};
}
