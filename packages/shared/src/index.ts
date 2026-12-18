import type {PublicAdministrationCommand,PublicAdministrationState} from './public-administration.ts';
import type {MunicipalAllocation,MunicipalBudget,MunicipalBudgetCommand,MunicipalDeliveryCommand} from './municipal-budgets.ts';
export type Point = {x:number; z:number};
export type Rect = Point & {w:number; d:number};
export type Campus = 'school' | 'university' | 'police' | 'jobs';
/** Work rooms are data (world-system/workplaces); their zones all start with w_. */
export type WorkZone = `w_${string}`;
/** The neighbourhoods of the city. */
/** `g_` zones are the growth areas outside the old city, where the building plots are (§18). */
export type HoodZone = 'district' | 'ihlamur' | `n_${string}` | `g_${string}`;
/** §31: a home's inside. Every flat, house and villa has its own copy; `place` (a property id) says whose. */
export type HomeZone = 'apartment' | 'house' | 'villa';
export type RoomZone = WorkZone | 'market' | 'barber' | 'office' | 'lodging' | Campus | HomeZone;
export type Zone = HoodZone | RoomZone;
export type Intent = {sequence:number} & (
  {kind:'move'; direction:Point; sprint:boolean} | {kind:'navigate'; goal:Point} | {kind:'interact'}
);
export type Snapshot = {id:string; position:Point; zone:Zone; acknowledgedSequence:number};

export type CharacterProfile = {
  id: string;
  name: string;
  age: number;
  outfit: string;
  customization?: Record<string,string>;
};
export type GameCalendar = {day:number; minutesPerDay:number; paused:boolean; year:number};
/** The economy as the management panel sees it (§15). "Day" is the last game day, measured in real minutes. */
export type EconomyReport = {
  supplyMinor:number;                         // money held by characters, banks and companies
  day:{mintedMinor:number; spentMinor:number; netMinor:number; growthPercent:number|null};
  sources:{reason:string; amountMinor:number}[];   // where the day's new money came from
  sinks:{reason:string; amountMinor:number}[];     // where money left the players
  averageWageMinor:number|null;               // wages paid over the last seven game days
  averagePropertyMinor:number|null;           // property bought so far
  priceIndex:number|null;                     // 100 = the usual price of company goods
  companyRevenueMinor:number;                 // the day's sales, deals and tenders
  taxMinor:{day:number; total:number; vat:number; income:number};
  wealth:{people:number; medianMinor:number; top10Percent:number|null; gini:number|null; brackets:{label:string; people:number}[]};
  premiumIssued:number;
};
export type CharacterProgress = {
  age:number; outfit:string; retired:boolean; education:string[]; certificates:string[]; wardrobe:string[];
  quests:{id:string; done:boolean; claimed:boolean}[];
  apprenticeship:{trade:'market'|'barber'|'office'; progress:number; completed:boolean}|null;
  pensionReady:boolean; retirement:{age:number; dailyMinor:number; colonel:boolean}; calendar:GameCalendar;
  /** "Emekli subay" once an officer retired (§26); kept after returning to work. */
  retiredAs:string|null;
};
export type CharacterCommand =
  | {kind:'equip'; itemId:string}
  | {kind:'claim_quest'; questId:string}
  | {kind:'start_apprenticeship'; trade:'market'|'barber'|'office'}
  | {kind:'finish_apprenticeship'|'retire'|'return_to_work'|'claim_pension'};
export type AccountSession = {
  email: string;
  character: CharacterProfile | null;
};

export type MarketTask = 'shelf_stock' | 'price_check';
export type MarketShift = {
  id:string; task:MarketTask; readyAt:string; stock:string[]; placed:number;
  priceChoices:number[];
  priceCatalog:{sku:string;priceMinor:number}[];
};
export type MarketShiftHistory = {id:string; completedAt:string; task:MarketTask; xp:number; payMinor:number};

export type CourierDelivery = {hood:HoodZone; id:string; destinationId:string; readyAt:string};
export type CourierReceipt = {id:string; destinationId:string; deliveredAt:string; xp:number; payMinor:number};

export type BarberService = {
  id:string; styleId:string; readyAt:string; styleSelected:boolean; steps:string[]; completedSteps:number;
};
export type BarberReceipt = {id:string; styleId:string; completedAt:string; xp:number; payMinor:number};

export type ConstructionJob = {hood:HoodZone; id:string; materials:string[]; placed:number; carryReadyAt:string|null};
export type ConstructionReceipt = {id:string; completedAt:string; xp:number; payMinor:number};
export type OfficeTask = 'sort_mail' | 'file_records';
export type OfficeShift = {id:string; task:OfficeTask; documents:string[]; completed:number; readyAt:string};
export type OfficeReceipt = {id:string; task:OfficeTask; completedAt:string; xp:number; payMinor:number};

/** `sit` (§31) happens on any seat, the others at their one place. */
export type ActivityKind='sleep'|'shower'|'sport'|'social'|'rest'|'sit';
/** The activities that have one fixed place in a zone. */
export type PlaceActivity=Exclude<ActivityKind,'sit'>;
export type ActivityCommand={kind:'start';activity:ActivityKind}|{kind:'finish'|'cancel';id:string};

export type DutyState={id:string;profession:string;task:number;step:number;readyAt:string;mini:MiniView|null;tries:number;
  /** What the duty and its present step are called, and where the step is done (server coordinates). */
  name:string;label:string;stepCount:number;ready:boolean;hasMini:boolean;zone:string;x:number;z:number};
export type MiniView={title:string}&({type:'pick';rounds:{text:string;options:string[];code?:boolean}[]}|{type:'order';items:string[]}|
  {type:'grid';size:number;mode:'path'|'copy'|'find';cells:number[];rows?:string[];cols?:string[]}|{type:'cash';notes:number[]});
export type ContractState={employer:string;employee:string;position:string;salaryMinor:number;shiftHours:number;shift:string;bonusPercent:number;bonusDuties:number;
  hiredAt:string;leaveDays:number;leaveUsed:number;leaveReady:boolean;status:'active'|'on_leave'|'ended'};
export type ShiftState={id:string;startHour:number;endHour:number;worked:number;duties:number;failed:number;flags:number;passiveHours:number;nextDutyAt:string|null;attendUntil:string};
export type WorkState={
  employment:{profession:string;hiredAt:string}|null;duty:DutyState|null;
  progress:Record<string,{xp:number;tasks:number;rank:number;track:string|null}>;today:number;statuses:string[];hour:number;
  competence:number;payMinor:number;lacking:Record<string,string[]>;promotion:string[];
  /** Posts that are applied for and that the character's age, documents and experience open today. */
  applicable:string[];
  /** Ladders of the current profession that the documents open, best first (§26). */
  tracksOpen:string[];
  career:ProfessionCareer|null;
  contract:ContractState|null;shift:ShiftState|null;shiftToday:boolean;
  lastDuty:{id:string;xp:number;passed:boolean}|null;
  receipt:{id:string;profession:string;hours:number;duties:number;payMinor:number;bonusMinor:number;reason:string;endedAt:string}|null;
};
export type CareerCriterion={key:string;name:string;need:string;have:string;ok:boolean};
export type ProfessionCareer={rank:number;mode:'auto'|'employer'|'owner'|null;criteria:CareerCriterion[];performance:number;rating:number;shifts:number;
  pending:{id:string;name:string;answerAt:string}|null;last:{id:string;name:string;status:'approved'|'refused';mode:string;reason:string|null;at:string}|null};
export type WorkCommand={kind:'apply';profession:string;shift?:string}|{kind:'set_shift';shift:string}|{kind:'switch_track';track:'officer'|'nco'|'enlisted'}|{kind:'resign'|'start_shift'|'end_shift'|'take_leave'|'start_duty'|'promote'|'withdraw_promotion'}|{kind:'open_mini';id:string}|{kind:'do_step';id:string;step:number;answer?:number[]}|{kind:'cancel_duty';id:string};

export type LifeState = {
  constructionXp:number;
  constructionJob:ConstructionJob|null;
  constructionReceipt:ConstructionReceipt|null;
  officeXp:number;
  officeShift:OfficeShift|null;
  officeReceipt:OfficeReceipt|null;
  barberXp: number;
  barberService: BarberService | null;
  barberReceipt: BarberReceipt | null;
  courierXp: number;
  courierDelivery: CourierDelivery | null;
  courierReceipt: CourierReceipt | null;
  balanceMinor: number;
  bankBalanceMinor: number;
  marketXp: number;
  marketShift: MarketShift | null;
  marketHistory: MarketShiftHistory[];
  fullness: number;
  health:number; hygiene:number; happiness:number; social:number; stress:number; motivation:number;
  activity:{id:string;kind:ActivityKind;readyAt:string}|null;
  hydration: number;
  energy: number;
  ranks:Record<TradeName,number>;
  /** Level of the skills that open harder tasks. */
  taskLevels:{trade:number;computer:number};
  revision: number;
  inventory: {sku:string; quantity:number}[];
};
export type LifeCommand =
  | {kind:'buy'|'consume'; sku:string}
  | {kind:'deposit'|'withdraw'; amountMinor:number}
  | {kind:'start_work';task?:MarketTask}
  | {kind:'place_stock';shiftId:string;sku:string;shelf:string}
  | {kind:'check_price';shiftId:string;sku:string;priceMinor:number}
  | {kind:'finish_work';shiftId:string}
  | {kind:'accept_delivery'}
  | {kind:'finish_delivery';deliveryId:string;destinationId:string}
  | {kind:'accept_haircut'}
  | {kind:'choose_haircut'|'cut_hair'; serviceId:string;choice:string}
  | {kind:'finish_haircut';serviceId:string}
  | {kind:'start_construction'}
  | {kind:'pick_material'|'place_material';jobId:string;material:string}
  | {kind:'start_office';task?:OfficeTask}
  | {kind:'process_document';shiftId:string;document:string;folder:string}
  | {kind:'finish_office';shiftId:string};
export type LifeAction = LifeCommand & {requestId:string};

/** `origin` is the neighbourhood a room was entered from. */
export type PresenceState = {zone:Zone; x:number; z:number; sequence:number; origin?:HoodZone; place?:string};
export type PresenceReply = PresenceState & {accepted:boolean; reason?:string};
export type PortalName = RoomZone;
/** Doors, the road to the next neighbourhood, or a paid ride to any of them. */
export type Passage = {kind:'enter';room:RoomZone;place?:string}|{kind:'exit';room:RoomZone}|{kind:'gate';to:HoodZone}|{kind:'metro';to:HoodZone}|{kind:'taxi';to:HoodZone};

export type CompanyKind = 'sole'|'limited'|'joint'|'holding'|'construction'|'technology'|'logistics'|'retail'|'production'|'services'|'restaurant'|'hotel'|'realestate'|'agriculture';
/** What a job advert tells: hours, place, the paper and skill it asks for and the extras it gives. */
export type ListingTerms = {hours:'morning'|'evening'|'night'|'part'; site:string|null; education:string|null; skill:string|null; skillLevel:number|null; benefits:string[]};
export type CompanyListing = ListingTerms&{featured?:boolean;id:string; companyId:string; companyName:string; title:string; wageMinor:number; slotsLeft:number; minAge:number};
export type CompanyDepartment='general'|'hr'|'finance'|'production'|'marketing'|'sales'|'logistics'|'operations'|'it';
export type CompanyRole='member'|'lead'|'director';
export type CompanyAssignment={department:CompanyDepartment;role:CompanyRole};
export type CompanyApplicant={id:string; listingId:string; title:string; name:string; age:number; wageMinor:number; createdAt:string; competence:number;
  documents:string[]; skillLevel:number|null};   // papers held and the level in the advert's skill, for the review
export type CompanyTrade={stock:number; demandRemaining:number; stockLimit:number; demand:number; product:string; unitPriceMinor:number; usualMinor:number; batchCostMinor:number};
export type CompanyDeal={id:string;partner:string;mine:boolean;selling:boolean;quantity:number;unitMinor:number;status:'pending'|'accepted'|'refused'|'withdrawn'};
export type CompanyTender={id:string;kind:'goods'|'build'|'municipal';title:string;quantity:number;maxMinor:number;minutesLeft:number;status:'open'|'awarded'|'delivered'|'failed'|'void';bids:number;winner:string|null;
  bid:{amountMinor:number;bondMinor:number;status:'sealed'|'won'|'lost'|'delivered'|'failed'}|null};
/** The books and possessions of a company. None of it belongs to the owner's own accounts. */
export type CompanyBusiness={
  logo:string;color:string;taxNo:string;bankNo:string;licences:string[];
  sites:{id:string;site:string;main:boolean;owned:boolean}[];
  vehicles:{id:string;model:string}[];
  advert:{campaign:string;daysLeft:number}|null;
  units:{id:string;name:string;area:CompanyDepartment;members:number}[];
  positions:{id:string;title:string;wageMinor:number}[];
  deals:CompanyDeal[];
  entries:{id:string;reason:string;amountMinor:number;at:string}[];
  assetsMinor:number;askingMinor:number|null;maxAskingMinor:number;
  insolventHours:number|null;                // hours left before bankruptcy when wages are overdue
};
export type CompanyOwnedListing=ListingTerms&{id:string; title:string; wageMinor:number; slots:number; filled:number; status:'open'|'closed'};
export type CompanyManagement=
  | {department:'operations';trade:CompanyTrade;canProduce:boolean}
  | {department:'hr';applicants:CompanyApplicant[];listings:CompanyOwnedListing[]};

export type CompanyCareer={xp:number;completedShifts:number;level:number;rank:string;badge:string|null;nextRank:{name:string;minXp:number;mode:'auto'|'employer'}|null;
  criteria:CareerCriterion[];performance:number;rating:number|null;pending:{id:string;name:string}|null;last:{name:string;status:'approved'|'refused';automatic:boolean}|null;canRequest:boolean;reviewedToday:boolean};
export type CompanyState = {
  licenceRateBps:number;
  vehicleTaxBps:number;
  career:CompanyCareer;
  age:number;
  shift:{id:string; completedSteps:number; readyAt:string}|null;
  canStartShift:boolean;
  lastWage:{amountMinor:number; status:'paid'|'unpaid'}|null;
  management:CompanyManagement|null;
  secondManagement:CompanyManagement|null;   // a director also runs the other department
  desk:{powers:string[]; company:NonNullable<CompanyState['company']>}|null;   // a lead's or director's view of the employer, limited to their powers
  employment:(CompanyAssignment&{staffId:string; companyName:string; position:string; wageMinor:number; hiredAt:string})|null;
  applications:{id:string; listingId:string; title:string; companyName:string; status:'pending'|'hired'|'rejected'|'withdrawn'; createdAt:string}[];
  listings:CompanyListing[];
  /** §37: adverts of NPC employers (open posts of the profession catalogue); they are applied for in the work panel. */
  npcListings:{profession:string;title:string;employer:string;wageMinor:number;hours:string;site:string;minAge:number}[];
  documents:string[];
  companies:{id:string;name:string;kind:CompanyKind;active:boolean}[];   // all the player owns; a holding has several
  canFound:boolean;
  lastClosed:{name:string;reason:'closed'|'bankrupt'}|null;
  directory:{id:string;name:string;sector:string}[];
  forSale:{id:string;name:string;kind:CompanyKind;sector:string;priceMinor:number;balanceMinor:number;arrearsMinor:number;staff:number}[];
  tenders:CompanyTender[];
  fundMinor:number;                          // the wage guarantee fund
  company:null|{
    id:string; name:string; kind:CompanyKind; sector:string; balanceMinor:number;
    trade:CompanyTrade;
    business:CompanyBusiness;
    autoPromotions:boolean;
    arrearsMinor:number; dailyPayrollMinor:number; reserveMinor:number; withdrawableMinor:number;
    listings:CompanyOwnedListing[];
    applicants:CompanyApplicant[];
    staff:(CompanyAssignment&{unitId:string|null;promotable:boolean;career:CompanyCareer;competence:number;id:string; name:string; position:string; wageMinor:number; hiredAt:string})[];
    payroll:{id:string; name:string; day:number; amountMinor:number; status:'paid'|'unpaid'}[];
  };
};
export type CompanyCommand =
  | {kind:'found'; name:string; companyKind:CompanyKind; sector:string; logo:string; color:string; site:string; capitalMinor:number}
  | {kind:'switch_company';companyId:string} | {kind:'convert_company'} | {kind:'close_company'}
  | {kind:'set_wage';staffId:string;wageMinor:number} | {kind:'promote_staff';staffId:string}
  | {kind:'add_position';title:string;wageMinor:number} | {kind:'remove_position';positionId:string} | {kind:'set_position';staffId:string;positionId:string}
  | {kind:'add_unit';name:string;area:CompanyDepartment} | {kind:'remove_unit';unitId:string} | {kind:'set_unit';staffId:string;unitId:string}
  | {kind:'set_price';priceMinor:number}
  | {kind:'open_branch'|'close_branch'|'buy_property'|'sell_property';site:string}
  | {kind:'buy_vehicle';model:string} | {kind:'sell_vehicle';vehicleId:string}
  | {kind:'advertise';campaign:string}
  | {kind:'offer_deal';partnerId:string;side:'sell'|'buy';quantity:number;unitMinor:number}
  | {kind:'decide_deal';dealId:string;decision:'accept'|'refuse'|'withdraw'}
  | {kind:'bid_tender';tenderId:string;amountMinor:number} | {kind:'deliver_tender';tenderId:string}
  | {kind:'offer_company';priceMinor:number} | {kind:'cancel_sale'} | {kind:'buy_company';companyId:string;priceMinor:number}
  | {kind:'fund'|'withdraw'; amountMinor:number}
  | ({kind:'post_listing'; title:string; wageMinor:number; slots:number}&Partial<ListingTerms>)
  | {kind:'close_listing'; listingId:string}
  | {kind:'apply'; listingId:string}
  | {kind:'withdraw_application'; applicationId:string}
  | {kind:'decide'; applicationId:string; decision:'hire'|'reject'}
  | (CompanyAssignment&{kind:'assign_staff';staffId:string})
  | {kind:'review_staff';staffId:string;score:number}
  | {kind:'request_promotion'|'withdraw_promotion'}
  | {kind:'decide_promotion';promotionId:string;decision:'approve'|'refuse'}
  | {kind:'set_auto_promotions';enabled:boolean}
  | {kind:'fire'; staffId:string}
  | {kind:'quit'}
  | {kind:'start_shift'}
  | {kind:'produce_goods'|'sell_goods'}
  | {kind:'work_shift'; shiftId:string; step:number; choice:string};
export type CompanyAction = CompanyCommand & {requestId:string};

export type CityChatChannel='general'|'nearby'|`${'company'|'party'|'trade'|'group'}:${string}`;
export type CityChatMessage={id:number;channel:CityChatChannel;from:string;name:string;text:string};

export type TradeName='market'|'barber'|'office'|'courier'|'construction';
export type SkillState={
  skills:Record<string,number>;                 // experience per skill; missing means none
  study:{id:string;skill:string;readyAt:string}|null;
  careers:Record<TradeName,{rank:number;xp:number;competence:number;chance:number;tasksToWait:number;lastResult:'promoted'|'refused'|null;missing:string[]}>;
  documents:string[];
};
export type EducationState={
  documents:{id:string;earnedAt:string;score:number|null}[];
  experience:Record<TradeName,number>;
  courses:Record<string,{enrolled:boolean;lessons:number;today:number;notes:string[];failed:boolean}>;
  /** The same as `courses`, as a list (clients that cannot read a map). */
  progress:{course:string;enrolled:boolean;lessons:number;today:number;failed:boolean}[];
  lesson:{id:string;course:string;readyAt:string}|null;
  exam:{id:string;course:string;questions:{text:string;choices:string[]}[]}|null;
  lastExam:{course:string;score:number;passed:boolean}|null;
};
export type EducationCommand={kind:'enroll'|'start_lesson'|'start_exam';course:string}|{kind:'finish_lesson'|'cancel_lesson';id:string}|{kind:'submit_exam';id:string;answers:number[]};
export type SkillCommand={kind:'start_study';skill:string}|{kind:'finish_study'|'cancel_study';id:string}|{kind:'promote';trade:TradeName};

/** What a character may drive: vehicles of their company and the driving licences they hold. */
export type GarageState={vehicleTaxBps:number;company:{id:string;model:'scooter'|'van'|'truck';companyId:string;company:string}[];documents:string[];
  /** §32: personal vehicles, and what a vehicle loan may be at most right now. */
  owned:{id:string;model:string;plate:string;financed:boolean;
    /** Metres left in the tank or battery. */ fuelM:number; /** Metres left until a service is due. */ serviceM:number}[];loanLimitMinor:number};
export type GarageCommand={kind:'buy';model:string;loanDays?:number}|{kind:'sell';id:string}|{kind:'refuel';id:string}|{kind:'service';id:string};

export type HoodBranch='xp'|'wealth'|'education'|'career'|'quests';
/** What one neighbourhood asks for and how much of it the character has. */
export type HoodLock={hood:HoodZone;open:boolean;points:number;need:number;branch:HoodBranch;branchPoints:number;branchNeed:number;skill:string;specialist:boolean};
export type HoodsState={home:HoodZone;open:HoodZone[];points:Record<HoodBranch,number>;locks:HoodLock[]};

/** §16 banking. */
export type BankCommand =
  | {kind:'transfer';to:string;amountMinor:number}
  | {kind:'salary_account';on:boolean}
  | {kind:'open_deposit';term:'short'|'long';amountMinor:number}
  | {kind:'take_loan';loan:'personal'|'vehicle'|'mortgage'|'commercial';amountMinor:number;days:number}
  | {kind:'repay';id:string;amountMinor:number};
export type BankState = {
  accountNo:string;
  salaryToBank:boolean;
  score:number;
  history:{onTime:number;missed:number};
  limits:Record<'personal'|'vehicle'|'mortgage'|'commercial',number>;
  sentTodayMinor:number;
  deposits:{id:string;term:'short'|'long';amountMinor:number;interestMinor:number;daysLeft:number}[];
  loans:{id:string;kind:'personal'|'vehicle'|'mortgage'|'commercial';principalMinor:number;totalMinor:number;paidMinor:number;instalmentMinor:number;overdueMinor:number;onTime:number;missed:number}[];
  company:{name:string;accountNo:string;balanceMinor:number}|null;
};

/** The daily co-op task: shared by everybody, done only when enough different players each did their share. */
export type CoopState={title:string;hint:string;needEach:number;partners:number;rewardMinor:number;mine:number;finished:number;ready:boolean;claimed:boolean;readyAt:string|null};
export type CoopCommand={kind:'work'|'claim'};

/** The PvP test arena: voluntary duels between adults. Nothing is lost but a short recovery time. */
export type ArenaMatchView={id:string;status:'waiting'|'active';opponent:string|null;myHp:number;theirHp:number;strikeAt:string|null};
export type ArenaState={eligible:boolean;reason:string|null;recoveringUntil:string|null;mine:ArenaMatchView|null;open:{id:string;name:string}[];
  last:{won:boolean;opponent:string;at:string}|null;rewardMinor:number;recoverySeconds:number;hp:number};
export type ArenaCommand={kind:'open'|'cancel'|'strike'|'yield'}|{kind:'accept';id:string};

/** §17 real estate. */
export type PropertyCommand =
  | {kind:'buy';id:string;mortgageDays?:number;downMinor?:number}
  | {kind:'list_sale';id:string;priceMinor:number}
  | {kind:'rent_out';id:string;rentMinor:number}
  | {kind:'change_use';id:string;use:string}
  | {kind:'build';id:string;type:string}
  | {kind:'furnish';id:string;item:string}
  | {kind:'invite'|'uninvite';id:string;name:string}
  | {kind:'arrange';id:string;slot:string;x:number;z:number;rot:number}
  | {kind:'remove_piece';id:string;slot:string}
  | {kind:'finish';id:string;wall:number;floor:number}
  | {kind:'fridge_put'|'fridge_eat';id:string;sku:string}
  | {kind:'start_upgrade';id:string} | {kind:'fund_upgrade';id:string;amountMinor:number}
  | {kind:'cancel_sale'|'sell_city'|'stop_rent'|'rent'|'end_lease'|'develop';id:string};
export type PropertyView = {
  id:string;hood:string;lot:string;type:string;floors:number;area:number;valueMinor:number;baseRentMinor:number;upkeepMinor:number;taxMinor:number;
  development:number;use:string;owner:string|null;mine:boolean;tenant:string|null;renting:boolean;
  /** What buying costs now: the city price for an unowned property, the asking price of a player, or null if not for sale. */
  saleMinor:number|null;cityOwned:boolean;rentMinor:number|null;arrearsMinor:number;
  building:{type:string;daysLeft:number}|null;furniture:Record<string,string>;
  /** V2.1 §14: the open project for level 4 or 5 (the owner opens it; anybody can pay into it), or null. */
  upgrade:{targetLevel:number;requiredMinor:number;fundedMinor:number;contributors:number}|null;
  /** §31: who the owner or tenant let into a home; only shown to them. */
  guests:string[];
};
/** §31: a home the character may walk into, through the housing door of its neighbourhood. */
export type HomeKey = {id:string;hood:string;lot:string;type:HomeZone;role:'owner'|'tenant'|'guest';host:string|null};
/** §31: what a home looks like inside, for everybody who may enter it. */
export type HomeInside = {id:string;type:HomeZone;canEdit:boolean;/** the keeper (owner or tenant) may store food; a fridge is only in homes with a kitchen set */fridge:{sku:string;quantity:number}[];wall:number;floor:number;pieces:{slot:string;item:string;x:number;z:number;rot:number}[]};
export type PropertyState = {owned:PropertyView[];rented:PropertyView[];hood:PropertyView[];homes:HomeKey[]};

/** §18 building and contracting. */
export type ConstructionCommand =
  | {kind:'offer';propertyId:string;companyId:string;buildType:string;priceMinor:number;design?:number}
  | {kind:'accept'|'decline'|'cancel'|'advance'|'work_start'|'work_finish';projectId:string}
  | {kind:'order';projectId:string;material:string;quantity:number}
  | {kind:'hire_machine';projectId:string;machine:string}
  | {kind:'buy_machine';machine:string}
  | {kind:'plan';projectId:string;days:number[]};
export type ConstructionProject = {
  id:string;propertyId:string;lot:string;hood:string;buildType:string;size:number;priceMinor:number;
  status:'offered'|'active'|'done'|'cancelled';stage:number;progress:number;needed:number;planDays:number[];
  /** Days behind the contractor's own schedule; null without a schedule. */
  lateDays:number|null;
  company:{id:string;name:string};client:string|null;cityTender:boolean;
  /** What the role of the asking player is: the plot owner, the contractor's manager, or one of its staff. */
  role:'client'|'manager'|'staff';
  stock:Record<string,number>;stageMaterials:Record<string,number>;machineReady:boolean;hired:string|null;
};
export type ConstructionState = {
  projects:ConstructionProject[];
  /** Construction companies a plot owner can offer a contract to. */
  contractors:{id:string;name:string}[];
  company:{id:string;name:string;balanceMinor:number;machines:string[]}|null;
  work:{projectId:string;secondsLeft:number}|null;
};
/** Public: what stands on each plot of a neighbourhood, for drawing. */
export type PlotStage = {id:string;n:number;stage:number;buildType:string|null;status:'empty'|'offered'|'active'|'built';design?:number;/** How far a built property has been developed (0 to 3). */development?:number};

/** §19 production and supply. */
export type NoticeState={unread:number;earned:string[];
  items:{id:number;kind:'application'|'hired'|'rejected'|'friend_request'|'friend_accepted'|'citation'|'achievement';subject:string;at:string;read:boolean}[]};
export type GoalView={id:string;title:string;progress:number;target:number;rewardMinor:number;claimed:boolean;period:'day'|'week'};
export type GoalState={goals:GoalView[];endsDay:string;endsWeek:string};
export type NpcRequest={id:string;npcName:string;text:string;rewardMinor:number;done:boolean};
export type NpcRequestState={requests:NpcRequest[]};
export type SupplyCommand =
  | {kind:'produce';good:string;batches:number}
  | {kind:'buy';good:string;quantity:number}
  | {kind:'price';good:string;priceMinor:number|null}
  | {kind:'hire_npc'}
  | {kind:'dismiss_npc';workerId:string};
/** §17: per neighbourhood, how many listings players have put up and how many places this character holds. */
export type PropertyMarks=Record<string,{sale:number;rent:number;mine:number}>;

export type SupplyState = {
  company:null|{id:string;name:string;sector:string;hood:string;storage:number;used:number;people:number;
    goods:{good:string;quality:number;quantity:number}[];prices:Record<string,number>;
    runs:{id:string;good:string;quantity:number;quality:number;readyAt:string}[];
    /** Goods this company can make with the premises it holds. */
    makeable:string[];
    /** Loads still on the road to this company's store. */
    transit:{good:string;quality:number;quantity:number;fromHood:string;readyAt:string}[];
    /** §37: NPC workers and what NPC customers bought today. */
    npcWorkers:{id:string;name:string}[];npcSales:{units:number;amountMinor:number}};
  market:{good:string;npcPriceMinor:number;sellers:number;bestPriceMinor:number|null;npcShare:number}[];
  shipments:{id:string;good:string;quality:number;quantity:number;seller:string;buyer:string;carrier:string;fromHood:string;toHood:string;goodsMinor:number;carryMinor:number;purpose:string;at:string}[];
  npcOverride:number|null;
};

/** §19 admin view of the NPC producers' share. */
export type SupplyShare={override:number|null;goods:{good:string;name:string;producers:number;share:number}[]};

/** §20 the state: levels, offices and their holders, and decisions taken together. */
export type GovernmentOffice={id:string;title:string;institution:string;institutionName:string;level:string;area:string;
  holder:{name:string;since:string}|null;deputy:string;powers:string[];selection:'elected'|'appointed'};
export type GovernmentDecision={id:string;power:string;name:string;value:number;proposer:string;status:'open'|'passed'|'rejected'|'expired';
  createdAt:string;expiresAt:string;votes:{office:string;title:string;approve:boolean|null;npc:boolean}[]};
export type GovernmentState=PublicAdministrationState&{country:string;councilMemberships:{districtId:string;termEndsAt:string}[];provinces:{id:string;name:string;played:boolean}[];
  districts:{id:string;name:string;municipality:string;hoods:{id:string;name:string}[]}[];
  offices:GovernmentOffice[];mine:string[];decisions:GovernmentDecision[];municipalProjects:MunicipalProjectProposal[];budgets:MunicipalBudget[];allocations:MunicipalAllocation[]};
export type MunicipalProjectProposal={
  id:string;districtId:string;hood:string;kind:string;proposer:string;
  status:'submitted'|'reviewed'|'returned';reviewer:string|null;
};
export type GovernmentCommand=PublicAdministrationCommand|MunicipalBudgetCommand|MunicipalDeliveryCommand|{kind:'propose_municipal_project';project:string;hood:string}
  |{kind:'review_municipal_project';proposalId:string;approve:boolean}
  |{kind:'propose';power:string;value:number}|{kind:'vote';decisionId:string;approve:boolean}|{kind:'resign'};

export * from './parties.ts';

export * from './elections.ts';

export * from './municipal-budgets.ts';

export * from './public-administration.ts';

export * from './fiscal.ts';

/** §33: what the chat panel needs to know about the character's own blocks and silences. */
export type FriendStatus='friend'|'incoming'|'outgoing';
export type FriendView={id:string;name:string;status:FriendStatus;unread:number;canWrite:boolean};
export type ChatChannelView={key:`${'company'|'party'|'trade'|'group'}:${string}`;label:string};
export type ChatGroupView={id:string;name:string;own:boolean;invited:boolean;members:{id:string;name:string;invited:boolean}[]};
export type GroupCommand={kind:'create';name?:string}|{kind:'invite'|'remove';group:string;target:string}|{kind:'accept'|'leave';group:string};
export type SocialEventView={id:string;venue:'cafe'|'restaurant'|'park';hood:string;title:string;startsAt:string;endsAt:string;host:string;mine:boolean;going:boolean;present:boolean;count:number;followed:boolean};
export type EventCommand={kind:'create';venue:'cafe'|'restaurant'|'park';hood:string;minutes:number;title?:string;preset?:number}|{kind:'join'|'leave'|'cancel'|'arrive';event:string};
export type SocialState={blocked:{id:string;name:string}[];mutedUntil:string|null;friends:FriendView[];following:string[];channels:ChatChannelView[];groups:ChatGroupView[];events:SocialEventView[]};
export type PlayerProfile={id:string;name:string;home:string;friends:number;followers:number;followed:boolean;status:FriendStatus|null;canFriend:boolean};
export type PrivateMessage={id:number;mine:boolean;text:string;at:string};
export type SocialCommand={kind:'block'|'unblock'|'friend'|'unfriend'|'follow'|'unfollow';target:string}|{kind:'message';target:string;text?:string;phrase?:number}|{kind:'report';target:string;reason:string};
export type ReportView={id:string;reporter:string;targetId:string;target:string;reason:string;evidence:{text:string;at:string}[];at:string;reporters:number};
export type ModerationState={reports:ReportView[];muted:{id:string;name:string;until:string;automatic:boolean}[]};
export type ModerationCommand={kind:'dismiss';report:string}|{kind:'mute';report:string;hours:number}|{kind:'lift';character:string};

/** §34: one public fact for the phone's news. */
export type NewsItem={kind:'mayor'|'presidency'|'tax'|'project'|'sponsor';subject:string;detail:string;at:string};

export type PanelMe={role:string;sections:{id:string;name:string;edit:boolean}[]};
export type PanelList={columns:string[];rows:{id:string;cells:string[]}[];more:boolean};
export type PanelSettings={numbers:{key:string;section:string;label:string;initial:number;min:number;max:number;value:number|null}[];
  switches:{key:string;section:string;label:string;off:boolean}[]};
export type PanelStatus={server:{uptimeSeconds:number;memoryMb:number;online:number;databaseMb:number;databaseMs:number;migrations:number|null;connections:number;waiting:number};
  players:Record<'accounts'|'newDay'|'newWeek'|'activeDay'|'activeWeek'|'suspended'|'characters'|'companies'|'openReports',number>|null};
export * from './contracts.ts';
