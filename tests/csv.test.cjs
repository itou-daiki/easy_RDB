const {test}=require('node:test');
const assert=require('node:assert/strict');
const {parseCSV,convertCSV,encodeCSV,buildSelect}=require('../csv.js');
const {startCSV,query}=require('../engine.js');
const ready=require('sql.js')();
const parse=(text,types)=>convertCSV(parseCSV(text),types);
const fixture='\uFEFF番号,日付,金額,備考\r\n001,2026-12-01,0,"紙,赤"\r\n002,2026-12-02,"0",""\r\n003,2026-12-02,,NULL\r\n004,2026-12-03,100,"a""b\nc"\r\n';
test('見出しとデータを分離し、引用・先頭ゼロ・欠損・型を区別する',()=>{
 assert.deepEqual(parse(fixture),{columns:['番号','日付','金額','備考'],values:[
  ['001','2026-12-01',0,'紙,赤'],['002','2026-12-02','0',''],
  ['003','2026-12-02',null,null],['004','2026-12-03',100,'a"b\nc']]});
 assert.deepEqual(parse('A,B,C\n1,"10",99999999999999999',['text','number','auto']).values,[['1',10,'99999999999999999']]);
 assert.throws(()=>parse('A\n0\n一',['number']),/3.*A/);
 assert.deepEqual(parse('A\n\n""\n"NULL"\n').values,[[null],[''],['NULL']]);
 assert.deepEqual(parse('ID\n09\n12\n15').values,[['09'],['12'],['15']]);
});
test('壊れたレコード、曖昧な見出し、上限超過は取り込まない',()=>{
 for(const csv of ['',',b','ID,id','rowid','a\n"oops','a\n"a"b','a\nb"c','a,b\n1','a\n\x00','a\n'+'1\n'.repeat(1001)])assert.throws(()=>parse(csv),csv.slice(0,30));
 for(const x of ['=1+1','  @SUM(1)','＋1','\t=1','-cmd','+cmd',new Uint8Array([1]),Infinity,9007199254740992]){
  assert.throws(()=>encodeCSV({columns:['列'],values:[[x]]}));
 }
 assert.throws(()=>encodeCSV({columns:['id','id'],values:[]}),/AS/);
 assert.throws(()=>encodeCSV({columns:['=1+1'],values:[]}));
});
test('型を含めて往復できる（固定シードで異なる列数・行数・複数行セルを生成）',()=>{
 let n=1297;
 const pick=a=>a[(n=(Math.imul(n,1664525)+1013904223)>>>0)%a.length];
 const cells=[0,null,'',1.5,1e-7,-1,'0','001','NULL','a"b','X,\nY','題材\r\n😀',' x ','\uFEFF','a\rb','3.0','"','カンマ,','O\'Brien'];
 for(let i=0;i<160;i++){
  const columns=Array.from({length:pick([1,2,3,6,9])},(_,j)=>'列,"'+j);
  const values=Array.from({length:pick([0,1,3,7,12])},()=>columns.map(()=>pick(cells)));
  assert.deepEqual(parse(encodeCSV({columns,values})),{columns,values});
 }
});
test('型の混在、列名と値の引用を含む条件をSQLiteで照合する',async t=>{
 const rows=parse(fixture);
 const db=startCSV(await ready,rows);
 t.after(()=>db.close());
 const run=(op,value)=>query(db,buildSelect(rows,'金額',op,value)).values.map(row=>row[0]);
 assert.deepEqual(run('>','0'),['004']);
 assert.deepEqual(run('>=','0'),['001','004']);
 assert.deepEqual(run('=','"0"'),['002']);
 assert.deepEqual(run('null',''),['003']);
 assert.deepEqual(query(db,buildSelect(rows,'金額','>=','0',true)).values.map(row=>row[0]),[1,4]);
 assert.deepEqual(query(db,buildSelect(rows,'日付','>=','2026-12-02')).values.map(x=>x[0]),['002','003','004']);
 assert.deepEqual(query(db,'SELECT COUNT(金額),COUNT(DISTINCT 金額) FROM data').values,[[3,3]]);
 assert.deepEqual(query(db,'SELECT * FROM data').values,rows.values);
 const weird=parse('"a""b",select\nO\'Brien,1\n中,2');
 const other=startCSV(await ready,weird);
 t.after(()=>other.close());
 assert.deepEqual(query(other,buildSelect(weird,'a"b','contains',"'")).values,[["O'Brien",1]]);
 assert.deepEqual(query(other,buildSelect(weird,'select','=','1 OR 1=1')).values,[]);
});
