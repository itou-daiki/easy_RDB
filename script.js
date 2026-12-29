'use strict';
const $=id=>document.getElementById(id);
const schema={users:['id','name','email','age','department'],orders:['id','user_id','product_name','price','order_date'],departments:['id','name','manager']};
const tables={users:'社員',orders:'注文',departments:'部署'};
const examples={
 '全員を表示':'SELECT * FROM users;',
 '条件で絞る':'SELECT name, age\nFROM users\nWHERE age > 25;',
 '列を選ぶ':'SELECT name, email FROM users;',
 '並べ替える':'SELECT name, age FROM users\nORDER BY age DESC, id LIMIT 5;',
 '部署ごとに集計':'SELECT department, COUNT(*) AS 人数\nFROM users\nGROUP BY department\nORDER BY 人数 DESC;',
 '注文と結合':'SELECT u.name, o.product_name, o.price\nFROM users AS u\nJOIN orders AS o ON u.id = o.user_id;'
};
const changes={
 users:["INSERT INTO users (name,email,age,department)\nVALUES ('新入社員','new@example.com',26,'開発部');","UPDATE users SET email='test@example.com' WHERE id=1;","DELETE FROM users WHERE name='新入社員';"],
 orders:["INSERT INTO orders (user_id,product_name,price,order_date)\nVALUES (1,'ノート',300,'2026-04-01');","UPDATE orders SET price=9000 WHERE id=3;","DELETE FROM orders WHERE id=3;"],
 departments:["INSERT INTO departments (name,manager)\nVALUES ('広報部','広報部長');","UPDATE departments SET manager='山本' WHERE id=1;","DELETE FROM departments WHERE name='広報部';"]
};
let saved=null, running=null,timeout,revision=0;
let tableCounts, previousChange;
const editor=CodeMirror.fromTextArea($('sqlEditor'),{
 mode:'text/x-sql',lineNumbers:true,lineWrapping:true,autoCloseBrackets:true,matchBrackets:true,
 screenReaderLabel:'SQLを入力する',hintOptions:{tables:schema},
 extraKeys:{'Ctrl-Enter':execute,'Cmd-Enter':execute,'Ctrl-Space':'autocomplete',
 'Ctrl-Up':()=>navigate(1),'Ctrl-Down':()=>navigate(-1),'Ctrl-Shift-F':format}
});
function message(s,error=false){
 $('saveResult').hidden=true;
 $('saveResult').onclick=null;
 $('status').textContent=s;$('status').classList.toggle('error',error);$('queryResult').replaceChildren()}
let previousQuery;
function write(sql){
 const current=editor.getValue();
 if(current!==sql && current.trim()){
   previousQuery=current;
   $('recover').hidden=false;
 }
 editor.setValue(sql);
 editor.focus();
}
$('recover').onclick=()=>{
 const last=previousQuery;
 previousQuery=undefined;
 $('recover').hidden=true;
 if(last!==undefined)write(last);
};

function button(parent,label,sql){
 const el=document.createElement('button');el.textContent=label;
 el.onclick=()=>{write(sql); if(innerWidth<820)$('examples').scrollIntoView({block:'start'})};
 parent.append(el);return el;
}
function cards(counts={users:20,orders:30,departments:5}){
 tableCounts=counts;
 $('entities').replaceChildren();
 for(const [name,jp] of Object.entries(tables)){
   const el=button($('entities'),`${name}　${jp}（${counts[name]}行）`,`SELECT * FROM ${name};`);
   const cols=document.createElement('small');cols.textContent=schema[name].join(' · ');el.append(cols);
 }
}
for(const [label,sql] of Object.entries(examples))button($('examples'),label,sql);
for(const [table,list] of Object.entries(changes)){
 $('changes').append(document.createTextNode(tables[table]));
 list.forEach((sql,i)=>button($('changes'),['追加','変更','削除'][i],sql));
}
cards();
let savedHistory=[],cursor=-1,draft='';
try{
 const data=JSON.parse(localStorage.getItem('queryHistory')||'[]');
 if(Array.isArray(data))savedHistory=data.filter(item=>typeof item?.query==='string').slice(0,30);
}catch{$('saveNote').textContent='この端末の履歴を読み込めません。'}
function historyList(save=false){
 if(save)try{ localStorage.setItem('queryHistory',JSON.stringify(savedHistory));$('saveNote').textContent=''; }
 catch{$('saveNote').textContent='この端末の履歴を更新できません。'}
 $('historyList').replaceChildren();
 if(!savedHistory.length)$('historyList').textContent='実行した文をここから呼び出せます。';
 for(const item of savedHistory)button($('historyList'),item.query.slice(0,72)+(item.query.length>72?'…':''),item.query).title=item.query;
 cursor=-1;
}
function navigate(dir){
 if(cursor<0)draft=editor.getValue();
 cursor=Math.max(-1,Math.min(savedHistory.length-1,cursor+dir));
 write(cursor<0?draft:savedHistory[cursor].query);
}
historyList();
$('clearHistory').onclick=()=>{if(savedHistory.length&&confirm('このブラウザのSQL実行履歴を消しますか？')){savedHistory=[];historyList(true)}};
function stop(){
 clearTimeout(timeout);running?.terminate();running=null;$('run').disabled=false;
}
editor.on('change',()=>{
 revision++; stop();$('explanation').hidden=true;message('入力を変更しました。実行すると結果が表示されます。');
});
function showRows(r){
 const t=document.createElement('table');
 function addRow(parent,values,tag){
  const row=parent.insertRow();
  for(const value of values){
   const cell=document.createElement(tag);if(tag==='th')cell.scope='col';
   if(value===null||value===''){
    const marker=document.createElement('span');
    marker.className='value-marker';
    marker.textContent=value===null?'NULL':'空文字';
    marker.title=value===null?'値がありません':'長さが0の文字列です';
    cell.append(marker);
   }
   else cell.textContent=String(value);
   row.append(cell);
  }
 }
 addRow(t.createTHead(),r.columns,'th');
 const body=t.createTBody();for(const row of r.values)addRow(body,row,'td');
 $('queryResult').append(t);
}
function execute(){
 const sql=editor.getValue().trim();
 if(!sql)return message('SQLを入力してください。',true);
 if(running)return;
 $('run').disabled=true;message('表を確認しています…');
 const rev=revision;
 const fail=()=>{if(rev===revision){stop();message('実行できませんでした。通信状況とSQLの条件を確認して、もう一度実行してください。',true)}};
 try{
  running=new Worker('worker.js');running.onerror=fail;
  timeout=setTimeout(fail,12000);
  running.onmessage=({data:{error,result:r,counts,changedDB}})=>{
   if(rev!==revision)return;
   stop();
   if(error){
    const tips=[['no such column','列名を練習用の表で確かめてください。'],['no such table','表の名前を確かめてください。'],['FOREIGN KEY','対応する部署や社員がないか、ほかの表から参照中の行です。表のつながりを確認してください。'],['UNIQUE','同じ番号や部署名がすでに使われています。'],['syntax error','キーワード、カンマ、引用符の位置を確認してください。'],['ambiguous','同じ名前の列があります。users.id のように表の名前を付けてください。']].find(([k])=>error.includes(k));
    return message((tips?tips[1]+'　':'')+error,true);
   }
   if(changedDB){
    if(!confirm(`${r.kind} で${r.changed}行を変更します。練習用の表に反映しますか？`))return message('取り消しました。表は変わっていません。');
    // Worker receives a structured clone, so the previous database stays unchanged.
    previousChange={db:saved,counts:tableCounts,kind:r.kind,rows:r.changed};
    saved=changedDB;cards(counts);
    $('lastChange').textContent=`直前の変更　${r.kind}（${r.changed}行）`;
    $('changeNotice').hidden=false;
   }
   message(r.kind==='SELECT'?`${r.values.length}行・${r.columns.length}列${r.values.length?'':'　該当する行はありません。'}`:`${r.changed}行を変更しました。表の名前を押して内容を確認できます。`);
   if(r.columns.length){
    showRows(r);
    $('saveResult').hidden=false;
    $('saveResult').onclick=()=>{
     const body=['実行したSQL',sql,'', $('status').textContent,
       JSON.stringify(r.columns),...r.values.map(row=>JSON.stringify(row)),'',
       '条件を変えたとき、どの行が増えたり減ったりしましたか？'].join('\n');
     const a=document.createElement('a');
     a.href=URL.createObjectURL(new Blob([body],{type:'text/plain;charset=utf-8'}));
     a.download='SQL実習.txt'; a.click();
     setTimeout(()=>URL.revokeObjectURL(a.href),3000);
    };
   }
   savedHistory=[{query:sql,timestamp:new Date().toLocaleString('ja-JP')},...savedHistory.filter(x=>x.query!==sql)].slice(0,30);
   historyList(true);
  };
  running.postMessage({sql,saved});
 }catch{fail()}
}
$('run').onclick=execute;
$('clear').onclick=()=>write('');
$('undoChange').onclick=()=>{
 if(!previousChange)return;
 const {db,counts,kind,rows}=previousChange;
 if(!confirm(`直前の ${kind}（${rows}行）を取り消しますか？ それ以前の変更は残ります。`))return;
 stop();revision++;
 saved=db;cards(counts);
 previousChange=undefined;$('changeNotice').hidden=true;
 message(`${kind} を取り消しました。表の内容をもう一度確認してください。`);
 $('run').focus({preventScroll:true});
};
$('reset').onclick=()=>{
 if(saved&&!confirm('練習用の表を初期状態に戻しますか？ 追加・変更・削除した内容は消えます。'))return;
 previousChange=undefined;$('changeNotice').hidden=true;
 stop();revision++; saved=null;cards();message('初期状態に戻しました。社員20人、注文30件、部署５件です。');
};
// Quoted text and comments are left untouched.
function tokens(s){return s.split(/('(?:''|[^'])*'|"(?:""|[^"])*"|\x60[^\x60]*\x60|\[[^\]]*\]|--[^\n]*\n?|\/\*[\s\S]*?\*\/)/g)}
function format(){
 const pieces=tokens(editor.getValue());
 write(pieces.map((s,i)=>i%2?s:s.replace(/\b(select|from|where|join|group by|order by|insert into|update|delete from|limit|having|values|set|on|as|and|or)\b/gi,k=>k.toUpperCase()).replace(/[ \t]+(WHERE|ORDER BY|GROUP BY|LIMIT|HAVING|VALUES|SET)\b/g,'\n$1')).join('').trim())
}
$('format').onclick=format;
$('why').onclick=()=>{
 const s=tokens(editor.getValue()).map((t,i)=>i%2?' ':t).join('').toUpperCase();
 const box=$('explanation');box.replaceChildren();
 for(const [clause,meaning] of Object.entries({'FROM':'対象の表を指定します。','JOIN':'別の表を組み合わせます。ON の後で対応する列を確認しましょう。','WHERE':'条件に合う行だけを対象にします。','GROUP BY':'同じ値ごとに行を集めます。','HAVING':'集計した後でグループを絞ります。','SELECT':'結果に出す列や計算式を選びます。','ORDER BY':'指定した列の値で並べ替えます。DESC は大きい順です。','LIMIT':'表示する行数の上限を決めます。','INSERT':'新しい行を追加します。','UPDATE':'指定した列の値を書き換えます。','DELETE':'行を削除します。'})){
  if(new RegExp('\\b'+clause+'\\b').test(s)){
   const p=document.createElement('p');p.textContent=clause+'　'+meaning;box.append(p);
  }
 }
 if(!box.childElementCount)box.textContent='例を１つ選ぶと、使っているキーワードを確認できます。';
 box.hidden=false;
};
const demo=new URLSearchParams(location.search).get('sql');
if(demo)write(demo.slice(0,5000));
