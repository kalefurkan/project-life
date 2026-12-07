export type MunicipalBudget={districtId:string;ceilingMinor:number;approvedMinor:number;pendingMinor:number};
export type MunicipalAllocation={
  id:string;
  proposalId:string;
  districtId:string;
  project:string;
  hood:string;
  amountMinor:number;
  status:'pending'|'approved'|'rejected';
  proposer:string;
  decidedBy:string|null;
};
export type MunicipalBudgetCommand=
  | {kind:'request_municipal_allocation';proposalId:string;amountMinor:number}
  | {kind:'decide_municipal_allocation';allocationId:string;approve:boolean};
