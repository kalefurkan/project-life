export type PartyCommand =
  | {kind:'create';name:string;color:string;logo:string}
  | {kind:'apply';partyId:string}
  | {kind:'decide';characterId:string;accept:boolean}
  | {kind:'board';characterId:string;appoint:boolean}
  | {kind:'leave'|'confirm'|'found'|'open_ballot'}
  | {kind:'program';topics:string[];promises:string[]}
  | {kind:'nominate';characterId:string;officeId:string}
  | {kind:'nominate_council';characterId:string;districtId:string}
  | {kind:'event';event:string;topic:string}
  | {kind:'donate';amountMinor:number}
  | {kind:'vote';characterId:string};

export type PartyMember={id:string;name:string;role:'member'|'board'|'chair';ready:boolean;confirmed:boolean};
export type PartyEvent={id:string;event:string;topic:string;day:number;organizer:string};
export type PartySummary={id:string;name:string;color:string;logo:string;status:'draft'|'active';chair:string;members:number;topics:string[];promises:string[];hasApplied:boolean;campaigns:PartyEvent[];representation:{office:string;name:string}[]};
export type PartyState={
  eligible:boolean; adult:boolean;
  parties:PartySummary[];
  own:null|{
    id:string;role:PartyMember['role'];members:PartyMember[];
    requests:{id:string;name:string}[];
    budget:number;
    ledger:{reason:string;amount:number;date:string}[];
    councilNominees:{characterId:string;districtId:string;name:string}[];
    nominees:{officeId:string;name:string}[];
    events:PartyEvent[];
    nextBallotDay:number|null;
    latestBallot:null|{winner:string|null;totals:{name:string;votes:number}[]};
    ballot:null|{end:number;candidates:{id:string;name:string}[];voted:boolean;eligible:boolean};
  };
  day:number;
};
