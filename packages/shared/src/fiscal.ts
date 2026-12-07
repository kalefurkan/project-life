export type FiscalRate={scope:string;kind:string;basisPoints:number;pending:number|null;effectiveDay:number|null};
export type TreasuryState={
  rates:FiscalRate[];day:number;windowDays:number;balanceMinor:number;
  receipts:{category:string;amountMinor:number}[];
  payments:{category:string;amountMinor:number}[];
};
