/**
 * §36: what money can speed up and what it can never touch. Every rate is a ceiling to be tuned by economy tests.
 * Votes, offices, police and army ranks, powers over other players and game money are not for sale.
 */
export const premiumRules={
  membershipDays:30,
  bonus:{experience:.25,skill:.25,education:.30,construction:.25,production:.20},
} as const;

/** The test store: no real money moves, prices are only shown. */
export const storeProducts=[
  {id:'stars_100',kind:'stars',stars:100,name:'100 yıldız',price:'₺ 39,99'},
  {id:'stars_300',kind:'stars',stars:300,name:'300 yıldız',price:'₺ 99,99'},
  {id:'stars_800',kind:'stars',stars:800,name:'800 yıldız',price:'₺ 229,99'},
  {id:'member_month',kind:'membership',stars:0,name:'Premium üyelik (30 gün)',price:'₺ 99,99'},
] as const;
export type StoreProductId=(typeof storeProducts)[number]['id'];

/** A duration shortened for a member, never below one second. */
export const hastened=(seconds:number,rate:number)=>Math.max(1,Math.round(seconds*(1-rate)));
