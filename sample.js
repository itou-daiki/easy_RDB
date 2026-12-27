const sample = {
  "users": [
    {
      "id": 1,
      "name": "田中太郎",
      "email": "tanaka@example.com",
      "age": 28,
      "department": "営業部"
    },
    {
      "id": 2,
      "name": "佐藤花子",
      "email": "sato@example.com",
      "age": 32,
      "department": "開発部"
    },
    {
      "id": 3,
      "name": "鈴木一郎",
      "email": "suzuki@example.com",
      "age": 26,
      "department": "営業部"
    },
    {
      "id": 4,
      "name": "高橋美咲",
      "email": "takahashi@example.com",
      "age": 35,
      "department": "人事部"
    },
    {
      "id": 5,
      "name": "山田健太",
      "email": "yamada@example.com",
      "age": 29,
      "department": "開発部"
    },
    {
      "id": 6,
      "name": "伊藤美穂",
      "email": "ito@example.com",
      "age": 24,
      "department": "営業部"
    },
    {
      "id": 7,
      "name": "渡辺良太",
      "email": "watanabe@example.com",
      "age": 31,
      "department": "開発部"
    },
    {
      "id": 8,
      "name": "中村京子",
      "email": "nakamura@example.com",
      "age": 27,
      "department": "人事部"
    },
    {
      "id": 9,
      "name": "小林達也",
      "email": "kobayashi@example.com",
      "age": 33,
      "department": "営業部"
    },
    {
      "id": 10,
      "name": "加藤千春",
      "email": "kato@example.com",
      "age": 30,
      "department": "開発部"
    },
    {
      "id": 11,
      "name": "松本雅彦",
      "email": "matsumoto@example.com",
      "age": 25,
      "department": "マーケティング部"
    },
    {
      "id": 12,
      "name": "井上由美",
      "email": "inoue@example.com",
      "age": 34,
      "department": "マーケティング部"
    },
    {
      "id": 13,
      "name": "木村秀樹",
      "email": "kimura@example.com",
      "age": 29,
      "department": "経理部"
    },
    {
      "id": 14,
      "name": "斎藤結愛",
      "email": "saito@example.com",
      "age": 26,
      "department": "経理部"
    },
    {
      "id": 15,
      "name": "林大輔",
      "email": "hayashi@example.com",
      "age": 38,
      "department": "営業部"
    },
    {
      "id": 16,
      "name": "森田真理",
      "email": "morita@example.com",
      "age": 23,
      "department": "開発部"
    },
    {
      "id": 17,
      "name": "橋本和也",
      "email": "hashimoto@example.com",
      "age": 36,
      "department": "人事部"
    },
    {
      "id": 18,
      "name": "青木恵子",
      "email": "aoki@example.com",
      "age": 31,
      "department": "マーケティング部"
    },
    {
      "id": 19,
      "name": "山口誠",
      "email": "yamaguchi@example.com",
      "age": 27,
      "department": "営業部"
    },
    {
      "id": 20,
      "name": "清水香織",
      "email": "shimizu@example.com",
      "age": 32,
      "department": "経理部"
    }
  ],
  "orders": [
    {
      "id": 1,
      "user_id": 1,
      "product_name": "ノートPC",
      "price": 80000,
      "order_date": "2024-01-15"
    },
    {
      "id": 2,
      "user_id": 2,
      "product_name": "マウス",
      "price": 3000,
      "order_date": "2024-01-20"
    },
    {
      "id": 3,
      "user_id": 1,
      "product_name": "キーボード",
      "price": 8000,
      "order_date": "2024-02-01"
    },
    {
      "id": 4,
      "user_id": 3,
      "product_name": "モニター",
      "price": 25000,
      "order_date": "2024-02-10"
    },
    {
      "id": 5,
      "user_id": 4,
      "product_name": "プリンター",
      "price": 15000,
      "order_date": "2024-02-15"
    },
    {
      "id": 6,
      "user_id": 5,
      "product_name": "Webカメラ",
      "price": 12000,
      "order_date": "2024-02-20"
    },
    {
      "id": 7,
      "user_id": 6,
      "product_name": "スピーカー",
      "price": 8500,
      "order_date": "2024-02-25"
    },
    {
      "id": 8,
      "user_id": 2,
      "product_name": "ヘッドセット",
      "price": 15000,
      "order_date": "2024-03-01"
    },
    {
      "id": 9,
      "user_id": 7,
      "product_name": "タブレット",
      "price": 45000,
      "order_date": "2024-03-05"
    },
    {
      "id": 10,
      "user_id": 8,
      "product_name": "マウスパッド",
      "price": 2000,
      "order_date": "2024-03-10"
    },
    {
      "id": 11,
      "user_id": 9,
      "product_name": "デスクライト",
      "price": 6000,
      "order_date": "2024-03-15"
    },
    {
      "id": 12,
      "user_id": 3,
      "product_name": "USBメモリ",
      "price": 3500,
      "order_date": "2024-03-20"
    },
    {
      "id": 13,
      "user_id": 10,
      "product_name": "SSD",
      "price": 18000,
      "order_date": "2024-03-25"
    },
    {
      "id": 14,
      "user_id": 11,
      "product_name": "スマートフォン",
      "price": 95000,
      "order_date": "2024-04-01"
    },
    {
      "id": 15,
      "user_id": 1,
      "product_name": "モニターアーム",
      "price": 12000,
      "order_date": "2024-04-05"
    },
    {
      "id": 16,
      "user_id": 12,
      "product_name": "キーボード",
      "price": 8000,
      "order_date": "2024-04-10"
    },
    {
      "id": 17,
      "user_id": 13,
      "product_name": "電卓",
      "price": 4500,
      "order_date": "2024-04-15"
    },
    {
      "id": 18,
      "user_id": 14,
      "product_name": "ファイル",
      "price": 1200,
      "order_date": "2024-04-20"
    },
    {
      "id": 19,
      "user_id": 15,
      "product_name": "ホワイトボード",
      "price": 8500,
      "order_date": "2024-04-25"
    },
    {
      "id": 20,
      "user_id": 5,
      "product_name": "外付けHDD",
      "price": 22000,
      "order_date": "2024-05-01"
    },
    {
      "id": 21,
      "user_id": 16,
      "product_name": "コーヒーメーカー",
      "price": 15000,
      "order_date": "2024-05-05"
    },
    {
      "id": 22,
      "user_id": 17,
      "product_name": "シュレッダー",
      "price": 12000,
      "order_date": "2024-05-10"
    },
    {
      "id": 23,
      "user_id": 18,
      "product_name": "プロジェクター",
      "price": 65000,
      "order_date": "2024-05-15"
    },
    {
      "id": 24,
      "user_id": 19,
      "product_name": "ドキュメントスキャナ",
      "price": 35000,
      "order_date": "2024-05-20"
    },
    {
      "id": 25,
      "user_id": 20,
      "product_name": "会計ソフト",
      "price": 50000,
      "order_date": "2024-05-25"
    },
    {
      "id": 26,
      "user_id": 7,
      "product_name": "ノートPC",
      "price": 85000,
      "order_date": "2024-06-01"
    },
    {
      "id": 27,
      "user_id": 4,
      "product_name": "マウス",
      "price": 3500,
      "order_date": "2024-06-05"
    },
    {
      "id": 28,
      "user_id": 9,
      "product_name": "モニター",
      "price": 28000,
      "order_date": "2024-06-10"
    },
    {
      "id": 29,
      "user_id": 6,
      "product_name": "デスクチェア",
      "price": 45000,
      "order_date": "2024-06-15"
    },
    {
      "id": 30,
      "user_id": 11,
      "product_name": "マーケティングツール",
      "price": 120000,
      "order_date": "2024-06-20"
    }
  ],
  "departments": [
    {
      "id": 1,
      "name": "営業部",
      "manager": "営業部長"
    },
    {
      "id": 2,
      "name": "開発部",
      "manager": "技術部長"
    },
    {
      "id": 3,
      "name": "人事部",
      "manager": "人事部長"
    },
    {
      "id": 4,
      "name": "マーケティング部",
      "manager": "マーケティング部長"
    },
    {
      "id": 5,
      "name": "経理部",
      "manager": "経理部長"
    }
  ]
};
if(typeof module !== 'undefined') module.exports=sample;
