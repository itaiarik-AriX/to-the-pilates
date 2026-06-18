import { Renderer, Camera, Transform, Program, Mesh, Sphere, Vec3 } from 'ogl';

export function initFloatingShape(canvas) {
  if (!canvas) return;

  const renderer = new Renderer({
    canvas,
    alpha: true,
    dpr: Math.min(window.devicePixelRatio, 2),
    antialias: true,
  });
  const gl = renderer.gl;

  const camera = new Camera(gl, { fov: 35 });
  camera.position.set(0, 0, 5);

  const scene = new Transform();
  const geometry = new Sphere(gl, { radius: 1, widthSegments: 64, heightSegments: 64 });

  const program = new Program(gl, {
    vertex: `
      attribute vec3 position;
      attribute vec3 normal;
      uniform mat4 modelViewMatrix;
      uniform mat4 projectionMatrix;
      uniform mat3 normalMatrix;
      uniform float uTime;
      varying vec3 vNormal;
      varying vec3 vPos;

      // Simple 3D noise
      float hash(vec3 p) {
        return fract(sin(dot(p, vec3(12.9898, 78.233, 37.719))) * 43758.5453);
      }

      void main() {
        vNormal = normalize(normalMatrix * normal);
        vPos = position;
        vec3 p = position;
        // Slow breathing/morphing distortion
        float noise = sin(uTime * 0.4 + position.x * 1.5 + position.y * 1.2) * 0.08;
        p += normal * noise;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
      }
    `,
    fragment: `
      precision highp float;
      varying vec3 vNormal;
      varying vec3 vPos;
      uniform vec3 uColorA;
      uniform vec3 uColorB;
      uniform vec3 uColorC;
      uniform float uTime;

      void main() {
        // Fresnel-like edge glow
        float fresnel = pow(1.0 - max(dot(vNormal, vec3(0.0, 0.0, 1.0)), 0.0), 2.0);
        // Gradient from bottom to top
        float gradY = (vPos.y + 1.0) * 0.5;
        // Color mixing
        vec3 col = mix(uColorA, uColorB, gradY);
        col = mix(col, uColorC, fresnel * 0.6);
        gl_FragColor = vec4(col, 0.5);
      }
    `,
    uniforms: {
      uTime: { value: 0 },
      uColorA: { value: new Vec3(0.97, 0.95, 0.92) }, // warm cream center
      uColorB: { value: new Vec3(0.45, 0.65, 0.65) }, // soft teal
      uColorC: { value: new Vec3(0.18, 0.42, 0.42) }, // deep teal edge
    },
    transparent: true,
  });

  const mesh = new Mesh(gl, { geometry, program });
  mesh.setParent(scene);
  mesh.scale.set(1.4, 1.4, 1.4);

  let mx = 0, my = 0;
  let tmx = 0, tmy = 0;

  window.addEventListener('pointermove', (e) => {
    tmx = (e.clientX / window.innerWidth - 0.5) * 0.6;
    tmy = (e.clientY / window.innerHeight - 0.5) * 0.6;
  }, { passive: true });

  const resize = () => {
    renderer.setSize(canvas.clientWidth, canvas.clientHeight);
    camera.perspective({ aspect: canvas.clientWidth / canvas.clientHeight });
  };
  resize();
  window.addEventListener('resize', resize);

  let raf;
  let visible = true;
  const loop = (t) => {
    program.uniforms.uTime.value = t * 0.001;
    // Lerp mouse to smooth follow
    mx += (tmx - mx) * 0.04;
    my += (tmy - my) * 0.04;
    mesh.rotation.y = mx;
    mesh.rotation.x = -my;
    mesh.rotation.z += 0.0008;
    renderer.render({ scene, camera });
    if (visible) raf = requestAnimationFrame(loop);
  };
  raf = requestAnimationFrame(loop);

  // Pause when off-screen
  const io = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible && !raf) raf = requestAnimationFrame(loop);
  });
  io.observe(canvas);

  return () => {
    cancelAnimationFrame(raf);
    io.disconnect();
    window.removeEventListener('resize', resize);
  };
}
