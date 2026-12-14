import {randomBytes} from 'node:crypto';
import {pathToFileURL} from 'node:url';
import pg from 'pg';
import {databaseUrl} from './database-url.ts';
import {createServer} from './server.ts';

/**
 * §39 development seed: a few demo people and two companies with stock, a job listing and a vehicle. It only adds what
 * is missing, never changes or deletes, and refuses anything that is not a development database on this machine.
 */
export function refusal(url:string,environment=process.env.NODE_ENV) {
  if(environment==='production') return 'NODE_ENV=production';
  const host=new URL(url).hostname;
  return ['127.0.0.1','localhost','[::1]'].includes(host)?undefined:`the database is not on this machine (${host})`;
}

const people=[
  {email:'demo1@example.test',name:'Demo Ayla',company:{name:'Demo Tarla',sector:'agriculture',site:'farm',good:'wheat',quantity:40,price:40}},
  {email:'demo2@example.test',name:'Demo Baran',company:{name:'Demo Atölye',sector:'production',site:'factory',good:'flour',quantity:20,price:130}},
  {email:'demo3@example.test',name:'Demo Ceren',company:undefined},
];
const capitalMinor=200_000;

export async function seedDemo(url:string,password:string) {
  const why=refusal(url);
  if(why) throw new Error(`Demo seed refused: ${why}.`);
  const server=createServer(false,url), db=new pg.Client({connectionString:url});
  await db.connect();
  const added:string[]=[];
  try {
    for(const person of people) {
      if((await db.query('SELECT 1 FROM users WHERE email=$1',[person.email])).rowCount) continue;
      const write={'x-life-request':'1'};
      const registered=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:person.email,password}});
      if(registered.statusCode!==201) throw new Error(`Registering ${person.email} failed: ${registered.body}`);
      const headers={...write,cookie:String(registered.headers['set-cookie']).split(';')[0]};
      const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name:person.name,outfit:'sage'}});
      const id=created.json().character.id as string;
      await server.inject({method:'GET',url:'/api/life',headers});
      added.push(person.email);
      if(!person.company) continue;
      const own=person.company, account=`demo-company:${id}`;
      await db.query('BEGIN');
      await db.query('INSERT INTO ledger_accounts(id) VALUES ($1)',[account]);
      const {rows:[company]}=await db.query("INSERT INTO companies(owner_id,name,kind,sector,account_id,balance_minor) VALUES ($1,$2,'sole',$3,$4,$5) RETURNING id",
        [id,own.name,own.sector,account,capitalMinor]);
      await db.query("INSERT INTO ledger_transfers(debit_account,credit_account,amount_minor,reason) VALUES ($1,'treasury',$2,'company_funding')",[account,capitalMinor]);
      await db.query('INSERT INTO company_sites(company_id,site,main) VALUES ($1,$2,true)',[company.id,own.site]);
      await db.query("INSERT INTO company_vehicles(company_id,model) VALUES ($1,'van')",[company.id]);
      await db.query('INSERT INTO company_goods(company_id,good,quality,quantity) VALUES ($1,$2,1,$3)',[company.id,own.good,own.quantity]);
      await db.query('INSERT INTO company_good_prices(company_id,good,price_minor) VALUES ($1,$2,$3)',[company.id,own.good,own.price]);
      await db.query("INSERT INTO job_listings(company_id,title,wage_minor,slots) VALUES ($1,$2,800,2)",[company.id,`${own.name} yardımcısı`]);
      await db.query('COMMIT');
    }
  } finally {await db.end();await server.close();}
  return added;
}

if(process.argv[1]&&import.meta.url===pathToFileURL(process.argv[1]).href) {
  // No password is kept in the repository: one is made for this run unless the caller gives one.
  const password=process.env.DEMO_PASSWORD??randomBytes(12).toString('base64url');
  const added=await seedDemo(databaseUrl(),password);
  console.log(added.length?`Added: ${added.join(', ')}\nPassword of the accounts added now: ${password}`:'Demo data is already there.');
}
