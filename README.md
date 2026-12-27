# easyRDB

練習用の３表を使ってSQLを学ぶ静的サイト。ブラウザ上の Web Worker 内で SQLite（sql.js）を実行する。SQLの実行内容や表をサーバーに送らない。架空データだけを使う。

- １回に SELECT、INSERT、UPDATE、DELETE のどれか１文を実行する。表示上限は1,000行、実行時間の上限は12秒。
- 変更は確認されてからメモリ上の表に反映し、リロードで消える。外部キー制約により、注文が残っている社員を削除できない。
- 実行履歴はブラウザのローカルストレージに30件まで残る。共用端末では授業後に「履歴を消す」を押す。

## 開発

`npm ci`、`npm run vendor` で同梱ライブラリを再配置し、`npm test` で問い合わせの結果を検証する。CodeMirror と sql.js のライセンスは vendor ディレクトリに含む。

`python3 -m http.server 18972 --bind 127.0.0.1` を起動し、Playwright と Chromium が利用できる環境で `node tests/browser.cjs` を実行する。ファイルを直接開くと Web Worker と WebAssembly の読み込みが制限される。
