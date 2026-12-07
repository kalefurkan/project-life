type VacancyAction='apply_municipal_vacancy'|'end_municipal_vacancy'|'start_municipal_shift'|'finish_municipal_shift';

export type PublicRecord={
  id:string;action:string;scope:string;target:string;title:string;detail:string;value:number;author:string;
  status:'open'|'approved'|'rejected'|'assigned'|'completed'|'expired';outcome:string|null;
  yes:number;no:number;quorum:number;canVote:boolean;canComplete:boolean;canDiscuss:boolean;
  comments:{author:string;text:string}[];
};
export type MunicipalVacancy={
  id:string;districtId:string;role:string;shifts:number;paidShifts:number;state:'open'|'active'|'completed'|'cancelled';
  hired:string|null;mine:boolean;applied:boolean;workStarted:boolean;
  applicants:{id:string;name:string}[];
};
export type PublicAdministrationState={
  records:PublicRecord[];
  vacancies:MunicipalVacancy[];
  publicLimits:{scope:string;ceilingMinor:number}[];
};
export type PublicAdministrationCommand=
  | {kind:'create_public_record';action:string;scope:string;target:string;title:string;detail:string;value:number}
  | {kind:'vote_public_record';id:string;approve:boolean}
  | {kind:'complete_public_record';id:string;outcome:string}
  | {kind:'discuss_public_record';id:string;text:string}
  | {kind:'open_municipal_vacancy';district:string;role:string;shifts:number}
  | {[Kind in VacancyAction]:{kind:Kind;id:string}}[VacancyAction]
  | {kind:'hire_municipal_worker';id:string;candidateId:string};
