import {defineConfig} from '@playwright/test';
// 對已建置的 dist 做驗收：不啟動 vite dev server，改由外部 python http.server 提供 dist（127.0.0.1:4173）。
export default defineConfig({testDir:'./e2e',use:{browserName:'chromium',baseURL:'http://127.0.0.1:4173'}});
