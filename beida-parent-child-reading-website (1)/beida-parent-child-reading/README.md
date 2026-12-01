# 北大親子讀經班｜學員自我介紹牆

這是一個 React + Vite + Supabase 網站，可部署至 Vercel。

## 功能
- 姓名、親子／個人照片、照片成員背景描述、參與讀經班最大的收穫
- 不需登入即可投稿
- 投稿預設待審核，通過後才會出現在公開介紹牆
- 私有照片儲存桶，使用限時簽名網址顯示
- 管理員登入、審核、取消公開、刪除
- 手機版響應式排版

## 1. 建立 Supabase
1. 建立 Supabase 專案。
2. 開啟 SQL Editor，執行 `supabase/schema.sql` 全部內容。
3. 到 Project Settings → API，複製 Project URL 與 publishable key（舊專案可使用 anon key）。
4. 到 Authentication 設定關閉公開註冊（Disable signups）。
5. 到 Authentication → Users，由管理員建立管理員 Email/密碼帳號。

## 2. 本機測試
```bash
npm install
cp .env.example .env
```
編輯 `.env`，填入：
- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`

再執行：
```bash
npm run dev
```

## 3. 部署到 Vercel
1. 將整個專案資料夾上傳至 GitHub。
2. Vercel → Add New → Project，匯入 GitHub 專案。
3. Framework Preset 選 Vite；Build Command `npm run build`；Output Directory `dist`。
4. 在 Vercel Project Settings → Environment Variables 新增：
   - `VITE_SUPABASE_URL`
   - `VITE_SUPABASE_ANON_KEY`
5. Redeploy。

## 4. 管理後台
正式網站網址後面加 `#admin`，例如：
`https://你的網域.vercel.app/#admin`

使用 Supabase 中已建立的管理員帳號登入。

## 重要安全提醒
本範本把所有已登入 Supabase Auth 的帳號視為管理員，因此務必關閉公開註冊，且只由可信任管理者建立帳號。不要把 service_role key 放進前端或 Vercel 的 `VITE_` 變數。
