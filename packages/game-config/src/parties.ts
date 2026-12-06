export const partyRules={minAge:18,founders:3,foundingDays:3,politicsLevel:2,feeMinor:100_000,electionDays:1,termDays:12,campaignFeeMinor:15_000,maxBudgetMinor:2_000_000_000} as const;
// Approved fictional names for both the founder form and server validation.
export const partyNames=[
  'Ardıçova Çınar Birliği',
  'Ardıçova Dayanışması',
  'Ardıçova Ihlamur Hareketi',
  'Ardıçova Kent Birliği',
  'Ardıçova Yeşil Meydan',
  'Ardıçova Yarın Hareketi',
  'Ardıçova Kıyı Birliği',
  'Ardıçova Kent Forumu',
  'Ardıçova Komşuluk Hareketi',
  'Ardıçova Mahalle Birliği',
  'Ardıçova Ortak Girişimi',
  'Ardıçova Gelecek Forumu',
] as const;
export const partyColors=['#205e78','#854140','#4f6c38','#663e78','#a25621','#234a60'] as const;
export const partyLogos=['◆','●','✦','▲','■','✿'] as const;
export const partyPolicies={
  transport:'Toplu ulaşımı iyileştir',
  housing:'Konut erişimini iyileştir',
  education:'Mesleki eğitime erişimi artır',
  health:'Mahalle sağlık hizmetlerini güçlendir',
  commerce:'Yerel ticareti destekle',
  parks:'Park ve kamusal alanları iyileştir',
  supply:'Yerel üretimi güçlendir',
} as const;
export const partyEvents={meeting:'Üye toplantısı',campaign:'Kampanya toplantısı'} as const;
