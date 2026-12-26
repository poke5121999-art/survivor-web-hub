// Bậc hình "nhẹ" cho điện thoại yếu (đo trên Helio P35 / PowerVR GE8320): một con quay còn đúng một lượt vẽ, ánh sáng nướng sẵn vào một tấm ảnh nhỏ.
//   weak(gl)               máy này có phải dùng bậc nhẹ không (đo thật một lần rồi nhớ trong localStorage 'conquay.gpu')
//   liteGeo(id, tier)      hình khối của một part đã gộp đỉnh trùng và bỏ chi tiết nhỏ hơn một điểm ảnh; nhớ lại để ảnh nhỏ, xưởng, trận dùng chung
//   buildTopLite(spec, o)  cùng khuôn với buildTop (top3d.js);  liteModel(m) đổi một con quay dị đã dựng sang bậc nhẹ
// Mỗi đỉnh: vị trí float x3, pháp tuyến int8 x4, aC uint8 x4 = (căn bậc hai của màu / 4, số vật liệu + 8 nếu thuộc phần vòng tan khi quay tít).
import * as THREE from '../../vendor/three.module.min.js';
import { LOD } from './lod.js';

const V3 = THREE.Vector3, KEY = new V3(-0.52, 0.78, 0.34).normalize(), RIM = new V3(0.45, 0.42, -0.79).normalize();
const MAT = { metal: 0, gloss: 1, matte: 2, glow: 3, glass: 4 };

// ───── chọn bậc: vẽ thử một mảng nặng cỡ vật liệu PBR rồi bấm giờ
let WEAK = null;
export const weak = (gl) => { const w = isWeak(gl); LOD.fine = !w; return w; };
function isWeak(gl) {
  if (WEAK !== null) return WEAK;
  const touch = matchMedia('(pointer: coarse)').matches; try { const f = new URLSearchParams(location.search).get('gpu'), s = f || (touch && localStorage.getItem('conquay.gpu')); if (s === 'lite' || s === 'full') return (WEAK = s === 'lite'); } catch { /* không có kho */ }
  if (!touch) return (WEAK = false);
  let ms = 0; try { ms = probe(gl); } catch (e) { console.warn('đo máy', e.message); }
  WEAK = ms > 2.5; try { localStorage.setItem('conquay.gpu', WEAK ? 'lite' : 'full'); localStorage.setItem('conquay.gpuMs', ms.toFixed(1)); } catch { /* kệ */ }
  return WEAK;
}
/** Trận chạy bậc thường mà vẫn đuối thì lần sau dùng bậc nhẹ. Chỉ trên máy chạm: PC đang bận việc khác không phải máy yếu. */
export const markWeak = () => { if (matchMedia('(pointer: coarse)').matches) try { localStorage.setItem('conquay.gpu', 'lite'); } catch { /* kệ */ } };
/** Mili giây để tô 256 x 256 điểm bằng chừng 150 phép tính mỗi điểm. GE8320 đo được 7,2 trong khi bậc thường tốn 126 ms một khung;
 *  muốn bậc thường chạy 33 ms thì số này phải dưới chừng 1,9, nên lấy ngưỡng 2,5. Chưa đo được trên máy nào khác. */
function probe(gl) {
  const sh = (t, s) => { const o = gl.createShader(t); gl.shaderSource(o, s); gl.compileShader(o); return o; }, p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, 'attribute vec2 a; void main(){ gl_Position=vec4(a,0.,1.); }'));
  gl.attachShader(p, sh(gl.FRAGMENT_SHADER, 'precision highp float; uniform float t; void main(){ vec3 p=vec3(gl_FragCoord.xy*.01,t); float s=0.; for(int i=0;i<12;i++){ p=fract(p*vec3(1.31,1.17,1.43)+.1); p+=dot(p,p.yzx+3.3); s+=sqrt(abs(p.x*p.y))*inversesqrt(abs(p.z)+.2); } gl_FragColor=vec4(fract(s)); }'));
  gl.bindAttribLocation(p, 0, 'a'); gl.linkProgram(p); gl.useProgram(p); const u = gl.getUniformLocation(p, 't'), b = gl.createBuffer(), tx = gl.createTexture(), fb = gl.createFramebuffer(), px = new Uint8Array(4);
  gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  gl.bindTexture(gl.TEXTURE_2D, tx); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 256, 256, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, fb); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tx, 0); gl.viewport(0, 0, 256, 256); gl.disable(gl.BLEND); gl.disable(gl.DEPTH_TEST);
  let best = 1e9; for (let i = 0; i < 4; i++) { const t0 = performance.now(); gl.uniform1f(u, i * 0.37 + 0.1); gl.drawArrays(gl.TRIANGLES, 0, 3); gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px); if (i) best = Math.min(best, performance.now() - t0); }
  gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.deleteFramebuffer(fb); gl.deleteTexture(tx); gl.deleteBuffer(b); gl.deleteProgram(p); return best;
}

// ───── ánh sáng nướng sẵn: hai tấm phản chiếu cạnh nhau (trái: thép mờ, phải: sơn bóng), tra theo hướng phản xạ trong thế giới
const lampGL = (color, k, w, h, p) => { const z = new V3(...p), d = z.length(); z.divideScalar(d); const x = new V3().crossVectors(new V3(0, 1, 0), z).normalize(), y = new V3().crossVectors(z, x), v = (q) => `vec3(${q.x.toFixed(4)},${q.y.toFixed(4)},${q.z.toFixed(4)})`; return `c+=${color}*${k.toFixed(2)}*lamp(d,${v(z)},${v(x)},${v(y)},${(w / 2 / d).toFixed(4)},${(h / 2 / d).toFixed(4)},s);`; };
const ENV_FS = `precision highp float; varying vec2 vUv; uniform vec3 uKeyC, uRimC; uniform vec3 uA, uB;
  float lamp(vec3 d, vec3 z, vec3 x, vec3 y, float a, float b, float s){ float k=dot(d,z); if(k<=.02) return 0.; vec2 p=vec2(dot(d,x),dot(d,y))/k; return smoothstep(a+s,max(0.,a-s),abs(p.x))*smoothstep(b+s,max(0.,b-s),abs(p.y))*min(1.,a/(a*.4+s))*min(1.,b/(b*.4+s)); }
  void main(){ float rt=step(.5,vUv.x), s=mix(.24,.03,rt); vec2 o=(vec2(fract(vUv.x*2.),vUv.y)*2.-1.)/.97; float q=min(dot(o,o),.9999); vec3 d; d.y=1.-2.*q; d.xz=o*2.*sqrt(1.-q); d=normalize(d);
    vec3 c=mix(vec3(.10,.11,.15),vec3(.62,.70,.86),smoothstep(.25,1.,d.y*.5+.5));
    ${lampGL('vec3(1.)', 18, 9, 3.2, [0, 11, 3])} ${lampGL('uA', 9, 2.2, 9, [-11, 4, 4])} ${lampGL('uB', 10, 2.2, 9, [11, 4, -3])} ${lampGL('vec3(1.)', 5, 12, 0.8, [0, 3, -12])} ${lampGL('vec3(1.)', 3, 3, 3, [4, 6, 11])}
    float a=max(dot(d,vec3(${KEY.toArray().map((x) => x.toFixed(4))})),0.), b=max(dot(d,vec3(${RIM.toArray().map((x) => x.toFixed(4))})),0.); c+=uKeyC*mix(8.*pow(a,60.),14.*pow(a,700.),rt)+uRimC*mix(8.*pow(b,60.),14.*pow(b,700.),rt);
    gl_FragColor=vec4(sqrt(min(c,16.)/16.),1.); }`;
/** Bộ số chung của mọi vật liệu nhẹ trong một khung cảnh. exposure: phơi sáng của khung đó. */
export function lightRig(renderer, { key = '#ffe0bd', rim = '#8fc7ff', keyK = 2, rimK = 2, exposure = 0.92 } = {}) {
  const K = new THREE.Color(key), M = new THREE.Color(rim), rt = new THREE.WebGLRenderTarget(256, 128, { depthBuffer: false, generateMipmaps: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter });
  const u = { uEnv: { value: rt.texture }, uKeyD: { value: KEY }, uRimD: { value: RIM }, uKeyC: { value: K.clone().multiplyScalar(keyK * 0.32) }, uRimC: { value: M.clone().multiplyScalar(rimK * 0.32) }, uL: { value: new THREE.Vector4(0, 0, 0, 0.01) }, uLc: { value: new THREE.Color(0, 0, 0) }, uEx: { value: exposure / 0.6 } };
  const bake = () => {
    const sc = new THREE.Scene(), g = new THREE.PlaneGeometry(2, 2), m = new THREE.ShaderMaterial({ uniforms: { uKeyC: { value: K }, uRimC: { value: M }, uA: { value: K }, uB: { value: M } }, vertexShader: 'varying vec2 vUv; void main(){ vUv=uv; gl_Position=vec4(position.xy,0.,1.); }', fragmentShader: ENV_FS, depthTest: false, depthWrite: false, toneMapped: false }), q = new THREE.Mesh(g, m);
    q.frustumCulled = false; sc.add(q); const o = renderer.getRenderTarget(); renderer.setRenderTarget(rt); renderer.render(sc, CAM); renderer.setRenderTarget(o); g.dispose(); m.dispose();
  };
  bake(); return { u, bake, retint(k, r) { K.set(k); M.set(r); u.uKeyC.value.copy(K).multiplyScalar(keyK * 0.32); u.uRimC.value.copy(M).multiplyScalar(rimK * 0.32); bake(); }, dispose: () => rt.dispose() };
}
const CAM = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
/** Ép màu kiểu ACES theo từng kênh rồi căn bậc hai: gần bằng bản của three mà rẻ hơn ba lần. */
export const TONE = 'uniform float uEx; vec3 tone(vec3 x){ x*=uEx; x=x*(x+.0245)/(x*(.984*x+.433)+.238); return sqrt(clamp(x,0.,1.)); }\n';
const LIGHT = `uniform vec3 uKeyD, uKeyC, uRimD, uRimC, uLc; uniform vec4 uL;
  vec3 lit(vec3 P, vec3 N){ vec3 l=uL.xyz-P; float d=length(l), a=max(0.,1.-d/uL.w); return mix(vec3(.16,.17,.22),vec3(.60,.66,.78),N.y*.5+.5)+uKeyC*max(dot(N,uKeyD),0.)+uRimC*max(dot(N,uRimD),0.)+uLc*(a*a*(.35+.65*max(dot(N,l)/max(d,.01),0.))); }
  vec2 euv(vec3 R, float s){ vec2 o=R.xz/sqrt(max(2.*(1.+R.y),.02)); return vec2((o.x*.485+.5+s)*.5,o.y*.485+.5); }\n`;
const TOP_VS = `attribute vec4 aC; uniform float uBlur, uStill; varying vec3 vD, vS; varying vec2 vE; ${LIGHT}
  void main(){ float w=floor(aC.a*255.+.5), sl=step(15.5,w); w-=16.*sl; vec3 po=position, no=normal; if(sl>.5){ float cs=cos(uStill), sn=sin(uStill); po.xz=vec2(cs*po.x+sn*po.z,cs*po.z-sn*po.x); no.xz=vec2(cs*no.x+sn*no.z,cs*no.z-sn*no.x); } /* phần trên vòng bi */ float rg=step(7.5,w), m=w-8.*rg; if(rg*uBlur>.55){ gl_Position=vec4(2.,2.,2.,1.); return; }
    #ifdef USE_INSTANCING
      mat4 M=modelMatrix*instanceMatrix;
    #else
      mat4 M=modelMatrix;
    #endif
    vec4 p=M*vec4(po,1.); vec3 N=normalize(mat3(M)*no), V=normalize(cameraPosition-p.xyz), c=aC.rgb*aC.rgb*4.;
    #ifdef USE_INSTANCING_COLOR
      c*=instanceColor;
    #endif
    float f=1.-max(dot(N,V),0.); f*=f; f*=f; vec3 L=lit(p.xyz,N);
    if(m<.5){ vD=c*(L*.22+uLc*0.); vS=c*1.05+f*.22; } else if(m<1.5){ vD=c*L*.42; vS=c*.72+.05+f*.3; } else if(m<2.5){ vD=c*L*.6; vS=c*.38+.02+f*.12; } else if(m<3.5){ vD=c*1.15; vS=vec3(0.); } else { vD=c*L*1.1+.05; vS=vec3(.12+.7*f); }
    vE=euv(reflect(-V,N),(m>.5&&m<1.5)||m>3.5?1.:0.); gl_Position=projectionMatrix*viewMatrix*p; }`;
const TOP_FS = `varying vec3 vD, vS; varying vec2 vE; uniform sampler2D uEnv; ${TONE} void main(){ vec3 e=texture2D(uEnv,vE).rgb; gl_FragColor=vec4(tone(vD+e*e*16.*vS),1.); }`;
export const liteMat = (rig, uBlur = { value: 0 }, uStill = { value: 0 }) => { const m = new THREE.ShaderMaterial({ uniforms: { ...rig.u, uBlur, uStill }, vertexShader: TOP_VS, fragmentShader: TOP_FS, toneMapped: false }); m.name = 'lite'; return m; };
/** Đĩa nhoè: vệt tính ở đỉnh, điểm ảnh chỉ việc trộn. */
const BLUR_VS = `attribute vec4 color; attribute vec3 aGlow; varying vec4 vC; uniform float uOp; ${LIGHT}
  void main(){ vec4 p=modelMatrix*vec4(position,1.); vec3 N=normalize(mat3(modelMatrix)*normal), V=normalize(cameraPosition-p.xyz); float an=atan(position.z,position.x), r=length(position.xz), st=.5+.25*sin(an*5.+r*9.)+.25*sin(an*11.-r*21.), bi=floor(r*26.), bd=.62+.62*fract(bi*.618034+bi*bi*.137);
    float bk=step(-.02,dot(N,V)); if(dot(N,V)<0.) N=-N; vec3 H=normalize(uKeyD+V); vec3 L=lit(p.xyz,N); vec3 T=normalize(mat3(modelMatrix)*vec3(-position.z,0.,position.x)); float a1=dot(T,H), a2=dot(T,normalize(uRimD+V)); vec3 tn=mix(vec3(.4),color.rgb*2.,.5)*bd; vC=vec4(color.rgb*(.5+.4*st)*bd*L+aGlow*(.7+.6*st)+tn*(1.3*exp(-a1*a1*45.)*vec3(1.,.93,.84)+.8*exp(-a2*a2*55.)*vec3(.75,.88,1.)),color.a*(.95+.05*st)*uOp*bk); gl_Position=projectionMatrix*viewMatrix*p; }`;
export const blurMat = (rig) => { const m = new THREE.ShaderMaterial({ uniforms: { ...rig.u, uOp: { value: 0 } }, vertexShader: BLUR_VS, fragmentShader: `varying vec4 vC; ${TONE} void main(){ gl_FragColor=vec4(tone(vC.rgb),vC.a); }`, transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); m.name = 'lite-blur'; return m; };

// ───── gộp đỉnh: đưa mọi đỉnh về lưới `cell`, tam giác nào xẹp thì bỏ, đỉnh trùng (cùng ô, cùng hướng, cùng màu) dùng chung
let HT = new Int32Array(1 << 14), HK = new Float64Array(1 << 14);
const enc = (x) => Math.min(255, Math.round(Math.sqrt(Math.max(0, x) / 4) * 255));
const A = new V3(), B = new V3(), Cc = new V3(), NN = new V3();
/** meshes: [{ geo, m (Matrix4), mat (số), k }] → { P, N, C, I }. drop: bỏ mặt quay xuống dưới (chỉ dùng cho bản gộp của con quay đang đứng). */
export function compact(meshes, cell = 0.024) {
  let cap = 0; for (const q of meshes) cap += (q.geo.index || q.geo.attributes.position).count; let hs = 1 << 14; while (hs < cap * 1.5) hs <<= 1; if (HT.length < hs) { HT = new Int32Array(hs); HK = new Float64Array(hs); } HT.fill(0); const mask = HT.length - 1;
  const P = new Float32Array(cap * 3), N = new Int8Array(cap * 4), C = new Uint8Array(cap * 4), I = new Uint32Array(cap), cx = [0, 0, 0], cy = [0, 0, 0], cz = [0, 0, 0], v = [A, B, Cc], id = [0, 0, 0], inv = 1 / cell; let nv = 0, ni = 0;
  for (const { geo, m, mat } of meshes) {
    const ix = geo.index?.array, p = geo.attributes.position.array, no = geo.attributes.normal.array, co = geo.attributes.color?.array, n = ix ? ix.length : p.length / 3, e = m.elements, flip = m.determinant() < 0;
    const it = new THREE.Matrix3().getNormalMatrix(m).elements;
    for (let t = 0; t + 2 < n; t += 3) {
      for (let j = 0; j < 3; j++) { const i = ix ? ix[t + j] : t + j, x = p[i * 3], y = p[i * 3 + 1], z = p[i * 3 + 2]; id[j] = i; v[j].set(e[0] * x + e[4] * y + e[8] * z + e[12], e[1] * x + e[5] * y + e[9] * z + e[13], e[2] * x + e[6] * y + e[10] * z + e[14]); cx[j] = Math.round(v[j].x * inv); cy[j] = Math.round(v[j].y * inv); cz[j] = Math.round(v[j].z * inv); }
      if ((cx[0] === cx[1] && cy[0] === cy[1] && cz[0] === cz[1]) || (cx[1] === cx[2] && cy[1] === cy[2] && cz[1] === cz[2]) || (cx[0] === cx[2] && cy[0] === cy[2] && cz[0] === cz[2])) continue;
      for (let q = 0; q < 3; q++) {
        const j = flip ? 2 - q : q, i = id[j], a = no[i * 3], b = no[i * 3 + 1], c = no[i * 3 + 2]; let nx = it[0] * a + it[3] * b + it[6] * c, ny = it[1] * a + it[4] * b + it[7] * c, nz = it[2] * a + it[5] * b + it[8] * c; const l = Math.hypot(nx, ny, nz) || 1; nx /= l; ny /= l; nz /= l;
        const r = co ? enc(co[i * 3]) : 255, g = co ? enc(co[i * 3 + 1]) : 255, bl = co ? enc(co[i * 3 + 2]) : 255;
        // khoá 52 bit: ô lưới 3x9, hướng 3x3, màu 3x4, vật liệu 3
        const key = ((((((cx[j] + 256) & 511) * 512 + ((cy[j] + 256) & 511)) * 512 + ((cz[j] + 256) & 511)) * 512 + (Math.round(nx * 2.4 + 3) * 64 + Math.round(ny * 2.4 + 3) * 8 + Math.round(nz * 2.4 + 3))) * 4096 + ((r >> 4) * 256 + (g >> 4) * 16 + (bl >> 4))) * 8 + mat;
        let h = (Math.imul(cx[j], 73856093) ^ Math.imul(cy[j], 19349663) ^ Math.imul(cz[j], 83492791) ^ Math.imul(Math.round(nx * 2.4 + 3) * 64 + Math.round(ny * 2.4 + 3) * 8 + Math.round(nz * 2.4 + 3), 2654435) ^ Math.imul(r * 65536 + g * 256 + bl, 40503)) & mask;
        while (HT[h] && HK[h] !== key) h = (h + 1) & mask;
        if (!HT[h]) { HK[h] = key; HT[h] = nv + 1; P[nv * 3] = v[j].x; P[nv * 3 + 1] = v[j].y; P[nv * 3 + 2] = v[j].z; N[nv * 4] = nx * 127; N[nv * 4 + 1] = ny * 127; N[nv * 4 + 2] = nz * 127; C[nv * 4] = r; C[nv * 4 + 1] = g; C[nv * 4 + 2] = bl; C[nv * 4 + 3] = mat; nv++; }
        I[ni++] = HT[h] - 1;
      }
    }
  }
  return { P: P.slice(0, nv * 3), N: N.slice(0, nv * 4), C: C.slice(0, nv * 4), I: I.slice(0, ni) };
}
/** Gọn thêm một bậc cho lúc nhìn xa: đưa khối đã gọn về lưới thô hơn. */
export function shrink(d, cell) {
  const { P, N, C, I } = d, n = P.length / 3, inv = 1 / cell, to = new Uint32Array(n), q = new Int32Array(n), keep = [], K = new Map(), J = new Uint32Array(I.length); let ni = 0;
  for (let i = 0; i < n; i++) {
    const cell_ = (Math.round(P[i * 3] * inv) + 128) * 65536 + (Math.round(P[i * 3 + 1] * inv) + 128) * 256 + Math.round(P[i * 3 + 2] * inv) + 128; q[i] = cell_;
    const k = ((cell_ * 64 + Math.round(N[i * 4] / 85 + 1.5) * 16 + Math.round(N[i * 4 + 1] / 85 + 1.5) * 4 + Math.round(N[i * 4 + 2] / 85 + 1.5)) * 512 + (C[i * 4] >> 5) * 64 + (C[i * 4 + 1] >> 5) * 8 + (C[i * 4 + 2] >> 5)) * 8 + (C[i * 4 + 3] & 7);
    let v = K.get(k); if (v === undefined) { K.set(k, (v = keep.length)); keep.push(i); } to[i] = v;
  }
  for (let t = 0; t < I.length; t += 3) { const a = I[t], b = I[t + 1], c = I[t + 2]; if (q[a] === q[b] || q[b] === q[c] || q[a] === q[c]) continue; J[ni++] = to[a]; J[ni++] = to[b]; J[ni++] = to[c]; }
  const m = keep.length, o = { P: new Float32Array(m * 3), N: new Int8Array(m * 4), C: new Uint8Array(m * 4), I: J.slice(0, ni) };
  for (let v = 0; v < m; v++) { const i = keep[v]; for (let j = 0; j < 3; j++) o.P[v * 3 + j] = P[i * 3 + j]; for (let j = 0; j < 4; j++) { o.N[v * 4 + j] = N[i * 4 + j]; o.C[v * 4 + j] = C[i * 4 + j]; } }
  return o;
}
/** Mọi mesh đang hiện dưới một nhóm, vị trí tính theo nhóm đó. */
export function gather(g, out = []) { g.updateMatrixWorld(true); const inv = g.matrixWorld.clone().invert(); g.traverseVisible((m) => { if (m.isMesh && m.geometry.attributes.normal && MAT[m.name] !== undefined) out.push({ geo: m.geometry, m: inv.clone().multiply(m.matrixWorld), mat: MAT[m.name] }); }); return out; }
export const toGeometry = ({ P, N, C, I }) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.BufferAttribute(N, 4, true)); g.setAttribute('aC', new THREE.BufferAttribute(C, 4, true)); g.setIndex(new THREE.BufferAttribute(P.length / 3 < 65536 ? new Uint16Array(I) : I, 1)); return g; };
/** Nối nhiều khối đã gọn thành một. list: [{ d, m, ring }]. drop: bỏ mặt úp xuống sân, không máy quay nào thấy. */
export function join(list, drop = false) {
  let nv = 0, ni = 0; for (const { d } of list) { nv += d.P.length / 3; ni += d.I.length; }
  const P = new Float32Array(nv * 3), N = new Int8Array(nv * 4), C = new Uint8Array(nv * 4), I = new Uint32Array(ni); let v = 0, i = 0;
  for (const { d, m, ring, still } of list) {
    const e = m.elements, it = new THREE.Matrix3().getNormalMatrix(m).elements, flip = m.determinant() < 0, n = d.P.length / 3;
    for (let k = 0; k < n; k++) { const x = d.P[k * 3], y = d.P[k * 3 + 1], z = d.P[k * 3 + 2], a = d.N[k * 4], b = d.N[k * 4 + 1], c = d.N[k * 4 + 2], q = v + k; P[q * 3] = e[0] * x + e[4] * y + e[8] * z + e[12]; P[q * 3 + 1] = e[1] * x + e[5] * y + e[9] * z + e[13]; P[q * 3 + 2] = e[2] * x + e[6] * y + e[10] * z + e[14]; const nx = it[0] * a + it[3] * b + it[6] * c, ny = it[1] * a + it[4] * b + it[7] * c, nz = it[2] * a + it[5] * b + it[8] * c, l = 127 / (Math.hypot(nx, ny, nz) || 1); N[q * 4] = nx * l; N[q * 4 + 1] = ny * l; N[q * 4 + 2] = nz * l; C[q * 4] = d.C[k * 4]; C[q * 4 + 1] = d.C[k * 4 + 1]; C[q * 4 + 2] = d.C[k * 4 + 2]; C[q * 4 + 3] = (d.C[k * 4 + 3] & 7) | (ring ? 8 : 0) | (still ? 16 : 0); }
    for (let t = 0; t < d.I.length; t += 3) { const a = v + d.I[t], b = v + d.I[t + 1], c = v + d.I[t + 2]; if (drop && N[a * 4 + 1] < -89 && N[b * 4 + 1] < -89 && N[c * 4 + 1] < -89) continue; I[i++] = a; I[i++] = flip ? c : b; I[i++] = flip ? b : c; }
    v += n;
  }
  if (!drop) return { P, N, C, I: I.slice(0, i) };
  const to = new Int32Array(nv).fill(-1); let m = 0; for (let t = 0; t < i; t++) { const a = I[t]; if (to[a] < 0) { to[a] = 1; m++; } } // bỏ đỉnh không còn tam giác nào dùng
  const o = { P: new Float32Array(m * 3), N: new Int8Array(m * 4), C: new Uint8Array(m * 4), I: I.slice(0, i) }; m = 0;
  for (let a = 0; a < nv; a++) if (to[a] >= 0) { to[a] = m; o.P[m * 3] = P[a * 3]; o.P[m * 3 + 1] = P[a * 3 + 1]; o.P[m * 3 + 2] = P[a * 3 + 2]; for (let j = 0; j < 4; j++) { o.N[m * 4 + j] = N[a * 4 + j]; o.C[m * 4 + j] = C[a * 4 + j]; } m++; }
  for (let t = 0; t < i; t++) o.I[t] = to[o.I[t]]; return o;
}
/** Vỏ khiên: viền sáng tính ở đỉnh, không có lưới lục giác. */
export const liteShieldMat = (c) => new THREE.ShaderMaterial({ transparent: true, depthWrite: false, toneMapped: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { c: { value: c }, k: { value: 0 }, t: { value: 0 }, h: { value: 0 } },
  vertexShader: 'varying vec4 vC; uniform vec3 c; uniform float k, h; void main(){ vec4 q=modelViewMatrix*vec4(position,1.); float f=1.-abs(dot(normalize(normalMatrix*normal),normalize(-q.xyz))); float r=(f*f*1.5+.10+h*(.35+f))*k; vC=vec4(sqrt(c)*min(1.,r*1.1),r*.12); gl_Position=projectionMatrix*q; }', fragmentShader: 'varying vec4 vC; void main(){ gl_FragColor=vC; }' });
/** Chờ tiến trình GPU làm hết việc đã giao mà không chặn luồng chính (dịch shader trên máy yếu mất vài giây). */
export async function settle(gl, max = 12000) {
  const s = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0); gl.flush(); const t0 = performance.now(); if (!s) return;
  while (performance.now() - t0 < max) { await new Promise((ok) => setTimeout(ok, 16)); if (gl.isContextLost() || gl.getSyncParameter(s, gl.SYNC_STATUS) === gl.SIGNALED) break; } gl.deleteSync(s);
}
export { MAT, KEY, RIM, LIGHT };
