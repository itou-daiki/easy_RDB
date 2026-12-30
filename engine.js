'use strict';
function start(SQL,seed,saved){
 const db = new SQL.Database(saved);
 db.run('PRAGMA foreign_keys = ON');
 if (!saved) {
   db.run(`CREATE TABLE departments(id INTEGER PRIMARY KEY, name TEXT NOT NULL UNIQUE, manager TEXT);
   CREATE TABLE users(id INTEGER PRIMARY KEY, name TEXT NOT NULL, email TEXT, age INTEGER, department TEXT REFERENCES departments(name) ON UPDATE CASCADE);
   CREATE TABLE orders(id INTEGER PRIMARY KEY, user_id INTEGER NOT NULL REFERENCES users(id),product_name TEXT, price INTEGER, order_date TEXT);`);
   for(const table of ['departments','users','orders']){
     const rows=seed[table];
     const keys=Object.keys(rows[0]);
     const stmt=db.prepare(`INSERT INTO ${table}(${keys}) VALUES (${keys.map(()=>'?')})`);
     try{for(const row of rows)stmt.run(keys.map(k=>row[k]));}
     finally {stmt.free();}
   }
 }
 return db;
}
function startCSV(SQL,{columns,values}){
 const db=new SQL.Database();
 try{
  // No type affinity. SQLite must not turn a string like "001" into the integer 1.
  const names=columns.map(name=>'"'+name.replaceAll('"','""')+'"');
  db.run('CREATE TABLE data ('+names.join(', ')+')');
  const stmt=db.prepare('INSERT INTO data VALUES ('+columns.map(()=>'?')+')');
  try{for(const row of values)stmt.run(row)}
  finally{stmt.free()}
  return db;
 }catch(error){db.close();throw error}
}
function operation(sql){
 const first=sql.replace(/^(?:\s+|;|--[^\n]*(?:\n|$)|\/\*[\s\S]*?\*\/)+/,'');
 return first.match(/^(SELECT|UPDATE|DELETE|INSERT)\b/i)?.[1].toUpperCase();
}
function query(db,sql){
 const kind=operation(sql);
 if(!kind)throw Error('SELECT、INSERT、UPDATE、DELETE のどれかを１文入力してください。');
 // SQLite に区切りを判定させ、文字列やコメント内のセミコロンは区切らない。
 let count=0;
 for(const statement of db.iterateStatements(sql)){
   if(++count>1)throw Error('１回に１文ずつ実行してください。');
 }
 if(!count)throw Error('実行する文がありません。');
 const stmt=db.prepare(sql);
 const values=[];
 try{
   const columns=stmt.getColumnNames();
   while(stmt.step()){
    if(values.length>=1000)throw Error('結果が1,000行を超えました。WHERE か LIMIT で絞り込んでください。');
    values.push(stmt.get());
   }
   return {kind,values,columns,changed:kind==='SELECT'?0:db.getRowsModified()};
 } finally {stmt.free();}
}
// Only run for writes. SQLite's changes() excludes foreign key cascades.
function snapshot(db,tables){
 return Object.fromEntries(tables.map(name=>{
  const {columns}=query(db,'SELECT * FROM '+name+' LIMIT 0');
  // Preserve SQLite's 1 versus 1.0 and compare blob contents, not JS references.
  const quoted=columns.map(key=>'quote("'+key.replaceAll('"','""')+'")');
  const {values}=query(db,'SELECT rowid, *, '+quoted.join(',')+' FROM '+name+' ORDER BY rowid');
  const rows=new Map(),literals=new Map();
  for(const [id,...row] of values){
   if(!Number.isSafeInteger(id))throw Error('行番号が大きすぎるため、安全に変更を確認できません。');
   rows.set(id,row.slice(0,columns.length));
   literals.set(id,row.slice(columns.length));
  }
  return [name,{columns,rows,literals}];
 }));
}
function describeChanges(before,after,result={}){
 const summary=[],detail=[],groups=[];
 for(const [name,{columns,literals:rows}] of Object.entries(before)){
  const next=after[name].literals,examples=[],preview=[],key=name==='data'?'rowid':'id';
  const gone=[...rows.keys()].filter(id=>!next.has(id));
  const added=[...next.keys()].filter(id=>!rows.has(id));
  // Only pair two different keys when a single UPDATE proves the correspondence.
  const moved=result.kind==='UPDATE'&&result.changed===1&&gone.length===1&&added.length===1;
  let count=0;
  for(const id of [...rows.keys(),...(moved?[]:added)]){
   const newId=moved&&id===gone[0]?added[0]:id;
   const a=rows.get(id),b=next.get(newId);
   const changed=columns.map((_,i)=>i).filter(i=>!a||!b||a[i]!==b[i]);
   if(!changed.length&&id===newId)continue;
   if(++count>2)continue;
   const fields=changed.filter(i=>name==='data'||columns[i]!=='id').map(i=>({
    key:columns[i],before:a?.[i],after:b?.[i]
   }));
   const type=!a?'追加':!b?'削除':'変更';
   const label=type+' '+key+'='+id+(id===newId?'':' → '+newId);
   preview.push({label,fields});
   const values=fields.map(f=>f.key+' '+(a&&b?f.before+' → '+f.after:f.before??f.after));
   examples.push(label+'　'+values.join('、'));
  }
  if(count){
   let title=name+' '+count+'行';
   if(!moved&&gone.length&&added.length){
    title=name+'（'+key+'の消失 '+gone.length+'件、追加 '+added.length+'件、同じ'+key+'の変更 '+(count-gone.length-added.length)+'件）';
   }
   summary.push(title);
   groups.push({title,rows:preview,more:count-preview.length});
   detail.push(title,...examples);
   if(count>examples.length)detail.push('ほか'+(count-examples.length)+'行');
  }
 }
 return {summary:summary.join('、'),detail:detail.join('\n'),groups};
}
if(typeof module!=='undefined') module.exports={start,startCSV,query,snapshot,describeChanges};
