import {randomUUID} from 'node:crypto';
import {expect,test} from 'vitest';
import {partyColors,partyLogos,partyNames,partyRules,skillLevelXp} from '../packages/game-config/src/index';
import type {PartyCommand,PartyState} from '../packages/shared/src/index';
import {createServer} from '../apps/game-server/src/server';
import {credit,grow,teach,testDb} from './support';

const url=process.env.LIFE_TEST_DATABASE_URL;
test.skipIf(!url)('eligible founders activate one party, operate its treasury, and elect a successor',async()=>{
  const server=createServer(false,url), db=testDb();
  const name=partyNames[0];
  const write={'x-life-request':'1'};
  async function person(label:string,adult=true) {
    const reg=await server.inject({method:'POST',url:'/api/register',headers:write,payload:{email:`${randomUUID()}@example.test`,password:'Parti-test-passphrase-5'}});
    expect(reg.statusCode).toBe(201);
    const headers={...write,cookie:String(reg.headers['set-cookie']).split(';')[0]};
    const created=await server.inject({method:'POST',url:'/api/character',headers,payload:{name:label,outfit:'sage'}});
    expect(created.statusCode).toBe(201);
    const id=created.json().character.id as string;
    await server.inject({method:'GET',url:'/api/life',headers});
    if(adult) await grow(headers,4);
    await teach(headers,{politics:skillLevelXp(partyRules.politicsLevel)});
    const act=async(body:PartyCommand,status=200)=>{
      const response=await server.inject({method:'POST',url:'/api/parties/action',headers,payload:body});
      expect(response.statusCode,response.body).toBe(status);
      return response.json();
    };
    const read=async()=>{
      const response=await server.inject({method:'GET',url:'/api/parties',headers});
      expect(response.statusCode,response.body).toBe(200);
      return response.json() as PartyState;
    };
    return {id,headers,act,read};
  }

  try {
    const tag=randomUUID().slice(0,8).split('').map(char=>'abcdefghijklmnop'[parseInt(char,16)]).join('');
    const chair=await person('Kurucu '+tag);
    const second=await person('Yönetim '+tag);
    const third=await person('Katılımcı '+tag);
    const young=await person('Genç '+tag,false);
    const create:PartyCommand={kind:'create',name,color:partyColors[0],logo:partyLogos[0]};
    expect(await young.act(create,409)).toEqual({code:'TOO_YOUNG'});
    for(const forbidden of ['Cumhuriyet Halk Partisi','CHP','chp','C.H.P.',' AK Parti ','DEM Parti']) {
      expect(await chair.act({...create,name:forbidden},400)).toEqual({code:'INVALID_INPUT'});
    }
    const draft=await chair.act(create) as PartyState;
    const id=draft.own!.id;
    await expect(db.query('UPDATE parties SET name=$2 WHERE id=$1',[id,'CHP']))
      .rejects.toMatchObject({constraint:'parties_fictional_name_check'});
    expect(draft.parties.find(p=>p.id===id)?.status).toBe('draft');
    for(const member of [second,third]) {
      await member.act({kind:'apply',partyId:id});
      await chair.act({kind:'decide',characterId:member.id,accept:true});
    }
    expect(await second.act(create,409)).toEqual({code:'PARTY_INELIGIBLE'});
    expect(await chair.act({kind:'found'},409)).toEqual({code:'PARTY_FOUNDING_WAIT'});
    await db.query('UPDATE party_members SET joined_day=game_days_now()-$2 WHERE party_id=$1',[id,partyRules.foundingDays+1]);
    for(const member of [chair,second,third]) await member.act({kind:'confirm'});
    expect(await chair.act({kind:'found'},409)).toEqual({code:'INSUFFICIENT_FUNDS'});
    await credit(chair.headers,200_000);
    const established=await chair.act({kind:'found'}) as PartyState;
    expect(established.parties.find(p=>p.id===id)?.status).toBe('active');
    expect(established.own?.budget).toBe(0);
    expect(await chair.act({kind:'found'},409)).toEqual({code:'PARTY_ALREADY_FOUNDED'});
    await chair.act({kind:'board',characterId:second.id,appoint:true});
    expect((await second.read()).own?.role).toBe('board');
    expect(await third.act({kind:'program',topics:['health'],promises:[]},409)).toEqual({code:'PARTY_PERMISSION'});
    await chair.act({kind:'program',topics:['transport'],promises:['transport']});
    expect(await chair.act({kind:'event',event:'campaign',topic:'transport'},409)).toEqual({code:'PARTY_FUNDS_LOW'});
    await chair.act({kind:'donate',amountMinor:20_000});
    const campaigned=await chair.act({kind:'event',event:'campaign',topic:'transport'}) as PartyState;
    expect(campaigned.own?.budget).toBe(5_000);
    expect(campaigned.own?.ledger.map(entry=>entry.amount)).toEqual([-15_000,20_000]);
    await chair.act({kind:'event',event:'meeting',topic:'transport'});
    const publicView=(await young.read()).parties.find(p=>p.id===id)!;
    expect(publicView.promises).toEqual(['transport']);
    expect(publicView.campaigns.map(item=>item.event)).toEqual(['campaign']);
    await chair.act({kind:'nominate',characterId:second.id,officeId:'president'});
    expect((await third.read()).own?.nominees[0].officeId).toBe('president');
    await chair.act({kind:'open_ballot'});
    await third.act({kind:'vote',characterId:second.id});
    expect(await third.act({kind:'vote',characterId:third.id},409)).toEqual({code:'PARTY_VOTE_CLOSED'});
    await second.act({kind:'vote',characterId:second.id});
    await db.query('UPDATE party_ballots SET ends_day=game_days_now()-1 WHERE party_id=$1',[id]);
    expect((await second.read()).own?.role).toBe('chair');
    expect((await chair.read()).own?.role).toBe('board');
    const {rows:[result]}=await db.query("SELECT count(*)::int AS n FROM party_vote_receipts WHERE ballot_id IN (SELECT id FROM party_ballots WHERE party_id=$1)",[id]);
    expect(result.n).toBe(2);
    await db.query('UPDATE parties SET next_ballot_day=game_days_now()-1 WHERE id=$1',[id]);
    expect((await second.read()).own?.ballot?.eligible).toBe(true);
    const {rows:log}=await db.query("SELECT action FROM party_audit WHERE party_id=$1 AND action IN ('found','vote','elected_chair') ORDER BY id",[id]);
    expect(log.map(item=>item.action)).toEqual(['found','vote','vote','elected_chair']);
  } finally {
    await db.query('DELETE FROM parties WHERE name=$1',[name]);
    await server.close();
  }
},20_000);
