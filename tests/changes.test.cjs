const {test}=require('node:test');
const assert=require('node:assert/strict');
const ready=require('sql.js')();
const {start,query,snapshot,describeChanges}=require('../engine.js');
const {smallSample}=require('../practice.js');

test('変更前に直接の行と外部キーで連動する行を区別できる',async t=>{
 const db=start(await ready,smallSample);
 t.after(()=>db.close());
 const before=snapshot(db,Object.keys(smallSample));
 const result=query(db,"UPDATE departments SET name='営業一課' WHERE id=1");
 assert.equal(result.changed,1);
 const preview=describeChanges(before,snapshot(db,Object.keys(smallSample)));
 assert.match(preview.summary,/departments 1行/);
 assert.match(preview.summary,/users 2行/);
 assert.match(preview.detail,/id=1.*department.*営業部.*→.*営業一課/);
 assert.match(preview.detail,/id=2.*department/);
});
test('変更なし・全削除・再追加で実際の差分と一部の例だけを示す',async t=>{
 const db=start(await ready,smallSample);
 t.after(()=>db.close());
 const read=()=>snapshot(db,['orders']);
 const before=read();
 query(db,'UPDATE orders SET price=price');
 assert.equal(describeChanges(before,read()).summary,'');
 query(db,'DELETE FROM orders');
 const empty=read();
 const preview=describeChanges(before,empty);
 assert.equal(preview.summary,'orders 5行');
 assert.match(preview.detail,/削除.*id=11.*本/);
 assert.match(preview.detail,/ほか/);
 query(db,"INSERT INTO orders (id,user_id,product_name) VALUES (50,2,'紙')");
 assert.match(describeChanges(empty,read()).detail,/追加.*id=50.*紙/);
});

test('主キーを変えた1行を2行の更新と表示しない',async t=>{
 const db=start(await ready,smallSample);
 t.after(()=>db.close());
 const before=snapshot(db,['orders']);
 const result=query(db,'UPDATE orders SET id=99 WHERE id=11');
 const preview=describeChanges(before,snapshot(db,['orders']),result);
 assert.match(preview.summary,/orders 1行/);
 assert.match(preview.detail,/id=11.*→.*99/);
});

test('整数から実数だけへの変更と同じバイナリを見分ける',async t=>{
 const db=require('../engine.js').startCSV(await ready,{columns:['値','注記'],values:[[1,'記録']]});
 t.after(()=>db.close());
 query(db,"UPDATE data SET 注記=x'0102'");
 const before=snapshot(db,['data']);
 const result=query(db,'UPDATE data SET 値=1.0');
 assert.deepEqual(query(db,'SELECT typeof(値) FROM data').values,[['real']]);
 const preview=describeChanges(before,snapshot(db,['data']),result);
 assert.match(preview.detail,/値 1 → 1.0/);
 assert.doesNotMatch(preview.detail,/注記/);
});

test('長い列や値の変更でも、保存する記録に変更後の値が残る',async t=>{
 const db=require('../engine.js').startCSV(await ready,{columns:['記録'],values:[['あ'.repeat(100)]]});
 t.after(()=>db.close());
 const before=snapshot(db,['data']);
 const change=query(db,"UPDATE data SET 記録='改訂版'");
 const diff=describeChanges(before,snapshot(db,['data']),change);
 assert.match(diff.detail,/→ '改訂版'/);
 assert.equal(diff.groups[0].rows[0].fields[0].after,"'改訂版'");
});
