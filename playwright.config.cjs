const {defineConfig,devices}=require('@playwright/test');
module.exports=defineConfig({testDir:'./tests',webServer:{command:'npm run dev -- --port 5173 --strictPort',url:'http://127.0.0.1:5173',reuseExistingServer:!process.env.CI},use:{baseURL:'http://127.0.0.1:5173'},projects:[{name:'desktop',use:{...devices['Desktop Chrome']}},{name:'mobile',use:{...devices['Pixel 7']}}]});
