'use strict';
const $=id=>document.getElementById(id);
const schema={users:['id','name','email','age','department'],orders:['id','user_id','product_name','price','order_date'],departments:['id','name','manager']};
const tables={users:'社員',orders:'注文',departments:'部署'};
const examples={
 '全員を表示':'SELECT * FROM users;',
 '条件で絞る':lessons.above.sql,
 '列を選ぶ':'SELECT name, email FROM users;',
 '並べ替える':'SELECT name, age FROM users\nORDER BY age DESC, id LIMIT 5;',
 '部署ごとに集計':lessons.allGroups.sql,
 '注文と結合':lessons.allOrders.sql
};
const smallExamples={
 '条件で絞る':lessons.above.sql,
 'NULLを探す':lessons.equalNull.sql,
 '注文と結合':lessons.join.sql,
 '部署ごとに集計':lessons.groups.sql,
 'IDの重複':lessons.duplicate.sql
};
const changes={
 users:["INSERT INTO users (name,email,age,department)\nVALUES ('新入社員','new@example.com',26,'開発部');","UPDATE users SET email='test@example.com' WHERE id=1;","DELETE FROM users WHERE name='新入社員';"],
 orders:["INSERT INTO orders (user_id,product_name,price,order_date)\nVALUES (1,'ノート',300,'2026-04-01');","UPDATE orders SET price=9000 WHERE id=3;","DELETE FROM orders WHERE id=3;"],
 departments:["INSERT INTO departments (name,manager)\nVALUES ('広報部','広報部長');","UPDATE departments SET manager='山本' WHERE id=1;","DELETE FROM departments WHERE name='広報部';"]
};
let running=null,timeout,revision=0;
function initialState(seed){
 const counts=Object.fromEntries(Object.entries(seed).map(([k,rows])=>[k,rows.length]));
 return {db:null,counts,source:seed};
}
function book(seed){
 return {seed,state:initialState(seed),undo:[],redo:[],previous:null};
}
const normal=book(sample),small=book(smallSample);
let active=normal,csvBook,practiceBook=normal;
const editor=CodeMirror.fromTextArea($('sqlEditor'),{
 mode:'text/x-sql',lineNumbers:true,lineWrapping:true,autoCloseBrackets:true,matchBrackets:true,
 screenReaderLabel:'SQLを入力する',hintOptions:{tables:schema},
 extraKeys:{'Ctrl-Enter':execute,'Cmd-Enter':execute,'Ctrl-Space':'autocomplete',
 'Ctrl-Up':()=>navigate(1),'Ctrl-Down':()=>navigate(-1),'Ctrl-Shift-F':format}
});
function message(s,error=false){
 $('path').hidden=true;
 $('resultArea').classList.remove('has-table');
 $('saveCSV').hidden=true;
 $('saveCSV').onclick=null;
 $('csvWarning').hidden=true;
 $('saveResult').hidden=true;
 $('saveResult').onclick=null;
 $('status').textContent=s;$('status').classList.toggle('error',error);
 $('queryResult').replaceChildren();
 $('comparison').hidden=true;
 $('comparison').replaceChildren();
 $('reason').hidden=true;
 $('resultCounts').hidden=true;
 $('resultCounts').open=false;
 $('countColumn').onchange=null;
 $('countColumn').replaceChildren();
 $('countValues').replaceChildren();
 showPrevious(active.previous);
 renderSource();
}
let previousQuery;
function write(sql){
 if(active.pendingFilter){
  active.pendingFilter=false;
  $('makeSQL').classList.remove('pending');
  guide();
  message('SQLを確認して実行してください。');
 }
 const current=editor.getValue();
 if(current===sql)return editor.focus();
 $('prediction').value='';
 if(current.trim()){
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
function cards(){
 const {counts}=active.state;
 $('entities').replaceChildren();
 $('schemaList').replaceChildren();
 $('relations').hidden=$('editExamples').hidden=!!active.csv;
 if(active.csv)return csvCard();
 for(const [name,jp] of Object.entries(tables)){
   const el=button($('entities'),`${jp}（${counts[name]}行）`,`SELECT * FROM ${name};`);
   el.dataset.table=name;
   el.title=name+' の全列を表示するSQLに切り替える';
   const cols=document.createElement('small');
   const heading=document.createElement('b');
   heading.textContent=name;
   cols.append(heading);
   for(const key of schema[name]){
    const span=document.createElement('span');
    span.textContent=key+'（'+(['id','age','user_id','price'].includes(key)?'数値':key==='order_date'?'日付の文字列':'文字')+'）';
    cols.append(span);
   }
   $('schemaList').append(cols);
 }
 $('changes').replaceChildren();
 for(const [table,list] of Object.entries(changes)){
  $('changes').append(document.createTextNode(tables[table]));
  const id=active.state.source.orders.find(o=>o.id===(active===small?11:3))?.id??active.state.source.orders[0]?.id;
  list.forEach((sql,i)=>{
   if(table==='orders'&&i>0&&id!==undefined)sql=sql.replace('id=3','id='+id);
   const el=button($('changes'),['追加','変更','削除'][i],sql);
   if(table==='orders'&&i>0&&id===undefined)el.disabled=true;
  });
 }
}
function buildExamples(){
 $('rowOption').hidden=true;
 $('examples').after($('rowOption'));
 $('examples').replaceChildren();
 $('filter').hidden=!active.csv;
 if(active.csv)return csvExamples();
 for(const [label,sql] of Object.entries(active===small?smallExamples:examples))button($('examples'),label,sql);
}
buildExamples();
cards();
let savedHistory=[],cursor=-1,draft='';
try{
 const data=JSON.parse(localStorage.getItem('queryHistory')||'[]');
 if(Array.isArray(data))savedHistory=data.filter(item=>typeof item?.query==='string').slice(0,30);
}catch{$('saveNote').textContent='この端末の履歴を読み込めません。'}
function historyList(save=false){
 if(active.csv)$('saveNote').textContent='CSVの履歴はこのタブだけに残ります。';
 else if(save)try{ localStorage.setItem('queryHistory',JSON.stringify(savedHistory));$('saveNote').textContent=''; }
 catch{$('saveNote').textContent='この端末の履歴を更新できません。'}
 $('historyList').replaceChildren();
 $('history').hidden=!savedHistory.length&&!$('saveNote').textContent;
 $('clearHistory').hidden=!savedHistory.length;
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
 revision++; stop();$('explanation').hidden=true;
 $('why').setAttribute('aria-expanded','false');
 active.pendingFilter=false;
 $('makeSQL').classList.remove('pending');
 guide();
 message('入力を変更しました。実行すると結果が表示されます。');
});
function showRows(r,target,labels){
 const t=document.createElement('table');
 function addRow(parent,values,tag,label){
  const row=parent.insertRow();
  if(label!==undefined){
   const th=document.createElement('th');
   th.scope=tag==='th'?'col':'row';th.textContent=label;
   row.append(th);
  }
  for(const value of values){
   const cell=document.createElement(tag);if(tag==='th')cell.scope='col';
   if(typeof value==='number'){
    cell.className='numeric';
    t.tHead.rows[0].cells[row.cells.length].classList.add('numeric');
   }
   if(value===null||value===''){
    const marker=document.createElement('span');
    marker.className='value-marker';
    marker.textContent=value===null?'NULL':'空文字';
    marker.title=value===null?'値がありません':'長さが0の文字列です';
    cell.append(marker);
   }
   else{
    cell.textContent=String(value);
    if(tag==='td'&&typeof value==='string'&&(/^(null|空文字)$/i.test(value)||Number.isFinite(Number(value)))){
     cell.className=value.length<=12?'quoted-value short-value':'quoted-value';
     cell.title='文字列';
     cell.setAttribute('aria-label','文字列 '+value);
    }
   }
   row.append(cell);
  }
 }
 addRow(t.createTHead(),r.columns,'th',labels?'行':undefined);
 const body=t.createTBody();
 r.values.forEach((row,i)=>addRow(body,row,'td',labels?i+1:undefined));
 target.append(t);
 return t;
}
function guide(){
 const sql=editor.getValue();
 const exampleList=active.csv?{'全行を表示':csvAllSQL()}:active===small?smallExamples:examples;
 for(const el of $('examples').querySelectorAll('button')){
  const example=exampleList[el.textContent];
  const selected=!active.pendingFilter&&(example===sql||(!active.csv&&el.textContent==='条件で絞る'&&lessonKey(sql)==='atLeast'));
  el.setAttribute('aria-pressed',selected);
 }
 const lesson=!active.csv&&lessons[lessonKey(sql)];
 $('guess').hidden=!/^\s*(?:--[^\n]*\n\s*)*SELECT\b/i.test(sql);
 $('guide').hidden=!lesson;
 if(!lesson)return;
 $('prompt').textContent=lesson.prompt;
 $('variant').hidden=!lesson.next;
 $('variant').textContent=lesson.action||'';
 $('variant').onclick=()=>write(lessons[lesson.next].sql);
}
let lastTrace;
function renderSource(trace){
 lastTrace=trace;
 const host=$('sourceRows');
 if(active.csv)return csvSource(host);
 host.replaceChildren();
 const sql=editor.getValue(),key=lessonKey(sql),join=joinedColumns(sql);
 const sqlWords=tokens(sql).map((s,i)=>i%2?' ':s).join(' ');
 const names=[...new Set(Array.from(sqlWords.matchAll(/\b(?:FROM|JOIN|UPDATE|INTO)\s+(users|orders|departments)\b/ig),m=>m[1].toLowerCase()))];
 for(const el of $('entities').querySelectorAll('button'))el.setAttribute('aria-pressed',names.includes(el.dataset.table));
 const single=names.length===1&&projection(sql,names[0],schema[names[0]]);
 $('source').querySelector('summary').textContent=trace?'行を選んで結果と照合':join?'社員と注文の対応':single?'列名を押して表示する列を選択':'元表を確認';
 if(!$('source').open)return;
 const {source,counts}=active.state;
 function preview(name,keys,columns,links){
  const title=document.createElement('p');
  title.textContent=tables[name]+'　'+name+(counts[name]>30?'　先頭30行':'');
  const box=document.createElement('div');
  box.className='scroll';box.tabIndex=0;
  box.setAttribute('aria-label',tables[name]+'の元表');
  const values=source[name].map(row=>{
   const cells=keys.map(k=>row[k]??null);
   if(links){
    let excluded='—';
    if(trace.belowMinimum)excluded=trace.belowMinimum.includes(row.id)?'人数不足':'年齢対象外';
    const positions=links[row.id];
    cells.push(positions?.length===1?positions[0]:positions?.join('・')||excluded);
   }
   return cells;
  });
  if(links)columns.push('結果の行');
  const t=showRows({columns,values},box);
  if(links)bindSource(t,name,source[name],links);
  if(single)selectFields(t,keys,single);
  host.append(title,box);
  if(name==='users'&&['above','atLeast'].includes(key)){
   source.users.forEach((row,i)=>{
    if(row.age===25)t.tBodies[0].rows[i].classList.add('boundary');
   });
   const boundary=t.querySelector('.boundary');
   if(boundary){
    const index=boundary.sectionRowIndex;
    box.scrollTop=Math.max(0,index-(mobile.matches?2:3))*boundary.getBoundingClientRect().height;
   }
  }
 }
 if(join){
  preview('users',['id','name'],['id','name'],trace?.links);
  preview('orders',['id','user_id','product_name'],['id','user_id','商品'],trace?.orderLinks);
 }else if(['above','atLeast','equalNull','isNull'].includes(key)||
   (single&&names[0]==='users'&&single.fields.every(k=>['id','name','age'].includes(k)))){
  preview('users',['id','name','age'],['id','name','age'],trace?.links);
 }else if(!key){
  for(const name of names.length?names:['users','orders','departments'])preview(name,schema[name],[...schema[name]],trace?.links);
 }else{
  preview('users',['id','name','age','department'],['id','name','age','部署'],trace?.links);
 }
}
$('source').ontoggle=()=>{
 if(!$('source').open||!$('sourceRows').childElementCount)renderSource(lastTrace);
};
const mobile=matchMedia('(max-width:820px)');
guide();renderSource();

function offerCounts(result,trace){
 const select=$('countColumn'),box=$('countValues');
 result.columns.forEach((column,i)=>select.add(new Option((i+1)+'　'+column,String(i))));
 select.selectedIndex=trace?.personColumn??0;
 function update(){
  const counts=countColumn(result.values,select.selectedIndex);
  box.replaceChildren();
  if(!counts){
   box.textContent='この列にバイナリデータか大きすぎる整数が含まれるため、SQLで直接数えてください。';
   return;
  }
  const {total,present,distinct}=counts;
  const column=trace?.fields?.[select.selectedIndex]||'列';
  for(const [sql,value,meaning] of [
   ['COUNT(*)',total,'すべての行'],
   ['COUNT('+column+')',present,'NULL を除く'],
   ['COUNT(DISTINCT '+column+')',distinct,'NULL と重複を除く']
  ]){
   const code=document.createElement('code'),number=document.createElement('strong');
   code.textContent=sql;number.textContent=value;
   box.append(code,number,document.createTextNode(meaning));
  }
 }
 select.onchange=update;
 update();
 $('resultCounts').hidden=false;
}
function showPrevious(previous,label='前回'){
 const box=$('previous');
 box.hidden=!previous;box.open=false;
 const table=box.querySelector('div');
 table.replaceChildren();
 box.querySelector('pre').textContent=previous?.sql||'';
 box.querySelector('summary').textContent=previous?label+'のSQLと結果（'+previous.result.values.length+'行）':'';
 box.ontoggle=()=>{
  if(previous&&box.open&&!table.childElementCount)showRows(previous.result,table,true);
 };
}
function compare(previous,result,baseLabel){
 const changes=rowChanges(previous.result,result);
 if(!changes)return '';
 const box=$('comparison');
 const lines=[baseLabel+' '+previous.result.values.length+'行 → 今回 '+result.values.length+'行'];
 box.hidden=false;
 box.textContent=lines[0];
 for(const [label,rows,added] of [['加わった行',changes.added,true],['外れた行',changes.removed,false]]){
  if(!rows.length)continue;
  const table=added?result:previous.result;
  const number=rows.length===1&&uniqueRowNumber(table.values,rows[0]);
  const first=rows.slice(0,3).map(row=>row.map((v,i)=>{
   const value=typeof v==='string'?JSON.stringify(v):v===null?'NULL':String(v);
   return result.columns[i]+' '+value;
  }).join(' ／ '));
  const title=label+'（'+rows.length+'行）';
  const detail=first.join('、')+(rows.length>3?' ほか':'');
  const position=number?(added?'今回':baseLabel)+'の'+number+'行目':'';
  const line=document.createElement('div');
  line.append(title);
  if(number){
   const jump=document.createElement('button');
   jump.textContent=position;
   if(added){
    markDifference($('queryResult'),number);
    jump.onclick=()=>visitResult(number);
   }else jump.onclick=()=>visitPrevious(table,number);
   line.append(jump);
  }
  const values=document.createElement('span');
  values.textContent=detail;
  line.append(' ',values);
  box.append(line);
  lines.push([title,position,detail].filter(Boolean).join(' '));
 }
 if(lines.length===1){
  lines.push('行の内容と個数は同じです。');
  box.textContent=lines.join('\n');
 }
 return lines.join('\n');
}
function recordText({sql,status,result}){
 const lines=[sql,'',status];
 if(result.diff?.detail)lines.push('変更例（各表の先頭2件まで）',result.diff.detail);
 if(result.columns.length)lines.push(JSON.stringify(result.columns),...result.values.map(row=>JSON.stringify(row)));
 return lines.join('\n');
}
function download(body,type,name){
 const a=document.createElement('a');
 a.href=URL.createObjectURL(new Blob([body],{type:type+';charset=utf-8'}));
 a.download=name;a.click();
 setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function offerDownload(current,previous,comparison,baseLabel){
 const change=!!current.result.diff?.detail;
 $('saveResult').textContent=change?'SQLと変更記録を保存':comparison?'2回分のSQLと結果を保存':'SQLと結果を保存';
 $('saveResult').hidden=false;
 $('saveResult').onclick=()=>{
  const body=[active.csv?'CSV　'+active.csv:active===small?'4人から始める表':'通常の表','実行したSQL',recordText(current)];
  if(comparison)body.push('',baseLabel+'のSQLと結果',recordText(previous),'',comparison);
  if(!change)body.push('','条件を変えたとき、どの行が増えたり減ったりしましたか？');
  download(body.join('\n'),'text/plain',change?'変更記録.txt':'SQL実習.txt');
 };
 if(current.result.kind==='SELECT'){
  $('saveCSV').hidden=false;
  $('saveCSV').onclick=()=>{
   try{download(encodeCSV(current.result),'text/csv','実行結果.csv')}
   catch(error){$('csvWarning').textContent=error.message;$('csvWarning').hidden=false}
  };
 }
}
function errorHint(error){
 if(active.csv&&/no such (column|table)/.test(error)){
  return '表は data、列は '+active.state.source.data.columns.join('、')+' です。　'+error;
 }
 const tips=[
  ['no such column','列名を確認しましょう。'+Object.keys(schema).map(name=>name+'（'+schema[name].join('、')+'）').join('、')],
  ['no such table','表の名前は users、orders、departments のいずれかです。'],
  ['FOREIGN KEY','対応する部署や社員がないか、ほかの表から参照中の行です。表のつながりを確認してください。'],
  ['UNIQUE constraint failed: departments.name','同じ部署名があります。別の名前を指定してください。'],
  ['UNIQUE','同じ表にその id がすでにあります。追加するときは id と対応する値を両方省くと、自動で番号が付きます。'],
  ['misuse of aggregate','集計後の条件は WHERE から GROUP BY の後の HAVING に移しましょう。'],
  ['incomplete input','文の続きが必要です。条件の右側の値や閉じかっこを確認しましょう。'],
  ['syntax error','キーワード、カンマ、引用符の位置を確認してください。'],
  ['ambiguous','同じ名前の列があります。u.id のように表の別名を付けてください。']
 ].find(([k])=>error.includes(k));
 return (tips?tips[1]+'　':'')+error;
}
function execute(){
 if(active.pendingFilter){
  $('makeSQL').focus();
  return message('CSVの条件が変わりました。「SQLにする」で反映してください。');
 }
 const sql=editor.getValue().trim();
 if(!sql)return message('SQLを入力してください。',true);
 if(running)return;
 $('explanation').hidden=true;
 $('why').setAttribute('aria-expanded','false');
 const prediction=$('guess').hidden?'':$('prediction').value;
 if(!$('guess').hidden&&!$('prediction').reportValidity())return;
 $('run').disabled=true;message('表を確認しています…');
 const rev=++revision;
 const plan=tracePlan(sql);
 const fail=()=>{if(rev===revision){stop();message('実行できませんでした。通信状況とSQLの条件を確認して、もう一度実行してください。',true);revealResult()}};
 try{
  running=new Worker('worker.js');running.onerror=fail;
  timeout=setTimeout(fail,12000);
  running.onmessage=async({data:{error,result,trace,state}})=>{
   if(rev!==revision)return;
   stop();
   if(error){
    message(errorHint(error),true);
    offerOperatorFix(error);
    return revealResult();
   }
   trace??=directTrace(plan,result);
   const {kind,changed,columns,values}=result;
   if(state){
    $('run').disabled=true;
    const apply=await reviewChange(result);
    if(rev!==revision)return;
    $('run').disabled=false;
    $('run').focus({preventScroll:true});
    if(!apply){
     message('取り消しました。表は変わっていません。');
     return revealResult();
    }
    changeTables(state,kind+'（'+result.diff.summary+'）');
   }
   const select=kind==='SELECT';
   const expected=prediction!==''?'予想 '+prediction+'行 → 実際 ':'';
   const changeStatus=state?result.diff.summary+'を変更しました。':changed?'対象の値は変更前と同じです。':'対象は0行です。条件と元表を確認してください。';
   const status=select?expected+values.length+'行・'+columns.length+'列'+(values.length?'':'　該当する行はありません。'):changeStatus;
   message(status);
   if(state&&!columns.length)offerDownload({sql,status,result});
   if(columns.length){
    $('resultArea').classList.add('has-table');
    if(trace){
     if(trace.note){$('reason').textContent=trace.note;$('reason').hidden=false}
     renderSource(trace);
    }
    const output=showRows(result,$('queryResult'),trace);
    if(trace)bindResult(output);
    // One row containing COUNT results is easy to mistake for one person.
    const counted=values.length===1&&tokens(sql).some((part,i)=>i%2===0&&/\bCOUNT\s*\(/i.test(part));
    if(select&&!counted)offerCounts(result,trace);
    const current={sql,result,status};
    const previous=select?comparisonBase(active,current):null;
    const repeated=select&&previous!==active.previous;
    const baseLabel=repeated?'比較元':'前回';
    if(repeated)showPrevious(previous,baseLabel);
    const comparison=select&&previous?compare(previous,result,baseLabel):'';
    offerDownload(current,previous,comparison,baseLabel);
    if(select){
     active.baseline=previous;
     active.previous=current;
    }
    $('prediction').value='';
   }
   savedHistory=[{query:sql,timestamp:new Date().toLocaleString('ja-JP')},...savedHistory.filter(x=>x.query!==sql)].slice(0,30);
   historyList(true);
   revealResult();
  };
  const statement=plan?.key===-1?sql.replace(/^SELECT\b/i,'SELECT rowid,'):sql;
  running.postMessage({sql:statement,saved:active.state.db,small:active===small,csv:!!active.csv});
 }catch{fail()}
}
function revealResult(){
 // Keep the editor in reach when a long query pushes the result below the fold.
 const top=$('status').getBoundingClientRect().top;
 const limit=Math.max(100,innerHeight-265);
 const added=$('queryResult').querySelector('.difference');
 const offset=added?Math.min(top-88,added.getBoundingClientRect().bottom+16-innerHeight):0;
 const scroll=Math.max(top-limit,offset);
 if(scroll>0)window.scrollBy(0,scroll);
}
$('run').onclick=execute;
$('clear').onclick=()=>write('');
function showHistoryButtons(){
 const back=active.undo.at(-1),forward=active.redo.at(-1);
 $('changeNotice').hidden=!back&&!forward;
 $('lastChange').textContent=back?'直前の変更　'+back.label:'表の変更を取り消しました。';
 $('undoChange').hidden=!back;
 $('redoChange').hidden=!forward;
 $('redoChange').textContent=forward?forward.label+'をやり直す':'';
}
function useTables(state){
 stop();revision++;
 active.state=state;
 active.previous=null;
 active.baseline=null;
 $('prediction').value='';
 cards();showHistoryButtons();
}
function changeTables(state,label){
 active.undo.push({state:active.state,label});
 if(active.undo.length>10)active.undo.shift();
 active.redo=[];
 useTables(state);
}
function restore(from,to,action){
 const item=from.at(-1);
 if(!item||!confirm(item.label+'を'+action+'ますか？'))return;
 from.pop();
 to.push({state:active.state,label:item.label});
 useTables(item.state);
 message(item.label+'を'+action+'ました。元表で確認できます。');
 $('run').focus({preventScroll:true});
}
$('undoChange').onclick=()=>restore(active.undo,active.redo,'取り消し');
$('redoChange').onclick=()=>restore(active.redo,active.undo,'やり直し');
$('reset').onclick=()=>{
 if(active.csv){
  if(active.state!==active.initial){
   if(!confirm('CSVを読み込んだときの表に戻しますか？ この操作も取り消せます。'))return;
   changeTables(active.initial,'CSVの復元');
  }else useTables(active.initial);
  return message('読み込み時の'+active.state.counts.data+'行に戻しました。');
 }
 if(active.state.db){
  if(!confirm('使用中の3つの表を初期状態に戻しますか？ この操作も取り消せます。'))return;
  changeTables(initialState(active.seed),'初期化');
 }else useTables(active.state);
 const n=active.state.counts;
 message('初期状態に戻しました。社員'+n.users+'人、注文'+n.orders+'件、部署'+n.departments+'件です。');
};
small.doc=new CodeMirror.Doc(lessons.above.sql,'text/x-sql');
small.open=true;
let practiceHistory;
function switchBook(next){
 stop();revision++;
 if(active.csv)active.history=savedHistory;
 else practiceHistory=savedHistory;
 if(!next.csv)practiceBook=next;
 active.previousQuery=previousQuery;
 active.open=$('source').open;
 active.prediction=$('prediction').value;
 active.doc=editor.swapDoc(next.doc);
 active=next;
 savedHistory=active.csv?active.history:practiceHistory;
 $('saveNote').textContent='';
 historyList();
 editor.setOption('hintOptions',{tables:active.csv?{data:active.state.source.data.columns}:schema});
 previousQuery=active.previousQuery;
 $('recover').hidden=previousQuery===undefined;
 $('prediction').value=active.prediction||'';
 $('explanation').hidden=true;
 $('why').setAttribute('aria-expanded','false');
 $('source').open=active.open;
 $('switchTables').textContent=active.csv?'練習に戻る':active===small?'通常の表に戻る':'4人の表で試す';
 $('resumeCSV').hidden=!csvBook||!!active.csv;
 $('openCSV').textContent=csvBook?'別のCSVを開く':'CSVを開く';
 $('intro').hidden=!active.csv;
 $('intro').textContent=active.csv?'data　'+active.csv:'';
 $('dataTitle').textContent=active.csv?'CSVの列と型':'表のしくみ';
 $('reset').textContent=active.csv?'読み込み時の表に戻す':'３つの表を初期状態に戻す';
 buildExamples();cards();guide();showHistoryButtons();
 $('makeSQL').classList.toggle('pending',!!active.pendingFilter);
 message(active.pendingFilter?'CSVの条件が未反映です。「SQLにする」で反映してください。':'表を切り替えました。入力したSQLを実行できます。');
}
$('switchTables').onclick=()=>switchBook(active.csv?practiceBook:active===normal?small:normal);
$('resumeCSV').onclick=()=>switchBook(csvBook);
// Quoted text and comments are left untouched.
function tokens(s){return s.split(/('(?:''|[^'])*'|"(?:""|[^"])*"|\x60[^\x60]*\x60|\[[^\]]*\]|--[^\n]*\n?|\/\*[\s\S]*?\*\/)/g)}
function format(){
 const pieces=tokens(editor.getValue());
 write(pieces.map((s,i)=>i%2?s:s.replace(/\b(select|from|where|join|group by|order by|insert into|update|delete from|limit|having|values|set|on|as|and|or)\b/gi,k=>k.toUpperCase()).replace(/[ \t]+(WHERE|ORDER BY|GROUP BY|LIMIT|HAVING|VALUES|SET)\b/g,'\n$1')).join('').trim())
}
$('format').onclick=format;
$('why').onclick=()=>{
 const open=$('explanation').hidden;
 $('why').setAttribute('aria-expanded',open);
 if(!open){$('explanation').hidden=true;return}
 const text=editor.getValue();
 const s=tokens(text).map((t,i)=>i%2?' ':t).join('').toUpperCase();
 const box=$('explanation');box.replaceChildren();
 if(!active.csv&&[lessons.above.sql,lessons.atLeast.sql].includes(text)){
  readExample(text,box);
  box.hidden=false;
  return;
 }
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
else if(!mobile.matches)$('why').click();
if(new URLSearchParams(location.search).has('lesson')){
 document.querySelector('.manual').hidden=true;
 $('backLesson').hidden=false;
 $('backLesson').onclick=()=>{
  window.close();
  $('backLesson').hidden=true;
  document.querySelector('.manual').hidden=false;
 };
}
