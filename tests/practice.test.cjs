const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const {start, query} = require('../engine.js');
const {smallSample, lessons, traceLesson, rowChanges} = require('../practice.js');
let SQL;
before(async()=>{ SQL=await require('sql.js')(); });

test('4人の元表から境界とNULLを追える。主キーの重複では表を変えない', t=>{
 const db=start(SQL,smallSample);
 t.after(()=>db.close());
 const run=key=>query(db,lessons[key].sql);
 assert.deepEqual(run('above').values,[[3,'緑川',26]]);
 assert.deepEqual(run('atLeast').values,[[2,'赤木',25],[3,'緑川',26]]);
 assert.deepEqual(run('equalNull').values,[]);
 assert.deepEqual(run('isNull').values,[[4,'白井',null]]);
 assert.throws(()=>run('duplicate'),/UNIQUE constraint failed: users.id/);
 assert.deepEqual(query(db,'SELECT COUNT(*), COUNT(age) FROM users').values,[[4,3]]);
});

test('結合と集計の説明が現在の行を反映し、自由なSQLには例の説明を流用しない', t=>{
 const db=start(SQL,smallSample);
 t.after(()=>db.close());
 function trace(key){
  const sql=lessons[key].sql;
  return traceLesson(db,sql,query(db,sql));
 }
 const joined=trace('join');
 assert.deepEqual(joined.links[2],[1,2,3]);
 assert.deepEqual(joined.orderLinks[13],[3]);
 assert.equal(joined.links[4],undefined);
 assert.match(joined.note,/4人.*5行/);
 assert.deepEqual(trace('groups').links[2],[1]);
 const filtered=trace('filtered');
 assert.match(filtered.note,/WHERE.*2人.*営業部.*1人.*開発部.*1人.*HAVING.*0/);
 assert.deepEqual(filtered.links,{});
 assert.deepEqual(filtered.belowMinimum,[2,3]);
 query(db,'UPDATE users SET age=25 WHERE id=1');
 assert.deepEqual(trace('filtered').links,{1:[1],2:[1]});
 query(db,'DELETE FROM orders WHERE id=11');
 assert.deepEqual(trace('join').links[2],[1,2]);
 assert.equal(traceLesson(db,lessons.join.sql.replace('JOIN','LEFT JOIN'),{}),null);
});

test('同じ列の行を値と個数で比較し、並び替えやNULLを誤認しない',()=>{
 const a={columns:['値'],values:[[null],['NULL'],[0],[0]]};
 const b={columns:['値'],values:[[0],['NULL'],['0'],['']]};
 assert.deepEqual(rowChanges(a,b),{added:[['0'],['']],removed:[[null],[0]]});
 assert.deepEqual(rowChanges(a,{...a,values:a.values.slice().reverse()}),{added:[],removed:[]});
 assert.equal(rowChanges(a,{...b,columns:['別の列']}),null);
});

test('通常の表でも部署の集計順と注文の行番号を実際の結果に合わせる', t=>{
 const db=start(SQL,require('../sample.js'));
 t.after(()=>db.close());
 for(const key of ['allGroups','allOrders']){
  const sql=lessons[key].sql;
  const result=query(db,sql);
  const trace=traceLesson(db,sql,result);
  if(key==='allGroups'){
   assert.deepEqual(trace.links[1],[1]);
   assert.deepEqual(trace.links[2],[2]);
   assert.equal(Object.keys(trace.links).length,20);
  }else{
   assert.equal(Object.keys(trace.orderLinks).length,30);
   assert.equal(trace.links[1].length,3);
   assert.equal(result.columns.at(-1),'price');
  }
 }
});
