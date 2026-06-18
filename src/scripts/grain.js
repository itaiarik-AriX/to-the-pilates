import { Renderer, Program, Mesh, Triangle } from 'ogl';

export function initGrain(canvas) {
  if (!canvas) return;

  const renderer = new Renderer({ canvas, alpha: true, dpr: 1 });
  const gl = renderer.gl;

  const geometry = new Triangle(gl);

  const program = new Program(gl, {
    vertex: `
      attribute vec2 uv;
      attribute vec2 position;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        gl_Position = vec4(position, 0.0, 1.0);
      }
    `,
    fragment: `
      precision highp float;
      varying vec2 vUv;
      uniform float uTime;
      uniform vec2 uRes;

      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453);
      }

      void main() {
        vec2 px = vUv * uRes;
        float n = hash(px + uTime * 60.0);
        // For multiply blend on cream bg: output values near 1.0 (no darkening) with slight variation
        float grain = 0.94 + (n * 0.06);
        gl_FragColor = vec4(grain, grain, grain, 1.0);
      }
    `,
    uniforms: {
      uTime: { value: 0 },
      uRes: { value: [window.innerWidth, window.innerHeight] },
    },
    transparent: true,
  });

  const mesh = new Mesh(gl, { geometry, program });

  const resize = () => {
    renderer.setSize(window.innerWidth, window.innerHeight);
    program.uniforms.uRes.value = [window.innerWidth, window.innerHeight];
  };
  resize();
  window.addEventListener('resize', resize);

  let raf;
  const loop = (t) => {
    program.uniforms.uTime.value = t * 0.001;
    renderer.render({ scene: mesh });
    raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  return () => {
    cancelAnimationFrame(raf);
    window.removeEventListener('resize', resize);
  };
}
