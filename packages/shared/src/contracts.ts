/**
 * V2.1 shared contracts: JSON Schema for the messages and HTTP bodies every client (web, Unity) must speak.
 * One source: the server validates with these, `tools/contracts/generate-unity-messages.mjs` generates the C# classes
 * from them, and `tests/contracts.test.ts` checks that the server's own parsers agree with them.
 * Plain JSON Schema (draft-07 subset) so Fastify/ajv can use it as is.
 */
export const apiVersion = {current:1,minimumClient:1} as const;
/** Header a client sends so the server can refuse a client that is too old. */
export const clientApiHeader = 'x-life-api';

const nonEmpty = {type:'string',minLength:1} as const;

/** POST /api/register */
export const registerBody = {
  title:'RegisterBody',type:'object',additionalProperties:false,required:['email','password'],
  properties:{
    email:{type:'string',maxLength:254,pattern:'^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$'},
    password:{type:'string',minLength:8,maxLength:128},
  },
} as const;

/** POST /api/login (the password is only checked against the stored hash, so no minimum length). */
export const loginBody = {
  ...registerBody,title:'LoginBody',
  properties:{...registerBody.properties,password:{type:'string',minLength:1,maxLength:128}},
} as const;

/** POST /api/character. `outfit` and `customization` values are checked against live game data by the server. */
export const characterBody = {
  title:'CharacterBody',type:'object',additionalProperties:false,required:['name','outfit'],
  properties:{name:{type:'string',maxLength:40},outfit:nonEmpty,customization:{type:'object',additionalProperties:{type:'string'}}},
} as const;

/** Response of POST /api/presence/ticket */
export const ticketResponse = {
  title:'TicketResponse',type:'object',required:['ticket'],properties:{ticket:nonEmpty},
} as const;

/** Room message "input" (the server ignores unknown extra fields: tolerant reader, so newer clients keep working): at most 12 steps of 60 Hz per message (movementRules.maxTicksPerMessage). */
export const inputMessage = {
  title:'InputMessage',type:'object',required:['seq','zone','sprint','riding','ticks'],
  properties:{
    seq:{type:'integer',minimum:1,maximum:Number.MAX_SAFE_INTEGER},
    zone:nonEmpty,
    sprint:{type:'boolean'},riding:{type:'boolean'},drive:{type:'boolean'},
    ticks:{type:'array',maxItems:12,items:{type:'array',minItems:2,maxItems:2,items:{type:'number',minimum:-1.5,maximum:1.5}}},
  },
} as const;

/** Room message "vehicle". */
export const vehicleMessage = {
  title:'VehicleMessage',type:'object',required:['seq','action'],
  properties:{
    seq:{type:'integer',minimum:1,maximum:Number.MAX_SAFE_INTEGER},
    action:{type:'string',enum:['take','enter','leave','ride','open','close']},
    model:nonEmpty,vehicleId:{type:'string',pattern:'^[0-9a-f-]{36}$'},garage:{type:'string'},
  },
} as const;

/** One way of changing place: a door of a room (`enter`/`exit`), a border gate, the metro or a taxi. */
export const portalWay = {
  title:'PortalWay',type:'object',required:['kind'],
  properties:{kind:{type:'string',enum:['enter','exit','gate','metro','taxi']},room:nonEmpty,place:{type:'string',minLength:5,maxLength:60},to:nonEmpty},
} as const;

/** Room message "portal". Which doors/neighbours exist is game data; the server decides (world-system `passage`). */
export const portalMessage = {
  title:'PortalMessage',type:'object',required:['seq','zone','way'],
  properties:{seq:{type:'integer',minimum:1,maximum:Number.MAX_SAFE_INTEGER},zone:nonEmpty,way:portalWay},
} as const;

/** Room message "travel" (server to client): the answer to a portal message; `problem` is empty when it worked. */
export const travelMessage = {
  title:'TravelMessage',type:'object',required:['seq','problem'],properties:{seq:{type:'integer'},problem:{type:'string'}},
} as const;

/** Room message "vehicle" (server to client): the answer to a vehicle message; `problem` is empty when it worked. */
export const vehicleAnswer = {
  title:'VehicleAnswer',type:'object',required:['seq','problem'],properties:{seq:{type:'integer'},problem:{type:'string'}},
} as const;

const inventoryStack = {
  title:'InventoryStack',type:'object',required:['sku','quantity'],properties:{sku:nonEmpty,quantity:{type:'integer',minimum:1}},
} as const;
const priceEntry = {title:'PriceEntry',type:'object',required:['sku','priceMinor'],properties:{sku:nonEmpty,priceMinor:{type:'integer'}}} as const;
const marketShift = {
  title:'MarketShiftSummary',type:'object',required:['id','task','stock','placed'],
  properties:{id:nonEmpty,task:nonEmpty,stock:{type:'array',items:{type:'string'}},placed:{type:'integer'},readyAt:{type:'string'},
    priceChoices:{type:'array',items:{type:'integer'}},priceCatalog:{type:'array',items:priceEntry}},
} as const;
/** The other four trades (§14): what the server says is open, so the HUD can show the next step. All optional: a trade that is not open is null. */
const courierDelivery = {title:'CourierDeliverySummary',type:'object',required:['id','destinationId'],properties:{hood:{type:'string'},id:nonEmpty,destinationId:nonEmpty,readyAt:{type:'string'}}} as const;
const barberService = {title:'BarberServiceSummary',type:'object',required:['id','styleId','styleSelected','completedSteps'],
  properties:{id:nonEmpty,styleId:nonEmpty,readyAt:{type:'string'},styleSelected:{type:'boolean'},steps:{type:'array',items:{type:'string'}},completedSteps:{type:'integer'}}} as const;
const constructionJob = {title:'ConstructionJobSummary',type:'object',required:['id','placed'],
  properties:{hood:{type:'string'},id:nonEmpty,materials:{type:'array',items:{type:'string'}},placed:{type:'integer'},carryReadyAt:{type:'string'}}} as const;
const officeShift = {title:'OfficeShiftSummary',type:'object',required:['id','task','completed'],
  properties:{id:nonEmpty,task:nonEmpty,documents:{type:'array',items:{type:'string'}},completed:{type:'integer'},readyAt:{type:'string'}}} as const;
const goalView = {
  title:'GoalView',type:'object',required:['id','title','progress','target','rewardMinor','claimed','period'],
  properties:{id:nonEmpty,title:nonEmpty,progress:{type:'integer'},target:{type:'integer'},rewardMinor:{type:'integer'},claimed:{type:'boolean'},period:{type:'string',enum:['day','week']}},
} as const;

/** GET /api/goals and the answer to POST /api/goals/claim: today's and this week's goals. */
export const goalState = {
  title:'GoalState',type:'object',required:['goals','endsDay','endsWeek'],
  properties:{goals:{type:'array',items:goalView},endsDay:{type:'string'},endsWeek:{type:'string'}},
} as const;

/** The part of GET /api/life a HUD needs: wallet and the nine needs (0 to 100). The server sends much more; extra fields are ignored. */
export const lifeSummary = {
  title:'LifeSummary',type:'object',
  required:['balanceMinor','bankBalanceMinor','fullness','hydration','energy','health','hygiene','happiness','social','stress','motivation','revision','inventory'],
  properties:{
    balanceMinor:{type:'integer'},bankBalanceMinor:{type:'integer'},
    fullness:{type:'number'},hydration:{type:'number'},energy:{type:'number'},health:{type:'number'},hygiene:{type:'number'},
    happiness:{type:'number'},social:{type:'number'},stress:{type:'number'},motivation:{type:'number'},revision:{type:'integer'},inventory:{type:'array',items:inventoryStack},marketShift,
    courierDelivery,barberService,constructionJob,officeShift,
  },
} as const;

/** Room message "chat" (client to server): a ready phrase (`phrase` index) or free text (adults only); the server checks everything. */
export const chatSend = {
  title:'ChatSend',type:'object',required:['channel'],
  properties:{channel:{type:'string',pattern:'^(general|nearby|(company|party|trade|group):[\\w-]{1,64})$'},phrase:{type:'integer',minimum:0},text:{type:'string'}},
} as const;

/** Room message "chat" (server to client). */
export const chatEvent = {
  title:'ChatEvent',type:'object',required:['id','channel','from','name','text'],
  properties:{id:{type:'integer'},channel:nonEmpty,from:nonEmpty,name:nonEmpty,text:{type:'string'}},
} as const;

/** Room message "ack" (server to client): where the server put the character after a given input. */
export const ackMessage = {
  title:'AckMessage',type:'object',required:['seq','zone','x','z','dropped'],
  properties:{seq:{type:'integer'},zone:nonEmpty,x:{type:'number'},z:{type:'number'},dropped:{type:'integer',minimum:0}},
} as const;

export const contracts = {registerBody,loginBody,characterBody,ticketResponse,inputMessage,vehicleMessage,portalMessage,travelMessage,vehicleAnswer,lifeSummary,goalState,chatSend,chatEvent,ackMessage} as const;
