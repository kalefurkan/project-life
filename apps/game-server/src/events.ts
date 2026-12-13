/** §33: events at the café, the restaurant or a park. They are public within one age group. */
import type {PoolClient} from 'pg';
import {chatProblem,cityChatRules,eventRules,tidyChat} from '@life/game-config';
import type {EventCommand,SocialEventView} from '@life/shared';
import {distance,eventPlace} from '@life/world-system';
import {ageSql} from './age.ts';
import {Refused} from './finance.ts';
import {gainExperience} from './skills.ts';
import {presenceBus} from './presence-bus.ts';
import {seats} from './seats.ts';
import {mutedUntil} from './social.ts';

type Db=Pick<PoolClient,'query'>;
const adultSql=(alias:string)=>`(SELECT ${ageSql}>=${cityChatRules.generalMinAge} FROM characters WHERE id=${alias})`;

/** Upcoming and running events this character may see: its own age group, nobody it blocked or was blocked by. */
export async function eventsFor(db:Db,id:string):Promise<SocialEventView[]> {
  const {rows}=await db.query<Omit<SocialEventView,'startsAt'|'endsAt'>&{startsAt:Date;endsAt:Date}>(`SELECT e.id,e.venue,e.hood,e.title,e.starts_at AS "startsAt",e.ends_at AS "endsAt",h.name AS host,
      e.host_id=$1 AS mine,mine.character_id IS NOT NULL AS going,mine.present_at IS NOT NULL AS present,
      (SELECT count(*)::int FROM event_attendees a WHERE a.event_id=e.id) AS count,
      EXISTS(SELECT 1 FROM follows f WHERE f.follower_id=$1 AND f.followed_id=e.host_id) AS followed
    FROM social_events e JOIN characters h ON h.id=e.host_id LEFT JOIN event_attendees mine ON mine.event_id=e.id AND mine.character_id=$1
    WHERE e.cancelled_at IS NULL AND e.ends_at>clock_timestamp() AND e.adult=${adultSql('$1')}
      AND NOT EXISTS(SELECT 1 FROM character_blocks b WHERE (b.blocker_id=$1 AND b.blocked_id=e.host_id) OR (b.blocker_id=e.host_id AND b.blocked_id=$1))
    ORDER BY e.starts_at LIMIT 30`,[id]);
  return rows.map(row=>({...row,startsAt:row.startsAt.toISOString(),endsAt:row.endsAt.toISOString()}));
}

export async function eventAct(client:PoolClient,id:string,body:EventCommand) {
  await client.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[id]);
  if(body.kind==='create') {
    if(await mutedUntil(client,id)) throw new Refused('MUTED');
    const {rows:[busy]}=await client.query<{n:number}>('SELECT count(*)::int AS n FROM social_events WHERE host_id=$1 AND cancelled_at IS NULL AND ends_at>clock_timestamp()',[id]);
    if(busy.n>=eventRules.openMax) throw new Refused('EVENT_LIMIT');
    const place=eventPlace(body.venue,body.hood);
    if(!place||!eventRules.delays.includes(body.minutes)) throw new Refused('EVENT_PLACE');
    const {rows:[me]}=await client.query<{adult:boolean}>(`SELECT ${adultSql('$1')} AS adult`,[id]);
    // A title is free text: the young pick a ready-made one, adults' titles pass the chat filter.
    const title=me.adult?tidyChat(body.title??''):eventRules.titles[body.preset??-1];
    if(!title||title.length<3||title.length>eventRules.titleMax||(me.adult&&chatProblem(title))) throw new Refused('EVENT_TITLE');
    const {rows:[event]}=await client.query<{id:string}>(`INSERT INTO social_events(host_id,venue,hood,title,adult,starts_at,ends_at)
      VALUES ($1,$2,$3,$4,$5,clock_timestamp()+make_interval(mins=>$6),clock_timestamp()+make_interval(mins=>$7)) RETURNING id`,
      [id,body.venue,body.hood,title,me.adult,body.minutes,body.minutes+eventRules.lengthMinutes]);
    await client.query('INSERT INTO event_attendees(event_id,character_id) VALUES ($1,$2)',[event.id,id]);
    return;
  }
  const event=(await eventsFor(client,id)).find(item=>item.id===body.event);
  if(!event) throw new Refused('NO_SUCH_EVENT');
  if(body.kind==='cancel') {
    if(!event.mine) throw new Refused('NO_SUCH_EVENT');
    await client.query('UPDATE social_events SET cancelled_at=clock_timestamp() WHERE id=$1',[event.id]);
  } else if(body.kind==='join') await client.query('INSERT INTO event_attendees(event_id,character_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[event.id,id]);
  else if(body.kind==='leave') {
    if(event.mine) throw new Refused('NO_SUCH_EVENT');
    await client.query('DELETE FROM event_attendees WHERE event_id=$1 AND character_id=$2 AND present_at IS NULL',[event.id,id]);
  } else {
    if(Date.parse(event.startsAt)>Date.now()) throw new Refused('EVENT_EARLY');
    const {rows:[stored]}=await client.query<{zone:string;x:number;z:number}>('SELECT zone,x,z FROM character_positions WHERE character_id=$1',[id]);
    const here=seats.get(id)??stored, place=eventPlace(event.venue,event.hood)!;
    if(here?.zone!==place.zone||(place.at&&distance(here,place.at)>eventRules.radius)) throw new Refused('WRONG_PLACE_EVENT');
    const first=await client.query(`INSERT INTO event_attendees(event_id,character_id,present_at) VALUES ($1,$2,clock_timestamp())
      ON CONFLICT (event_id,character_id) DO UPDATE SET present_at=excluded.present_at WHERE event_attendees.present_at IS NULL`,[event.id,id]);
    if(!first.rowCount) return;
    await client.query('UPDATE life_state SET social=least(100,social+$2),happiness=least(100,happiness+$3),revision=revision+1 WHERE character_id=$1',[id,eventRules.social,eventRules.happiness]);
    await gainExperience(client,id,'chat');
    presenceBus.emit('needs',id);
  }
}
