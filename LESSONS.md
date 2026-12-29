# 元表と結果を行で照らし合わせる

## 授業で確かめたいこと

- 表計算を使ったことのある生徒が、元表から条件に合う行を予想し、結果の行番号を手がかりに、境界にいた人を指せる。
- 自分でSQLを書く生徒が、0行とエラーを区別し、直した文と実行結果を見比べられる。表に加えた変更も、SQLの入力とは別に取り消せる。
- 授業者が、同じ人が複数行に現れる理由や、人数を数える前後でどの行が外れるかを、少人数の表で示せる。

以下は初期状態のデータで再現できる結果。授業での学習効果は未測定。

## 試す順番

通常の表で「条件で絞る」を実行し、次に `>` を `>=` に変える。17行から18行へ増えたとき、加わった社員を id・名前・年齢で確認する。id は11、年齢は25歳。「元表を見る」で、結果の何行目に移ったかも確かめる。

次に「4人の表で試す」を選ぶ。予想は口頭でも、画面に行数を入れてもよい。例を選ぶとSQLが入るので、条件を変える前と後で1回ずつ「実行」を押す。

| 問い | 初期状態で観察できること |
| --- | --- |
| 25歳の人が残るのはどちらか | `age > 25` では緑川だけ。 `age >= 25` では赤木も残る。 |
| 年齢が分からない人はどう探すか | `age = NULL` は0行。`age IS NULL` は白井の1行。全員を数える `COUNT(*)` は4、年齢が入った行を数える `COUNT(age)` は3。 |
| 社員が4人なのに、なぜ結合後に5行あるか | 社員の id と注文の user_id が同じ組を1行とする。赤木は注文11・12・13の3行、青井と緑川は各1行。注文がない白井はこの内部結合には出ない。結果は5行、社員IDで数えると3人。 |
| 「2人以上の部署」を探す前に、社員を25歳以上に絞るとどうなるか | 初めは営業部・開発部が各2人で2行。WHERE で赤木と緑川だけを残し、GROUP BY で数えると各1人。HAVING の2人以上を満たす部署はなく、結果は0行。 |
| 注文表の user_id は重なっているのに、なぜ社員の id は重ねられないか | 社員の id は1人を特定する主キー。2を指定した追加は失敗し、元の4人が残る。id とその値を省いてやり直し、確認後に5人になる。取り消すと4人に戻る。 |

「表の変更を取り消す」と入力の復元は別の操作。入力欄では Ctrl / ⌘ + Z で編集を戻せる。確認後の表の変更は結果欄で取り消せる。例として、社員を追加してから注文を全件削除し、削除だけを取り消すと、追加した社員は残る。表の初期化も取り消せる。ページを再読み込みすると表の編集と取り消し履歴は消える。

## 別の条件で確かめる

「注文と結合」の `JOIN` を `LEFT JOIN` に変えて実行する。白井の行には社員IDがあり、注文IDは NULL になる。「結果の列を数える」で列を切り替え、全6行、注文IDのある5行、重複を除いた社員IDの4人を区別できるか確かめる。同姓同名でも区別できるよう、人数は社員IDで数える。

## 設計時に比較した資料

2026年12月29日参照。12月30日にSQLiteの集約関数と DISTINCT の扱いを再確認。公開実装は挙動と検証方法を参考にした。コード、画像、問題データの転用や外部サービスとの接続はしていない。

| 一次資料 | 採用した考え方と範囲 |
| --- | --- |
| [SQL Visualizer の結合テスト](https://github.com/SpeakingInBits/SQL-Visualizer/blob/main/tests/SqlVisualizer.Tests/JoinVisualizationTests.cs) | 一致の有無と実際の出力行を突き合わせる。授業中に途中で止めて指せるよう、アニメーションを使わず元表に結果の行番号を残す。 |
| [QueryLab の結果診断](https://github.com/sanch-dev/sql-interview-prep/blob/main/docs/js/app.js) | 同じ値の行が2回出たら2回として差を数える。唯一の模範解答を置かず、直前の自分の結果と比べる。 |
| [SQL Valley のフィードバック](https://github.com/HildoBijl/sqlvalley/tree/main/packages/sql-exercises/src/sqlInput/feedback) | 実行失敗と結果の違いを分ける。正誤の採点はせず、列名や重複の直し方をエラーと一緒に示す。 |
| [SQLBolt の実行順序](https://sqlbolt.com/lesson/select_queries_order_of_execution)・[NULL](https://sqlbolt.com/lesson/select_queries_with_nulls) | 行にかける条件とグループにかける条件を一つずつ変える。別々の長い課題には分けず、同じ社員で試せるようにする。 |
| [SQLite の SELECT](https://sqlite.org/lang_select.html)・[式](https://sqlite.org/lang_expr.html)・[集約関数](https://sqlite.org/lang_aggfunc.html)・[主キー](https://sqlite.org/lang_createtable.html#primkeyconst) | 結合と集計は論理的な説明順。内部の処理順とは区別する。例の中間集計にもSQLiteを使い、任意のSQLを文字列から推測して解説することは避ける。 |
| [sql.js](https://github.com/sql-js/sql.js) | メモリ上の表を取り出して復元できるため、確認前の表と変更後の表を分離できる。共用端末に表を永続保存せず、直近10回の操作をページ内に限って保持する。 |
| [DB Browser for SQLite のCSV読み込み](https://github.com/sqlitebrowser/sqlitebrowser/blob/master/src/ImportCsvDialog.cpp) | 取り込む前に列と値を照合する。細かなファイル設定は省き、列ごとの型と少数の例に絞る。 |
| [RFC 4180](https://www.rfc-editor.org/rfc/rfc4180.html)・[OWASP のCSVに関する注意](https://owasp.org/www-community/attacks/CSV_Injection) | カンマ、引用符、セル内改行を保持する。型やNULLの区別はこのアプリの規則。式に見える文字を書き換えてしまうと学習用の表と一致しないため、該当時はCSV出力を止める。 |
| [SQLite の型と比較規則](https://www.sqlite.org/datatype3.html)・[変更件数](https://sqlite.org/c3ref/changes.html) | 数値と文字の大小比較を混同しないよう、混在列での範囲指定には型の条件も入れる。直接の変更件数には外部キーの連動が含まれないので、反映前に全表の差分を確認する。 |
