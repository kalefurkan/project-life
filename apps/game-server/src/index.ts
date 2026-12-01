import {createServer} from './server.ts';

const localPassword=encodeURIComponent(process.env.POSTGRES_PASSWORD ?? 'local_dev_only');
const databaseUrl=process.env.DATABASE_URL ?? `postgresql://life:${localPassword}@127.0.0.1:55432/project_life`;
const server=createServer(true,databaseUrl,process.env.NODE_ENV==='production',Number(process.env.ROOM_PORT ?? 2567));
await server.listen({host:'127.0.0.1',port:Number(process.env.PORT ?? 3001)});
