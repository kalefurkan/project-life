/**
 * §37 NPCs keeping the game going while players are few. Everything they pay is capped, and their part shrinks as players
 * take it over. Amounts are game money in minor units.
 */
export const npcEconomy={
  /** NPC customers buy a company's goods up to this much a day; what players buy from it comes off, down to the floor. */
  customer:{dailyMinor:5_000,minShare:.2,passes:6,sweepSeconds:600,
    /** They refuse to pay more than this times the usual price; a shop without a price sells at the shelf factor. */
    maxFactor:1.25,shelfFactor:1.2},
  /** NPC workers count towards the people a batch needs, not towards its quality, and a batch needing them takes longer. */
  worker:{max:2,dailyWageMinor:600,slowFactor:1.25},
  /** §37: the NPC estate agent rents out city-owned premises at this share of the usual daily rent (the rent goes to the market). */
  realtor:{rentFactor:1},
  /** §37: NPC employers fill the job board with their own adverts until this many are listed in all; the choice rotates by day. */
  jobAds:{fillTo:8},
  request:{perDay:3,bringBonusMinor:300,visitMinor:1500},
};
export const npcNames=['Ayşe','Mehmet','Zeynep','Ali','Elif','Mustafa','Fatma','Emre','Selin','Hasan','Derya','Kemal'];
export const npcDailyCap=(playerMinor:number)=>
  Math.max(Math.round(npcEconomy.customer.dailyMinor*npcEconomy.customer.minShare),npcEconomy.customer.dailyMinor-playerMinor);
