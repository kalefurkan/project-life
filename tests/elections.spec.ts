import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {partyNames} from '../packages/game-config/src/index';
import {grow,testDb} from './support';
import type {MunicipalElectionState} from '../packages/shared/src/elections';

test.skip(!process.env.LIFE_TEST_DATABASE_URL,'Requires an isolated PostgreSQL test database');

test('an approved candidate can campaign and the local voter can cast one secret vote',async({page},info)=>{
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
  const {rows:[party]}=await db.query("INSERT INTO parties(name,color,logo,status,topics,promises) VALUES ($1,'#205e78','✦','active',ARRAY['transport'],ARRAY['transport']) RETURNING id",[partyName]);
  const read=async()=>(await (await page.request.get('/api/elections/municipal')).json()) as MunicipalElectionState;
  const vote=(votingStartsAt:string)=>page.request.post('/api/elections/municipal/vote',{headers,data:{votingStartsAt,candidateId:characterId}});
  const publish=(votingStartsAt:string,topic='transport')=>page.request.post('/api/elections/municipal/campaign',{headers,data:{votingStartsAt,topic}});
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

    expect(await (await publish(votingStartsAt)).json()).toEqual({code:'CAMPAIGN_CLOSED'});
    expect(await (await vote(votingStartsAt)).json()).toEqual({code:'MUNICIPAL_VOTE_CLOSED'});
    expect((await read()).candidacies[0].campaign).toBeNull();
    await db.query("UPDATE municipal_election_calendar SET first_vote_at=clock_timestamp()+interval '2 days'");
    const campaign=await read();
    expect(campaign.applicationsOpen).toBe(false);
    expect(await (await post(campaign.votingStartsAt)).json()).toEqual({code:'CANDIDACY_CLOSED'});
    expect(await (await publish(campaign.votingStartsAt)).json()).toEqual({code:'CAMPAIGN_NOT_CANDIDATE'});
    // Move the seeded candidacy into the simulated campaign round.
    await db.query('UPDATE municipal_candidacies SET election_at=$1 WHERE character_id=$2',[campaign.votingStartsAt,characterId]);
    expect(await (await publish(campaign.votingStartsAt,'health')).json()).toEqual({code:'CAMPAIGN_UNKNOWN_TOPIC'});
    await page.getByRole('button',{name:'Kurumlar',exact:true}).click();
    await page.getByRole('button',{name:'Seçimler',exact:true}).click();
    await expect(page.getByRole('region',{name:'Belediye başkanlığı seçim takvimi'})).toContainText('Kampanya dönemi');
    await page.getByRole('button',{name:'Etkinliği duyur'}).click();
    await expect(list.getByRole('status')).toHaveText('Kampanya etkinliği duyuruldu.');
    expect((await read()).candidacies[0].campaign?.events.map(event=>event.topic)).toEqual(['transport']);
    expect(await (await publish(campaign.votingStartsAt)).json()).toEqual({code:'CAMPAIGN_ALREADY_PUBLISHED'});
    await list.getByText('Kampanya etkinlikleri',{exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('belediye-kampanyasi.png')});

    await db.query("UPDATE municipal_election_calendar SET first_vote_at=clock_timestamp()-interval '1 hour'");
    const voting=await read();
    expect(voting.phase).toBe('voting_window');
    expect(await (await publish(voting.votingStartsAt)).json()).toEqual({code:'CAMPAIGN_CLOSED'});
    await db.query('DELETE FROM municipal_campaign_events WHERE character_id=$1',[characterId]);
    await db.query('UPDATE municipal_candidacies SET election_at=$1 WHERE character_id=$2',[voting.votingStartsAt,characterId]);
    expect(await (await vote(voting.votingStartsAt)).json()).toEqual({code:'MUNICIPAL_VOTE_UNKNOWN_CANDIDATE'});
    await db.query("UPDATE characters SET home_hood='n_marti' WHERE id=$1",[characterId]);
    await grow(fixture,-4);
    expect(await (await vote(voting.votingStartsAt)).json()).toEqual({code:'MUNICIPAL_VOTE_INELIGIBLE'});
    await grow(fixture,4);
    await page.getByRole('button',{name:'Kurumlar',exact:true}).click();
    await page.getByRole('button',{name:'Seçimler',exact:true}).click();
    const ballot=page.getByRole('region',{name:'Gizli oy pusulası'});
    await ballot.getByRole('combobox',{name:'Aday'}).selectOption(characterId);
    await ballot.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('gizli-oy-pusulasi.png')});
    await ballot.getByRole('button',{name:'Oyumu gönder'}).click();
    await expect(ballot.getByRole('status')).toHaveText('Oyun kaydedildi.');
    expect(await (await vote(voting.votingStartsAt)).json()).toEqual({code:'MUNICIPAL_VOTE_DUPLICATE'});
    const visible=await read();
    expect(visible.hasVoted).toBe(true);
    expect(visible.candidacies[0]).not.toHaveProperty('votes');
    const {rows:[total]}=await db.query('SELECT votes FROM municipal_vote_totals WHERE candidate_id=$1',[characterId]);
    expect(total.votes).toBe(1);

    const closedAt=new Date(Date.now()-3*86_400_000).toISOString();
    await db.query('DELETE FROM municipal_vote_totals WHERE candidate_id=$1',[characterId]);
    await db.query('UPDATE municipal_candidacies SET election_at=$1 WHERE character_id=$2',[closedAt,characterId]);
    await db.query('INSERT INTO municipal_vote_totals(election_at,candidate_id,votes) VALUES($1,$2,1)',[closedAt,characterId]);
    await db.query('UPDATE municipal_vote_receipts SET election_at=$1 WHERE user_id=(SELECT user_id FROM characters WHERE id=$2)',[closedAt,characterId]);
    await db.query("INSERT INTO government_offices(office_id,character_id) VALUES('minister_education',$1)",[characterId]);
    await db.query('UPDATE municipal_election_calendar SET first_vote_at=$1',[closedAt]);
    const [result,repeated]=await Promise.all([read(),read()]);
    expect(result.latestResults).toEqual(repeated.latestResults);
    expect(result.latestResults?.contests.find(contest=>contest.officeId==='mayor_kiyi')).toMatchObject({
      status:'elected',candidates:[{name,partyName,votes:1,winner:true}],
    });
    expect(result.latestResults?.contests.filter(contest=>contest.status==='no_votes')).toHaveLength(3);
    const {rows:offices}=await db.query('SELECT office_id FROM government_offices WHERE character_id=$1',[characterId]);
    expect(offices).toEqual([{office_id:'mayor_kiyi'}]);
    await db.query('UPDATE users SET is_admin=true WHERE id=(SELECT user_id FROM characters WHERE id=$1)',[characterId]);
    const changed=await page.request.post('/api/admin/government',{headers,data:{officeId:'mayor_kiyi',name:null}});
    expect(await changed.json()).toEqual({code:'OFFICE_ELECTED_TERM'});
    await page.getByRole('button',{name:'Kurumlar',exact:true}).click();
    await expect(page.getByRole('region',{name:'Makamlarım'})).toContainText('Kıyı Belediyesi Başkanı');
    await page.getByRole('button',{name:'Seçimler',exact:true}).click();
    const results=page.getByRole('region',{name:'Son belediye seçim sonuçları'});
    await expect(results).toContainText(name+' · '+partyName+' · 1 oy · Kazanan');
    await results.getByText('Kıyı Belediyesi',{exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('belediye-secim-sonuclari.png')});
  } finally {
    await db.query('UPDATE municipal_election_calendar SET first_vote_at=$1',[initial.first_vote_at]);
    await db.query('DELETE FROM municipal_election_results WHERE election_at IN (SELECT election_at FROM municipal_candidacies WHERE character_id=$1)',[characterId]);
    await db.query('DELETE FROM government_offices WHERE character_id=$1',[characterId]);
    await db.query('DELETE FROM municipal_vote_totals WHERE candidate_id=$1',[characterId]);
    await db.query('DELETE FROM municipal_vote_receipts WHERE user_id=(SELECT user_id FROM characters WHERE id=$1)',[characterId]);
    await db.query('DELETE FROM municipal_candidacies WHERE party_id=$1',[party.id]);
    await db.query('DELETE FROM parties WHERE id=$1',[party.id]);
  }
});
