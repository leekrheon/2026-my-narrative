/* ─────────────────────────────────────────────────────────────
 * Retro Silver Field — Spotify Wrapped 배경 문법을 은색으로
 *  · 하나의 부드러운 스칼라 필드(동심 아치 + 휘는 띠 + 쓸려 들어오는 줄기 + 손가락 오라)
 *    → '열화상' 팔레트처럼 띠로 나뉘는 실버 LUT로 매핑
 *  · 짙은 회색 바탕 + 굵은 필름 그레인 (레트로 감성)
 *  · 장면 전환은 파라미터를 천천히 보간 → 모양이 자연스럽게 흘러 바뀜
 *  · 손가락: 은빛 오라가 부드럽게 따라오고, 탭하면 물결 링이 퍼짐
 * 공통 입력: window.CHROME_LIGHT = {x,y} (0~1)
 * ───────────────────────────────────────────────────────────── */
(function () {
  const LIGHT = (window.CHROME_LIGHT = window.CHROME_LIGHT || { x: .5, y: .35 });
  const VS = `attribute vec2 p;varying vec2 v;void main(){v=p*.5+.5;gl_Position=vec4(p,0.,1.);}`;
  const FS = `precision highp float;varying vec2 v;
  uniform vec2 uRes;uniform float uT;
  uniform vec4 uRing;   // x,y(중심), amt, scale
  uniform vec4 uBand;   // angle, pos, amt, width
  uniform vec4 uStreak; // angle, pos, amt, sweep
  uniform vec4 uBlob;   // x,y, amt, r
  uniform vec3 uPtr;    // x,y, amt
  uniform vec4 uTap;    // x,y, age, amt
  uniform float uSpeed;
  uniform vec4 uObj;    // x,y, scale, amt
  uniform float uDim;

  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
    return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
  float fbm(vec2 p){float s=0.,a=.5;for(int i=0;i<4;i++){s+=a*n2(p);p*=2.03;a*=.5;}return s;}

  /* 은색 열화상 LUT: 짙은 회색 → 그래파이트 → 스틸 → 실버 → 화이트, 경계에 옅은 홀로 프린지 */
  vec3 lut(float x){
    x=clamp(x,0.,1.);
    vec3 c=vec3(.085,.085,.09);
    c=mix(c,vec3(.17,.18,.20),smoothstep(.10,.26,x));
    c=mix(c,vec3(.33,.36,.41),smoothstep(.26,.40,x));
    c=mix(c,vec3(.58,.62,.68),smoothstep(.40,.54,x));
    c=mix(c,vec3(.82,.85,.89),smoothstep(.54,.70,x));
    c=mix(c,vec3(.97,.98,.99),smoothstep(.70,.86,x));
    c+=vec3(.07,.01,.09)*exp(-pow((x-.40)/.025,2.));   // 라일락 프린지
    c+=vec3(-.02,.06,.08)*exp(-pow((x-.55)/.025,2.));  // 시안 프린지
    c+=vec3(.06,.05,-.01)*exp(-pow((x-.71)/.022,2.));  // 샴페인 프린지
    return c;
  }
  void main(){
    vec2 asp=vec2(uRes.x/uRes.y,1.);
    vec2 uv=v; vec2 p=(uv-.5)*asp;
    float t=uT*uSpeed;
    float f=0.;
    /* 1) 동심 아치 (Wrapped 인트로) — 바깥으로 천천히 퍼짐 */
    vec2 rc=(uRing.xy-.5)*asp; vec2 dv=p-rc; dv.y*=1.25;
    float d=length(dv)*uRing.w;
    float rings=.5+.5*cos(d*15.-t*1.6);
    rings=pow(rings,2.2)*smoothstep(1.3,.15,d)*smoothstep(0.,.12,d);
    f+=rings*uRing.z;
    /* 2) 크게 휘는 띠 */
    vec2 bd=vec2(cos(uBand.x),sin(uBand.x));
    float warp=fbm(p*1.3+vec2(t*.05,-t*.03))*.55;
    float bx=dot(p,vec2(-bd.y,bd.x))+warp-uBand.y;
    f+=exp(-pow(bx/uBand.w,2.))*uBand.z;
    f+=exp(-pow((bx-uBand.w*2.4)/(uBand.w*.6),2.))*uBand.z*.45;
    /* 3) 쓸려 들어오는 줄기 (끝이 둥글고 가늘어짐) */
    vec2 sd=vec2(cos(uStreak.x),sin(uStreak.x));
    float along=dot(p,sd), across=dot(p,vec2(-sd.y,sd.x))-uStreak.y+fbm(p*2.+t*.08)*.12;
    float head=uStreak.w;
    float sk=exp(-pow(across/(.07+.05*smoothstep(head,head-1.2,along)),2.))*smoothstep(head+.05,head-.35,along);
    f+=sk*uStreak.z;
    /* 4) 부드러운 덩어리 */
    vec2 bc=(uBlob.xy-.5)*asp;
    f+=exp(-dot(p-bc,p-bc)/(uBlob.w*uBlob.w))*uBlob.z*(.85+.15*sin(t*.7));
    /* 5) 손가락 오라 + 탭 물결 */
    vec2 pc=(uPtr.xy-.5)*asp;
    f+=exp(-dot(p-pc,p-pc)/.05)*uPtr.z*.28;
    vec2 tc=(uTap.xy-.5)*asp; float tr=length(p-tc);
    f+=exp(-pow((tr-uTap.z*.5)/.05,2.))*exp(-uTap.z*2.2)*uTap.w*.3;
    /* 고유한 흐름: 도메인 워프된 유체 무늬가 천천히 흘러가며 등고선 결을 만듦 */
    vec2 q=p*1.6+(pc-p)*uPtr.z*.15;
    vec2 w=vec2(fbm(q+vec2(0.,t*.06)),fbm(q+vec2(5.2,1.3)-t*.05));
    float flow=fbm(q+w*1.8+vec2(t*.04,-t*.025));
    f+=smoothstep(.35,.8,flow)*.05;
    float contour=.5+.5*cos(flow*42.);
    f+=pow(contour,6.)*.025*smoothstep(.25,.6,flow);
    /* 숨쉬는 미세 요동 */
    f*=.92+.08*fbm(p*3.+t*.2);
    f*=(1.-uDim)*.82;
    /* 가운데(텍스트 영역)는 한 톤 눌러 가독성 확보 */
    float center=exp(-pow(length((uv-vec2(.5,.5))*vec2(asp.x*.9,1.15))/.36,2.));
    f*=1.-center*.45;
    vec3 col=lut(f);
    /* 필름 그레인 (프레임마다 바뀜) + 비네트 */
    float g=h(floor(uv*uRes)+fract(uT*7.3)*91.7)-.5;
    col+=g*.075;
    col*=smoothstep(1.15,.35,length((uv-.5)*vec2(asp.x,1.)));
    gl_FragColor=vec4(col,1.);
  }`;

  /* 장면 프리셋: ring(x,y,amt,scale) band(angle,pos,amt,width) streak(angle,pos,amt,head) blob(x,y,amt,r) */
  const SCENES = {
    intro:  { ring: [.5, -.02, .95, 1.0], band: [0, -.9, 0, .12],   streak: [.6, -.6, 0, -1.4], blob: [.5, 1.05, .5, .35], speed: 1, obj:[.5,.78,.85,1],dim:0 },
    write:  { ring: [.5, -.25, .35, 1.2], band: [.35, -.62, .75, .09], streak: [.6, -.6, 0, -1.4], blob: [1.1, 1.0, .4, .3],  speed: .6, obj:[.92,.9,.5,.6],dim:.6 },
    q:      { ring: [.5, -.4, 0, 1.2],    band: [-.3, .58, .85, .1],   streak: [.62, -.45, .9, .55], blob: [1.0, .02, .35, .3], speed: .8, obj:[.15,.86,.55,.9],dim:.25 },
    q2:     { ring: [1.05, .5, .55, 1.3], band: [.25, -.6, .7, .1],    streak: [.62, -.45, 0, -1.4], blob: [-.1, 1.0, .45, .3], speed: .8, obj:[.85,.14,.6,.9],dim:.25 },
    load:   { ring: [.5, .5, 1.0, .85],   band: [0, -.9, 0, .1],       streak: [.6, -.6, 0, -1.4],  blob: [.5, .5, .25, .2],  speed: 2.2, obj:[.5,.5,1.0,1],dim:0 },
    reveal: { ring: [.5, 1.1, .5, 1.2],   band: [.55, -.6, .95, .13],  streak: [-.5, .55, .7, .4],  blob: [-.05, .1, .3, .3], speed: .9, obj:[.82,.82,.6,.9],dim:.2 },
    ost:    { ring: [.5, -.15, .55, 1.0], band: [-.45, .62, .9, .12],  streak: [.6, -.6, 0, -1.4],  blob: [.5, .5, .35, .45], speed: .9, obj:[.5,.86,.7,.9],dim:.15 },
    end:    { ring: [.5, -.05, .9, 1.0],  band: [0, .9, 0, .1],        streak: [.6, -.6, 0, -1.4],  blob: [.5, 1.05, .55, .35], speed: 1, obj:[.5,.78,.85,1],dim:0 },
  };

  class LiquidBG {
    constructor(canvas) {
      const gl = this.gl = canvas.getContext("webgl", { antialias: false, alpha: false });
      this.ok = !!gl; if (!gl) { canvas.style.background = "#161616"; return; }
      const mk = (t, s) => { const sh = gl.createShader(t); gl.shaderSource(sh, s); gl.compileShader(sh);
        if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(sh)); return sh; };
      const pr = this.p = gl.createProgram(); gl.attachShader(pr, mk(gl.VERTEX_SHADER, VS)); gl.attachShader(pr, mk(gl.FRAGMENT_SHADER, FS));
      gl.bindAttribLocation(pr, 0, "p"); gl.linkProgram(pr); gl.useProgram(pr);
      const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b);
      gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
      gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
      const U = {}; ["uRes", "uT", "uRing", "uBand", "uStreak", "uBlob", "uPtr", "uTap", "uSpeed", "uObj", "uDim"].forEach(n => U[n] = gl.getUniformLocation(pr, n));

      const clone = o => JSON.parse(JSON.stringify(o));
      this.cur = clone(SCENES.intro); this.tgt = clone(SCENES.intro);
      this.ptr = { x: .5, y: .5, a: 0 }; this.ptrT = { x: .5, y: .5, a: 0 };
      this.tap = { x: .5, y: .5, t0: -10, a: 0 };
      let idle;
      const move = (x, y) => { this.ptrT.x = x / innerWidth; this.ptrT.y = 1 - y / innerHeight; this.ptrT.a = 1;
        clearTimeout(idle); idle = setTimeout(() => this.ptrT.a = 0, 1200); };
      addEventListener("pointermove", e => move(e.clientX, e.clientY), { passive: true });
      addEventListener("pointerdown", e => { move(e.clientX, e.clientY);
        this.tap = { x: e.clientX / innerWidth, y: 1 - e.clientY / innerHeight, t0: performance.now() / 1000, a: 1 }; }, { passive: true });

      const rs = () => { const s = Math.min(1.5, devicePixelRatio || 1) * .5; canvas.width = Math.round(innerWidth * s); canvas.height = Math.round(innerHeight * s); gl.viewport(0, 0, canvas.width, canvas.height); };
      rs(); addEventListener("resize", rs);

      /* 시간은 장면 속도에 맞춰 적분 → 속도가 바뀌어도 위상이 튀지 않음 */
      let last = performance.now(), T = 0;
      const lerpArr = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k);
      const loop = now => {
        const dt = Math.min(.05, (now - last) / 1000); last = now;
        const k = 1 - Math.pow(.985, dt * 60);        // 아주 느린 지수 보간 (약 2~3초에 걸쳐 전환)
        const c = this.cur, g = this.tgt;
        ["ring", "band", "streak", "blob", "obj"].forEach(key => c[key] = lerpArr(c[key], g[key], k));
        c.speed += (g.speed - c.speed) * k; c.dim += (g.dim - c.dim) * k;
        T += dt * c.speed;
        const pk = 1 - Math.pow(.9, dt * 60);           // 오라는 손가락을 부드럽게 따라옴
        this.ptr.x += (this.ptrT.x - this.ptr.x) * pk; this.ptr.y += (this.ptrT.y - this.ptr.y) * pk;
        this.ptr.a += (this.ptrT.a - this.ptr.a) * (this.ptrT.a ? pk : pk * .25);
        /* 기기 기울기/포인터에 따라 전체 필드가 살짝 시차 이동 */
        const ox = (LIGHT.x - .5) * .04, oy = (LIGHT.y - .5) * .04;
        gl.uniform2f(U.uRes, canvas.width, canvas.height); gl.uniform1f(U.uT, T); gl.uniform1f(U.uSpeed, 1);
        gl.uniform4f(U.uRing, c.ring[0] + ox, c.ring[1] - oy, c.ring[2], c.ring[3]);
        gl.uniform4f(U.uBand, c.band[0], c.band[1] + ox, c.band[2], c.band[3]);
        gl.uniform4f(U.uStreak, c.streak[0], c.streak[1] + oy, c.streak[2], c.streak[3] + Math.sin(T * .4) * .05);
        gl.uniform4f(U.uBlob, c.blob[0] + ox, c.blob[1] - oy, c.blob[2], c.blob[3]);
        gl.uniform3f(U.uPtr, this.ptr.x, this.ptr.y, this.ptr.a);
        gl.uniform4f(U.uTap, this.tap.x, this.tap.y, now / 1000 - this.tap.t0, this.tap.a);
        gl.uniform4f(U.uObj, c.obj[0] + ox, c.obj[1] - oy, c.obj[2], c.obj[3]); gl.uniform1f(U.uDim, c.dim);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
        requestAnimationFrame(loop);
      };
      requestAnimationFrame(loop);
    }
    scene(name) { if (this.ok && SCENES[name]) this.tgt = JSON.parse(JSON.stringify(SCENES[name])); }
  }
  window.LiquidBG = LiquidBG;
})();
