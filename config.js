// 填入與 survey/config.js 「完全相同的」Supabase 專案資訊：
// Dashboard → 右上角 Connect，或 Settings → API Keys。
// 全站只用一個 Supabase 專案，不要為結果頁另外建一個。
// SUPABASE_URL 長相：https://abcdefghijklmnop.supabase.co（結尾不要加 /）
// SUPABASE_ANON_KEY 填 publishable key（sb_publishable_...），舊專案可填 anon public（eyJ...）。
// 不要填 service_role / secret key（sb_secret_...）。
window.APP_CONFIG = {
  SUPABASE_URL: "https://svssdnpejlzkzspliddg.supabase.co",
  SUPABASE_ANON_KEY: "sb_publishable_EKX4lU7-BXb2fxiAyEGW_A_Aa5JnyPC",
  // 部署後若 repo 名稱不同，記得同步修改這裡。
  SURVEY_URL: "https://yineason0221-maker.github.io/questions/"
};
