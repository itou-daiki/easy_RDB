const {test,before}=require('node:test');
const assert=require('node:assert/strict');
let run,db;
before(async()=>{
 const SQL=await require('sql.js')();
 const {start,query}=require('../engine.js');
 db=start(SQL, require('../sample.js'));
 run=s=>query(db,s);
});
test('絞り込み、降順、上位２行',()=>{
 assert.deepEqual(run('SELECT name,age FROM users WHERE age >= 30 ORDER BY age DESC LIMIT 2;').values.map(r=>r[1]),[38,36]);
});
test('該当なしの集計も１行を返す',()=>assert.deepEqual(run('SELECT COUNT(*) FROM users WHERE age > 100;').values,[[0]]));
test('同名の列が消えず結合できる',()=>{
 const r=run('SELECT u.id, o.id FROM users AS u JOIN orders AS o ON u.id=o.user_id;');
 assert.equal(r.values.length,30);assert.deepEqual(r.columns,['id','id']);
});
test('別名・集計・並び順',()=>{
 const r=run('SELECT department, COUNT(*) AS total FROM users GROUP BY department ORDER BY total DESC;');
 assert.deepEqual(r.values.map(r=>r[1]),[6,5,3,3,3]);
});
test('複文を拒否し、途中の更新も残さない',()=>{
 assert.throws(()=>run('DELETE FROM orders; SELECT * FROM orders;'));
 assert.deepEqual(run('SELECT COUNT(*) FROM orders').values,[[30]]);
});
test('コメント・引用符・更新・外部キー制約',()=>{
 const r=run("-- 追加\nINSERT INTO users(name,department) VALUES ('a;B, C','営業部'); -- 追加後");
 assert.equal(r.changed,1);
 assert.deepEqual(run('SELECT name FROM users WHERE id=21').values,[['a;B, C']]);
 assert.equal(run("UPDATE users SET age=18 WHERE id=21").changed,1);
 assert.equal(run('DELETE FROM users WHERE id=21').changed,1);
 assert.throws(()=>run("DELETE FROM users WHERE id=1"),/FOREIGN KEY/);
 assert.deepEqual(run('SELECT COUNT(*) FROM users;').values,[[20]]);
});
test('間違った列名と未対応文を誤って成功にしない',()=>{
 for(const sql of ['SELECT who FROM users','-- 空白','DROP TABLE users','SELECT * FROM users WHERE age >'])assert.throws(()=>run(sql));
});
