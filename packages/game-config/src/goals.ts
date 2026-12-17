/**
 * §45: reasons to come back. Goals open fresh each UTC day and each week (Monday), three of each, picked from a pool by the
 * character and the period so everyone has a different set. A missed goal is simply gone: no streak, nothing is lost,
 * nothing is taken away. The reward is small and paid from the treasury once per goal.
 */
export type GoalMetric='work'|'shop'|'consume'|'deposit'|'event';
export type GoalSpec={id:string;metric:GoalMetric;target:number;title:string};
export const goalRules={perPeriod:3,dailyRewardMinor:200,weeklyRewardMinor:800};
export const dailyGoals:GoalSpec[]=[
  {id:'d_work',metric:'work',target:2,title:'Bugün iki iş görevi tamamla'},
  {id:'d_work_one',metric:'work',target:1,title:'Bugün bir iş görevi tamamla'},
  {id:'d_shop',metric:'shop',target:1,title:'Bugün marketten bir şey al'},
  {id:'d_consume',metric:'consume',target:2,title:'Bugün çantandan iki ürün tüket'},
  {id:'d_deposit',metric:'deposit',target:1,title:'Bugün bankaya para yatır'},
  {id:'d_event',metric:'event',target:1,title:'Bugün bir şehir etkinliğine katıl'},
];
export const weeklyGoals:GoalSpec[]=[
  {id:'w_work',metric:'work',target:10,title:'Bu hafta on iş görevi tamamla'},
  {id:'w_work_five',metric:'work',target:5,title:'Bu hafta beş iş görevi tamamla'},
  {id:'w_shop',metric:'shop',target:5,title:'Bu hafta beş kez alışveriş yap'},
  {id:'w_consume',metric:'consume',target:8,title:'Bu hafta sekiz ürün tüket'},
  {id:'w_deposit',metric:'deposit',target:3,title:'Bu hafta üç kez bankaya para yatır'},
  {id:'w_event',metric:'event',target:2,title:'Bu hafta iki etkinliğe katıl'},
];
/** V2.1 co-op task: one shared task a day; it counts only when at least `partners` different players have each done `needEach` units. */
export const coopRules={title:'Mahalle depo boşaltma',hint:'Bir arkadaşınla birlikte kolileri taşıyın.',needEach:4,partners:2,rewardMinor:1000,cooldownSeconds:10} as const;
/** V2.1 PvP test arena. Adults only, voluntary, a match of its own. Nobody loses money: the loser has a short recovery and no reward; the winner's reward comes from the treasury. */
export const arenaRules={minAge:18,hp:100,minDamage:8,maxDamage:14,strikeCooldownSeconds:2,rewardMinor:1500,recoverySeconds:180,waitingExpireSeconds:300,idleExpireSeconds:120} as const;
