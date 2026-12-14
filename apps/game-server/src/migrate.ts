import {readdirSync,readFileSync} from 'node:fs';
import {pathToFileURL} from 'node:url';
import pg from 'pg';
import {databaseUrl} from './database-url.ts';

/**
 * §39 migrations: every file of infrastructure/migrations is applied once, in name order, together with its record in
 * one transaction. A database filled by hand before this runner existed is told how far it got with --baseline=<file>.
 */
const folder=new URL('../../../infrastructure/migrations/',import.meta.url);
export const migrationFiles=()=>readdirSync(folder).filter(name=>name.endsWith('.sql')).sort();

export async function migrate(url:string,options:{baseline?:string}={}) {
  const client=new pg.Client({connectionString:url});
  await client.connect();
  const applied:string[]=[];
  try {
    // One runner at a time.
    await client.query("SELECT pg_advisory_lock(hashtext('project_life_migrations'))");
    await client.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT clock_timestamp())');
    const done=new Set((await client.query<{name:string}>('SELECT name FROM schema_migrations')).rows.map(row=>row.name));
    const files=migrationFiles();
    if(options.baseline) {
      if(!files.includes(options.baseline)) throw new Error(`No such migration: ${options.baseline}`);
      for(const name of files.filter(name=>name<=options.baseline!&&!done.has(name))) {
        await client.query('INSERT INTO schema_migrations(name) VALUES ($1)',[name]);
        done.add(name);
      }
    } else if(!done.size&&(await client.query("SELECT to_regclass('public.users') AS t")).rows[0].t) {
      throw new Error('This database already has tables but no migration record. Run once with --baseline=<last file you applied>.');
    }
    for(const name of files) {
      if(done.has(name)) continue;
      // The files carry their own BEGIN/COMMIT; here the record belongs to the same transaction.
      const sql=readFileSync(new URL(name,folder),'utf8').replace(/^(BEGIN|COMMIT);[ \t]*$/gm,'');
      await client.query('BEGIN');
      try {
        await client.query(sql);
        await client.query('INSERT INTO schema_migrations(name) VALUES ($1)',[name]);
        await client.query('COMMIT');
      } catch(error) {
        await client.query('ROLLBACK');
        throw new Error(`${name}: ${(error as Error).message}`);
      }
      applied.push(name);
    }
    return applied;
  } finally {await client.end();}
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  const baseline=process.argv.find(arg=>arg.startsWith('--baseline='))?.slice('--baseline='.length);
  const applied=await migrate(databaseUrl(),{baseline});
  console.log(applied.length?`Applied: ${applied.join(', ')}`:'Nothing to apply.');
}
