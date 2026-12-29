'use strict';
const csvLimit=1024*1024;
function checkHeader(names){
 if(!names.length||names.length>24)throw Error('列は1〜24列にしてください。');
 const used=new Set(['rowid']);
 for(const name of names){
  if(!name.trim()||/[\x00-\x1f]/.test(name))throw Error('すべての列に改行のない名前を付けてください。');
  const key=name.toLowerCase();
  if(used.has(key))throw Error('列名「'+name+'」は重複または予約済みです。見出しを直すか AS で別名を付けてください。');
  used.add(key);
 }
}
// Keep quoting information until the user chooses the column types.
function parseCSV(text){
 text=text.replace(/^\uFEFF/,'');
 if(!text||text.includes('\0'))throw Error('UTF-8のCSVを選んでください。1行目は列名です。');
 let i=0,columns;
 const records=[];
 while(i<text.length){
  const row=[],line=columns?records.length+2:1;
  if(line>1001)throw Error('データは1,000行までです。');
  while(true){
   const quoted=text[i]==='"';
   let value='';
   if(quoted){
    i++;
    while(true){
     const end=text.indexOf('"',i);
     if(end===-1)throw Error(line+'行目の " を閉じてください。');
     value+=text.slice(i,end);i=end+1;
     if(text[i]!=='"')break;
     value+='"';i++;
    }
   }else{
    const start=i;
    while(i<text.length&&!/[,"\r\n]/.test(text[i]))i++;
    value=text.slice(start,i);
   }
   row.push({value,quoted});
   if(row.length>24)throw Error(line+'行目が24列を超えています。');
   if(text[i]!==',')break;
   i++;
  }
  if(i<text.length&&!/[\r\n]/.test(text[i]))throw Error(line+'行目の引用符とカンマを確認してください。');
  if(text[i]==='\r')i++;
  if(text[i]==='\n')i++;
  if(!columns){
   columns=row.map(cell=>cell.value);checkHeader(columns);
  }else{
   if(row.length!==columns.length)throw Error(line+'行目は'+row.length+'列です。見出しの'+columns.length+'列に合わせてください。');
   records.push(row);
  }
 }
 return {columns,records};
}
function plainNumber(text){
 if(!/^-?(?:0|[1-9]\d*)(?:\.\d+)?(?:[eE][+-]?\d+)?$/.test(text))return false;
 const n=Number(text);
 return Number.isFinite(n)&&Math.abs(n)<=Number.MAX_SAFE_INTEGER&&(n!==0||!/[1-9]/.test(text.split(/e/i)[0]));
}
function convertCSV({columns,records},types=[]){
 // A column of digit codes such as 09, 12, 15 should not become part numeric.
 // Exported strings are always quoted, so a typed round trip is unaffected.
 const codes=columns.map((_,i)=>records.some(row=>!row[i].quoted&&/^0\d+$/.test(row[i].value)));
 const values=records.map((row,r)=>row.map(({value,quoted},i)=>{
  if(!quoted&&(value===''||value==='NULL'))return null;
  if(types[i]==='text'||((quoted||codes[i])&&types[i]!=='number'))return value;
  if(plainNumber(value))return Number(value);
  if(types[i]==='number')throw Error((r+2)+'行目の「'+columns[i]+'」を数値にできません。自動か文字を選んでください。');
  return value;
 }));
 return {columns,values};
}
function columnType({columns,values},key){
 const i=columns.indexOf(key);
 const types=new Set(values.filter(row=>row[i]!==null).map(row=>typeof row[i]));
 if(!types.size)return '未入力';
 if(types.size>1)return '混在';
 return types.has('string')?'文字':'数値';
}
function encodeCSV({columns,values}){
 checkHeader(columns);
 function field(value){
  if(value===null)return '';
  if(typeof value==='number'&&plainNumber(String(value)))return String(value);
  if(typeof value!=='string'||value.includes('\0'))throw Error('CSVで正確に保存できない値があります。列を絞るか、SQLで文字に変換してください。');
  // Do not mutate a value to make spreadsheet applications treat it as text.
  if((/^[\t\r\n]|^\s*[=+@\-＝＋＠－]/.test(value)&&!plainNumber(value)))throw Error('表計算で式と解釈される可能性のある文字があります。SQLと結果をテキストで保存してください。');
  return '"'+value.replaceAll('"','""')+'"';
 }
 const body='\uFEFF'+[columns,...values].map(row=>row.map(field).join(',')).join('\r\n')+'\r\n';
 if(new TextEncoder().encode(body).length>csvLimit)throw Error('CSVが1 MiBを超えます。列や行を絞ってください。');
 return body;
}
function buildSelect(table,key,op,input,includeRow=false){
 const column='"'+key.replaceAll('"','""')+'"';
 const literal=s=>"'"+s.replaceAll("'","''")+"'";
 const select=includeRow?'SELECT rowid AS 元行, * FROM data':'SELECT * FROM data';
 if(op==='group')return 'SELECT '+column+', COUNT(*) AS 件数\nFROM data\nGROUP BY '+column+';';
 if(op==='desc')return select+'\nORDER BY '+column+' DESC, rowid;';
 let condition;
 if(op==='null')condition=column+' IS NULL';
 else if(op==='empty')condition=column+" = ''";
 else if(op==='contains')condition='instr('+column+', '+literal(input)+') > 0';
 else{
  const type=columnType(table,key);
  const numeric=type!=='文字'&&plainNumber(input);
  const text=/^".*"$/.test(input)?input.slice(1,-1):input;
  if(!['=','>','>=','<','<='].includes(op))throw Error('比較の方法を選んでください。');
  condition=column+' '+op+' '+(numeric?input:literal(text));
  // SQLite orders all TEXT after numbers. Compare within the chosen type.
  if(op!=='='&&type==='混在'){
   condition='typeof('+column+') '+(numeric?"IN ('integer', 'real')":"= 'text'")+' AND '+condition;
  }
 }
 return select+'\nWHERE '+condition+';';
}
if(typeof module!=='undefined')module.exports={parseCSV,convertCSV,encodeCSV,buildSelect};
