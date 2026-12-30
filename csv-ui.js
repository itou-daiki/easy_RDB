'use strict';
function csvCard(){
 const table=active.state.source.data;
 const el=button($('entities'),'data（'+table.values.length+'行）','SELECT * FROM data;');
 const list=document.createElement('small');
 for(const key of table.columns){
  const span=document.createElement('span');
  span.textContent=key+'（'+columnType(table,key)+'）';
  list.append(span);
 }
 el.setAttribute('aria-pressed','true');
 $('schemaList').append(list);
}
function csvAllSQL(){
 return active.includeRow?'SELECT rowid AS 元行, * FROM data;':'SELECT * FROM data;';
}
function csvExamples(){
 const table=active.state.source.data;
 const all=document.createElement('button');
 all.textContent='全行を表示';
 all.onclick=()=>write(csvAllSQL());
 $('examples').append(all,$('rowOption'));
 $('includeRow').checked=!!active.includeRow;
 const field=$('field');
 field.replaceChildren();
 for(const key of table.columns)field.add(new Option(key,key));
 field.selectedIndex=active.field??0;
 $('operator').value=active.operator||'=';
 $('criterion').value=active.criterion||'';
 filterOptions();
}
let visibleTable,sourceBox;
function csvSource(host){
 $('source').querySelector('summary').textContent='列名を押して条件に使う列を選択';
 if(!$('source').open){
  visibleTable=sourceBox=null;
  host.replaceChildren();
  return;
 }
 // Edits to SQL don't change this table. Keep its scroll position while typing.
 if(visibleTable===active.state.source.data&&sourceBox.parentNode===host){
  return csvLinks();
 }
 const {columns,values,ids}=active.state.source.data;
 const title=document.createElement('p'),box=document.createElement('div');
 title.textContent='data（'+values.length+'行'+(values.length>30?'のうち先頭30行':'')+'）';
 box.className='scroll';box.tabIndex=0;box.setAttribute('aria-label','CSVの元表');
 const table=showRows({columns:['rowid',...columns],values:values.slice(0,30).map((row,i)=>[ids[i],...row])},box);
 columns.forEach((key,i)=>{
  const button=document.createElement('button');
  button.textContent=key;button.dataset.field=key;
  button.setAttribute('aria-pressed',key===$('field').value);
  button.onclick=()=>{
   $('field').value=key;
   filterOptions();
   filterChanged();
   $('operator').focus();
  };
  table.tHead.rows[0].cells[i+1].replaceChildren(button);
 });
 host.replaceChildren(title,box);
 visibleTable=active.state.source.data;sourceBox=box;
 csvLinks();
}
function csvLinks(){
 const links=lastTrace?.links;
 for(const row of sourceBox.querySelectorAll('tbody tr')){
  const id=visibleTable.ids[row.sectionRowIndex],cell=row.cells[0];
  row.classList.remove('linked','matched');
  row.onclick=null;
  cell.textContent=id;
  if(!links?.[id])continue;
  row.dataset.name='rowid '+id;
  row.dataset.table='data';
  rowButton(cell,links[id],'rowid '+id+' の結果を確認');
 }
}
function filterOptions(){
 const op=$('operator').value,field=$('field'),input=$('criterion');
 input.hidden=input.disabled=['null','empty','desc','group'].includes(op);
 const table=active.state.source.data;
 $('rowOption').hidden=op==='group'||table.columns.includes('元行');
 const type=columnType(table,field.value);
 input.setCustomValidity('');
 input.placeholder=type==='混在'?'0 または "0"':type==='数値'?'数値':'文字';
 active.operator=op;active.field=field.selectedIndex;active.criterion=input.value;
 for(const el of $('sourceRows').querySelectorAll('[data-field]'))el.setAttribute('aria-pressed',el.dataset.field===field.value);
}
function filterChanged(){
 revision++;stop();active.pendingFilter=true;
 guide();
 $('makeSQL').classList.add('pending');
 message('CSVの条件が未反映です。「SQLにする」で反映してください。');
}
$('operator').onchange=$('field').onchange=()=>{filterOptions();filterChanged()};
$('includeRow').onchange=()=>{active.includeRow=$('includeRow').checked;filterChanged()};
$('criterion').oninput=()=>{$('criterion').setCustomValidity('');active.criterion=$('criterion').value;filterChanged()};
$('filter').onsubmit=e=>{
 e.preventDefault();
 const table=active.state.source.data,key=$('field').value,op=$('operator').value,input=$('criterion');
 if(!input.disabled&&op!=='contains'&&columnType(table,key)==='数値'&&!plainNumber(input.value)){
  input.setCustomValidity('この列は数値です。半角の数字で入力してください。');
  return input.reportValidity();
 }
 active.pendingFilter=false;
 $('makeSQL').classList.remove('pending');
 active.generated=buildSelect(table,key,op,input.value,active.includeRow);
 write(active.generated);
 message('条件を反映しました。「実行」で結果を確認できます。');
};

// A pending file never replaces the current book until the worker has built it.
const dialog=$('csvDialog');
let pending,readerVersion=0,importer,importTimeout;
function cancelImport(){
 clearTimeout(importTimeout);importer?.terminate();importer=null;
 $('csvFile').disabled=$('loadCSV').disabled=false;
}
function clearPreview(){
 pending=null;
 $('csvPreview').replaceChildren();
 $('csvError').hidden=$('loadCSV').hidden=true;
 cancelImport();
}
function csvError(error){
 $('csvError').textContent=error.message;
 $('csvError').hidden=false;
}
$('openCSV').onclick=()=>{
 $('csvFile').value='';
 clearPreview();
 dialog.showModal();
};
$('cancelCSV').onclick=()=>dialog.close();
dialog.onclose=()=>{readerVersion++;clearPreview()};
$('csvFile').onchange=async()=>{
 const version=++readerVersion;
 clearPreview();
 const file=$('csvFile').files[0];
 if(!file)return;
 try{
  if(file.size>csvLimit)throw Error('ファイルを1 MiB以下にしてください。');
  const bytes=await file.arrayBuffer();
  if(version!==readerVersion)return;
  const text=new TextDecoder('utf-8',{fatal:true}).decode(bytes);
  previewFile(file.name||'CSV',parseCSV(text));
 }catch(error){
  if(version===readerVersion)csvError(error instanceof TypeError?Error('UTF-8のCSVで保存し直してください。'):error);
 }
};
function previewFile(name,raw){
 const table=convertCSV(raw);
 const note=document.createElement('p'),box=document.createElement('div'),title=document.createElement('p');
 title.textContent=table.values.length+'行・'+table.columns.length+'列';
 note.textContent='0 は数値、"0" と先頭ゼロの列は文字。空欄と NULL は未入力、"" は空文字です。';
 box.className='scroll';box.tabIndex=0;box.setAttribute('aria-label','列の型とデータ');
 function samples({columns,values}){
  const rows=values.slice(0,3);
  return {columns:['列名と型',...rows.map((_,i)=>(i+1)+'行目')],
   values:columns.map((key,i)=>[key,...rows.map(row=>row[i])])};
 }
 const preview=showRows(samples(table),box);
 function update(){
  $('csvError').hidden=true;
  try{
   const result=convertCSV(raw,controls.map(el=>el.value));
   const sample=document.createElement('div');
   const updated=showRows(samples(result),sample);
   for(const row of preview.tBodies[0].rows){
    const cells=updated.rows[row.rowIndex].cells;
    for(let i=cells.length-1;i>0;i--)row.cells[i].replaceWith(cells[i]);
   }
   pending={name,table:result};
   $('loadCSV').hidden=false;
  }catch(error){
   pending=null;$('loadCSV').hidden=true;csvError(error);
  }
 }
 const controls=table.columns.map((key,i)=>{
  const type=document.createElement('select');
  type.setAttribute('aria-label',key+' の型');
  type.add(new Option('自動・'+columnType(table,key),'auto'));
  type.add(new Option('すべて文字','text'));
  type.add(new Option('数値','number'));
  type.onchange=update;
  const heading=document.createElement('th');
  heading.scope='row';heading.textContent=key;
  heading.append(type);
  preview.tBodies[0].rows[i].cells[0].replaceWith(heading);
  return type;
 });
 $('csvPreview').append(title,box,note);
 pending={name,table};
 $('loadCSV').hidden=false;
}
$('loadCSV').onclick=()=>{
 if(!pending||importer)return;
 if(csvBook&&!confirm('前のCSVの表・入力・取り消し履歴を置き換えますか？ 練習用の表は残ります。'))return;
 const {table,name}=pending;
 $('loadCSV').disabled=$('csvFile').disabled=true;
 const fail=error=>{cancelImport();csvError(error)};
 try{
  importer=new Worker('worker.js');
  importer.onerror=()=>fail(Error('表を作れませんでした。もう一度お試しください。'));
  importTimeout=setTimeout(importer.onerror,12000);
  importer.onmessage=({data:{db,error}})=>{
   if(error)return fail(Error(error));
   cancelImport();
   const ids=table.values.map((_,i)=>i+1);
   const state={db,source:{data:{...table,ids}},counts:{data:ids.length}};
   csvBook={csv:name,state,initial:state,undo:[],redo:[],previous:null,history:[],open:true,
    doc:new CodeMirror.Doc('SELECT * FROM data;','text/x-sql')};
   dialog.close();
   switchBook(csvBook);
   $('field').focus();
  };
  importer.postMessage({importTable:table});
 }catch(error){fail(error)}
};
