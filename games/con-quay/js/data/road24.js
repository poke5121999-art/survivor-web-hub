// The first 24 ring pieces of every spirit (lane R, r6/R/POOL24.md): 8 shared, 8 + 8 of its own in two directions. * = rare: offered a third as often.
export const SHARED = 'nanh-than ran-luc keo-deo cuc-gach-xep-hang mong-ho oc-long lo-xo que-kem'.split(' ');
const OWN = {
  'chu-tuoc': ['ot-hiem long-vu-ruc nhang-vong may-say ong-tiem la-ngon* than-to-ong* den-troi*', 'vai-dua ta-xich bap-nuong bua-dap-da con-dau bat-lua-ga* may-bay-giay* xi-ngau*'],
  'thanh-long': ['kim-thu-loi vot-muoi cong-to dao-xung da-ong dom-dom* ac-quy* chuong-cua*', 'bua-dap-da ta-xich vai-dua trong-com con-dau phach-tre* may-bay-giay* xi-ngau*'],
  'bach-ho': ['dao-xung dao-lam chan-ga meo-mun xien-nuong dinh-tan* nhen-giang* guong-vo*', 'bong-bong ta-xich bua-dap-da may-bay-giay vai-dua chong-chong* sao-dieu* phach-tre*'],
  'huyen-vu': ['coc-ngam-tien banh-chung da-ong vai-dua bua-dap-da ta-xich* gach-bat-trang* hinh-nhan*', 'chau-xuong-rong tra-sua bong-bong oc-sen dao-lam sung-trau* nhen-giang* cau-chi*'],
  'cuu-vi-ho': ['meo-mun dao-lam dao-xung chan-ga tra-sua guong-vo* nhen-giang* hinh-nhan*', 'ong-tiem ot-hiem am-sac oc-sen nhang-vong la-ngon* ong-vo-ve* bo-cap*'],
};
const L = (b) => OWN[b].flatMap((s) => s.split(' '));
/** Ids, rare or not. */
export const POOL24 = Object.fromEntries(Object.keys(OWN).map((b) => [b, [...new Set([...SHARED, ...L(b).map((s) => s.replace('*', ''))])]]));
export const RARE = Object.fromEntries(Object.keys(OWN).map((b) => [b, L(b).filter((s) => s.endsWith('*')).map((s) => s.slice(0, -1))]));
