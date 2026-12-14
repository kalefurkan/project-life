import {defineConfig,devices} from '@playwright/test';

const databaseUrl=process.env.LIFE_TEST_DATABASE_URL;
const apiOrigin='http://127.0.0.1:4311';

export default defineConfig({
  testDir:'tests',
  testMatch:'**/*.spec.ts',
  workers:1,
  timeout:60000,
  use:{baseURL:'http://127.0.0.1:4173',channel:process.env.LIFE_TEST_BROWSER,launchOptions:{args:['--enable-unsafe-swiftshader']}},
  projects:[
    {name:'desktop',use:{...devices['Desktop Chrome'],viewport:{width:1440,height:960}}},
    {name:'mobile',use:{...devices['Pixel 7'],viewport:{width:393,height:852}}},
  ],
  webServer:[
    {command:'pnpm dev --host 127.0.0.1 --port 4173 --strictPort',url:'http://127.0.0.1:4173',
      env:{LIFE_API_ORIGIN:apiOrigin,LIFE_ROOM_ORIGIN:'http://127.0.0.1:4312'},reuseExistingServer:false},
    ...(databaseUrl?[{command:'node --experimental-strip-types apps/game-server/src/index.ts',url:apiOrigin+'/health',
      env:{DATABASE_URL:databaseUrl,PORT:'4311',LIFE_TEST_STORE:'on',LIFE_START_HOOD:'district',ROOM_PORT:'4312',ROOM_RECONNECT_SECONDS:'3'},reuseExistingServer:false}]:[]),
  ],
});
