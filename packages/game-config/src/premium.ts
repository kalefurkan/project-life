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

/** Things bought with stars, once each. They change looks only: none earns money or works faster. */
export const premiumItems=[
  {id:'royal_jacket',kind:'clothing',stars:80,name:'Bordo gece ceketi'},
  {id:'gold_jacket',kind:'clothing',stars:150,name:'Altın sarısı ceket'},
  {id:'cabrio',kind:'vehicle',stars:400,name:'Üstü açık otomobil'},
  {id:'royal_sofa',kind:'furniture',stars:120,name:'Kadife kanepe'},
  {id:'royal_bed',kind:'furniture',stars:120,name:'Kadife yatak'},
  {id:'decor_pack',kind:'decor',stars:60,name:'Özel duvar ve zemin seçenekleri'},
  {id:'warehouse_pack',kind:'warehouse',stars:200,name:'Ek depo kapasitesi (+%50)'},
  {id:'design_pack',kind:'design',stars:200,name:'Özel bina tasarımları'},
] as const;
export type PremiumItemId=(typeof premiumItems)[number]['id'];
/** §36 building designs for a plot; 0 is the ordinary facade of the building type. */
export const buildingDesigns=[{name:'Olağan cephe',facade:null},{name:'Siyah altın (özel)',facade:0x2f2a24},{name:'Kiremit taş (özel)',facade:0xb8704f}] as const;

/** §36: what stars do for a company. Visibility and room to store; neither prints money. */
export const storePromotion={days:7,listingStars:30,advertStars:60,warehouseBonus:.5} as const;
