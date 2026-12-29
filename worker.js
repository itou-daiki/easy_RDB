importScripts('vendor/sql-wasm.js','engine.js','sample.js','practice.js');
const ready=initSqlJs({locateFile:file=>'vendor/'+file});
self.onmessage=async ({data:{sql,saved,small}})=>{
 let db;
 try{
   db=start(await ready,small?smallSample:sample,saved);
   const result=query(db,sql);
   const counts=Object.fromEntries(Object.keys(sample).map(k=>[k,db.exec('SELECT count(*) FROM '+k)[0].values[0][0]]));
   const trace=traceLesson(db,sql,result);
   let state;
   if(result.changed){
    const preview=table=>db.exec('SELECT * FROM '+table+' ORDER BY id LIMIT 30').map(({columns,values})=>
      values.map(row=>Object.fromEntries(columns.map((key,i)=>[key,row[i]])))).flat();
    const source={users:preview('users'),orders:preview('orders')};
    state={counts,source,db:db.export()};
   }
   postMessage({result,trace,state});
 }catch(e){postMessage({error:e.message})}
 finally{if(db)db.close()}
};
