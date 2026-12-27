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
if(typeof module!=='undefined') module.exports={start,query};
