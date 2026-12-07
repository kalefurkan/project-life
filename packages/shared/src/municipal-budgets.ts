import type {CompanyTender} from './index.ts';

export type MunicipalImprovement='park'|'street_maintenance'|'public_space'|'road'|'new_road'|'new_park'|'hospital'|'school'|'police_station'|'military_facility';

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
  tenderStatus:CompanyTender['status']|null;
  tenderId:string|null;
  progress:number;
  crew:boolean;
  workStarted:boolean;
  canInspect:boolean;
  contractor:string|null;
  paidMinor:number|null;
  acceptedBy:string|null;
};
export type MunicipalBudgetCommand=
  | {kind:'publish_municipal_tender';allocationId:string}
  | {kind:'request_municipal_allocation';proposalId:string;amountMinor:number}
  | {kind:'decide_municipal_allocation';allocationId:string;approve:boolean};

export type MunicipalDeliveryCommand={kind:'start_municipal_work'|'finish_municipal_work'|'accept_municipal_delivery';tenderId:string};
