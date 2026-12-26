// Vết chạy của con quay. Hai thứ, đều có thật:
//   vết xước: mũi thép cào lên mặt đồng, mảnh như sợi tóc, nóng trắng ở mũi rồi nguội về màu phe, nằm sát mặt sàn;
//   gió xé: vài nét rất mảnh rứt ra từ MÉP NGOÀI của vành, đúng độ cao vành, theo tiếp tuyến chiều quay rồi bị bỏ lại sau lưng, đứt quãng như cọ khô.
// To nhất ở con quay, vót về không cả bề rộng lẫn độ đậm. Đi bộ thì không có gì, càng nhanh càng rõ. Trúng đòn thì đứt gọn: khúc cũ nằm lại mà tắt, khúc mới bắt đầu.
// Cả hai con quay chung một lượt vẽ, dùng cho cả bậc nhẹ. Bản cũ là dải `ribbon` kiểu 1 và 3 trong fx.js (kiểu 1 nay chỉ còn slash() dùng).
import { THREE } from './kit.js';
import { TOP } from './fx.js';
const { exp, min, max, abs, hypot, atan2, PI } = Math, clamp = (x, a, b) => (x < a ? a : x > b ? b : x), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
// Năm nét gió không đều nhau: [góc rứt khỏi vành so với hướng chạy, đời (giây), nửa bề rộng]. Đều tăm tắp thì thành khuông nhạc.
const AIR = [[0.36, 0.3, 0.023], [0.62, 0.16, 0.013], [0.7, 0.25, 0.029], [1.02, 0.13, 0.012], [1.2, 0.2, 0.017]];
const NH = 64, NP = 12, AGE = 0.36 / (NP - 1), SEG = 20, WIND = AIR.length, LINES = 1 + WIND, SLOTS = 2, STEP = 1 / 90, F = (x) => x.toFixed(4);
// Lưới đứng yên, máy vẽ tự uốn: mỗi khung chỉ gửi mười hai điểm đường đi cho mỗi khúc (cách nhau AGE giây), không đẩy đỉnh nào từ CPU.
const VS = `attribute vec4 aI; uniform float uPx; uniform vec4 uP[${2 * SLOTS * NP}], uS[${2 * SLOTS}], uQ[${2 * SLOTS}], uL[${2 * SLOTS}]; uniform vec3 uC[2]; varying vec3 vC; varying vec4 vS; varying float vA;
  vec4 pt(int s,float a){ float f=clamp(a/${F(AGE)},0.,${F(NP - 1.001)}); int i=int(f), o=s*${NP}; f-=float(i); vec4 a0=uP[o+max(i-1,0)],b=uP[o+i],c=uP[o+i+1],d=uP[o+min(i+2,${NP - 1})]; return .5*(2.*b+(c-a0)*f+(2.*a0-5.*b+4.*c-d)*f*f+(3.*b-a0-3.*c+d)*f*f*f); }
  vec3 at(int s,int l,float a,vec2 th,out float k){ vec4 p=pt(s,a), q=uQ[s], L=uL[s]; k=p.w; vec3 v=p.xyz; v.xz+=L.zw*exp(-a*20.); if(l==0) return v; float d=q.y*.55*(1.-exp(-a*9.)); v.x+=th.x*q.y-th.y*q.w*d+L.x*exp(-a*5.); v.z+=th.y*q.y+th.x*q.w*d+L.y*exp(-a*5.); v.y+=q.z+a*.25; return v; }
  void main(){ int s=int(aI.x), l=int(aI.y); vec4 S=uS[s]; float u=aI.z, H=S.z, k; vec3 A=vec3(0.); ${AIR.map((a, i) => `${i ? 'else ' : ''}if(l==${i + 1}) A=vec3(${a.map(F)});`).join(' ')}
    float life=l==0?.36/sqrt(H):A.y/pow(H,.6), len=min(life,S.y), show=l==0?1.:clamp(S.w*${F(WIND * 1.15)}-float(l-1)*.9,0.,1.), w=(l==0?min(.11,.092*H):A.z)*${F(TOP)}*show*S.x;
    if(w<=0.||len<.02){ gl_Position=vec4(2.,2.,2.,1.); return; }
    float a=u*len, e=len/${F(SEG)}, x, lu=min(1.,max(u,a/life)), h=uQ[s].x+uQ[s].w*${F(PI)}*A.x; vec2 th=vec2(cos(h),sin(h)); vec3 p=at(s,l,a,th,k), t=at(s,l,max(0.,a-e),th,x)-at(s,l,min(len,a+e),th,x); k=max(k,0.);
    w*=l==0?min(1.,k*1.3)*pow(1.-lu,1.15)*min(1.,.45+u*9.):k*pow(1.-lu,.9)*min(1.,.2+u*12.); if(l==0) p.y+=.02;
    vec3 v=(viewMatrix*vec4(p,1.)).xyz, tv=mat3(viewMatrix)*t, sd=l==0?cross(mat3(viewMatrix)*vec3(0.,1.,0.),tv):cross(normalize(v),tv); float n=length(sd); sd=n>1e-4?sd/n:vec3(0.);
    float mn=.55*-v.z/uPx, ww=max(w,mn); vA=min(1.,w/mn); v+=sd*aI.w*ww; vS=vec4(aI.w,lu,l==0?0.:1.,(uL[s].y*0.+uS[s].w*0.+uT[s<${SLOTS}?0:1]-a)*.9+float(l)*.37); vC=uC[s<${SLOTS}?0:1]; gl_Position=projectionMatrix*vec4(v,1.); }`.replace('uniform vec3 uC[2];', 'uniform vec3 uC[2]; uniform float uT[2];').replace('uL[s].y*0.+uS[s].w*0.+', ''); // mảnh hơn một điểm ảnh thì giữ một điểm và nhạt đi, khỏi nhấp nháy
const FS = `uniform float uHot; varying vec3 vC; varying vec4 vS; varying float vA; void main(){ float y=abs(vS.x), u=clamp(vS.y,0.,1.), k=1.-u /* nội suy vượt 1 thì pow ra NaN, vầng sáng thổi thành chấm trắng */, a=(1.-smoothstep(.35,1.,y))*pow(k,1.4)*vA; vec3 c;
    if(vS.z<.5){ float h=1.-smoothstep(.0,.13,u); a=(1.-smoothstep(mix(.35,.0,h),1.,y))*pow(k,1.4)*vA*smoothstep(-.01,.07,u); c=mix(vC,vec3(1.,.74,.36),h*h)*(1.+.5*h); } /* đầu là một chấm nóng mềm rồi thon lại, không có mép cứng */
    else { float s=vS.w, br=.5+.5*sin(s*61.)*sin(s*23.+1.7); a*=smoothstep(u*.62+.06,u*.62+.28,br)*.85; c=mix(vC,vec3(1.),.7*(1.-smoothstep(.04,.3,u))); }
    gl_FragColor=vec4(c*a*uHot,a*.85);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`;

export class Wake {
  constructor(fx, floorY, hot = 1) {
    this.floorY = floorY; const g = new THREE.BufferGeometry(), I = [], ix = [], V4 = (n) => new Float32Array(n * 4); this.put = (a, o, x, y, z, w) => { a[o * 4] = x; a[o * 4 + 1] = y; a[o * 4 + 2] = z; a[o * 4 + 3] = w; };
    for (let q = 0, v = 0; q < 2 * SLOTS; q++) for (let l = 0; l < LINES; l++) for (let i = 0; i <= SEG; i++, v += 2) { I.push(q, l, i / SEG, -1, q, l, i / SEG, 1); if (i < SEG) ix.push(v, v + 1, v + 2, v + 1, v + 3, v + 2); }
    g.setAttribute('aI', new THREE.Float32BufferAttribute(I, 4)); g.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(I.length / 4 * 3), 3)); g.setIndex(ix); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6);
    const u = this.u = { uPx: fx.u.uPx, uHot: { value: hot }, uP: { value: V4(2 * SLOTS * NP) }, uS: { value: V4(2 * SLOTS) }, uQ: { value: V4(2 * SLOTS) }, uL: { value: V4(2 * SLOTS) }, uC: { value: [new THREE.Color(), new THREE.Color()] }, uT: { value: [0, 0] } };
    this.mesh = new THREE.Mesh(g, new THREE.ShaderMaterial({ uniforms: u, vertexShader: VS, fragmentShader: FS, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })); this.mesh.frustumCulled = false; this.mesh.renderOrder = 8; this.mesh.visible = false; this.mesh.name = 'wake';
    this.side = [0, 1].map(() => ({ slot: 0, cut: true, t: 0, skid: 0, sl: Array.from({ length: SLOTS }, () => ({ n: 0, h: 0, X: new Float32Array(NH), Y: new Float32Array(NH), Z: new Float32Array(NH), S: new Float32Array(NH), T: new Float32Array(NH), end: -9, live: false, k: 0, fx: 0, fz: 0, ox: 0, oz: 0 })) }));
  }
  /** Đứt gọn: khúc đang chạy ở lại mà tắt nhanh. */
  cut(i) { const q = this.side[i]; if (!q.sl[q.slot].live) return; q.sl[q.slot].live = false; q.sl[q.slot].end = q.t; q.slot = (q.slot + 1) % SLOTS; q.sl[q.slot].n = 0; }
  clear() { for (const q of this.side) for (const s of q.sl) { s.n = 0; s.live = false; s.k = 0; s.end = -9; } this.mesh.visible = false; }
  /** Mỗi khung một lần cho một con. tip: chỗ mũi chạm sàn; pos: tâm; R: bán kính vành; y: độ cao vành so với tâm; sp: tốc độ (bán kính sân mỗi giây); mass: 1 là vừa. Trả độ gắt của cú cua 0..1. */
  run(i, { tip, pos, R, y, dir, sp, mass, on, dt, color }) {
    const q = this.side[i]; q.t += dt; q.ran = true; q.R = R; q.dir = dir; q.c = color; q.py = pos.y - tip.y + y; q.mass = mass; q.lx = (pos.x - tip.x); q.lz = (pos.z - tip.z); const s = q.sl[q.slot], want = on ? smooth(1.1, 3.2, sp) : 0; if (dt <= 0) return 0;
    if (!s.live) { if (want < 0.03) return 0; s.live = true; s.n = 0; s.fx = tip.x; s.fz = tip.z; s.k = 0; }
    s.k += (want - s.k) * (1 - exp(-dt * (want > s.k ? 14 : 7))); const f = 1 - exp(-dt / 0.045), ax = s.fx, az = s.fz; s.fx += (tip.x - s.fx) * f; s.fz += (tip.z - s.fz) * f; s.ox = tip.x - s.fx; s.oz = tip.z - s.fz; // đường đi lọc bỏ cái rung của mũi; phần lệch trả dần về đầu vệt
    const fy = this.floorY(s.fx, s.fz), put = (j) => { s.X[j] = s.fx; s.Z[j] = s.fz; s.Y[j] = fy; s.S[j] = s.k; s.T[j] = q.t; };
    if (!s.n) { s.h = 0; s.n = 1; put(0); s.last = q.t; } else if (q.t - s.last >= STEP) { s.h = (s.h + 1) % NH; s.n = min(NH, s.n + 1); put(s.h); s.last = q.t; } else put(s.h);
    if (s.k < 0.02 && want === 0) { this.cut(i); return 0; }
    const vx = (s.fx - ax) / dt, vz = (s.fz - az) / dt, l = hypot(vx, vz), a = atan2(vz, vx); let turn = 0; if (l > 1) { let d = a - (q.a ?? a); if (d > PI) d -= 2 * PI; if (d < -PI) d += 2 * PI; turn = abs(d) / dt * l; q.a = a; } q.skid += (turn - q.skid) * min(1, dt * 10); return smooth(45, 110, q.skid) * s.k;
  }
  /** Điểm trên đường đi cách đây `a` giây, tính từ đầu khúc. */
  _at(s, a, o) { const t = s.T[s.h] - a; let j = o.j, m = o.m; /* tuổi chỉ tăng dần dọc một nét nên dò tiếp từ chỗ cũ */ while (m < s.n - 1 && s.T[(j - 1 + NH) % NH] > t) { j = (j - 1 + NH) % NH; m++; } o.j = j; o.m = m; if (m >= s.n - 1) { o.x = s.X[j]; o.y = s.Y[j]; o.z = s.Z[j]; o.k = s.S[j]; o.over = true; return; } const b = (j - 1 + NH) % NH, u = clamp((s.T[j] - t) / max(1e-5, s.T[j] - s.T[b]), 0, 1); o.x = s.X[j] + (s.X[b] - s.X[j]) * u; o.y = s.Y[j] + (s.Y[b] - s.Y[j]) * u; o.z = s.Z[j] + (s.Z[b] - s.Z[j]) * u; o.k = s.S[j] + (s.S[b] - s.S[j]) * u; o.over = false; }
  draw(dt) {
    for (let i = 0; i < 2; i++) { const q = this.side[i]; if (q.ran) q.ran = false; else { q.t += dt; this.cut(i); } } // con đã văng hay đã thắng thì vệt tự tắt
    const u = this.u, put = this.put, O = (this.o ||= { x: 0, y: 0, z: 0, k: 0, over: false, j: 0, m: 0 }); let any = false, n = 0;
    for (let i = 0; i < 2; i++) { const q = this.side[i]; if (q.c) u.uC.value[i].copy(q.c); u.uT.value[i] = q.t; for (const s of q.sl) { const o = n++, fade = s.live ? 1 : max(0, 1 - (q.t - s.end) / 0.14), on = s.n > 2 && fade > 0, S = u.uS.value; if (!on) { S[o * 4] = 0; continue; } any = true;
      const b = (s.h - min(5, s.n - 1) + NH) % NH; put(S, o, fade, s.T[s.h] - s.T[(s.h - s.n + 1 + NH) % NH], clamp(q.mass || 1, 0.75, 1.6), s.k); put(u.uQ.value, o, atan2(s.Z[s.h] - s.Z[b], s.X[s.h] - s.X[b]), q.R, q.py, q.dir); put(u.uL.value, o, q.lx, q.lz, s.live ? s.ox : 0, s.live ? s.oz : 0);
      O.j = s.h; O.m = 0; for (let j = 0; j < NP; j++) { this._at(s, j * AGE, O); put(u.uP.value, o * NP + j, O.x, O.y, O.z, O.k); } } }
    this.mesh.visible = any;
  }
  dispose() { this.mesh.geometry.dispose(); this.mesh.material.dispose(); this.mesh.removeFromParent(); }
}
