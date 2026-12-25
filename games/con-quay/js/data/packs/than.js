// Gói than: 32 dòng part thân (9 đĩa, 7 khớp, 8 mũi, 8 bệ phóng). Mỗi món đổi cách cả vòng part làm việc. Khuôn: docs/PACKS.md
const B = (slot, id, el, names, mass, v, text, on, perks, x = {}) => ({ id, name: names[x.src === 'legend' ? 2 : 0], slot, el, size: 1, mass, tags: [], v, text, on, names, perks: [null, ...perks], forms: { names, perks: [null, ...perks] }, ...x });
const P = (text, on, run) => ({ text, ...(on && { on }), ...(run && { run }) });
const D = (...a) => B('disk', ...a), J = (...a) => B('joint', ...a), T = (...a) => B('tip', ...a), L = (...a) => B('launcher', ...a);

// ── Đọc vòng part
const OPEN = [1, 1, 1, 3, 5, 7];
const ring = (c) => c.me.parts.filter((p) => p.slot === 'ring');
const small = (c) => c.me.parts.filter((p) => p.size === 1 && (p.slot === 'ring' || p.slot === 'inlay'));
/** Số cung đã mở mà không lắp gì. */
const free = (c) => Math.max(0, OPEN.filter((l) => c.me.level >= l).length - ring(c).reduce((n, p) => n + p.size, 0));
const balanced = (c, k) => (c.me.selfBalance ? 1 : 1 - c.me.imb.k) > k;
const opposite = (c, p) => { const q = c.me.sectors[(p.at + Math.floor(p.size / 2) + 3) % 6]; return q && q !== p && q.slot === 'ring' ? q : null; };
const pairs = (c) => {
  const l = [], s = c.me.sectors;
  for (let i = 0; i < 3; i++) { const a = s[i], b = s[i + 3]; if (a && b && a !== b && a.slot === 'ring' && b.slot === 'ring' && a.size === b.size && !l.some((x) => x.includes(a))) l.push([a, b]); }
  return l;
};
const els = (c) => { const n = {}; for (const p of c.me.parts) if (['ring', 'inlay', 'disk', 'joint', 'tip', 'launcher'].includes(p.slot)) n[p.def.el] = (n[p.def.el] || 0) + 1; return n; };
const volley = (c, k) => { for (const p of ring(c)) c.trigger(p, k); };
/** Chỉ số chạy theo tình hình: đặt lại đúng giá trị mới, không cộng dồn. */
const dyn = (c, key, val) => { const s = '_' + key, d = val - (c.part[s] || 0); if (d) { c.stat(key, d); c.part[s] = val; } };
/** Hiệu ứng có quãng nghỉ, để món ra đòn dày không phủ kín màn hình. */
const fx = (c, name, gap = 0.6) => { const t = (c.part.fxT ||= {}); if (c.time - (t[name] ?? -9) >= gap) { t[name] = c.time; c.fx(name); } };
// ── Ngoài trận
const worn = (x) => x?.loc && x.loc.zone !== 'bench';
const daily = (r, it, max) => { if (it.nd !== r.s.day) { it.nd = r.s.day; it.n = 0; } if (it.n >= max) return false; it.n++; return true; };

const parts = [
  // ═════════════ ĐĨA NẶNG
  D('mam-ngu-qua', 'dat', ['Mâm Ngũ Quả', 'Mâm Ngũ Quả Ngày Tết', 'Mâm Cỗ Đình Làng', 'Mâm Cỗ Cúng Trời'], 8, { l: [16, 26, 42, 68], a: [3, 4, 5, 7] },
    'Mỗi hệ khác nhau có mặt trên con quay: +{l} khoá tối đa và mọi đòn mạnh hơn {a}%.',
    { init(c, v) { const n = Object.keys(els(c)).length; c.maxLock(v.l * n); c.stat('atk', v.a * n / 100); }, launch(c) { c.fx('le-vat'); } },
    [P('Đang lắp: đầu ngày hái lộc, +1 vàng.', null, { dayStart(r, it, v, x) { if (worn(x)) r.gain({ gold: 1 }); } }),
      P('Mỗi 5 giây mời cả mâm: mỗi hệ có mặt hồi 7 khoá.', { tick(c) { if ((c.part.t = (c.part.t || 0) + 1) % 5 === 0) { c.repair(7 * Object.keys(els(c)).length); c.fx('le-vat'); } } }),
      P('Hệ nào có mặt, dù chỉ một món, cũng cộng hưởng như đã đủ ba món.', { init(c) {
        const n = els(c), S = { lua: ['burnAmp', 0.3], set: ['crit', 10], gio: ['knock', 0.2], dat: ['shieldAmp', 0.25], am: ['drainAmp', 0.25], doc: ['poisonAmp', 0.3] };
        for (const e in n) if (n[e] < 3) { if (S[e]) c.stat(...S[e]); else c.maxLock(Math.round(c.me.lockMax * 0.1)); }
      } })],
    { tags: ['an', 'co'], phys: { inertia: 1.05 }, look: 'mâm đồng bồng, năm loại quả năm màu chất vòng quanh nải chuối', sig: 'le-vat' }),

  D('vong-quay', 'set', ['Vòng Quay May Mắn', 'Vòng Quay Hội Chợ', 'Vòng Quay Độc Đắc', 'Vòng Quay Tỷ Phú'], 6, { cd: [6, 5.6, 5.1, 4.5], k: [90, 100, 112, 130] },
    'Mỗi {cd} giây quay thưởng: một món vòng bất kỳ ra đòn ngay, mạnh {k}%. Một phần sáu số lần trúng Độc Đắc: ra đòn ba lần.',
    {
      cd(c, v) {
        const l = ring(c); if (!l.length) return; const p = l[Math.floor(c.m.R() * l.length)], jack = c.chance(16.7) || (c.part.pity && c.part.miss >= 2);
        c.part.miss = jack ? 0 : (c.part.miss || 0) + 1;
        const hit = c.part.wide ? new Set([p, c.me.sectors[(p.at + 5) % 6], c.me.sectors[(p.at + p.size) % 6]]) : [p];
        for (let i = 0; i < (jack ? 3 : 1); i++) for (const q of hit) if (q?.slot === 'ring') c.trigger(q, v.k / 100);
        c.fx(jack ? 'doc-dac' : 'quay-so');
      },
    },
    [P('Đổi hàng ở sạp: 30% được trả lại 1 vàng.', null, { reroll(r) { if (r.rnd() < 0.3) r.gain({ gold: 1 }); } }),
      P('Trượt hai lần liền thì lần thứ ba chắc chắn Độc Đắc.', { init(c) { c.part.pity = 1; } }),
      P('Kim chỉ rộng hơn: món trúng số và cả hai món kề bên nó cùng ra đòn.', { init(c) { c.part.wide = 1; } })],
    { tags: ['may'], tier: 1, phys: { inertia: 1.05 }, look: 'vòng quay trúng thưởng nhiều múi màu, chốt đinh quanh vành, kim đỏ', sig: 'quay-so' }),

  D('vanh-xe-dap', 'gio', ['Vành Xe Đạp', 'Vành Xe Cuộc', 'Vành Đua Lòng Chảo', 'Vành Đua Xé Gió'], 3, { a: [9, 12, 16, 23], p: [7, 9, 12, 16] },
    'Rỗng ruột nhẹ tênh. Mỗi cung đã mở mà bỏ trống: mọi đòn mạnh hơn {a}%, lực đẩy +{p}%.',
    { init(c, v) { const n = free(c); c.stat('atk', n * v.a / 100); c.stat('knock', n * v.p / 100); }, rail(c) { fx(c, 'vanh-gio', 1.5); } },
    [P('Mỗi cung trống: hao sức quay chậm hơn 5%.', { init(c) { c.stat('decay', -0.05 * free(c)); } }),
      P('Địch hay đánh hụt vào chỗ trống: mỗi cung trống né thêm 4% đòn.', { init(c) { c.stat('evade', 0.04 * free(c)); }, evaded(c) { fx(c, 'vanh-gio'); } }),
      P('Trống từ hai cung trở lên: cứ lướt vành sân là mọi món vòng ra đòn, tối đa mỗi 2 giây một lần.', { rail(c) { if (free(c) < 2 || c.time - (c.part.rT ?? -9) < 2) return; c.part.rT = c.time; volley(c, 1); c.fx('vanh-gio'); } })],
    { tags: ['may'], phys: { inertia: 1.35 }, look: 'vành nhôm mỏng nan hoa căng, moay ơ, đèn dạ quang', sig: 'vanh-gio' }),

  D('chao-gang', 'lua', ['Chảo Gang', 'Chảo Gang Xóc Lửa', 'Chảo Lửa Nhà Hàng', 'Chảo Lửa Bếp Trời'], 9, { k: [55, 70, 90, 125], m: [3, 4, 7, 11] },
    'Mỗi cú va, dầu sôi bắn vào địch: gây {m} sát thương, cộng {k}% lượng Cháy đang cháy trên người nó.',
    { clash(c, v) { c.dmg(v.m + (c.part.grow || 0) + c.foe.burn * v.k / 100); fx(c, 'xoc-chao', 0.8); } },
    [P('Cú nặng thì xóc chảo: gây thêm 5 Cháy.', { heavy(c) { c.burn(5); } }),
      P('Mỗi trận thắng khi đang lắp: dầu bắn đau thêm 1, vĩnh viễn.', null, { won(r, it, v, x) { if (worn(x)) it.grow = (it.grow || 0) + 1; } }),
      P('Cháy trên địch vượt 40 thì chảo bùng lửa: gây sát thương bằng ba lần lượng Cháy mà không làm tắt lửa. Nghỉ 5 giây.', { tick(c) { if (c.foe.burn < 40 || c.time - (c.part.bT ?? -9) < 5) return; c.part.bT = c.time; c.dmg(c.foe.burn * 3); c.fx('chao-bung'); } })],
    { tags: ['an'], src: 'drop', from: ['noi-com', 'hac-thiet', 'am-sieu-toc', 'tuong-ot', 'den-kho', 'ngua-sat'], phys: { inertia: 0.95 }, look: 'chảo gang sâu lòng, dầu sôi sùng sục, lửa liếm quanh', sig: 'xoc-chao' }),

  D('bap-benh', 'thep', ['Bập Bênh Gỗ', 'Bập Bênh Sân Trường', 'Bập Bênh Lò Xo', 'Bập Bênh Bắn Tung Trời'], 7, { k: [35, 45, 58, 80] },
    'Đầu này xuống thì đầu kia lên: món vòng nào ra đòn thì món nằm đối diện nó ra đòn theo, mạnh {k}%.',
    { fired(c, v, h) { if (h.p.slot !== 'ring') return; const q = opposite(c, h.p); if (!q) return; c.trigger(q, v.k / 100); if (c.part.back) c.trigger(h.p, 0.4); fx(c, 'bap-benh-nay', 0.7); } },
    [P('Có qua có lại: bán một món bất kỳ thì +1 vàng, tối đa 3 lần mỗi ngày.', null, { anySold(r, it) { if (daily(r, it, 3)) r.gain({ gold: 1 }); } }),
      P('Con quay cân bằng trên 80%: ngồi vững, +90 khoá tối đa.', { init(c) { if (balanced(c, 0.8)) c.maxLock(90); } }),
      P('Bập bênh nảy ngược lại: món vừa ra đòn đánh thêm một nhát, mạnh 40%.', { init(c) { c.part.back = 1; } })],
    { tags: ['may'], phys: { inertia: 1.2 }, look: 'bập bênh dài bắc ngang qua trục, hai đầu hai ghế có tay nắm', sig: 'bap-benh-nay' }),

  D('ngua-go-quay', 'lua', ['Đu Quay Ngựa Gỗ', 'Đu Quay Ngựa Sơn Son', 'Đu Quay Ngựa Sắt', 'Đu Quay Ngựa Sắt Phun Lửa'], 5, { cd: [2.8, 2.6, 2.3, 1.9], k: [42, 50, 62, 82] },
    'Mỗi {cd} giây đàn ngựa phi tới món vòng kế tiếp, thúc nó ra đòn mạnh {k}%. Cứ thế lần lượt hết vòng.',
    {
      cd(c, v) {
        const l = ring(c).sort((a, b) => a.at - b.at); if (!l.length) return; const i = ((c.part.i ?? -1) + 1) % l.length, p = l[i], k = v.k / 100;
        c.part.i = i; c.trigger(p, k);
        if (c.part.lone && !c.me.sectors[(p.at + 5) % 6] && !c.me.sectors[(p.at + p.size) % 6]) c.trigger(p, k);
        if (c.part.twin) { const q = opposite(c, p); if (q) c.trigger(q, k); }
        if (i === l.length - 1 && c.part.hot) c.burn(c.part.hot);
        c.fx('ngua-phi');
      },
    },
    [P('Đàn ngựa phi hết một vòng: gây 7 Cháy.', { init(c) { c.part.hot = 7; } }),
      P('Món đứng một mình, hai bên đều trống, được thúc hai lần.', { init(c) { c.part.lone = 1; } }),
      P('Ngựa phi thành cặp: món đối diện cũng ra đòn trong cùng một nhịp.', { init(c) { c.part.twin = 1; } })],
    { tags: ['thu'], tier: 1, phys: { inertia: 1.0 }, look: 'đu quay ngựa gỗ, đàn ngựa phi nhấp nhô quanh cột gương', sig: 'ngua-phi' }),

  D('ca-duoi', 'doc', ['Cá Đuối Con', 'Cá Đuối Gai Độc', 'Cá Đuối Hai Đuôi', 'Cá Đuối Chúa Vực Sâu'], 6, { p: [1, 1.5, 2.5, 4], k: [4, 5, 6, 8] },
    'Mỗi cú va, đuôi gai quất một phát: {p} Độc, cộng thêm {k}% lượng Độc đang có trên địch.',
    { clash(c, v) { c.poison(v.p + c.foe.poison * v.k / 100); fx(c, 'duoi-quat', 0.8); } },
    [P('Địch quay dưới 50%: Độc của bạn đau hơn 30%.', { tick(c) { dyn(c, 'poisonAmp', c.foe.spin < 50 ? 0.3 : 0); } }),
      P('Thắng trận thì gai cũ rụng, gai mới mọc: món này bán thêm được 2 vàng, tối đa 20.', null, { won(r, it) { it.val = Math.min(20, (it.val || 0) + 2); } }),
      P('Nọc độc nuôi ngược lại bạn: mỗi giây hồi khoá bằng 20% lượng Độc đang có trên địch.', { tick(c) { if (c.foe.poison > 0) c.repair(c.foe.poison * 0.2); } })],
    { tags: ['thu'], src: 'drop', phys: { inertia: 1.05 }, look: 'cá đuối dẹt như cái đĩa, vây lượn, đốm sáng, đuôi gai cong quanh mép', sig: 'duoi-quat' }),

  D('ho-den', 'am', ['Chấm Đen Lạ', 'Hố Đen Bằng Đồng Xu', 'Hố Đen Bỏ Túi', 'Hố Đen Nuốt Sao'], 9, { g: [28, 32, 38, 48], d: [11, 16, 24, 38], s: [1.2, 1.6, 2, 2.8] },
    'Chiếm hết mọi cung trống. Đòn đánh vào đó có {g}% bị nuốt sạch. Cung trống chạm địch: gây {d} sát thương và hút {s}% sức quay.',
    {
      init(c) { const s = c.me.sectors; for (let i = 0; i < 6; i++) if (!s[i]) s[i] = c.part; },
      guard(c, v) { if (!c.chance(v.g)) return false; c.part.eat = (c.part.eat || 0) + 1; c.fx('nuot-don'); return true; },
      hit(c, v) { c.dmg(v.d); c.drain(v.s); c.part.eat = (c.part.eat || 0) + 1; c.fx('nuot-don'); },
    },
    [P('Mỗi 2 giây kéo địch lại gần.', { tick(c) { if ((c.part.t = (c.part.t || 0) + 1) % 2 === 0) c.pull(0.6); } }),
      P('Chặn được đòn nào thì nhả lại ngay 26 sát thương.', { blocked(c) { c.dmg(26, { delay: 0.15 }); } }),
      P('Cứ 5 lần nuốt hoặc cắn trúng thì hố đen sụp: gây 120 sát thương, bào 8% sức quay và mọi món hồi chiêu xong.', { tick(c) { if ((c.part.eat || 0) < 5) return; c.part.eat -= 5; c.pull(1.6); c.dmg(120, { delay: 0.35 }); c.drainOnly(8); c.refresh(9); c.fx('ho-den-sup'); } })],
    { src: 'legend', tier: 2, phys: { inertia: 1.25 }, look: 'quả cầu đen tuyền, vành vật chất tím cam xoáy quanh, sao bị hút vào', sig: 'nuot-don' }),

  D('vo-dai', 'thep', ['Võ Đài Làng', 'Võ Đài Tỉnh', 'Võ Đài Kinh Thành', 'Võ Đài Thiên Hạ'], 8, { k: [26, 34, 44, 60] },
    'Lập môn phái: mọi món vòng cùng mang chung một loại (Lưỡi, Nổ, Nhạc...) và có từ hai món trở lên thì chúng đánh mạnh hơn {k}%.',
    {
      init(c, v) {
        const l = ring(c), t = l.length > 1 && l[0].tags.find((x) => l.every((p) => p.tags.includes(x))); if (!t) return;
        c.part.sect = 1; for (const p of c.me.parts) if (p.slot === 'ring' || p.slot === 'inlay') p.amp *= 1 + v.k / 100;
      },
      launch(c) { if (c.part.sect) c.fx('ra-chieu'); },
    },
    [P('Đã thành môn phái thì vào trận có sẵn 15 Nộ.', { launch(c) { if (c.part.sect) c.energy(15); } }),
      P('Đang lắp: một món lên bậc thì +1 kinh nghiệm, tối đa 2 lần mỗi ngày.', null, { upgraded(r, it, v, x) { if (worn(x) && daily(r, it, 2)) r.gain({ xp: 1 }); } }),
      P('Đã thành môn phái: cứ 7 lần món vòng ra đòn thì cả phái cùng ra chiêu một lượt, mạnh 70%.', { fired(c, v, h) { if (!c.part.sect || h.p.slot !== 'ring') return; if ((c.part.f = (c.part.f || 0) + 1) % 7 === 0) { volley(c, 0.7); c.fx('ra-chieu'); } } })],
    { phys: { inertia: 1.05 }, look: 'sàn đấu bát giác có dây đài, bốn cột cờ môn phái', sig: 'ra-chieu' }),

  // ═════════════ KHỚP
  J('khop-ro-tre', 'dat', ['Khớp Rổ Tre', 'Khớp Rổ Tre Đan Đôi', 'Khớp Thúng Cạp Đồng', 'Khớp Thúng Bách Nghệ'], 1, { l: [11, 18, 30, 48], a: [3, 4, 5, 7] },
    'Đựng nhiều món nhỏ. Mỗi món 1 cung, kể cả món khảm: +{l} khoá tối đa và mọi món 1 cung đánh mạnh hơn {a}%.',
    { init(c, v) { const l = small(c); c.maxLock(v.l * l.length); for (const p of l) p.amp *= 1 + l.length * v.a / 100; }, struckAny(c) { if (small(c).length > 3) fx(c, 'nan-tre', 1.2); } },
    [P('Có từ 4 món 1 cung: mỗi lần bị đánh trúng nhận 5 Giáp.', { struckAny(c) { if (small(c).length >= 4) c.shield(5); } }),
      P('Món đầu tiên bạn mua mỗi ngày: trả lại 2 vàng.', null, { anyBought(r, it) { if (daily(r, it, 1)) r.gain({ gold: 2 }); } }),
      P('Có từ 5 món 1 cung: món nào ra đòn thì món 1 cung bên phải nó ra đòn theo, mạnh 55%.', { fired(c, v, h) { if (h.p.slot !== 'ring' || h.p.size > 1 || small(c).length < 5) return; const q = c.me.sectors[(h.p.at + 1) % 6]; if (q?.size === 1 && q.slot === 'ring') { c.trigger(q, 0.55); fx(c, 'nan-tre'); } } })],
    { phys: { height: 0 }, look: 'rổ tre đan nan lóng mốt, cạp mây', sig: 'nan-tre' }),

  J('khop-lat-dat', 'dat', ['Khớp Lật Đật', 'Khớp Lật Đật Sơn Mài', 'Khớp Lật Đật Vua', 'Khớp Lật Đật Bất Bại'], 1.8, { s: [22, 28, 36, 50] },
    'Lần đầu sắp ngã vì cạn sức quay: lắc lư rồi bật dậy với {s}% sức quay.',
    {
      stopping(c, v) {
        const p = c.part, n = p.up || 0, t = c.me; if (n >= (p.max || 1)) return false; p.up = n + 1;
        t.spin = Math.max(12, v.s * (1 - n * 0.3)); t.lx = t.ly = 0; if (p.kick) { c.push(1.3); c.dmg(p.kick); } if (p.max) c.stat('atk', 0.25); c.fx('bat-day'); return true;
      },
    },
    [P('Bật dậy thì húc luôn địch: gây 24 sát thương và đẩy mạnh.', { init(c) { c.part.kick = 24; } }),
      P('Thua người chơi khác khi đang lắp: gỡ lại 1 uy tín.', null, { lost(r, it, v, x) { if (x.pvp && worn(x)) r.gain({ prestige: 1 }); } }),
      P('Bật dậy được ba lần. Mỗi lần dậy, mọi đòn mạnh hơn 25%.', { init(c) { c.part.max = 3; } })],
    { src: 'drop', from: ['lat-dat', 'banh-bao', 'bo-hung', 'chua-mot-cot', 'ca-chep'], tier: 1, phys: { height: 0, wobble: 0.05 }, look: 'con lật đật bụng tròn sơn đỏ mặt cười dưới gầm', sig: 'bat-day' }),

  J('khop-o-cam', 'set', ['Khớp Ổ Cắm', 'Khớp Ổ Cắm Nối Dài', 'Khớp Ổ Cắm Chống Giật', 'Khớp Trạm Biến Áp'], 1.2, { k: [70, 80, 92, 115], ch: [1, 1, 1.5, 2] },
    'Món khảm ra đòn mạnh {k}% thay vì 50%. Mỗi 2 giây, mỗi món đang khảm nạp {ch} điện.',
    {
      init(c, v) { for (const p of c.me.parts) if (p.slot === 'inlay') { p.ctx.k = Math.max(p.ctx.k, v.k / 100 * (1 + 0.12 * p.plus)); c.part.n = (c.part.n || 0) + 1; } },
      tick(c, v) { if ((c.part.t = (c.part.t || 0) + 1) % 2 === 0 && c.part.n) { c.charge(c.part.n * v.ch); fx(c, 'cam-dien', 2); } },
    },
    [P('Mỗi món đang khảm: mọi đòn mạnh hơn 6%.', { init(c) { c.stat('atk', 0.06 * (c.part.n || 0)); } }),
      P('Món chủ có đồ khảm bên trong đánh mạnh hơn 22%.', { init(c) { for (const p of ring(c)) if (p.inlays) p.amp *= 1.22; } }),
      P('Cắm điện riêng: món khảm tự ra đòn mỗi 3 giây, không cần chờ món chủ.', { tick(c) { if ((c.part.t3 = (c.part.t3 || 0) + 1) % 3 || !c.part.n) return; for (const p of c.me.parts) if (p.slot === 'inlay') c.trigger(p); c.fx('cam-dien'); } })],
    { tags: ['may'], phys: { height: 0 }, look: 'ổ cắm điện tròn, phích cắm dây màu cắm quanh', sig: 'cam-dien' }),

  J('khop-sua', 'doc', ['Khớp Sứa Trong', 'Khớp Sứa Phát Sáng', 'Khớp Sứa Lửa', 'Khớp Sứa Chúa Biển Đêm'], 1, { n: [1, 2, 2, 3], p: [1.6, 1.4, 2.2, 2.6] },
    'Bị đánh trúng thì xoè tua ra chích lại: {n} tua, mỗi tua {p} Độc.',
    { struckAny(c, v) { const n = v.n * (c.part.angry && c.me.lock < c.me.lockMax / 2 ? 2 : 1); for (let i = 0; i < n; i++) c.shot('tua', () => c.poison(v.p), i * 0.07); fx(c, 'tua-sua', 0.8); } },
    [P('Khoá còn dưới một nửa: số tua chích lại gấp đôi.', { init(c) { c.part.angry = 1; } }),
      P('Đang lắp: đầu ngày bán được đĩa nộm sứa, +1 vàng và +4 khoá tối đa vĩnh viễn.', null, { dayStart(r, it, v, x) { if (worn(x)) r.gain({ gold: 1, lock: 4 }); } }),
      P('Không chờ bị đánh nữa: mỗi giây một tua tự vươn ra chích 3 Độc và hồi cho bạn 5 khoá.', { tick(c) { c.shot('tua', () => { c.poison(3); c.repair(5); }); } })],
    { tags: ['thu'], phys: { height: 0 }, look: 'con sứa dù trong veo, tua sáng xoè quanh', sig: 'tua-sua' }),

  J('khop-bom', 'lua', ['Khớp Bom Hẹn Giờ', 'Khớp Bom Hẹn Giờ Bó Đôi', 'Khớp Bom Dây Xanh Dây Đỏ', 'Khớp Bom Ngày Tận Thế'], 1.4, { s: [11, 10.5, 10, 9], d: [60, 92, 145, 235] },
    'Hẹn {s} giây, hết giờ thì nổ: gây {d} sát thương, bạn cũng mất 5% khoá, rồi hẹn lại từ đầu. Mỗi lần món Nổ ra đòn bớt được 1 giây.',
    {
      init(c, v) { c.part.left = v.s; },
      tick(c, v) {
        const p = c.part;
        if (--p.left <= 0) { p.left = v.s; c.dmg(v.d); c.hurtSelf(c.me.lockMax * 0.05); if (p.hot) { c.burn(p.hot); c.push(1.5); } c.fx('bom-no'); } else if (p.left <= 3) fx(c, 'bom-tich', 0.9);
        if (p.rush) dyn(c, 'atk', p.left <= 4 ? 0.22 : 0);
      },
      fired(c, v, h) { if (h.p.tags.includes('no') && h.p !== c.part) c.part.left--; },
    },
    [P('Bốn giây cuối trước khi nổ: mọi đòn mạnh hơn 22%.', { init(c) { c.part.rush = 1; } }),
      P('Vụ nổ châm thêm 15 Cháy và hất địch văng ra.', { init(c) { c.part.hot = 15; } }),
      P('Sắp bung khoá thì bom nổ ngay lập tức, giữ bạn lại với 18% khoá. Một lần mỗi trận.', { burst(c, v) { if (c.part.saved) return false; c.part.saved = 1; c.me.lock = c.me.lockMax * 0.18; c.part.left = v.s; c.dmg(v.d, { delay: 0.02 }); c.fx('bom-no'); return true; } })],
    { tags: ['no', 'may'], tier: 1, phys: { height: 0 }, look: 'bó thuốc nổ đỏ quấn băng keo, đồng hồ đếm ngược, dây xanh đỏ', sig: 'bom-no' }),

  J('khop-rong-cuon', 'gio', ['Khớp Trứng Rồng', 'Khớp Rồng Con', 'Khớp Rồng Cuộn', 'Khớp Rồng Chầu Mặt Trời'], 1.4, { n: [9, 8, 7, 6], k: [60, 70, 85, 110] },
    'Cứ {n} lần món vòng ra đòn thì rồng thức giấc: mọi món vòng cùng ra đòn, mạnh {k}%.',
    {
      fired(c, v, h) {
        const p = c.part; if (h.p.slot !== 'ring') return; p.f = (p.f || 0) + 1; if (p.f < v.n) return; p.f = 0;
        volley(c, v.k / 100); if (p.lift) c.lift(1.1); if (p.rage) { c.energy(18); c.dmg(70, { delay: 0.3 }); } c.fx('rong-thuc');
      },
    },
    [P('Rồng thức thì hất địch lên trời.', { init(c) { c.part.lift = 1; } }),
      P('Thắng người chơi khác khi đang lắp: +8 khoá tối đa vĩnh viễn.', null, { won(r, it, v, x) { if (x.pvp && worn(x)) r.gain({ lock: 8 }); } }),
      P('Rồng phun châu: mỗi lần thức gây thêm 70 sát thương và nạp 18 Nộ.', { init(c) { c.part.rage = 1; } })],
    { tags: ['thu', 'co'], src: 'legend', tier: 2, phys: { height: 1 }, look: 'rồng ngọc bích vảy vàng cuộn quanh trụ, ngậm châu sáng', sig: 'rong-thuc' }),

  J('khop-bup-be', 'am', ['Khớp Búp Bê Lồng', 'Khớp Búp Bê Ba Lớp', 'Khớp Búp Bê Bốn Lớp', 'Khớp Búp Bê Vô Tận'], 1, { a: [8, 11, 15, 22] },
    'Cứ mất 25% khoá thì tách một lớp vỏ: biến mất nửa giây, từ đó mọi đòn mạnh hơn {a}%. Tối đa ba lớp mỗi trận.',
    {
      click(c, v) {
        const p = c.part, t = c.me; if (t.lock <= 0) return; const n = Math.min(3, Math.floor((1 - t.lock / t.lockMax) * 4));
        while ((p.n || 0) < n) { p.n = (p.n || 0) + 1; c.stat('atk', v.a / 100); c.ghost(0.5); if (p.shard) c.dmg(p.shard); if (p.n === 3 && p.core) for (const q of small(c)) q.amp *= 1.6; c.fx('tach-vo'); }
      },
    },
    [P('Vỏ vỡ văng trúng địch: gây 24 sát thương.', { init(c) { c.part.shard = 24; } }),
      P('Thua trận khi đang lắp: sơn lại một lớp mới, +6 khoá tối đa vĩnh viễn.', null, { lost(r, it, v, x) { if (worn(x)) r.gain({ lock: 6 }); } }),
      P('Lớp trong cùng bé mà ghê: tách hết ba lớp thì mọi món 1 cung đánh mạnh hơn 60%.', { init(c) { c.part.core = 1; } })],
    { tags: ['co'], phys: { height: 0 }, look: 'búp bê gỗ lồng nhau sơn hoa tím, tách đôi thấy con bên trong', sig: 'tach-vo' }),

  // ═════════════ MŨI
  T('mui-com-pa', 'thep', ['Mũi Com-pa', 'Mũi Com-pa Thép', 'Mũi Com-pa Kỹ Sư', 'Mũi Com-pa Vẽ Trời'], 0.4, { a: [15, 20, 27, 38], dc: [10, 13, 17, 24] },
    'Con quay cân bằng trên 85%: mọi đòn mạnh hơn {a}%, hao sức quay chậm hơn {dc}%. Lệch hơn thì chỉ được một nửa.',
    {
      init(c, v) { const k = balanced(c, 0.85) ? 1 : 0.5; c.part.even = k === 1; c.stat('atk', v.a * k / 100); c.stat('decay', -v.dc * k / 100); },
      tick(c) { if (!c.part.even || ++c.part.mem % 5) return; if (c.part.sh) c.shield(c.part.sh); if (c.part.cut) for (const l of pairs(c)) for (const p of l) c.trigger(p, 0.8); c.fx('ve-vong'); },
    },
    [P('Đang cân bằng: mỗi 5 giây vẽ xong một vòng tròn, nhận 14 Giáp.', { init(c) { c.part.sh = 14; } }),
      P('Mỗi cặp món đối diện cùng cỡ: chí mạng +9%.', { init(c) { c.stat('crit', 9 * pairs(c).length); } }),
      P('Vẽ xong mỗi vòng, mọi cặp món đối diện cùng cỡ đồng loạt ra đòn, mạnh 80%.', { init(c) { c.part.cut = 1; } })],
    { tipKind: 'sharp', look: 'com-pa thép hai chân, một kim một bút chì', sig: 've-vong' }),

  T('mui-patin', 'gio', ['Mũi Giày Patin', 'Mũi Patin Hai Hàng', 'Mũi Patin Phát Sáng', 'Mũi Patin Vượt Bão'], 0.6, { r: [15, 20, 26, 36], a: [16, 21, 28, 38], k: [90, 110, 135, 180] },
    'Mọi đòn mạnh hơn {a}%, bám vành và phóng nhanh hơn {r}%. Mỗi lần lướt vành: món vòng kế tiếp ra đòn, mạnh {k}%.',
    {
      init(c, v) { c.stat('rail', v.r / 100); c.stat('atk', v.a / 100); },
      rail(c, v) { const l = ring(c).sort((a, b) => a.at - b.at), p = c.part; if (!l.length) return; c.trigger(l[p.mem % l.length], v.k / 100); p.mem++; if (p.gain) c.stat('atk', 0.04); if (p.boss && p.mem % 3 === 0) volley(c, 1); c.fx('patin'); },
    },
    [P('Mỗi lần lướt vành: mọi đòn mạnh hơn 4% tới hết trận.', { init(c) { c.part.gain = 1; } }),
      P('Đi giao hàng: trận thắng đầu tiên mỗi ngày +2 vàng.', null, { won(r, it, v, x) { if (worn(x) && daily(r, it, 1)) r.gain({ gold: 2 }); } }),
      P('Mỗi 3 giây tự đạp một cú ra vành. Cứ ba lần lướt vành thì mọi món vòng cùng ra đòn.', {
        init(c) { c.part.boss = 1; },
        tick(c) { const t = c.me, r = Math.hypot(t.x, t.y) || 1; if ((c.part.t = (c.part.t || 0) + 1) % 3 || t.sky || t.dash > 0) return; t.railCd = 0; t.vx += t.x / r * 2.4 + t.y / r * 2.2; t.vy += t.y / r * 2.4 - t.x / r * 2.2; },
      })],
    { tipKind: 'gear', look: 'gầm giày patin bốn bánh màu, phanh cao su', sig: 'patin' }),

  T('mui-but-long', 'am', ['Mũi Bút Lông', 'Mũi Bút Lông Thầy Đồ', 'Mũi Bút Trạng Nguyên', 'Mũi Bút Thần'], 0.5, { n: [7, 6, 6, 5], s: [1.5, 1.8, 2.2, 3], k: [50, 60, 72, 92] },
    'Mỗi giây viết một nét. Đủ {n} nét thành chữ: hút {s}% sức quay và món vòng to nhất ra đòn, mạnh {k}%.',
    {
      tick(c, v) {
        const p = c.part, b = c.biggest(); if (++p.mem % v.n) return; c.drain(v.s);
        if (b) { c.trigger(b, v.k / 100); if (p.god) for (const a of new Set([c.me.sectors[(b.at + 5) % 6], c.me.sectors[(b.at + b.size) % 6]])) if (a && a !== b && a.slot === 'ring') c.trigger(a, v.k / 100); }
        if (p.wet) c.slow(0.28, 2); c.fx('viet-chu');
      },
    },
    [P('Mực văng dính chân: viết xong chữ thì địch chậm 28% trong 2 giây.', { init(c) { c.part.wet = 1; } }),
      P('Đang lắp: đầu ngày bán được một câu đối, +1 vàng, và món này bán thêm được 1 vàng.', null, { dayStart(r, it, v, x) { if (worn(x)) { r.gain({ gold: 1 }); it.val = Math.min(15, (it.val || 0) + 1); } } }),
      P('Chữ sống dậy: hai món kề bên món to nhất cũng ra đòn theo.', { init(c) { c.part.god = 1; } })],
    { tags: ['co'], tipKind: 'semi', look: 'ngòi bút lông đẫm mực tím, cán tre buộc dây đỏ', sig: 'viet-chu' }),

  T('mui-ten-lua', 'lua', ['Mũi Pháo Thăng Thiên', 'Mũi Tên Lửa Đồ Chơi', 'Mũi Tên Lửa Đẩy', 'Mũi Tàu Vũ Trụ'], 0.6, { cd: [5, 4.7, 4.3, 3.7], d: [12, 18, 27, 42], b: [2, 3, 5, 8] },
    'Mỗi {cd} giây phụt lửa lao thẳng vào địch: gây {d} sát thương và {b} Cháy.',
    { cd(c, v) { const k = c.part.hot && c.foe.burn > 12 ? 1.5 : 1; c.dash(1.2 * k); c.dmg(v.d * k, { delay: 0.2 }); c.burn(v.b); if (c.part.feed) c.hasteAll(1.2, 'no'); c.fx('phut-lua'); } },
    [P('Địch đang cháy trên 12 Cháy: lao mạnh và đau gấp rưỡi.', { init(c) { c.part.hot = 1; } }),
      P('Mỗi lần phụt lửa: món Nổ hồi chiêu nhanh 1,2 giây.', { init(c) { c.part.feed = 1; } }),
      P('Quay còn dưới 30% thì đốt sạch nhiên liệu: lao liền năm cú, mỗi cú gây 36 sát thương.', { low(c) { for (let i = 0; i < 5; i++) c.m.later(i * 0.45, () => { if (c.me.state !== 'spin') return; c.dash(1.6); c.dmg(36); c.fx('phut-lua'); }); } })],
    { tags: ['no'], tipKind: 'flat', look: 'loa phụt tên lửa, cánh đuôi đỏ, lửa xanh cam', sig: 'phut-lua' }),

  T('mui-khoan', 'dat', ['Mũi Khoan Tường Gạch', 'Mũi Khoan Cắt Đá', 'Mũi Khoan Giếng Dầu', 'Mũi Khoan Tâm Trái Đất'], 0.8, { d: [2.5, 4, 6, 9.5], u: [4, 5, 6, 8] },
    'Mỗi cú va hay ghì nhau là một nhát khoan: gây {d} sát thương. Nhát sau sâu hơn nhát trước {u}%.',
    {
      init(c, v) {
        c.part.drill = () => {
          const p = c.part; p.f = (p.f || 0) + 1; c.dmg(v.d * (1 + Math.min(40, p.f) * v.u / 100));
          if (p.pierce && p.f % 10 === 0) { c.foe.shield = 0; c.stun(0.5); }
          if (p.oil && p.f > 10 && p.f % 2 === 0) { const b = c.biggest(); if (b) c.trigger(b, 0.35); }
          fx(c, 'khoan', 0.7);
        };
      },
      clash(c) { c.part.drill(); }, grind(c) { c.part.drill(); },
    },
    [P('Cắm chặt xuống sàn: giảm 20% lực đẩy phải chịu.', { init(c) { c.stat('grip', 0.2); } }),
      P('Cứ 10 nhát thì thủng: xoá sạch Giáp của địch và làm Choáng nửa giây.', { init(c) { c.part.pierce = 1; } }),
      P('Khoan trúng mạch: từ nhát thứ 11, cứ hai nhát thì món vòng to nhất ra đòn, mạnh 35%.', { init(c) { c.part.oil = 1; } })],
    { tags: ['may'], tipKind: 'sharp', look: 'mũi khoan xoắn thép, đầu khoan mặt răng', sig: 'khoan' }),

  T('mui-hu-mam', 'doc', ['Mũi Hũ Mắm Nêm', 'Mũi Hũ Mắm Tôm', 'Mũi Chum Mắm Ba Năm', 'Mũi Chum Mắm Bay Nóc Nhà'], 0.4, { cd: [3, 2.8, 2.5, 2.1], p: [2, 3, 4.5, 7] },
    'Mỗi {cd} giây xì mùi một lần: {p} Độc và địch choáng váng, chậm 20% trong 1,5 giây. Ở xa thì chỉ dính một nửa.',
    { cd(c, v) { const k = Math.hypot(c.me.x - c.foe.x, c.me.y - c.foe.y) < 0.8 ? 1 : 0.5; c.poison((v.p + (c.part.more || 0)) * k); c.slow(0.2 * k, 1.5); c.fx('xi-mui'); } },
    [P('Địch rơi xuống sàn hoặc bị hất vào vành: thêm 5 Độc.', { foeLand(c) { c.poison(5); }, foeWall(c) { c.poison(5); } }),
      P('Mắm ủ càng lâu càng đắt: mỗi ngày món này bán thêm được 1 vàng, tối đa 15.', null, { dayStart(r, it) { it.val = Math.min(15, (it.val || 0) + 1); } }),
      P('Mùi luồn qua kẽ hở: mỗi cung đã mở mà bỏ trống, mỗi lần xì thêm 4 Độc.', { init(c) { c.part.more = 4 * free(c); } })],
    { tags: ['an'], src: 'drop', from: ['noi-com', 'sau-rieng', 'to-pho', 'cho-ben-thanh'], tipKind: 'semi', look: 'chum sành bịt lá chuối buộc dây, mùi xanh bốc quanh', sig: 'xi-mui' }),

  T('mui-chau-chau', 'set', ['Mũi Châu Chấu', 'Mũi Châu Chấu Voi', 'Mũi Châu Chấu Đá Xe', 'Mũi Châu Chấu Cưỡi Sấm'], 0.7, { cd: [7.5, 7, 6.4, 5.6], d: [22, 33, 50, 78], ch: [3, 4, 5, 7] },
    'Mỗi {cd} giây nhảy chồm lên rồi giáng xuống địch: gây {d} sát thương và nạp {ch} điện.',
    {
      cd(c, v) {
        const hop = (k, n) => {
          const t = c.me, f = c.foe; if (t.sky || f.sky || t.state !== 'spin' || f.state !== 'spin') return;
          c.skyDrop(() => { c.dmg(v.d * k * (c.part.brave && f.m > t.m ? 1.6 : 1)); c.charge(v.ch); c.push(0.8); if (c.part.bolt) { c.stun(0.4); c.dmg(t.charge * 1.5); } c.fx('chau-chau-da'); if (n > 0) c.m.later(0.25, () => hop(k * 2, n - 1)); });
        };
        hop(1, c.part.twice || 0);
      },
    },
    [P('Chân tích sẵn điện: đáp xuống làm Choáng 0,4 giây và gây thêm sát thương bằng 1,5 lần nạp điện đang giữ.', { init(c) { c.part.bolt = 1; } }),
      P('Châu chấu đá xe: địch nặng hơn bạn thì cú giáng đau hơn 60%.', { init(c) { c.part.brave = 1; } }),
      P('Nhảy một được hai: vừa đáp xuống là nhảy tiếp, cú sau đau gấp đôi.', { init(c) { c.part.twice = 1; } })],
    { tags: ['thu'], tier: 1, tipKind: 'ball', look: 'châu chấu xanh gập đôi chân sau to, cánh có vệt điện', sig: 'chau-chau-da' }),

  T('mui-dem-tu', 'set', ['Mũi Đệm Từ', 'Mũi Đệm Từ Siêu Dẫn', 'Mũi Tàu Đệm Từ', 'Mũi Phi Thuyền Đệm Từ'], 0.4, { dc: [0.9, 1.1, 1.4, 2], e: [0.3, 0.4, 0.5, 0.7] },
    'Lơ lửng trên mặt sân, mỗi giây tự nạp 1 điện. Mỗi điểm điện đang giữ: hao sức quay chậm hơn {dc}% và né {e}% đòn.',
    { tick(c, v) { c.charge(1); const n = Math.min(40, c.me.charge); dyn(c, 'decay', -n * v.dc / 100); dyn(c, 'evade', n * v.e / 100); }, launch(c) { c.fx('dem-tu'); }, evaded(c) { fx(c, 'dem-tu'); } },
    [P('Né được một đòn: nạp 3 điện.', { evaded(c) { c.charge(3); } }),
      P('Vào trận đã có 10 điện, chứa thêm được 10.', { init(c) { c.me.chargeMax += 10; }, launch(c) { c.charge(10); } }),
      P('Điện đầy thì phóng: xả hết, lao tới gây 5 sát thương mỗi điểm điện và mọi món hồi chiêu xong.', { tick(c) { const n = c.me.charge; if (n < c.me.chargeMax) return; c.charge(-n); c.dash(1.6); c.dmg(n * 5, { delay: 0.2 }); c.refresh(9); c.fx('phong-dien'); } })],
    { tags: ['may'], tier: 1, tipKind: 'ice', look: 'vành nam châm siêu dẫn lơ lửng, khe sáng xanh, khói lạnh', sig: 'dem-tu' }),

  // ═════════════ BỆ PHÓNG
  L('than-cong', 'thep', ['Súng Thần Công', 'Thần Công Bọc Đồng', 'Cửu Vị Thần Công', 'Cửu Vị Thần Công Khai Hoả'], 0, { d: [8, 12, 18, 28] },
    'Khai hoả lúc ra sân: mỗi món vòng nạp một viên đạn, món càng to đạn càng nặng, gây {d} sát thương cho mỗi cung món đó chiếm.',
    {
      launch(c, v) {
        c.part.shoot = (k, t0) => { let i = 0; for (const p of ring(c)) c.shot('cannon', () => { c.dmg((v.d * p.size + (c.part.grow || 0)) * k * (c.part.boom && p.tags.includes('no') ? 2 : 1)); if (p.size > 1) c.push(0.3 * p.size); }, t0 + i++ * 0.16); c.fx('khai-hoa'); };
        c.part.shoot(1, 0.7);
      },
    },
    [P('Viên đạn do món Nổ nạp thì đau gấp đôi.', { init(c) { c.part.boom = 1; } }),
      P('Mỗi trận thắng khi đang lắp: mỗi viên đạn đau thêm 2 vĩnh viễn, tối đa 24.', null, { won(r, it, v, x) { if (worn(x)) it.grow = Math.min(24, (it.grow || 0) + 2); } }),
      P('Pháo thủ nạp lại đạn: cứ 5 giây bắn thêm một loạt, mạnh 60%.', { tick(c) { if ((c.part.t = (c.part.t || 0) + 1) % 5 === 0) c.part.shoot(0.6, 0); } })],
    { tags: ['no', 'co'], src: 'legend', tier: 2, look: 'súng thần công đồng nòng loe chạm rồng, bệ gỗ, nhiều nòng xoè quạt', sig: 'khai-hoa' }),

  L('be-ten-lua', 'lua', ['Bệ Tên Lửa Giấy', 'Bệ Tên Lửa Vác Vai', 'Bệ Tên Lửa Sáu Nòng', 'Bệ Tên Lửa Rời Trái Đất'], 0, { d: [12, 18, 28, 44], b: [2, 3, 4, 6] },
    'Phóng lên trời rồi rơi dần xuống đầu địch: ba quả tên lửa, mỗi quả gây {d} sát thương và {b} Cháy. Mỗi món Nổ khác thêm một quả.',
    {
      launch(c, v) {
        const p = c.part, n = 2 + c.count('no');
        for (let i = 0; i < n; i++) c.shot('missile', () => {
          c.dmg(v.d * (p.sky && c.foe.z > 0.05 ? 1.7 : 1)); c.burn(v.b); if (p.load) for (const q of c.me.parts) if (q.ammo != null) q.ammo = Math.min(8, q.ammo + 1);
          if (p.big && i === n - 1) { c.dmg(150); c.push(2); c.fx('phong-ten-lua'); }
        }, 0.7 + i * 1.5);
        c.fx('phong-ten-lua');
      },
    },
    [P('Trúng lúc địch đang bay thì đau hơn 70%.', { init(c) { c.part.sky = 1; } }),
      P('Mỗi quả rơi trúng: nạp lại 1 viên cho mọi món có đạn.', { init(c) { c.part.load = 1; } }),
      P('Quả cuối cùng là quả to nhất: nổ thêm 150 và hất văng địch.', { init(c) { c.part.big = 1; } })],
    { tags: ['no'], look: 'giàn phóng tên lửa đỏ trắng dựng đứng, khói phụt', sig: 'phong-ten-lua' }),

  L('micro', 'set', ['Micro Karaoke', 'Micro Không Dây', 'Micro Vàng', 'Micro Vàng Hát Sập Nhà'], 0, { n: [3, 4, 5, 6], d: [6, 9, 13, 20], e: [4, 5, 6, 8] },
    'Vừa ra sân vừa hát: {n} câu đầu trận, mỗi giây một câu, gây {d} sát thương và +{e} Nộ. Mỗi câu giúp một món Nhạc hồi chiêu xong.',
    {
      launch(c) { c.fx('cat-giong'); },
      tick(c, v) {
        const p = c.part, n = ++p.mem, late = n > v.n + (p.more ? c.count('nhac') - 1 : 0); if (late && !p.all) return;
        c.dmg(v.d * (late ? 0.5 : 1)); c.energy(late ? 1 : v.e); if (p.all) c.push(0.35);
        const l = c.me.parts.filter((q) => q !== p && q.tags.includes('nhac') && q.cd); if (l.length) { const q = l[n % l.length]; q.cdT = q.cd; }
        fx(c, 'cat-giong', 0.9);
      },
    },
    [P('Mỗi món Nhạc khác trên con quay: hát thêm một câu.', { init(c) { c.part.more = 1; } }),
      P('Đang lắp: đầu ngày hàng xóm góp 2 vàng nhờ bạn hát nhỏ lại.', null, { dayStart(r, it, v, x) { if (worn(x)) r.gain({ gold: 2 }); } }),
      P('Hát tới tàn trận: hết các câu đầu thì mỗi giây vẫn một câu nhỏ, đau bằng nửa. Câu nào cũng đẩy lùi địch.', { init(c) { c.part.all = 1; } })],
    { tags: ['nhac', 'may'], look: 'chiếc micro khổng lồ đầu lưới bạc, thân ánh kim, ngôi sao và nốt nhạc', sig: 'cat-giong' }),

  L('khinh-khi-cau', 'gio', ['Khinh Khí Cầu', 'Khinh Khí Cầu Sọc Màu', 'Khinh Khí Cầu Lễ Hội', 'Khinh Khí Cầu Trên Mây'], 0, { s: [4, 5, 6, 8], e: [28, 33, 38, 48] },
    'Thả con quay từ khinh khí cầu, lửng lơ khó trúng. Trong {s} giây đầu né {e}% đòn, cộng 4% cho mỗi cung đã mở mà bỏ trống.',
    {
      launch(c, v) { const e = (v.e + 4 * free(c)) / 100; c.stat('evade', e); c.part.up = v.s; c.part.e = e; c.fx('cau-bay'); },
      tick(c) { const p = c.part; if (p.up > 0 && --p.up === 0) { c.stat('evade', -p.e); if (p.dive) { c.dmg(28); c.lift(1.1); c.fx('cau-bay'); } } },
    },
    [P('Hết hơi thì ụp xuống: gây 28 sát thương và hất địch lên.', { init(c) { c.part.dive = 1; } }),
      P('Mỗi lần né: +4 Nộ và mọi đòn mạnh hơn 4%.', { evaded(c) { c.energy(4); c.stat('atk', 0.04); fx(c, 'cau-bay', 1.5); } }),
      P('Quay còn dưới 30%: đốt lò bay lên lần nữa, hồi 22% sức quay và né lại từ đầu.', { low(c, v) { c.spin(22); if (!(c.part.up > 0)) c.stat('evade', c.part.e); c.part.up = v.s; c.fx('cau-bay'); } })],
    { look: 'quả khinh khí cầu sọc xanh ngọc, giỏ mây, lửa đốt', sig: 'cau-bay' }),

  L('ong-xi-dong', 'doc', ['Ống Xì Đồng', 'Ống Xì Đồng Tẩm Độc', 'Ống Thổi Thợ Săn', 'Ống Thổi Rừng Thiêng'], 0, { p: [6, 9, 14, 22], s: [3, 3.5, 4, 5] },
    'Ra sân là thổi ngay một phi tiêu vào món vòng to nhất của địch: {p} Độc, và món đó tê liệt {s} giây.',
    {
      init(c) {
        c.part.numb = (s, big) => {
          const l = c.foe.parts.filter((q) => q.slot === 'ring' && !q.dead); if (!l.length) return;
          const q = big ? l.reduce((a, b) => (b.size > a.size ? b : a)) : l[Math.floor(c.m.R() * l.length)]; q.dead = 1; c.m.later(s, () => { q.dead = 0; });
        };
      },
      launch(c, v) { c.shot('dart', () => { c.poison(v.p); c.part.numb(v.s, 1); }, 0.7); c.fx('thoi-tieu'); },
    },
    [P('Cứ 5 giây thổi thêm một phi tiêu nhỏ: 5 Độc.', { tick(c) { if ((c.part.t = (c.part.t || 0) + 1) % 5 === 0) { c.shot('dart', () => c.poison(5)); fx(c, 'thoi-tieu'); } } }),
      P('Địch đang trúng Độc: mọi đòn của bạn mạnh hơn 15%.', { tick(c) { dyn(c, 'atk', c.foe.poison > 0 ? 0.15 : 0); } }),
      P('Cứ 6 giây làm tê liệt thêm một món vòng bất kỳ của địch trong 2,5 giây.', { tick(c) { if ((c.part.t6 = (c.part.t6 || 0) + 1) % 6 === 0) { c.shot('dart', () => c.part.numb(2.5)); fx(c, 'thoi-tieu'); } } })],
    { look: 'ống trúc dài buộc lông chim, phi tiêu độc xanh', sig: 'thoi-tieu' }),

  L('mu-ao-thuat', 'am', ['Mũ Ảo Thuật', 'Mũ Ảo Thuật Có Thỏ', 'Mũ Đại Ảo Thuật', 'Mũ Nuốt Cả Rạp'], 0, { s: [1, 1.2, 1.4, 1.8], d: [10, 15, 23, 36], k: [130, 145, 165, 200] },
    'Vào trận biến mất {s} giây, hiện ra sau lưng địch gây {d} sát thương. Món vòng ở cung đầu tiên ra đòn theo, mạnh {k}%.',
    {
      init(c) {
        c.part.trick = (s, d, k) => {
          c.ghost(s); c.fx('uc-ba-la');
          c.m.later(s, () => {
            const f = c.foe, t = c.me; if (f.state !== 'spin' || t.state !== 'spin') return;
            if (!t.sky && !f.sky) { const h = Math.hypot(f.x, f.y) || 1; t.x = -f.x / h * 0.3; t.y = -f.y / h * 0.3; c.dash(1.1); }
            c.dmg(d); for (const i of c.part.two ? [0, 3] : [0]) { const p = t.sectors[i]; if (p?.slot === 'ring') c.trigger(p, k); } c.fx('uc-ba-la');
          });
        };
      },
      launch(c, v) { c.part.trick(v.s, v.d, v.k / 100); },
    },
    [P('Món vòng ở cung đầu tiên đánh mạnh hơn 25% cả trận.', { init(c) { const p = c.me.sectors[0]; if (p?.slot === 'ring') p.amp *= 1.25; } }),
      P('Bán một món bậc Đồng: 50% nó lại chui ra từ trong mũ. Mỗi ngày một lần.', null, { anySold(r, it, v, x) { if (x.it && x.it.tier === 0 && r.rnd() < 0.5 && daily(r, it, 1)) r.spawn(x.it.id, 0, it); } }),
      P('Cứ 7 giây diễn lại trò cũ. Lần nào món ở cung thứ tư cũng ra đòn cùng.', { init(c) { c.part.two = 1; }, tick(c, v) { if ((c.part.t = (c.part.t || 0) + 1) % 7 === 0 && !c.me.sky) c.part.trick(0.8, v.d, v.k / 100); } })],
    { src: 'drop', from: ['pha-le', 'dia-cau', 'vit-vang', 'rubik', 'tac-ke', 'bua-dinh', 'den-keo-quan', 'ma-troi'], tier: 1, look: 'mũ chóp cao đen băng tím, đũa thần, thỏ thò tai', sig: 'uc-ba-la' }),

  L('may-ban-da', 'dat', ['Máy Bắn Đá', 'Máy Bắn Đá Bánh Gỗ', 'Máy Bắn Đá Công Thành', 'Máy Bắn Đá Dời Núi'], 0, { sh: [6, 9, 14, 22] },
    'Quăng con quay ra sân cùng một đống đá che thân: nhận {sh} Giáp cho mỗi cung đang có món.',
    { launch(c, v) { c.shield(v.sh * ring(c).reduce((n, p) => n + p.size, 0)); c.fx('nem-da'); } },
    [P('Kèm một tảng đá: gây 20 sát thương và làm địch chậm 30% trong 3 giây đầu.', { launch(c) { c.dmg(20, { delay: 0.6 }); c.slow(0.3, 3); } }),
      P('Mỗi món 3 cung: nặng thêm 12% và mọi đòn mạnh hơn 12%.', { init(c) { const n = ring(c).filter((p) => p.size === 3).length; c.stat('mass', 0.12 * n); c.stat('atk', 0.12 * n); } }),
      P('Mỗi 5 giây ném thêm một tảng đá: gây sát thương bằng 35% Giáp đang có và đẩy lùi địch.', { tick(c) { if ((c.part.t = (c.part.t || 0) + 1) % 5) return; c.dmg(c.me.shield * 0.35); c.push(1.1); c.fx('nem-da'); } })],
    { tags: ['may'], look: 'khung gỗ bánh xe, cần bắn dài, gầu đựng tảng đá, dây thừng', sig: 'nem-da' }),

  L('can-cau', 'thep', ['Cần Cẩu', 'Cần Cẩu Bánh Xích', 'Cần Cẩu Tháp', 'Cần Cẩu Dời Nhà'], 0, { d: [18, 27, 42, 66], p: [20, 25, 30, 40] },
    'Vào trận cẩu địch lên rồi thả rơi: gây {d} sát thương khi chạm sàn. Đang lắp: đầu ngày có {p}% cẩu về được một món 1 cung bậc Đồng.',
    {
      init(c, v) {
        c.part.grab = () => {
          c.fx('cau-hang'); if (c.foe.sky || c.foe.noLift) { c.dmg(v.d * 0.6); return; }
          c.onFoeLand(v.d); c.lift(1.35); if (c.part.big) c.m.later(0.7, () => { const b = c.biggest(); if (b) c.trigger(b, 1); });
        };
      },
      launch(c) { c.m.later(0.9, c.part.grab); },
    },
    [P('Giây thứ 7 cẩu thêm một lần nữa.', { tick(c) { c.part.t = (c.part.t || 0) + 1; if (c.part.t === 7 && !c.part.big) c.part.grab(); } }),
      P('Thắng trận khi đang lắp: 25% cẩu về một lá bùa dán lên món vòng chưa có bùa.', null, { won(r, it, v, x) { if (!worn(x) || r.rnd() > 0.25) return; const l = r.s.ring.filter((y) => !y.charm); if (l.length) r.addCharm(l[r.int(l.length)]); } }),
      P('Tăng ca: cứ 7 giây lại cẩu một lần, thả xuống là món vòng to nhất đập theo.', { init(c) { c.part.big = 1; }, tick(c) { if (c.part.t % 7 === 0) c.part.grab(); } })],
    { tags: ['may'], run: { dayStart(r, it, v, x) { if (!worn(x) || r.rnd() * 100 >= v.p || !daily(r, it, 1)) return; const g = r.rollPart((p) => p.slot === 'ring' && p.size === 1 && !p.tier); r.spawn(g.id, 0, it); } }, look: 'cần cẩu vàng khung giàn thép, cáp và móc treo con quay', sig: 'cau-hang' }),
];

// Tiếng của hiệu ứng riêng trong gói
const sfx = {
  'le-vat': ['heal', 0.5, 1.2], 'quay-so': ['count_tick', 0.7, 1.4], 'doc-dac': ['ui_levelup', 0.8, 1.1], 'vanh-gio': ['el_wind', 0.5, 1.5], 'xoc-chao': ['el_fire', 0.45, 1.5], 'chao-bung': ['el_fire', 0.85, 0.75],
  'bap-benh-nay': ['f_gong', 0.55, 1.5], 'ngua-phi': ['f_boing', 0.55, 1.3], 'duoi-quat': ['f_whip', 0.55, 1.35], 'nuot-don': ['f_chomp', 0.66, 0.8], 'ho-den-sup': ['ko_boom', 0.75, 0.7], 'ra-chieu': ['go_hit', 0.7, 1],
  'nan-tre': ['f_wood', 0.55, 1.35], 'bat-day': ['f_whip', 0.88, 0.9], 'cam-dien': ['el_thunder', 0.4, 1.6], 'tua-sua': ['f_whip', 0.55, 1.2], 'bom-tich': ['count_tick', 0.7, 0.9], 'bom-no': ['burst', 0.9, 0.7], 'rong-thuc': ['beast_dragon', 0.75, 1.2], 'tach-vo': ['shield_up', 0.6, 1.5],
  've-vong': ['f_gong', 0.55, 1.2], patin: ['f_motor', 0.55, 1.35], 'viet-chu': ['f_paper', 0.55, 1.25], 'phut-lua': ['launch_rip', 0.6, 0.8], khoan: ['grind', 0.5, 0.8], 'xi-mui': ['f_wood', 0.55, 0.75], 'chau-chau-da': ['landing', 0.8, 0.8], 'dem-tu': ['ult_charge', 0.35, 1.5], 'phong-dien': ['el_thunder', 0.8, 0.9],
  'khai-hoa': ['ko_boom', 0.8, 1], 'phong-ten-lua': ['ko_boom', 0.55, 1.2], 'cat-giong': ['go_hit', 0.5, 0.8], 'cau-bay': ['el_wind', 0.6, 1.1], 'thoi-tieu': ['launch_rip', 0.4, 1.8], 'uc-ba-la': ['ult_cutin', 0.45, 1.5], 'nem-da': ['el_earth', 0.8, 0.8], 'cau-hang': ['f_coins', 0.66, 0.95],
};
export default { parts, sfx };
