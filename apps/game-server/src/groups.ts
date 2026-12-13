/** §33: chat channels beyond the street: company, party, job and the groups players set up. */
import type {PoolClient} from 'pg';
import {chatProblem,cityChatRules,groupRules,professions,tidyChat} from '@life/game-config';
import type {ChatChannelView,ChatGroupView,GroupCommand} from '@life/shared';
import {ageSql} from './age.ts';
import {Refused} from './finance.ts';

type Db=Pick<PoolClient,'query'>;
/** Who belongs to which channel, as one table: every check and every delivery reads the same rule. */
const memberships=`(
  SELECT 'company:'||c.id AS key,c.name,c.owner_id AS character_id FROM companies c WHERE c.closed_at IS NULL
  UNION SELECT 'company:'||c.id,c.name,s.character_id FROM company_staff s JOIN companies c ON c.id=s.company_id WHERE s.ended_at IS NULL AND c.closed_at IS NULL
  UNION SELECT 'party:'||p.id,p.name,m.character_id FROM party_members m JOIN parties p ON p.id=m.party_id
  UNION SELECT 'trade:'||e.profession,e.profession,e.character_id FROM profession_employments e WHERE e.ended_at IS NULL
  UNION SELECT 'group:'||g.id,g.name,m.character_id FROM chat_group_members m JOIN chat_groups g ON g.id=m.group_id WHERE m.accepted_at IS NOT NULL
) AS channel`;
const kinds={company:'Şirket',party:'Parti',trade:'Meslek',group:'Grup'} as const;

export async function channelsOf(db:Db,id:string):Promise<ChatChannelView[]> {
  const {rows}=await db.query<{key:`${keyof typeof kinds}:${string}`;name:string}>(`SELECT key,name FROM ${memberships} WHERE character_id=$1 ORDER BY key`,[id]);
  return rows.map(({key,name})=>{
    const kind=key.split(':')[0] as keyof typeof kinds;
    return {key,label:`${kinds[kind]} · ${kind==='trade'?professions[name]?.name??name:name}`};
  });
}
export async function channelMembers(db:Db,key:string) {
  const {rows}=await db.query<{id:string}>(`SELECT character_id AS id FROM ${memberships} WHERE key=$1`,[key]);
  return new Set(rows.map(row=>row.id));
}
export async function groupsOf(db:Db,id:string):Promise<ChatGroupView[]> {
  const {rows}=await db.query<ChatGroupView>(`SELECT g.id,g.name,g.owner_id=$1 AS own,mine.accepted_at IS NULL AS invited,
      (SELECT json_agg(json_build_object('id',c.id,'name',c.name,'invited',m.accepted_at IS NULL) ORDER BY m.created_at)
        FROM chat_group_members m JOIN characters c ON c.id=m.character_id WHERE m.group_id=g.id) AS members
    FROM chat_group_members mine JOIN chat_groups g ON g.id=mine.group_id WHERE mine.character_id=$1 ORDER BY g.created_at`,[id]);
  return rows;
}

export async function groupAct(client:PoolClient,id:string,body:GroupCommand) {
  await client.query('SELECT 1 FROM characters WHERE id=$1 FOR UPDATE',[id]);
  if(body.kind==='create') {
    const {rows:[me]}=await client.query<{name:string;age:number;owned:number}>(`SELECT name,${ageSql} AS age,
      (SELECT count(*)::int FROM chat_groups WHERE owner_id=$1) AS owned FROM characters WHERE id=$1`,[id]);
    if(me.owned>=groupRules.ownedMax) throw new Refused('GROUP_LIMIT');
    // A name is free text: the young get a ready-made one, adults' names pass the same filter as their messages.
    let name=`${me.name} grubu${me.owned?` ${me.owned+1}`:''}`;
    if(me.age>=cityChatRules.generalMinAge) {
      const written=tidyChat(body.name??'');
      if(written.length<3||written.length>groupRules.nameMax||chatProblem(written)) throw new Refused('GROUP_NAME');
      name=written;
    }
    const {rows:[group]}=await client.query<{id:string}>('INSERT INTO chat_groups(owner_id,name) VALUES ($1,$2) RETURNING id',[id,name]);
    await client.query('INSERT INTO chat_group_members(group_id,character_id,accepted_at) VALUES ($1,$2,clock_timestamp())',[group.id,id]);
    return;
  }
  const {rows:[group]}=await client.query<{owner:string}>('SELECT owner_id AS owner FROM chat_groups WHERE id=$1 FOR UPDATE',[body.group]);
  if(!group) throw new Refused('NO_SUCH_GROUP');
  const own=group.owner===id;
  if(body.kind==='invite') {
    if(!own) throw new Refused('NO_SUCH_GROUP');
    // Only friends can be invited, so nobody is pulled into a group by a stranger.
    if(!(await client.query('SELECT 1 FROM friendships WHERE a=LEAST($1::uuid,$2::uuid) AND b=GREATEST($1::uuid,$2::uuid) AND accepted_at IS NOT NULL',[id,body.target])).rowCount)
      throw new Refused('NOT_FRIENDS');
    const {rows:[size]}=await client.query<{n:number}>('SELECT count(*)::int AS n FROM chat_group_members WHERE group_id=$1',[body.group]);
    if(size.n>=groupRules.membersMax) throw new Refused('GROUP_FULL');
    await client.query('INSERT INTO chat_group_members(group_id,character_id) VALUES ($1,$2) ON CONFLICT DO NOTHING',[body.group,body.target]);
  } else if(body.kind==='accept') {
    const done=await client.query('UPDATE chat_group_members SET accepted_at=coalesce(accepted_at,clock_timestamp()) WHERE group_id=$1 AND character_id=$2',[body.group,id]);
    if(!done.rowCount) throw new Refused('NO_SUCH_GROUP');
  } else if(body.kind==='remove') {
    if(!own||body.target===id) throw new Refused('NO_SUCH_GROUP');
    await client.query('DELETE FROM chat_group_members WHERE group_id=$1 AND character_id=$2',[body.group,body.target]);
  } else if(own) await client.query('DELETE FROM chat_groups WHERE id=$1',[body.group]);   // the founder leaving closes the group
  else await client.query('DELETE FROM chat_group_members WHERE group_id=$1 AND character_id=$2',[body.group,id]);
}
