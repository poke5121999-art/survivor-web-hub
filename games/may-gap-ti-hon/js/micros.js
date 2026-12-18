// Bảng đăng ký trò chớp nhoáng. Mỗi trò: { id, pack, verb, hint, input, base, models, create(diorama, ctx) }.
// Trùm (boss: true) nằm riêng trong BOSSES: dài 12–15 s, nhiều bước, chỉ ra ở trò thứ 10, 20, 30…
import gap from './m-gap.js';
import nhay from './m-nhay.js';
import ruong from './m-ruong.js';
import ban from './m-ban.js';
import kela from './m-kela.js';
import tien from './m-tien.js';
import nem from './m-nem.js';
import dung from './m-dung.js';
import doShield from './m-do.js';
import day from './m-day.js';
import dua from './m-dua.js';
import neb from './m-neb.js';
import cau from './m-cau.js';
import xe from './m-xe.js';
import grind from './m-grind.js';
import bowl from './m-bowl.js';
import orc from './m-orc.js';
import line from './m-line.js';

export const MICRO = [gap, nhay, ruong, ban, kela, tien, nem, dung, doShield, day, dua, neb, cau, xe, grind, bowl];
export const BOSSES = [orc, line];
export const byId = id => MICRO.find(m => m.id === id) || BOSSES.find(m => m.id === id);
