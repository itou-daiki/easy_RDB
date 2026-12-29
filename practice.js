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
const orderSQL='SELECT u.id AS 社員ID, u.name, o.id AS 注文ID, o.product_name';
const orderEnd='\nFROM users AS u\nJOIN orders AS o ON u.id = o.user_id\nORDER BY o.id;';
lessons.join={
 sql:orderSQL+' AS 商品'+orderEnd,
 prompt:'同じ社員が何回も注文しています。結果は何行になりますか？'
};
lessons.allGroups={sql:groupSQL+'GROUP BY department\nORDER BY 人数 DESC;',prompt:'1行は社員1人ですか、それとも1つの部署ですか？'};
lessons.allOrders={
 sql:orderSQL+', o.price'+orderEnd,
 prompt:'社員の id と注文の user_id を合わせると、何行になりますか？'
};

// Only explain known examples. Do not infer the origin of arbitrary SQL from column names.
function lessonKey(sql){
 if(sql.includes("'"))return Object.keys(lessons).find(k=>lessons[k].sql===sql.trim());
 const normalize=s=>s.trim().replace(/;$/,'').trim().replace(/\s+/g,' ').replace(/\s*(>=|>|=|,)\s*/g,'$1').toUpperCase();
 const key=normalize(sql);
 return Object.keys(lessons).find(k=>normalize(lessons[k].sql)===key);
}
function traceLesson(db,sql,result){
 const key=lessonKey(sql);
 if(!key||result.kind!=='SELECT')return null;
 const links={};
 let orderLinks,belowMinimum;
 const link=(id,n)=>(links[id]??=[]).push(n);
 let note;
 const total=db.exec('SELECT COUNT(*) FROM users')[0].values[0][0];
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
  if(key==='join'||key==='allOrders'){
   orderLinks=Object.fromEntries(result.values.map((row,i)=>[row[2],[i+1]]));
   const repeated=Object.keys(links).find(id=>links[id].length>1);
   note='社員'+total+'人と注文を結合すると'+result.values.length+'行。'+(repeated?'社員ID '+repeated+' は注文が'+links[repeated].length+'件あるので'+links[repeated].length+'行に出ます。':'')+'注文のない社員は出ません。';
  }else{
   note={
    above:'age > 25 は25歳を含みません。',atLeast:'age >= 25 は25歳も含みます。',
    equalNull:'NULL は値がないことを表します。= NULL は真にならないため、未入力の行も残りません。IS NULL で試しましょう。',
    isNull:'IS NULL は年齢が未入力の行を残します。0歳とは区別されます。'
   }[key];
  }
 }
 return {links,note,orderLinks,belowMinimum};
}

// Match each occurrence once. A repeated order must not disappear into a Set.
function rowChanges(before,after){
 if(JSON.stringify(before.columns)!==JSON.stringify(after.columns))return null;
 const key=row=>JSON.stringify(row,(_,v)=>typeof v==='number'&&!Number.isFinite(v)?{number:String(v)}:v);
 function difference(a,b){
  const left=new Map();
  for(const row of b){
   const k=key(row);
   left.set(k,(left.get(k)||0)+1);
  }
  return a.filter(row=>{
   const k=key(row), n=left.get(k);
   if(!n)return true;
   left.set(k,n-1);
   return false;
  });
 }
 return {added:difference(after.values,before.values),removed:difference(before.values,after.values)};
}
if(typeof module!=='undefined')module.exports={smallSample,lessons,traceLesson,rowChanges};
