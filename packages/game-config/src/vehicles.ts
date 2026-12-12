/** Everything that can be driven. Lengths are metres, speeds metres per second; `turn` is radians per second. */
export type DriveModel={name:string;length:number;width:number;max:number;reverse:number;accel:number;brake:number;turn:number;document:'driving_b'|'driving_c'|null;feeMinor:number|null;color:number;open?:boolean};
export const driveModels={
  bicycle:{name:'Bisiklet',length:1.8,width:.7,max:6.5,reverse:1.5,accel:4,brake:9,turn:2.5,document:null,feeMinor:0,color:0x2f7f78,open:true},
  scooter:{name:'Motosiklet',length:2.1,width:.8,max:11,reverse:2,accel:6.5,brake:13,turn:2.4,document:'driving_b',feeMinor:1000,color:0xd9672f,open:true},
  car:{name:'Otomobil',length:3.3,width:1.6,max:13,reverse:4,accel:6,brake:14,turn:1.9,document:'driving_b',feeMinor:2500,color:0x2f78b0},
  van:{name:'Panelvan',length:4,width:1.75,max:11,reverse:3.5,accel:4.8,brake:12,turn:1.65,document:'driving_b',feeMinor:null,color:0xf2efe6},
  truck:{name:'Kamyon',length:4.6,width:1.9,max:9.5,reverse:3,accel:3.6,brake:10,turn:1.45,document:'driving_c',feeMinor:null,color:0xdd9a35},
  electric:{name:'Elektrikli otomobil',length:3.3,width:1.6,max:13.5,reverse:4,accel:8,brake:14,turn:1.95,document:'driving_b',feeMinor:3000,color:0xe9e4da},
  suv:{name:'Arazi aracı',length:3.6,width:1.75,max:12.5,reverse:4,accel:5.6,brake:13,turn:1.75,document:'driving_b',feeMinor:3500,color:0x3a3f46},
  pickup:{name:'Kamyonet',length:4,width:1.75,max:12,reverse:3.8,accel:5.2,brake:12.5,turn:1.65,document:'driving_b',feeMinor:3500,color:0x55685f},
  sports:{name:'Spor otomobil',length:3.6,width:1.65,max:17,reverse:4.5,accel:9.5,brake:17,turn:2,document:'driving_b',feeMinor:8000,color:0xc93a3a},
} as const satisfies Record<string,DriveModel>;
export type DriveModelId=keyof typeof driveModels;
/** Vehicles the city lends for a fee per trip; the others belong to companies. */
export const rentalModels=['bicycle','scooter','car','electric','suv','pickup','sports'] as const satisfies readonly DriveModelId[];

/** §32: what a personal vehicle costs new (before the vehicle tax). Companies buy theirs separately. */
export const vehiclePrices={scooter:30_000,car:120_000,electric:180_000,pickup:200_000,suv:220_000,sports:500_000} as const satisfies Partial<Record<DriveModelId,number>>;
export type OwnableModel=keyof typeof vehiclePrices;
export const ownershipRules={
  maxOwned:5,
  resale:.6,        // the city buys a vehicle back for this share of its list price
  downShare:.2,     // the least paid from the wallet when the rest is a vehicle loan
};

export const driveRules={
  boardReach:1.5,          // how close to the bodywork a door can be opened
  garageReach:3,
  leaveSpeed:1.2,          // nobody gets out of a moving vehicle
  towSeconds:300,          // a vehicle nobody drives goes back to the garage
  maxOut:40,               // vehicles on the street at once
  headingTolerance:.04,
  speedTolerance:.4,
};
