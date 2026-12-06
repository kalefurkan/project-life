export type ElectionSchedule={
  cycleDays:number;
  round:number;
  announcementAt:string;
  votingStartsAt:string;
  votingEndsAt:string;
  phase:'scheduled'|'announced'|'campaign'|'voting_window';
};

export type MunicipalElectionCalendar=ElectionSchedule & {
  contests:{officeId:string;municipality:string}[];
};

export type MunicipalCouncilElectionCalendar=ElectionSchedule & {
  seatsPerCouncil:number;
  councils:{districtId:string;municipality:string}[];
};

export type MunicipalCampaignEvent={topic:string;publishedAt:string};
export type MunicipalCampaign={topics:string[];promises:string[];events:MunicipalCampaignEvent[]};
export type MunicipalCampaignPublication={votingStartsAt:string;topic:string};

export type MunicipalCandidacy={
  candidateId:string;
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
  myVotingOffice:string|null;
  hasVoted:boolean;
  latestResults:MunicipalElectionResults|null;
};
export type MunicipalApplication={officeId:string;votingStartsAt:string};

export type MunicipalBallot={candidateId:string;votingStartsAt:string};

export type MunicipalResultCandidate={name:string;partyName:string;votes:number;winner:boolean};
export type MunicipalElectionResults={
  votingStartsAt:string;
  termEndsAt:string;
  publishedAt:string;
  contests:{
    officeId:string;
    status:'elected'|'tie'|'no_votes';
    candidates:MunicipalResultCandidate[];
  }[];
};

export type MunicipalCouncilApplication={districtId:string;votingStartsAt:string};
export type MunicipalCouncilElectionState=MunicipalCouncilElectionCalendar & {
  applicationsCloseAt:string;
  candidates:(Omit<MunicipalCandidacy,'officeId'>&{districtId:string})[];
  myCampaignTopics:string[];
  myVotingDistrict:string|null;
  hasVoted:boolean;
  latestResults:MunicipalCouncilResults|null;
  myNomination:string|null;
  myCandidacy:string|null;
};

export type MunicipalCouncilResults={
  termEndsAt:string;
  councils:{
    districtId:string;
    candidates:(MunicipalResultCandidate & {candidateId:string;cutoffTie:boolean})[];
  }[];
};

export type ParliamentElectionCalendar=ElectionSchedule & {
  province:string;
  seats:{officeId:string;title:string}[];
};

export type ParliamentApplication={officeId:string;votingStartsAt:string};
export type ParliamentElectionState=ParliamentElectionCalendar & {
  applicationsCloseAt:string;
  applicationsOpen:boolean;
  candidates:MunicipalCandidacy[];
  canVote:boolean;
  hasVoted:boolean;
  latestResults:MunicipalElectionResults|null;
  myCampaignTopics:string[];
  myNominations:string[];
  myCandidacy:string|null;
};

export type NationalElectionKind='parliament'|'presidency';
