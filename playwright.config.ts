import { defineConfig } from '@playwright/test';
export default defineConfig({
  testDir: './e2e',
  baseURL: 'https://test01.bo-pro.cc:8902',
  use: { ignoreHTTPSErrors: true },
  timeout: 30000,
});
