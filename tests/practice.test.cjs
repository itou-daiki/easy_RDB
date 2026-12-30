const {test, before} = require('node:test');
const assert = require('node:assert/strict');
const {start, query} = require('../engine.js');
const {smallSample, lessons, traceLesson, rowChanges, countColumn, comparisonBase, uniqueRowNumber} = require('../practice.js');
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
 const wrongKey=lessons.join.sql.replace('u.id = o.user_id','u.id = o.id');
 assert.equal(traceLesson(db,wrongKey,query(db,wrongKey)),null);
});

test('同じ列の行を値と個数で比較し、並び替えやNULLを誤認しない',()=>{
 const a={columns:['値'],values:[[null],['NULL'],[0],[0]]};
 const b={columns:['値'],values:[[0],['NULL'],['0'],['']]};
 assert.deepEqual(rowChanges(a,b),{added:[['0'],['']],removed:[[null],[0]]});
 assert.deepEqual(rowChanges(a,{...a,values:a.values.slice().reverse()}),{added:[],removed:[]});
 assert.equal(rowChanges(a,{...b,columns:['別の列']}),null);
});

test('同じ文・同じ結果の再実行だけ比較の基準を維持する',()=>{
 const run=(sql,values,columns=['値'])=>({sql,result:{columns,values}});
 const base=run('A',[[1]]),last=run('B',[[1],[null],[0]]);
 const book={previous:last,baseline:base};
 assert.equal(comparisonBase({},last),undefined);
 assert.equal(comparisonBase({previous:last},last),undefined);
 assert.equal(comparisonBase(book,run('B',[[1],[null],[0]])),base);
 assert.equal(comparisonBase(book,run('C',last.result.values)),last);
 for(const next of [run('B',[[1],[0],[null]]),run('B',[[1],[null],['0']]),run('B',[[1],[Infinity],[0]]),run('B',[[1]]),run('B',last.result.values,['別名'])]){
  assert.equal(comparisonBase(book,next),last);
 }
});

test('差分の行番号は一意に対応する場合だけ付ける。NULL、文字、空文字を区別する',()=>{
 const rows=[[25],[null],['NULL'],[25],[''],[0],['0']];
 assert.equal(uniqueRowNumber(rows,[25]),null);
 assert.equal(uniqueRowNumber(rows,[26]),null);
 for(const n of [2,3,5,6,7])assert.equal(uniqueRowNumber(rows,rows[n-1]),n);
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

test('元表と同じ行数でも、注文した人数は社員IDで区別する',t=>{
 const seed={
  ...smallSample,
  users:[{id:1,name:'A'},{id:2,name:'B'},{id:3,name:'C'}],
  orders:[{id:21,user_id:1},{id:22,user_id:1},{id:23,user_id:2}]
 };
 const db=start(SQL,seed);
 t.after(()=>db.close());
 const trace=sql=>traceLesson(db,sql,query(db,sql));
 const sql=lessons.join.sql;
 const result=trace(sql);
 assert.match(result.note,/3行.*2人/);
 assert.match(result.note,/A.*2件/);
 assert.match(result.note,/C.*注文.*な/);
 const reverse=trace(sql.replace('ORDER BY o.id','ORDER BY o.id DESC'));
 assert.deepEqual(reverse.links,{1:[2,3],2:[1]});
 assert.deepEqual(reverse.orderLinks[23],[1]);
 const filter=trace(sql.replace('ORDER BY','WHERE o.id >= 22 ORDER BY'));
 assert.match(filter.note,/2行.*2人/);
 assert.doesNotMatch(filter.note,/2件/);
 const left=trace(sql.replace('JOIN','LEFT JOIN'));
 assert.match(left.note,/4行.*3人/);
 assert.match(left.note,/NULL/);
 assert.deepEqual(left.links[3],[1]);
 assert.equal(left.orderLinks.null,undefined);
 const none=trace(sql.replace('ORDER BY','WHERE 0 ORDER BY'));
 assert.match(none.note,/0行.*0人/);
 assert.doesNotMatch(none.note,/A.*2件/);
});

test('表示した結果の列を数える。NULL、空文字、文字列と数、重複をSQLiteと照合',t=>{
 const db=start(SQL,smallSample);
 t.after(()=>db.close());
 const data="SELECT NULL AS v UNION ALL SELECT NULL UNION ALL SELECT '' UNION ALL SELECT 'NULL' UNION ALL SELECT 0 UNION ALL SELECT '0' UNION ALL SELECT 0.0 UNION ALL SELECT ''";
 for(const sql of [data,data+' LIMIT 0','SELECT age AS v FROM users WHERE age IS NULL']){
  const rows=query(db,sql).values;
  const [total,present,distinct]=query(db,'SELECT COUNT(*), COUNT(v), COUNT(DISTINCT v) FROM ('+sql+')').values[0];
  assert.deepEqual(countColumn(rows,0),{total,present,distinct});
 }
});

test('結果にある社員ID・注文IDで対応を決める。別名や同姓同名で人数を推測しない',t=>{
 const db=start(SQL,smallSample);
 t.after(()=>db.close());
 const trace=sql=>traceLesson(db,sql,query(db,sql));
 query(db,"UPDATE users SET name='同名'");
 const base=' FROM users u INNER JOIN orders o ON u.id=o.user_id';
 const sql='SELECT DISTINCT o.id, u.name, u.id'+base;
 const r=trace(sql);
 assert.equal(r.personColumn,2);
 assert.deepEqual(r.fields,['o.id','u.name','u.id']);
 assert.match(r.note,/5行.*3人.*DISTINCT/);
 assert.deepEqual(r.links[2],[1,2,3]);
 for(const q of ['SELECT u.name AS 社員ID, o.id'+base,sql+' UNION ALL SELECT 1, 2, 3',sql+' OR 1=1',sql+' GROUP BY u.id']){
  assert.equal(trace(q),null,q);
 }
 assert.equal(trace('SELECT COUNT(*),COUNT(DISTINCT u.id)'+base),null);
 assert.equal(trace('SELECT DISTINCT u.id'+base),null);
 query(db,'DELETE FROM orders');
 assert.match(trace(sql).note,/0行.*0人/);
 assert.match(trace(sql.replace('INNER','LEFT')).note,/4行.*4人.*NULL/);
});
