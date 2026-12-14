import {databaseUrl} from './database-url.ts';
import {createServer} from './server.ts';

const server=createServer(true,databaseUrl(),process.env.NODE_ENV==='production',Number(process.env.ROOM_PORT ?? 2567));
await server.listen({host:'127.0.0.1',port:Number(process.env.PORT ?? 3001)});
