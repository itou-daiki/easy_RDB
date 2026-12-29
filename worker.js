importScripts('vendor/sql-wasm.js','engine.js','sample.js','practice.js');
const ready=initSqlJs({locateFile:file=>'vendor/'+file});
self.onmessage=async ({data:{sql,saved,small,csv,importTable}})=>{
 let db;
 try{
   const SQL=await ready;
   if(importTable){
    db=startCSV(SQL,importTable);
    postMessage({db:db.export()});
    return;
   }
   db=start(SQL,small?smallSample:sample,saved);
   const tables=csv?['data']:Object.keys(sample);
   const before=operation(sql)==='SELECT'?null:snapshot(db,tables);
   const result=query(db,sql);
   const trace=csv?null:traceLesson(db,sql,result);
   let state;
   if(result.changed){
    const after=snapshot(db,tables);
    result.diff=describeChanges(before,after,result);
    if(result.diff.summary){
     const counts={},source={};
     for(const [name,{columns,rows}] of Object.entries(after)){
      counts[name]=rows.size;
      source[name]=csv?{columns,values:[...rows.values()],ids:[...rows.keys()]}:
       [...rows.values()].slice(0,30).map(row=>Object.fromEntries(columns.map((key,i)=>[key,row[i]])));
     }
     state={counts,source,db:db.export()};
    }
   }
   postMessage({result,trace,state});
 }catch(e){postMessage({error:e.message})}
 finally{if(db)db.close()}
};
