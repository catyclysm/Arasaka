// Hero footage stylizer: runs the real in-game footage through a WebGL pass that
// reduces it to a minimal neon wireframe — near-black flat fills, red Sobel edge
// lines traced from the footage, and the brightest light sources blooming pink-red.
import { state, bus, onFrame } from './core.js';

const VS = 'attribute vec2 aPos; varying vec2 vUv; void main(){ vUv = aPos*.5 + .5; gl_Position = vec4(aPos, 0., 1.); }';
const FS = `
precision highp float;
uniform sampler2D uTex; uniform vec2 uTexel; uniform vec2 uScale; uniform vec2 uOff;
uniform vec2 uRes; uniform float uTime; uniform float uBreach;
varying vec2 vUv;
float lum(vec2 uv){ return dot(texture2D(uTex, uv).rgb, vec3(.299, .587, .114)); }
float hash(vec2 p){ p = fract(p*vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x*p.y); }
void main(){
  vec2 uv = vUv*uScale + uOff;
  vec2 t = uTexel*1.3;
  float tl = lum(uv + t*vec2(-1., 1.)), tc = lum(uv + t*vec2(0., 1.)), tr = lum(uv + t*vec2(1., 1.));
  float ml = lum(uv + t*vec2(-1., 0.)), mr = lum(uv + t*vec2(1., 0.));
  float bl = lum(uv + t*vec2(-1., -1.)), bc = lum(uv + t*vec2(0., -1.)), br = lum(uv + t*vec2(1., -1.));
  float gx = (tr + 2.*mr + br) - (tl + 2.*ml + bl);
  float gy = (tl + 2.*tc + tr) - (bl + 2.*bc + br);
  float e = length(vec2(gx, gy));
  vec3 src = texture2D(uTex, uv).rgb;
  float L = dot(src, vec3(.299, .587, .114));
  // Bloom from bright sources (lights, screens, light shafts)
  float glow = 0.;
  for (int i = 0; i < 12; i++) {
    float a = float(i)*.5236;
    glow += smoothstep(.55, .95, lum(uv + vec2(cos(a), sin(a))*uTexel*9.));
    glow += smoothstep(.6, .95, lum(uv + vec2(cos(a + .26), sin(a + .26))*uTexel*20.))*.6;
  }
  glow /= 19.2;
  float hot = smoothstep(.6, .95, L);
  float line = smoothstep(.18, .36, e);
  float fine = smoothstep(.06, .16, e)*(1. - line);
  vec3 RED = vec3(.96, .13, .22), PINK = vec3(1., .45, .55), VIO = vec3(.34, .22, .78), INK = vec3(.012, .006, .01);
  float cool = smoothstep(.03, .2, src.b - src.r);
  // Flat, posterized fills: four tone steps, red-black with violet where the footage is cool
  float tone = floor(L*4.)/4.;
  vec3 fill = INK + mix(vec3(.11, .015, .03), VIO*.42, cool)*tone*.38;
  vec3 col = fill + RED*line*1.15 + RED*fine*.18 + mix(RED, PINK, hot)*hot*1.1 + mix(RED, PINK, .3)*glow*.5;
  // Scanlines, grain, vignette
  col *= .9 + .1*sin(gl_FragCoord.y*1.7);
  col += (hash(gl_FragCoord.xy + fract(uTime*7.)*91.) - .5)*.05;
  vec2 q = vUv - .5; col *= 1. - dot(q, q)*1.1;
  col = mix(col, vec3(col.r*.35 + col.b*.3, col.r*.55 + col.g, col.r*1.1 + col.b), uBreach);
  gl_FragColor = vec4(max(col, 0.), 1.);
}`;

export function stylize(video, canvas) {
  const gl = canvas.getContext('webgl', { antialias: false, alpha: false, premultipliedAlpha: false });
  if (!gl) return false;
  const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) console.warn(gl.getShaderInfoLog(s)); return s; };
  const p = gl.createProgram();
  gl.attachShader(p, sh(gl.VERTEX_SHADER, VS)); gl.attachShader(p, sh(gl.FRAGMENT_SHADER, FS)); gl.linkProgram(p); gl.useProgram(p);
  const buf = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, buf);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  const aPos = gl.getAttribLocation(p, 'aPos'); gl.enableVertexAttribArray(aPos); gl.vertexAttribPointer(aPos, 2, gl.FLOAT, false, 0, 0);
  const U = (n) => gl.getUniformLocation(p, n);
  const uTexel = U('uTexel'), uScale = U('uScale'), uOff = U('uOff'), uRes = U('uRes'), uTime = U('uTime'), uBreach = U('uBreach');
  const tex = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, tex);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);

  let w = 0, h = 0, dirty = true, visible = true, time = 0;
  const resize = () => {
    const r = canvas.getBoundingClientRect(); const k = Math.min(1.25, devicePixelRatio || 1);
    w = Math.min(1920, Math.round(r.width * k)); h = Math.round(r.height * (w / r.width));
    canvas.width = w; canvas.height = h; dirty = true;
  };
  resize(); addEventListener('resize', resize);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; }).observe(canvas);
  video.addEventListener('loadeddata', () => { dirty = true; });
  video.addEventListener('seeked', () => { dirty = true; });
  bus.addEventListener('breach', () => { dirty = true; });

  onFrame((y, dt) => {
    if (!visible || video.readyState < 2) return;
    if (video.paused && !dirty) return;
    dirty = false; time += dt;
    const vw = video.videoWidth, vh = video.videoHeight; if (!vw) return;
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, video);
    // object-fit: cover
    const ac = w / h, av = vw / vh;
    const sx = ac > av ? 1 : ac / av, sy = ac > av ? av / ac : 1;
    gl.viewport(0, 0, w, h);
    gl.uniform2f(uTexel, 1 / vw, 1 / vh); gl.uniform2f(uScale, sx, sy); gl.uniform2f(uOff, (1 - sx) / 2, (1 - sy) / 2);
    gl.uniform2f(uRes, w, h); gl.uniform1f(uTime, time); gl.uniform1f(uBreach, state.breach ? 1 : 0);
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
  });
  return true;
}
