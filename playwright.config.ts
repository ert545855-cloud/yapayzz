import {defineConfig,devices} from "@playwright/test";
export default defineConfig({
 testDir:"./tests", timeout:45000, expect:{timeout:10000}, fullyParallel:true,
 reporter:[["list"],["html",{open:"never"}]],
 use:{baseURL:"http://127.0.0.1:4173",trace:"retain-on-failure",screenshot:"only-on-failure"},
 projects:[
 {name:"Android Chrome",use:{...devices["Pixel 7"],browserName:"chromium",...(process.env.LOCAL_CHROMIUM?{launchOptions:{executablePath:process.env.LOCAL_CHROMIUM,args:["--no-sandbox"]}}:{})}},
 {name:"iPhone Safari",use:{...devices["iPhone 13"],browserName:"webkit"}}
 ],
 webServer:{command:"npm run dev -- --mode demo --host 127.0.0.1 --port 4173 --strictPort",url:"http://127.0.0.1:4173",reuseExistingServer:!process.env.CI}
});
