'use strict';

// Both sets use the same SQLite schema, including primary and foreign keys.
const smallSample={
 users:[
  {id:1,name:'青井',age:24,department:'営業部'},
  {id:2,name:'赤木',age:25,department:'営業部'},
  {id:3,name:'緑川',age:26,department:'開発部'},
  {id:4,name:'白井',age:null,department:'開発部'}
 ],
 orders:[
  {id:11,user_id:2,product_name:'本',price:500},
  {id:12,user_id:2,product_name:'紙',price:100},
  {id:13,user_id:2,product_name:'筆',price:300},
  {id:14,user_id:1,product_name:'紙',price:100},
  {id:15,user_id:3,product_name:'本',price:500}
 ],
 departments:[{id:1,name:'営業部'},{id:2,name:'開発部'}]
};

const employeeSQL='SELECT id, name, age\nFROM users\nWHERE age ';
const lessons={
 above:{sql:employeeSQL+'> 25;', prompt:'25歳より上です。25歳の人は入りますか？', next:'atLeast', action:'25歳以上に変える'},
 atLeast:{sql:employeeSQL+'>= 25;', prompt:'25歳以上です。どの人が加わりますか？', next:'above', action:'25歳より上に戻す'},
 equalNull:{sql:employeeSQL+'= NULL;', prompt:'年齢が未入力の人を「= NULL」で探せますか？', next:'isNull', action:'IS NULL に変える'},
 isNull:{sql:employeeSQL+'IS NULL;', prompt:'年齢が未入力の人は誰ですか？', next:'equalNull', action:'= NULL と比べる'},
 duplicate:{sql:"INSERT INTO users (id, name)\nVALUES (2, '山本');",prompt:'社員表の id を見て、2 をもう一度使えるか予想しましょう。', next:'autoId',action:'id を自動で付ける'},
 autoId:{sql:"INSERT INTO users (name)\nVALUES ('山本');",prompt:'id を省くと、SQLite が未使用の番号を付けます。'}
};

const groupSQL='SELECT department, COUNT(*) AS 人数\nFROM users\n';
const groupEnd='GROUP BY department\nHAVING COUNT(*) >= 2\nORDER BY department;';
lessons.groups={sql:groupSQL+groupEnd,prompt:'社員が2人以上の部署は、いくつありますか？',next:'filtered',action:'先に25歳以上に絞る'};
lessons.filtered={sql:groupSQL+'WHERE age >= 25\n'+groupEnd,prompt:'25歳以上の社員が2人以上いる部署は、いくつありますか？',next:'groups',action:'年齢の条件を外す'};
const orderSQL='SELECT u.id AS 社員ID,\n  u.name AS 氏名, o.id AS 注文ID,\n  o.product_name';
const orderEnd='\nFROM users AS u\nJOIN orders AS o ON u.id = o.user_id\nORDER BY o.id;';
lessons.join={
 sql:orderSQL+' AS 商品'+orderEnd,
 prompt:'結合すると何行になりますか？　社員は何人ですか？'
};
lessons.allGroups={sql:groupSQL+'GROUP BY department\nORDER BY 人数 DESC;',prompt:'1行は社員1人ですか、それとも1つの部署ですか？'};
lessons.allOrders={
 sql:orderSQL+', o.price'+orderEnd,
 prompt:'社員の id と注文の user_id を合わせると、何行・何人になりますか？'
};

// Only explain known examples. Do not infer the origin of arbitrary SQL from column names.
function lessonKey(sql){
 if(sql.includes("'"))return Object.keys(lessons).find(k=>lessons[k].sql===sql.trim());
 const normalize=s=>s.trim().replace(/;$/,'').trim().replace(/\s+/g,' ').replace(/\s*(>=|>|=|,)\s*/g,'$1').toUpperCase();
 const key=normalize(sql);
 return Object.keys(lessons).find(k=>normalize(lessons[k].sql)===key);
}
// Accept only direct columns from the two known tables, with both keys present.
// Never trust an output label alone, or execute edited SQL again to build a trace.
function joinedColumns(sql){
 const text=sql.trim().replace(/;$/,'').replace(/\s+/g,' ');
 const match=/^SELECT (DISTINCT )?(.+?) FROM users (?:AS )?u (?:(?:LEFT(?: OUTER)?|INNER) )?JOIN orders (?:AS )?o ON u\.id\s*=\s*o\.user_id(.*)$/i.exec(text);
 if(!match)return null;
 const [,distinct,columns,tail]=match;
 if(tail&&!/^ (WHERE|ORDER BY|LIMIT) /i.test(tail))return null;
 if(/\b(SELECT|UNION|INTERSECT|EXCEPT|GROUP|HAVING|JOIN)\b|--|\/\*/i.test(tail))return null;
 const fields=columns.split(',').map(column=>{
  const part=/^([uo]\.\w+)(?: (?:AS )?[\w\u3040-\u9fff]+)?$/i.exec(column.trim());
  return part?.[1].toLowerCase();
 });
 if(fields.includes(undefined)||!fields.includes('u.id')||!fields.includes('o.id'))return null;
 return {columns:fields,user:fields.indexOf('u.id'),order:fields.indexOf('o.id'),name:fields.indexOf('u.name'),
  distinct:!!distinct,limited:/\b(WHERE|LIMIT)\b/i.test(tail)};
}
function traceJoin(db,rows,fields,total){
 const links={},orderLinks={};
 const {user,order,name}=fields;
 for(const [i,row] of rows.entries()){
  if(!Number.isSafeInteger(row[user])||(row[order]!==null&&!Number.isSafeInteger(row[order])))return null;
  (links[row[user]]??=[]).push(i+1);
  if(row[order]!==null)orderLinks[row[order]]=[i+1];
 }
 const label=(id,n)=>n?n+'（ID '+id+'）':'社員ID '+id;
 let note='元表の社員'+total+'人 → 結果は'+rows.length+'行・'+Object.keys(links).length+'人（社員IDで集計）。';
 const repeated=rows.find(row=>links[row[user]].length>1);
 if(repeated){
  const n=links[repeated[user]].length;
  note+=label(repeated[user],repeated[name])+'は注文'+n+'件で'+n+'行。';
  if(fields.distinct)note+='DISTINCT でも注文IDが違えば別の行です。';
 }
 const unmatched=rows.find(row=>row[order]===null);
 if(unmatched){
  note+=label(unmatched[user],unmatched[name])+'は注文がないため、注文IDが NULL です。';
 }else if(!fields.limited){
  const missing=db.exec('SELECT id, name FROM users WHERE id NOT IN (SELECT user_id FROM orders) ORDER BY id LIMIT 1')[0]?.values[0];
  if(missing)note+=label(...missing)+'は注文がないため、結果に出ません。';
 }
 return {links,orderLinks,note,personColumn:user,fields:fields.columns};
}
function traceLesson(db,sql,result){
 if(result.kind!=='SELECT')return null;
 const fields=joinedColumns(sql),key=lessonKey(sql);
 if(!fields&&(!key||key==='join'||key==='allOrders'))return null;
 const total=db.exec('SELECT COUNT(*) FROM users')[0].values[0][0];
 if(fields)return traceJoin(db,result.values,fields,total);
 const links={};
 let belowMinimum;
 const link=(id,n)=>(links[id]??=[]).push(n);
 let note;
 if(key==='groups'||key==='filtered'||key==='allGroups'){
  // Ask SQLite which IDs form each group, before applying HAVING.
  const filter=key==='filtered'?'WHERE age >= 25':'';
  const rows=db.exec('SELECT department, COUNT(*), GROUP_CONCAT(id) FROM users '+filter+' GROUP BY department ORDER BY department')[0]?.values||[];
  const count=rows.reduce((n,row)=>n+row[1],0);
  const groups=rows.map(([dept,n])=>(dept??'NULL')+' '+n+'人').join('、')||'該当なし';
  const positions=new Map(result.values.map(([dept],i)=>[dept,i+1]));
  belowMinimum=[];
  for(const [dept,,ids] of rows){
   for(const id of ids.split(',')){
    if(positions.has(dept))link(id,positions.get(dept));
    else belowMinimum.push(Number(id));
   }
  }
  note=key==='allGroups'
   ?'社員'+total+'人を GROUP BY で部署ごとにまとめると'+result.values.length+'行。人数は各グループの社員の数です。'
   :(filter?'WHERE で25歳以上の'+count+'人に絞る':'社員'+total+'人')+' → GROUP BY で部署別に数える（'+groups+'）→ HAVING で2人以上の部署を残すと'+result.values.length+'行。';
 }else{
  result.values.forEach(([id],i)=>link(id,i+1));
  note={
    above:'age > 25 は25歳を含みません。',atLeast:'age >= 25 は25歳も含みます。',
    equalNull:'NULL は値がないことを表します。= NULL は真にならないため、未入力の行も残りません。IS NULL で試しましょう。',
    isNull:'IS NULL は年齢が未入力の行を残します。0歳とは区別されます。'
  }[key];
 }
 return {links,note,belowMinimum};
}

// Use the same value semantics for repeated runs, duplicate counts and row numbers.
function rowKey(row){
 return JSON.stringify(row,(_,v)=>typeof v==='number'&&!Number.isFinite(v)?{number:String(v)}:v);
}
function comparisonBase({previous,baseline},current){
 if(previous?.sql!==current.sql)return previous;
 const a=previous.result,b=current.result;
 const unchanged=a.values.length===b.values.length&&rowKey(a.columns)===rowKey(b.columns)&&
  a.values.every((row,i)=>rowKey(row)===rowKey(b.values[i]));
 return unchanged?baseline:previous;
}
function uniqueRowNumber(rows,row){
 const key=rowKey(row);
 let number=null;
 for(const [i,item] of rows.entries()){
  if(rowKey(item)!==key)continue;
  if(number!==null)return null;
  number=i+1;
 }
 return number;
}
// Match each occurrence once. A repeated order must not disappear into a Set.
function rowChanges(before,after){
 if(JSON.stringify(before.columns)!==JSON.stringify(after.columns))return null;
 function difference(a,b){
  const left=new Map();
  for(const row of b){
   const k=rowKey(row);
   left.set(k,(left.get(k)||0)+1);
  }
  return a.filter(row=>{
   const k=rowKey(row), n=left.get(k);
   if(!n)return true;
   left.set(k,n-1);
   return false;
  });
 }
 return {added:difference(after.values,before.values),removed:difference(before.values,after.values)};
}
// Count the displayed values, never re-run a SELECT (which could use random() or LIMIT).
// Use the default binary text comparison, and keep numbers separate from strings.
function countColumn(rows,index){
 const seen=new Set();
 let present=0;
 for(const row of rows){
  const value=row[index];
  if(value===null)continue;
  if(typeof value==='object'||(Number.isInteger(value)&&!Number.isSafeInteger(value)))return null;
  present++;
  seen.add(value);
 }
 return {total:rows.length,present,distinct:seen.size};
}
if(typeof module!=='undefined')module.exports={smallSample,lessons,traceLesson,rowChanges,countColumn,comparisonBase,uniqueRowNumber};
