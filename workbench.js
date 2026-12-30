'use strict';
function readExample(text,box){
 const lines=text.split('\n');
 const meanings=['番号・氏名・年齢を表示','社員の表を使う',text.includes('>=')?'25歳以上に絞る':'25歳より上に絞る'];
 for(const index of [1,2,0]){
  const button=document.createElement('button'),code=document.createElement('code');
  code.textContent=lines[index].replace(/;$/,'');
  button.append(code,meanings[index]);
  button.onclick=()=>{
   editor.focus();
   editor.setSelection({line:index,ch:0},{line:index,ch:code.textContent.length});
  };
  box.append(button);
 }
}
// Single-table column picking is deliberately limited to unambiguous projections.
// Never infer provenance from output aliases or matching display values.
function projection(sql,table,columns){
 const m=/^SELECT\s+(\*|\w+(?:\s*,\s*\w+)*)\s+(FROM\s+(users|orders|departments)(?:\s+WHERE\s+age\s*(?:(?:>=|<=|>|<|=)\s*\d+|(?:=|IS)\s*NULL))?\s*;?)$/i.exec(sql.trim());
 if(!m||m[3].toLowerCase()!==table)return null;
 const fields=m[1]==='*'?columns:m[1].toLowerCase().split(/\s*,\s*/);
 if(new Set(fields).size!==fields.length||fields.some(k=>!columns.includes(k)))return null;
 return {fields,tail:m[2]};
}
function selectFields(t,keys,choice){
 for(const [i,key] of keys.entries()){
  const cell=t.tHead.rows[0].cells[i];
  const pick=document.createElement('button');
  pick.dataset.field=key;
  pick.textContent=cell.textContent;
  pick.title='結果に出す列を選ぶ';
  pick.setAttribute('aria-pressed',choice.fields.includes(key));
  pick.onclick=()=>{
   const fields=choice.fields.includes(key)?choice.fields.filter(k=>k!==key):[...choice.fields,key];
   write('SELECT '+(fields.join(', ')||'*')+'\n'+choice.tail);
   const next=$('sourceRows').querySelector('[data-field="'+key+'"]');
   next?.focus({preventScroll:true});
  };
  cell.replaceChildren(pick);
 }
}
function tracePlan(sql){
 if(active.csv){
  if(sql!==active.generated&&sql!=='SELECT * FROM data;'&&sql!=='SELECT rowid AS 元行, * FROM data;')return;
  if(sql.startsWith('SELECT * FROM data'))return {table:'data',key:-1};
  if(sql.startsWith('SELECT rowid AS 元行, * FROM data'))return {table:'data',key:0};
  return;
 }
 for(const [name,cols] of Object.entries(schema)){
  const choice=projection(sql,name,cols);
  if(choice)return {table:name,fields:choice.fields,key:choice.fields.indexOf('id')};
 }
}
function directTrace(plan,result){
 if(!plan)return;
 const links={};
 // Read the key in the same SELECT, then remove it before rendering or saving.
 if(plan.key===-1)result.columns.shift();
 const ids=result.values.map(row=>plan.key===-1?row.shift():row[plan.key]);
 for(const [i,id] of ids.entries()){
  if(!Number.isSafeInteger(id)||links[id])return;
  links[id]=[i+1];
 }
 return {...plan,links,ids};
}
function rowButton(cell,positions,label){
 const button=document.createElement('button');
 button.textContent=cell.textContent;
 button.setAttribute('aria-label',label);
 button.setAttribute('aria-pressed','false');
 button.dataset.positions=positions.join(',');
 cell.replaceChildren(button);
 const row=cell.parentElement;
 row.onclick=()=>highlightRows(button);
}
function highlightRows(button){
 if(!$('source').open){
  $('source').open=true;
  renderSource(lastTrace);
 }
 const positions=button.dataset.positions.split(',');
 const chosen=new Set(positions);
 const selected=button.dataset.origin==='1';
 const names=[],orders=[];
 for(const el of document.querySelectorAll('[data-positions]')){
  const row=el.closest('tr');
  const on=!selected&&el.dataset.positions.split(',').some(n=>chosen.has(n));
  row.classList.toggle('linked',on);
  el.setAttribute('aria-pressed',on);
  delete el.dataset.origin;
  if(!on)continue;
  if(row.dataset.table==='orders'&&lastTrace.orderLinks)orders.push(row.dataset.key);
  else if(row.dataset.table)names.push(row.dataset.name);
 }
 const path=$('path');
 path.hidden=!!selected;
 if(selected)return;
 button.dataset.origin='1';
 if(!names.length&&lastTrace.ids){
  const source=lastTrace.table==='data'?'rowid':tables[lastTrace.table];
  names.push(source+' '+lastTrace.ids[Number(positions[0])-1]+'（元表の表示範囲外）');
 }
 const list=items=>items.slice(0,5).join('・')+(items.length>5?' ほか'+(items.length-5)+'件':'');
 const consecutive=positions.length>=3&&Number(positions.at(-1))-Number(positions[0])===positions.length-1;
 const numbers=consecutive?positions[0]+'〜'+positions.at(-1):list(positions);
 path.textContent=[list(names),orders.length?'注文'+list(orders):'','結果'+numbers+'行目'].filter(Boolean).join(' → ');
 // Keep both tables in place on desktop. Scroll only inside their own viewports.
 for(const box of document.querySelectorAll('#sourceRows .scroll,#queryResult')){
  const target=box.querySelector('tr.linked');
  if(!target||box.contains(button))continue;
  const area=box.getBoundingClientRect(),rect=target.getBoundingClientRect();
  const top=area.top+box.querySelector('thead').offsetHeight;
  if(rect.top<top||rect.bottom>area.bottom)box.scrollTop+=rect.top-top;
 }
 if(mobile.matches&&$('sourceRows').contains(button))path.scrollIntoView({block:'center'});
}
function bindSource(t,table,rows,links){
 for(const [i,data] of rows.entries()){
  const row=t.tBodies[0].rows[i],positions=links[data.id];
  if(!positions)continue;
  row.className='matched';
  row.dataset.table=table;
  row.dataset.key=data.id;
  row.dataset.name=tables[table]+data.id+(data.name?' '+data.name:'');
  rowButton(row.cells[row.cells.length-1],positions,row.dataset.name+' の結果 '+positions.join('・')+' 行目');
 }
}
function bindResult(t){
 for(const [i,row] of [...t.tBodies[0].rows].entries()){
  rowButton(row.cells[0],[i+1],'結果 '+(i+1)+' 行目の元表を確認');
 }
}
// Reveal a difference inside the table without moving the page away from the SQL.
function markDifference(box,number){
 const row=box.querySelector('tbody').rows[number-1];
 row.classList.add('difference');
 const bounds=box.getBoundingClientRect(),top=bounds.top+box.querySelector('thead').offsetHeight;
 const rect=row.getBoundingClientRect();
 if(rect.top<top||rect.bottom>Math.min(innerHeight,bounds.bottom)){
  box.scrollTop+=rect.top-top-rect.height;
 }
 return row;
}
function visitResult(number){
 const row=markDifference($('queryResult'),number);
 const button=row.querySelector('[data-positions]');
 if(button&&!button.dataset.origin)highlightRows(button);
 const source=button&&$('sourceRows').querySelector('tr.linked button[data-positions]');
 const target=source||button||row;
 if(target===row)row.tabIndex=-1;
 target.focus({preventScroll:true});
 if(source&&mobile.matches)source.closest('.scroll').scrollIntoView({block:'nearest'});
 else target.scrollIntoView({block:'nearest'});
}
function visitPrevious(result,number){
 $('previous').open=true;
 const box=$('previous').querySelector('.scroll');
 if(!box.childElementCount)showRows(result,box,true);
 const row=markDifference(box,number);
 row.tabIndex=-1;
 row.focus({preventScroll:true});
 row.scrollIntoView({block:'center'});
}
function offerOperatorFix(error){
 const sign=/near "([<>])": syntax error/.exec(error)?.[1];
 if(!sign)return;
 // Keep offsets into the original document. Never change literals or comments.
 const sql=editor.getValue();
 const code=tokens(sql).map((part,i)=>i%2?' '.repeat(part.length):part).join('');
 const matches=[...code.matchAll(/=[<>]/g)];
 if(matches.length!==1||matches[0][0]!=='='+sign)return;
 const start=matches[0].index;
 if(/[<>=!]/.test(code[start-1])||/[<>=]/.test(code[start+2]))return;
 if(!/\b(WHERE|HAVING|ON)\b/i.test(code.slice(0,start)))return;
 const fix=document.createElement('button');
 fix.textContent='='+sign+' を '+sign+'= に直す';
 fix.onclick=()=>{
  if(editor.getValue()!==sql)return;
  editor.replaceRange(sign+'=',editor.posFromIndex(start),editor.posFromIndex(start+2));
  editor.setCursor(editor.posFromIndex(start+2));
  editor.focus();
 };
 $('status').textContent=(sign==='>'?'以上':'以下')+'は「'+sign+'=」と書きます。';
 $('status').append(fix);
}
function reviewChange(result){
 const box=$('review'),body=$('reviewBody');
 body.replaceChildren();
 $('reviewTitle').textContent=result.kind+' の確認';
 for(const group of result.diff.groups){
  const title=document.createElement('h3');
  title.textContent=group.title;body.append(title);
  for(const {label,fields} of group.rows){
   const id=document.createElement('strong');
   id.textContent=label;
   body.append(id);
   for(const {key,before,after} of fields){
    const line=document.createElement('div');
    line.className='edit-line';
    for(const value of [key,before,'→',after]){
     const part=document.createElement('span');
     const marker=value==="''"||value==='NULL';
     part.textContent=value==="''"?'空文字':value??'行なし';
     if(marker)part.classList.add('value-marker');
     line.append(part);
    }
    body.append(line);
   }
  }
  if(group.more){
   const more=document.createElement('p');
   more.textContent='ほか'+group.more+'行。先頭2行を表示しています。';
   body.append(more);
  }
 }
 box.returnValue='';
 return new Promise(resolve=>{
  box.onclose=()=>resolve(box.returnValue==='apply');
  box.showModal();
 });
}
