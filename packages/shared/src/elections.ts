export type MunicipalElectionCalendar={
  cycleDays:number;
  round:number;
  announcementAt:string;
  votingStartsAt:string;
  votingEndsAt:string;
  phase:'scheduled'|'announced'|'voting_window';
  contests:{officeId:string;municipality:string}[];
};

export type MunicipalCandidacy={
  officeId:string;
  name:string;
  partyName:string;
};
export type MunicipalElectionState=MunicipalElectionCalendar & {
  applicationsCloseAt:string;
  applicationsOpen:boolean;
  candidacies:MunicipalCandidacy[];
  myNominations:string[];
  myCandidacy:string|null;
};
export type MunicipalApplication={officeId:string;votingStartsAt:string};
