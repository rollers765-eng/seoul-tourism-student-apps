import {DatabaseSync} from 'node:sqlite';
import {readFileSync} from 'node:fs';
export function database(){
 const sql=new DatabaseSync(':memory:');sql.exec(readFileSync(new URL('./drizzle/0000_arcade_weekly_rank.sql',import.meta.url),'utf8'));
 function statement(q){
  const stmt=sql.prepare(q);
  const bind=(...args)=>({run:()=>{const r=stmt.run(...args);return {meta:{changes:r.changes}}},all:()=>({results:stmt.all(...args)}),first:()=>stmt.get(...args)||null});
  return {bind};
 }
 return {prepare:statement,batch(items){sql.exec('BEGIN');try{const res=items.map(s=>s.run());sql.exec('COMMIT');return res;}catch(e){sql.exec('ROLLBACK');throw e;}}};
}
