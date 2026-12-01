import {createHash,randomBytes,scrypt,timingSafeEqual} from 'node:crypto';
const work = {N:32768,r:8,p:2,maxmem:64*1024*1024};
const keyLength = 64;
const dummyHash = `${'00'.repeat(16)}:${'00'.repeat(keyLength)}`;

function derive(password:string, salt:Buffer) {
  return new Promise<Buffer>((resolve,reject)=>{
    scrypt(password,salt,keyLength,work,(error,key)=>{
      if(error) reject(error);
      else resolve(key);
    });
  });
}

export async function hashPassword(password:string) {
  const salt = randomBytes(16);
  const key = await derive(password,salt);
  return `${salt.toString('hex')}:${key.toString('hex')}`;
}

export async function verifyPassword(password:string, hash=dummyHash) {
  const [salt,expected] = hash.split(':');
  const key = await derive(password,Buffer.from(salt,'hex'));
  return timingSafeEqual(key,Buffer.from(expected,'hex'));
}

export function tokenHash(token:string) {
  return createHash('sha256').update(token).digest('hex');
}

export function freshToken() {
  return randomBytes(32).toString('hex');
}
