import * as THREE from 'three';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';

/**
 * Single full-screen "film look" pass, run after OutputPass (display space):
 * gentle S-curve, split toning (teal shadows / warm highlights), edge chromatic aberration,
 * vignette and fine animated grain. One texture fetch ×3 + ALU, cheap on mobile GPUs.
 */
export function createGradingPass(opts: { mobile: boolean }): ShaderPass {
  const pass = new ShaderPass({
    name: 'CyberblokGrading',
    uniforms: {
      tDiffuse: { value: null },
      uTime: { value: 0 },
      uVignette: { value: 0.32 },
      uGrain: { value: opts.mobile ? 0.025 : 0.035 },
      uAberration: { value: opts.mobile ? 0.0 : 0.0016 },
      uContrast: { value: 0.12 },
      uShadowTint: { value: new THREE.Vector3(0.93, 1.0, 1.07) },
      uHighlightTint: { value: new THREE.Vector3(1.05, 1.0, 0.94) },
      uSaturation: { value: 1.06 },
      /** Cutscene colour multiplier (red alarm, purple pulse); 1,1,1 = none. */
      uFxTint: { value: new THREE.Vector3(1, 1, 1) },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tDiffuse;
      uniform float uTime;
      uniform float uVignette;
      uniform float uGrain;
      uniform float uAberration;
      uniform float uContrast;
      uniform vec3 uShadowTint;
      uniform vec3 uHighlightTint;
      uniform float uSaturation;
      uniform vec3 uFxTint;
      varying vec2 vUv;

      float hash(vec2 p) {
        p = fract(p * vec2(123.34, 456.21));
        p += dot(p, p + 45.32);
        return fract(p.x * p.y);
      }

      void main() {
        vec2 c = vUv - 0.5;
        float r2 = dot(c, c);
        vec3 col;
        if (uAberration > 0.0) {
          vec2 off = c * uAberration * r2 * 4.0;
          col.r = texture2D(tDiffuse, vUv + off).r;
          col.g = texture2D(tDiffuse, vUv).g;
          col.b = texture2D(tDiffuse, vUv - off).b;
        } else {
          col = texture2D(tDiffuse, vUv).rgb;
        }
        // S-curve contrast around mid grey
        col = mix(col, col * col * (3.0 - 2.0 * col), uContrast);
        // split toning by luminance
        float l = dot(col, vec3(0.2126, 0.7152, 0.0722));
        vec3 tint = mix(uShadowTint, uHighlightTint, smoothstep(0.15, 0.75, l));
        col *= tint * uFxTint;
        // saturation
        col = mix(vec3(l), col, uSaturation);
        // vignette
        float v = 1.0 - uVignette * smoothstep(0.08, 0.55, r2 * 1.6);
        col *= v;
        // grain (stronger in shadows, like film)
        float n = hash(vUv * vec2(1920.0, 1080.0) + fract(uTime * 13.7)) - 0.5;
        col += n * uGrain * (1.0 - l * 0.6);
        gl_FragColor = vec4(clamp(col, 0.0, 1.0), 1.0);
      }
    `,
  });
  return pass;
}
