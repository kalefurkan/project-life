/** §40: the first Super Admin is made from the command line: `pnpm db:role someone@example.com super` (or `none`). */
import pg from 'pg';
import {adminRoles} from '../../../packages/game-config/src/panel.ts';
import {databaseUrl} from './database-url.ts';

const [email,role]=process.argv.slice(2);
if(!email||!role||role!=='none'&&!Object.hasOwn(adminRoles,role)) {
  console.error(`Usage: db:role <email> <${Object.keys(adminRoles).join('|')}|none>`);
  process.exit(1);
}
const client=new pg.Client({connectionString:databaseUrl()});
await client.connect();
try {
  const {rowCount,rows}=await client.query('UPDATE users SET admin_role=$2,is_admin=false WHERE email=$1 AND erased_at IS NULL RETURNING id',[email.toLowerCase(),role==='none'?null:role]);
  if(!rowCount) {console.error('No such account.');process.exitCode=1;}
  else {
    await client.query("INSERT INTO admin_audit(user_id,actor,event,detail) VALUES ($1,'komut satırı','role',$2)",[rows[0].id,JSON.stringify({role})]);
    console.log(`${email}: ${role}`);
  }
} finally {await client.end();}
