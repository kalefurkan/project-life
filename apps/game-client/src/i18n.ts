/**
 * §35: the interface is Turkish, and another language is added by writing one more table here.
 * Most other screens were moved by a script into i18n-screens.ts (keys are hashes of the Turkish text). Moved by hand: the main screen, the phone, sign-in and registration, settings and help, the property panel and the city plan.
 * The other screens still carry their Turkish text in place.
 */
import {screenText} from './i18n-screens';

const tr={
  ...screenText,
  'hud.menu':'Oyun menüsü','hud.phone':'Telefon','hud.needs':'İhtiyaçlar','hud.tasks':'Görevler','hud.openings':'Sana açık olanlar',
  'hud.bag':'Envanter','hud.notices':'Bildirimler','hud.view':'Görünüm','hud.map':'Harita','hud.camera':'Kamera','hud.premium':'Premium bakiyen',
  'app.phone':'Telefon','app.bank':'Banka','app.jobs':'İş ilanları','app.chat':'Mesajlar','app.friends':'Arkadaşlar','app.contracts':'Sözleşmeler','app.map':'Harita','app.property':'Emlak',
  'app.company':'Şirket yönetimi','app.state':'Belediye','app.elections':'Seçimler','app.news':'Haberler','app.education':'Eğitim','app.shopping':'Alışveriş',
  'app.taxi':'Taksi','app.bag':'Envanter','app.calendar':'Takvim','app.notices':'Bildirimler','app.premium':'Premium mağaza','app.requests':'İstekler','app.profile':'Profil',
  'app.skills':'Beceriler','app.build':'İnşaat','app.settings':'Ayarlar','app.help':'Yardım merkezi','app.account':'Hesabım','app.signIn':'Hesap',
  'auth.create':'Karakterini oluştur','auth.enter':'Mahalleye giriş','auth.register':'Hesap oluştur','auth.about':'Karakterini kaydet ve bir sonraki girişinde mahalleye onunla dön.',
  'auth.email':'E-posta','auth.password':'Parola','auth.passwordHint':'En az 8 karakter kullan.','auth.working':'İşleniyor…','auth.signIn':'Giriş yap','auth.signUp':'Kayıt ol',
  'auth.newAccount':'Yeni hesap oluştur','auth.haveAccount':'Zaten hesabım var','auth.signOut':'Çıkış yap','auth.welcome':'Tekrar hoş geldin','auth.continue':'Oyuna devam et',
  'settings.language':'Dil','settings.account':'Hesap ayarları',
  'property.mine':'Mülklerim','property.hood':'Mahalle','property.list':'Satıştaki ve kiralık mülkler','property.deed':'tapu listesi','property.detail':'Mülk ayrıntısı',
  'property.owner':'Sahibi','property.city':'Belediye','property.you':'Senin','property.renting':'Kiradasın','property.endLease':'Kirayı bitir','property.leaseEnded':'Kira sözleşmesi bitti.',
  'map.cityPlan':'Kent planı','map.regions':'Bölgeler','map.growth':'Gelişim puanın','map.here':'Şu an buradasın.','map.listings':'Mülk ilanları',
  'help.moving':'Yürüme ve kullanma','help.camera':'Kamera ve harita','help.work':'Para ve iş','help.social':'Sosyal yaşam ve güvenlik',
} as const;

export type TextKey=keyof typeof tr;
export const languages={tr:{name:'Türkçe',text:tr as Record<TextKey,string>}};
export type Language=keyof typeof languages;
export const language:Language='tr';

/** A language that lacks a line falls back to Turkish. */
export const t=(key:TextKey):string=>(languages[language].text as Partial<Record<TextKey,string>>)[key]??tr[key];
