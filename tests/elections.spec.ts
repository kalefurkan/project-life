import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {partyNames} from '../packages/game-config/src/index';
import {grow,testDb} from './support';
import type {MunicipalElectionState} from '../packages/shared/src/elections';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('a nominated adult enters the public municipal candidate list once',async({page},info)=>{
  const db=testDb();
  const headers={'X-Life-Request':'1'};
  const partyName=partyNames[info.project.name==='mobile'?8:9];
  const registration=await page.request.post('/api/register',{headers,data:{
    email:randomUUID()+'@example.test',password:'Municipal-test-passphrase-5',
  }});
  expect(registration.status()).toBe(201);
  const tag=[...randomUUID().slice(0,6)].map(c=>'abcdefghijklmnop'[parseInt(c,16)]).join('');
  const name='Aday '+tag;
  const creation=await page.request.post('/api/character',{headers,data:{name,outfit:'sage'}});
  expect(creation.status()).toBe(201);
  const characterId=(await creation.json()).character.id as string;
  const fixture={cookie:String(registration.headers()['set-cookie']).split(';')[0]};
  const {rows:[initial]}=await db.query('SELECT first_vote_at FROM municipal_election_calendar');
  const {rows:[party]}=await db.query("INSERT INTO parties(name,color,logo,status) VALUES ($1,'#205e78','✦','active') RETURNING id",[partyName]);
  const read=async()=>(await (await page.request.get('/api/elections/municipal')).json()) as MunicipalElectionState;
  const post=(votingStartsAt:string,officeId='mayor_kiyi')=>page.request.post('/api/elections/municipal/apply',{headers,data:{votingStartsAt,officeId}});

  try {
    await db.query("INSERT INTO party_members(character_id,party_id,role) VALUES ($1,$2,'chair')",[characterId,party.id]);
    await db.query("INSERT INTO party_nominees(party_id,office_id,character_id) VALUES ($1,'mayor_kiyi',$2)",[party.id,characterId]);
    await db.query("UPDATE municipal_election_calendar SET first_vote_at=clock_timestamp()+interval '5 days'");
    const {votingStartsAt}=await read();
    expect(await (await post(votingStartsAt)).json()).toEqual({code:'CANDIDACY_INELIGIBLE'});
    await grow(fixture,4);
    expect(await (await post(votingStartsAt,'mayor_yayla')).json()).toEqual({code:'CANDIDACY_NOT_NOMINATED'});
    expect(await (await post(new Date(0).toISOString())).json()).toEqual({code:'CANDIDACY_CLOSED'});

    await page.goto('/');
    await page.getByRole('button',{name:'Devlet',exact:true}).click();
    await page.getByRole('button',{name:'Seçimler',exact:true}).click();
    await page.getByRole('button',{name:'Adaylığı onayla ve başvur'}).click();
    const list=page.getByRole('region',{name:'Seçime katılacak belediyeler'});
    await expect(list).toContainText(name+' · '+partyName);
    await expect(list.getByRole('status')).toHaveText('Aday başvurun onaylandı.');
    expect(await (await post(votingStartsAt)).json()).toEqual({code:'CANDIDACY_EXISTS'});
    await list.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('belediye-adayligi.png')});

    await db.query("UPDATE municipal_election_calendar SET first_vote_at=clock_timestamp()+interval '2 days'");
    const campaign=await read();
    expect(campaign.applicationsOpen).toBe(false);
    expect(await (await post(campaign.votingStartsAt)).json()).toEqual({code:'CANDIDACY_CLOSED'});
  } finally {
    await db.query('UPDATE municipal_election_calendar SET first_vote_at=$1',[initial.first_vote_at]);
    await db.query('DELETE FROM municipal_candidacies WHERE party_id=$1',[party.id]);
    await db.query('DELETE FROM parties WHERE id=$1',[party.id]);
  }
});
