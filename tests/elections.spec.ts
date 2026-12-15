import {randomUUID} from 'node:crypto';
import {expect,test} from '@playwright/test';
import {partyNames} from '../packages/game-config/src/index';
import {grow,testDb,menu} from './support';
import type {MunicipalCouncilElectionState,MunicipalElectionState,ParliamentElectionState} from '../packages/shared/src/elections';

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
  const {rows:[initialPresidency]}=await db.query('SELECT first_vote_at FROM presidency_election_calendar');
  const {rows:[initialParliament]}=await db.query('SELECT first_vote_at FROM parliament_election_calendar');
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
    await menu(page,'Devlet');
    await page.getByRole('button',{name:'Seçimler',exact:true}).click();
    await db.query("UPDATE parliament_election_calendar SET first_vote_at=clock_timestamp()+interval '5 days'");
    const parliament=async()=>(await (await page.request.get('/api/elections/parliament')).json()) as ParliamentElectionState;
    const parliamentRound=(await parliament()).votingStartsAt;
    const parliamentApply=(officeId:string,votingStartsAt=parliamentRound)=>page.request.post('/api/elections/parliament/apply',{headers,data:{officeId,votingStartsAt}});
    expect(await (await parliamentApply('deputy_1')).json()).toEqual({code:'CANDIDACY_NOT_NOMINATED'});
    const parliamentNomination=await page.request.post('/api/parties/action',{headers,
      data:{kind:'nominate',officeId:'deputy_1',characterId}});
    expect(parliamentNomination.status()).toBe(200);
    expect(await (await parliamentApply('deputy_1',new Date(0).toISOString())).json()).toEqual({code:'CANDIDACY_CLOSED'});
    await page.getByRole('button',{name:'Milletvekilliği',exact:true}).click();
    await page.getByRole('button',{name:'Milletvekilliği adaylığını onayla'}).click();
    const parliamentList=page.getByRole('region',{name:'Milletvekilliği seçim çevresi'});
    await expect(parliamentList.getByRole('status')).toHaveText('Milletvekilliği adaylığın onaylandı.');
    expect((await parliament()).candidates).toEqual([{candidateId:characterId,officeId:'deputy_1',name,partyName,campaign:null}]);
    expect(await (await parliamentApply('deputy_1')).json()).toEqual({code:'CANDIDACY_EXISTS'});
    await parliamentList.getByText(name+' · '+partyName,{exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('milletvekili-adayligi.png')});
    await db.query("UPDATE parliament_election_calendar SET first_vote_at=clock_timestamp()+interval '2 days'");
    expect(await (await parliamentApply('deputy_1',(await parliament()).votingStartsAt)).json()).toEqual({code:'CANDIDACY_CLOSED'});

    const parliamentCampaign=(topic:string,votingStartsAt:string)=>page.request.post('/api/elections/parliament/campaign',{headers,data:{topic,votingStartsAt}});
    expect(await (await parliamentCampaign('transport',parliamentRound)).json()).toEqual({code:'CAMPAIGN_CLOSED'});
    const activeParliament=await parliament();
    expect(activeParliament.phase).toBe('campaign');
    expect(await (await parliamentCampaign('transport',activeParliament.votingStartsAt)).json()).toEqual({code:'CAMPAIGN_NOT_CANDIDATE'});
    await db.query('UPDATE parliament_candidacies SET election_at=$1 WHERE character_id=$2',[activeParliament.votingStartsAt,characterId]);
    expect(await (await parliamentCampaign('health',activeParliament.votingStartsAt)).json()).toEqual({code:'CAMPAIGN_UNKNOWN_TOPIC'});
    await page.getByRole('button',{name:'Belediye başkanlığı',exact:true}).click();
    await page.getByRole('button',{name:'Milletvekilliği',exact:true}).click();
    await expect(page.getByRole('region',{name:'Milletvekilliği seçim takvimi'})).toContainText('Kampanya dönemi');
    await page.getByRole('button',{name:'Etkinliği duyur'}).click();
    await expect(parliamentList.getByRole('status')).toHaveText('Kampanya etkinliği duyuruldu.');
    expect((await parliament()).candidates[0].campaign).toMatchObject({topics:['transport'],promises:['transport'],events:[{topic:'transport'}]});
    expect(await (await parliamentCampaign('transport',activeParliament.votingStartsAt)).json()).toEqual({code:'CAMPAIGN_ALREADY_PUBLISHED'});
    await parliamentList.getByText('Kampanya etkinlikleri',{exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('milletvekili-kampanyasi.png')});
    await db.query("UPDATE parliament_election_calendar SET first_vote_at=clock_timestamp()-interval '1 hour'");
    expect(await (await parliamentCampaign('transport',(await parliament()).votingStartsAt)).json()).toEqual({code:'CAMPAIGN_CLOSED'});

    const nationalKinds=['parliament','presidency'] as const;
    for(const kind of nationalKinds) {
      const title=kind==='parliament'?'Milletvekilliği':'Devlet başkanlığı';
      const officeId=kind==='parliament'?'deputy_1':'president';
      const get=async()=>(await (await page.request.get(`/api/elections/${kind}`)).json()) as ParliamentElectionState;
      const postNational=(action:string,data:object)=>page.request.post(`/api/elections/${kind}/${action}`,{headers,data});
      if(kind==='presidency') {
        await db.query("UPDATE presidency_election_calendar SET first_vote_at=clock_timestamp()+interval '5 days'");
        const nominated=await page.request.post('/api/parties/action',{headers,data:{kind:'nominate',officeId,characterId}});
        expect(nominated.status()).toBe(200);
        // V2: two terms in a row is the limit.
        await db.query("INSERT INTO presidency_election_results(election_at,office_id,term_ends_at,status,candidates,winner_id) SELECT now()-(g||' days')::interval,'president',now(),'elected','[]',$1 FROM generate_series(100,101) g",[characterId]);
        const blocked=await postNational('apply',{officeId,votingStartsAt:(await get()).votingStartsAt});
        expect(blocked.status()).toBe(409);
        expect(await blocked.json()).toEqual({code:'CANDIDACY_TERM_LIMIT'});
        await db.query('DELETE FROM presidency_election_results WHERE election_at<now()-interval \'50 days\'');
        const applied=await postNational('apply',{officeId,votingStartsAt:(await get()).votingStartsAt});
        expect(applied.status(),await applied.text()).toBe(200);
        await db.query("UPDATE presidency_election_calendar SET first_vote_at=clock_timestamp()+interval '2 days'");
        const campaign=(await get()).votingStartsAt;
        await db.query('UPDATE presidency_candidacies SET election_at=$1 WHERE character_id=$2',[campaign,characterId]);
        const published=await postNational('campaign',{topic:'transport',votingStartsAt:campaign});
        expect(published.status(),await published.text()).toBe(200);
        await db.query("UPDATE presidency_election_calendar SET first_vote_at=clock_timestamp()-interval '1 hour'");
      }
      const voting=(await get()).votingStartsAt;
      await db.query(`DELETE FROM ${kind}_campaign_events WHERE character_id=$1`,[characterId]);
      await db.query(`UPDATE ${kind}_candidacies SET election_at=$1 WHERE character_id=$2`,[voting,characterId]);
      expect(await (await postNational('vote',{candidateId:characterId,votingStartsAt:voting})).json()).toEqual({code:'MUNICIPAL_VOTE_INELIGIBLE'});
      await db.query("UPDATE users SET created_at=clock_timestamp()-interval '30 days' WHERE id=(SELECT user_id FROM characters WHERE id=$1)",[characterId]);
      await page.getByRole('button',{name:'Belediye başkanlığı',exact:true}).click();
      await page.getByRole('button',{name:title,exact:true}).click();
      const ballot=page.getByRole('region',{name:'Gizli oy pusulası'});
      await ballot.getByRole('combobox',{name:'Aday'}).selectOption(characterId);
      await ballot.getByRole('button',{name:'Oyumu gönder'}).click();
      await expect(ballot.getByRole('status')).toHaveText('Oyun kaydedildi.');
      expect(await (await postNational('vote',{candidateId:characterId,votingStartsAt:voting})).json()).toEqual({code:'MUNICIPAL_VOTE_DUPLICATE'});
      const closed=new Date(Date.now()-(kind==='parliament'?6:4)*86_400_000).toISOString();
      await db.query(`DELETE FROM ${kind}_vote_totals WHERE candidate_id=$1`,[characterId]);
      await db.query(`UPDATE ${kind}_candidacies SET election_at=$1 WHERE character_id=$2`,[closed,characterId]);
      await db.query(`INSERT INTO ${kind}_vote_totals(election_at,candidate_id,votes) VALUES($1,$2,1)`,[closed,characterId]);
      await db.query(`UPDATE ${kind}_vote_receipts SET election_at=$1 WHERE user_id=(SELECT user_id FROM characters WHERE id=$2)`,[closed,characterId]);
      await db.query(`UPDATE ${kind}_election_calendar SET first_vote_at=$1`,[closed]);
      expect((await get()).latestResults?.contests.find(contest=>contest.officeId===officeId)?.status).toBe('elected');
      const {rows:[office]}=await db.query('SELECT office_id FROM government_offices WHERE character_id=$1',[characterId]);
      expect(office.office_id).toBe(officeId);
      await page.getByRole('button',{name:'Belediye başkanlığı',exact:true}).click();
      await page.getByRole('button',{name:title,exact:true}).click();
      const results=page.getByRole('region',{name:title+' seçim sonuçları'});
      await expect(results).toContainText('1 oy · Kazanan');
      await results.scrollIntoViewIfNeeded();
      await page.screenshot({path:info.outputPath(kind+'-sonuc.png')});
      await db.query("UPDATE users SET created_at=clock_timestamp() WHERE id=(SELECT user_id FROM characters WHERE id=$1)",[characterId]);
    }

    const councilApply=(districtId:string)=>page.request.post('/api/elections/municipal/council/apply',{headers,data:{districtId,votingStartsAt}});
    expect(await (await councilApply('kiyi')).json()).toEqual({code:'COUNCIL_WRONG_DISTRICT'});
    await db.query("UPDATE characters SET home_hood='n_marti' WHERE id=$1",[characterId]);
    expect(await (await councilApply('kiyi')).json()).toEqual({code:'CANDIDACY_NOT_NOMINATED'});
    const nomination=await page.request.post('/api/parties/action',{headers,data:{kind:'nominate_council',characterId,districtId:'kiyi'}});
    expect(nomination.status()).toBe(200);
    await page.getByRole('button',{name:'Belediye meclisi',exact:true}).click();
    await page.getByRole('button',{name:'Meclis adaylığını onayla'}).click();
    const council=page.getByRole('region',{name:'Seçime katılacak belediye meclisleri'});
    await expect(council.getByRole('status')).toHaveText('Meclis adaylığın onaylandı.');
    const councilState=(await (await page.request.get('/api/elections/municipal/council')).json()) as MunicipalCouncilElectionState;
    expect(councilState).toMatchObject({seatsPerCouncil:5,myCandidacy:'kiyi',candidates:[{districtId:'kiyi',name,partyName}]});
    expect(await (await councilApply('kiyi')).json()).toEqual({code:'CANDIDACY_EXISTS'});
    await council.scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('meclis-adayligi.png')});
    await db.query("UPDATE characters SET home_hood='district' WHERE id=$1",[characterId]);
    await page.getByRole('button',{name:'Belediye başkanlığı',exact:true}).click();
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
    await db.query('UPDATE municipal_council_candidacies SET election_at=$1 WHERE character_id=$2',[campaign.votingStartsAt,characterId]);
    await page.getByRole('button',{name:'Belediye meclisi',exact:true}).click();
    await page.getByRole('button',{name:'Etkinliği duyur'}).click();
    await expect(page.getByRole('region',{name:'Seçime katılacak belediye meclisleri'}).getByRole('status')).toHaveText('Kampanya etkinliği duyuruldu.');
    const councilCampaign=(await (await page.request.get('/api/elections/municipal/council')).json()) as MunicipalCouncilElectionState;
    expect(councilCampaign.candidates[0].campaign?.events).toMatchObject([{topic:'transport'}]);
    await db.query('DELETE FROM municipal_council_campaign_events WHERE character_id=$1',[characterId]);

    await db.query("UPDATE municipal_election_calendar SET first_vote_at=clock_timestamp()-interval '1 hour'");
    await db.query("UPDATE users SET created_at=clock_timestamp()-interval '30 days' WHERE id=(SELECT user_id FROM characters WHERE id=$1)",[characterId]);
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
    const purchased=await page.request.post('/api/elections/municipal/vote',{headers,data:{
      candidateId:characterId,votingStartsAt:voting.votingStartsAt,premium:1,
    }});
    expect(purchased.status()).toBe(400);
    const visible=await read();
    expect(visible.hasVoted).toBe(true);
    expect(visible.candidacies[0]).not.toHaveProperty('votes');
    const {rows:[total]}=await db.query('SELECT votes FROM municipal_vote_totals WHERE candidate_id=$1',[characterId]);
    expect(total.votes).toBe(1);
    await db.query('UPDATE municipal_council_candidacies SET election_at=$1 WHERE character_id=$2',[voting.votingStartsAt,characterId]);
    await page.getByRole('button',{name:'Belediye meclisi',exact:true}).click();
    const councilBallot=page.getByRole('region',{name:'Gizli oy pusulası'});
    await councilBallot.getByRole('combobox',{name:'Aday'}).selectOption(characterId);
    await councilBallot.getByRole('button',{name:'Oyumu gönder'}).click();
    await expect(councilBallot.getByRole('status')).toHaveText('Oyun kaydedildi.');
    const councilVote=await page.request.post('/api/elections/municipal/council/vote',{headers,data:{
      candidateId:characterId,votingStartsAt:voting.votingStartsAt,
    }});
    expect(await councilVote.json()).toEqual({code:'MUNICIPAL_VOTE_DUPLICATE'});

    const closedAt=new Date(Date.now()-3*86_400_000).toISOString();
    await db.query('DELETE FROM municipal_vote_totals WHERE candidate_id=$1',[characterId]);
    await db.query('UPDATE municipal_candidacies SET election_at=$1 WHERE character_id=$2',[closedAt,characterId]);
    await db.query('INSERT INTO municipal_vote_totals(election_at,candidate_id,votes) VALUES($1,$2,1)',[closedAt,characterId]);
    await db.query('UPDATE municipal_vote_receipts SET election_at=$1 WHERE user_id=(SELECT user_id FROM characters WHERE id=$2)',[closedAt,characterId]);
    await db.query('DELETE FROM municipal_council_vote_totals WHERE candidate_id=$1',[characterId]);
    await db.query('UPDATE municipal_council_candidacies SET election_at=$1 WHERE character_id=$2',[closedAt,characterId]);
    await db.query('INSERT INTO municipal_council_vote_totals(election_at,candidate_id,votes) VALUES($1,$2,1)',[closedAt,characterId]);
    await db.query('UPDATE municipal_council_vote_receipts SET election_at=$1 WHERE user_id=(SELECT user_id FROM characters WHERE id=$2)',[closedAt,characterId]);
    await db.query('DELETE FROM government_offices WHERE character_id=$1',[characterId]);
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
    await page.getByRole('button',{name:'Belediye meclisi',exact:true}).click();
    const councilResults=page.getByRole('region',{name:'Son belediye meclisi seçim sonuçları'});
    await expect(councilResults).toContainText(name+' · '+partyName+' · 1 oy · Seçildi');
    await expect(councilResults).toContainText('1 / 5 sandalye doldu');
    await councilResults.getByText('Kıyı Belediyesi Meclisi',{exact:true}).scrollIntoViewIfNeeded();
    await page.screenshot({path:info.outputPath('meclis-secim-sonuclari.png')});
  } finally {
    await db.query('UPDATE municipal_election_calendar SET first_vote_at=$1',[initial.first_vote_at]);
    await db.query('DELETE FROM municipal_election_results WHERE election_at IN (SELECT election_at FROM municipal_candidacies WHERE character_id=$1)',[characterId]);
    await db.query('DELETE FROM government_offices WHERE character_id=$1',[characterId]);
    await db.query('DELETE FROM municipal_vote_totals WHERE candidate_id=$1',[characterId]);
    await db.query('DELETE FROM municipal_vote_receipts WHERE user_id=(SELECT user_id FROM characters WHERE id=$1)',[characterId]);
    await db.query('DELETE FROM municipal_candidacies WHERE party_id=$1',[party.id]);
    await db.query('DELETE FROM municipal_council_results WHERE election_at IN (SELECT election_at FROM municipal_council_candidacies WHERE character_id=$1)',[characterId]);
    await db.query('DELETE FROM municipal_council_vote_totals WHERE candidate_id=$1',[characterId]);
    await db.query('DELETE FROM municipal_council_vote_receipts WHERE user_id=(SELECT user_id FROM characters WHERE id=$1)',[characterId]);
    await db.query('DELETE FROM municipal_council_candidacies WHERE party_id=$1',[party.id]);
    for(const kind of ['parliament','presidency'] as const) {
      const initial=kind==='parliament'?initialParliament:initialPresidency;
      await db.query(`UPDATE ${kind}_election_calendar SET first_vote_at=$1`,[initial.first_vote_at]);
      await db.query(`DELETE FROM ${kind}_election_results WHERE election_at IN (SELECT election_at FROM ${kind}_candidacies WHERE character_id=$1)`,[characterId]);
      await db.query(`DELETE FROM ${kind}_vote_totals WHERE candidate_id=$1`,[characterId]);
      await db.query(`DELETE FROM ${kind}_vote_receipts WHERE user_id=(SELECT user_id FROM characters WHERE id=$1)`,[characterId]);
      await db.query(`DELETE FROM ${kind}_candidacies WHERE party_id=$1`,[party.id]);
    }
    await db.query('DELETE FROM parties WHERE id=$1',[party.id]);
  }
});
