/** Rates are basis points. The business licence is a percentage of the sector's base fee. */
export const fiscalRules={
  income:{name:'Gelir vergisi',initial:500,min:100,max:1200},
  corporate:{name:'Kurumlar vergisi',initial:500,min:100,max:1500},
  property:{name:'Mülk vergisi',initial:10,min:2,max:30},
  sales:{name:'Satış vergisi',initial:1000,min:300,max:1500},
  vehicle:{name:'Araç vergisi',initial:100,min:50,max:500},
  business_licence:{name:'İşletme ruhsat bedeli',initial:10000,min:7500,max:12500},
} as const;
export type FiscalKind=keyof typeof fiscalRules;
export const localFiscalRules={property:5,business_licence:500} as const;
export const fiscalCharge=(minor:number,basisPoints:number)=>Math.floor(minor*basisPoints/10000);
export const fiscalWindowDays=30;
