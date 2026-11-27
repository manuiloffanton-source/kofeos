import * as THREE from 'three';

const NOISE = /* glsl */ `
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1,311.7))) * 43758.5453); }
float noise(vec2 p){ vec2 i=floor(p), f=fract(p); vec2 u=f*f*(3.0-2.0*f);
  return mix(mix(hash(i),hash(i+vec2(1.0,0.0)),u.x), mix(hash(i+vec2(0.0,1.0)),hash(i+vec2(1.0,1.0)),u.x), u.y); }
float fbm(vec2 p){ float v=0.0; float a=0.5; for(int i=0;i<3;i++){ v+=a*noise(p); p*=2.03; a*=0.5; } return v; }
`;

export function steamMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { uTime: { value: 0 }, uOpacity: { value: 1 } },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime; uniform float uOpacity; varying vec2 vUv;
      ${NOISE}
      void main(){
        vec2 uv = vUv;
        float t = uTime * 0.16;
        float sway = sin(uv.y * 3.2 - uTime * 0.6) * 0.12 * uv.y;
        vec2 q = vec2((uv.x - 0.5 + sway) * 2.4, uv.y * 2.2 - t * 2.2);
        float n = fbm(q + vec2(fbm(q * 1.4 + t), fbm(q * 1.2 - t)) * 0.9);
        float mask = smoothstep(0.0, 0.22, uv.y) * smoothstep(1.0, 0.4, uv.y);
        float cx = abs(uv.x - 0.5 + sway);
        float side = smoothstep(0.5, 0.12, cx);
        float a = smoothstep(0.48, 0.86, n) * mask * side;
        gl_FragColor = vec4(vec3(1.0, 0.96, 0.9), a * uOpacity * 0.55);
      }
    `,
  });
}

export function particleMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uMorph: { value: 0 },
      uTime: { value: 0 },
      uOpacity: { value: 0 },
      uPR: { value: 1 },
      uCupY: { value: 0.8 },
      uBean: { value: new THREE.Matrix4() },
    },
    vertexShader: /* glsl */ `
      uniform float uMorph; uniform float uTime; uniform float uPR; uniform float uCupY;
      uniform mat4 uBean;
      attribute vec3 aB; attribute vec3 aC; attribute vec3 aE; attribute vec4 aR;
      varying vec3 vColor;
      vec3 rotY(vec3 p, float a){ float c=cos(a), s=sin(a); return vec3(c*p.x - s*p.z, p.y, s*p.x + c*p.z); }
      void main(){
        vec3 A = (uBean * vec4(position, 1.0)).xyz;
        vec3 B = vec3(0.0, 2.2, 0.0) + rotY(aB, uTime * (0.35 + aR.y * 0.5) + aR.z * 6.2831);
        vec3 C = aC + vec3(0.0, sin(uTime * 2.0 + aR.x * 30.0) * 0.003, 0.0);
        float fl = fract(aR.x + uTime * (0.55 + aR.y * 0.25));
        float yy = mix(1.99, uCupY, fl);
        float narrow = mix(1.0, 0.45, fl);
        vec3 D = vec3((aR.z - 0.5) * 0.05 * narrow + sin(fl * 18.0 + uTime * 4.0) * 0.006, yy, (aR.w - 0.5) * 0.05 * narrow);
        vec3 E = aE;
        float m = clamp(uMorph, 0.0, 4.0);
        float seg = min(floor(m), 3.0);
        float f = m - seg;
        float k = smoothstep(0.0, 1.0, clamp((f - aR.x * 0.4) / 0.6, 0.0, 1.0));
        vec3 colBean = vec3(0.26, 0.14, 0.08) * (0.7 + aR.y * 0.8);
        vec3 colGround = vec3(0.24, 0.13, 0.075) * (0.55 + aR.z * 0.9);
        vec3 colStream = mix(vec3(0.62, 0.32, 0.12), vec3(0.92, 0.6, 0.3), aR.y);
        vec3 colCrema = mix(vec3(0.72, 0.46, 0.26), vec3(0.9, 0.7, 0.48), aR.z);
        vec3 p0; vec3 p1; vec3 c0; vec3 c1; float s0; float s1; float turb;
        if (seg < 0.5) { p0 = A; p1 = B; c0 = colBean; c1 = colGround; s0 = 0.8; s1 = 1.0; turb = 0.35; }
        else if (seg < 1.5) { p0 = B; p1 = C; c0 = colGround; c1 = colGround; s0 = 1.0; s1 = 0.85; turb = 0.16; }
        else if (seg < 2.5) { p0 = C; p1 = D; c0 = colGround; c1 = colStream; s0 = 0.85; s1 = 1.5; turb = 0.06; }
        else { p0 = D; p1 = E; c0 = colStream; c1 = colCrema; s0 = 1.5; s1 = 1.1; turb = 0.04; }
        vec3 p = mix(p0, p1, k);
        float tb = sin(k * 3.14159);
        p += vec3(sin(uTime * 1.7 + aR.y * 50.0), cos(uTime * 1.3 + aR.z * 40.0) * 0.6, sin(uTime * 1.1 + aR.w * 60.0)) * tb * turb;
        vColor = mix(c0, c1, k);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        float size = mix(s0, s1, k) * (0.6 + aR.w * 0.9);
        gl_PointSize = size * 5.0 * uPR * 3.0 / -mv.z;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uOpacity; varying vec3 vColor;
      void main(){
        vec2 c = gl_PointCoord - 0.5;
        float d = length(c);
        if (d > 0.5) discard;
        float a = smoothstep(0.5, 0.25, d);
        float hl = smoothstep(0.32, 0.0, length(c - vec2(-0.13, -0.13)));
        gl_FragColor = vec4(vColor * (0.85 + hl * 0.55), a * uOpacity);
      }
    `,
  });
}

export function sparksMaterial() {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uPR: { value: 1 }, uCenter: { value: new THREE.Vector3() }, uMap: { value: null } },
    vertexShader: /* glsl */ `
      uniform float uTime; uniform float uAmt; uniform float uPR; uniform vec3 uCenter;
      attribute vec4 aR; varying float vA;
      void main(){
        float life = fract(aR.x + uTime * (0.22 + aR.y * 0.35));
        vec3 p = uCenter + vec3((aR.z - 0.5) * 1.0 + sin(uTime * 2.0 + aR.w * 20.0) * 0.06 * life, -0.45 + life * 1.4, (aR.w - 0.5) * 0.7);
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (2.0 + aR.y * 5.0) * uPR * 3.0 / -mv.z * (1.0 - life * 0.6);
        vA = uAmt * (1.0 - life) * smoothstep(0.0, 0.12, life) * (0.55 + 0.45 * sin(uTime * 18.0 + aR.x * 100.0));
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap; varying float vA;
      void main(){ gl_FragColor = vec4(vec3(1.0, 0.58, 0.2) * 1.4, texture2D(uMap, gl_PointCoord).a * vA); }
    `,
  });
}
