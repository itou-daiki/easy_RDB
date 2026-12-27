importScripts('vendor/sql-wasm.js','engine.js','sample.js');
const ready=initSqlJs({locateFile:file=>'vendor/'+file});
self.onmessage=async ({data:{sql,saved}})=>{
 let db;
 try{
   db=start(await ready,sample,saved);
   const result=query(db,sql);
   const counts=Object.fromEntries(Object.keys(sample).map(k=>[k,db.exec('SELECT count(*) FROM '+k)[0].values[0][0]]));
   postMessage({result,counts,changedDB:result.changed?db.export():null});
 }catch(e){postMessage({error:e.message})}
 finally{if(db)db.close()}
};
