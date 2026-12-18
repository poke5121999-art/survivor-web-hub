// Bảng đăng ký trò chớp nhoáng. Mỗi trò: { id, pack, verb, hint, input, base, models, create(diorama, ctx) }.
import gap from './m-gap.js';
import nhay from './m-nhay.js';
import ruong from './m-ruong.js';
import ban from './m-ban.js';
import kela from './m-kela.js';
import tien from './m-tien.js';

export const MICRO = [gap, nhay, ruong, ban, kela, tien];
export const byId = id => MICRO.find(m => m.id === id);
