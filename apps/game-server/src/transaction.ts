import type {Pool,PoolClient} from 'pg';

export async function transaction<T>(db:Pool, run:(client:PoolClient)=>Promise<T>) {
  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const result = await run(client);
    await client.query('COMMIT');
    return result;
  } catch(error) {
    await client.query('ROLLBACK');
    throw error;
  } finally {
    client.release();
  }
}
