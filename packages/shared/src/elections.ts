export type MunicipalElectionCalendar={
  cycleDays:number;
  round:number;
  announcementAt:string;
  votingStartsAt:string;
  votingEndsAt:string;
  phase:'scheduled'|'announced'|'campaign'|'voting_window';
  contests:{officeId:string;municipality:string}[];
};

export type MunicipalCampaignEvent={topic:string;publishedAt:string};
export type MunicipalCampaign={topics:string[];promises:string[];events:MunicipalCampaignEvent[]};
export type MunicipalCampaignPublication={votingStartsAt:string;topic:string};

export type MunicipalCandidacy={
  officeId:string;
  name:string;
  partyName:string;
  campaign:MunicipalCampaign|null;
};
export type MunicipalElectionState=MunicipalElectionCalendar & {
  applicationsCloseAt:string;
  applicationsOpen:boolean;
  candidacies:MunicipalCandidacy[];
  myNominations:string[];
  myCandidacy:string|null;
  myCampaignTopics:string[];
};
export type MunicipalApplication={officeId:string;votingStartsAt:string};
