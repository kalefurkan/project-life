/** §40: who may see and who may change each part of the management panel. */
export const adminRoles={super:'Super Admin',game_master:'Game Master',moderator:'Moderator',economy:'Economy Manager',content:'Content Manager',support:'Support Agent'} as const;
export type AdminRole=keyof typeof adminRoles;

type Access={name:string;view:AdminRole[];edit:AdminRole[]};
const section=(name:string,view:AdminRole[],edit:AdminRole[]=[]):Access=>({name,view:['super',...view,...edit],edit:['super',...edit]});
export const panelSections={
  status:section('Sunucu durumu',['game_master','moderator','economy','content','support']),
  analytics:section('Oyuncu analitiği',['game_master','economy']),
  players:section('Oyuncular',['game_master','economy','support'],['moderator']),
  characters:section('Karakterler',['moderator','support'],['game_master']),
  money:section('Para düzeltme',[],['economy']),
  reports:section('Rapor ve şikâyet',['support'],['moderator']),
  companies:section('Şirketler',['economy','support','game_master']),
  properties:section('Mülkler',['economy','support','game_master']),
  jobs:section('Meslek ve maaş',['game_master','support'],['content','economy']),
  skills:section('Beceriler',['game_master'],['content']),
  map:section('Harita ve binalar',['support'],['content','game_master']),
  npc:section('NPC',['content'],['game_master','economy']),
  economy:section('Ekonomi',['game_master'],['economy']),
  taxes:section('Vergiler',['game_master'],['economy']),
  premium:section('Premium ürünler',['support'],['content','economy']),
  tasks:section('Görevler',['game_master','support'],['content']),
  government:section('Seçim ve kamu kurumları',['support'],['game_master']),
  events:section('Etkinlikler',['support'],['game_master','moderator']),
  audit:section('Denetim kaydı',[]),
} satisfies Record<string,Access>;
export type PanelSection=keyof typeof panelSections;
export const canView=(role:AdminRole,id:PanelSection)=>(panelSections[id].view as AdminRole[]).includes(role);
export const canEdit=(role:AdminRole,id:PanelSection)=>(panelSections[id].edit as AdminRole[]).includes(role);
/** One correction moves at most this much, either way. */
export const adminMoneyLimit=100_000_000;
