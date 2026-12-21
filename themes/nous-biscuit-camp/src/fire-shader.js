/* ── Nous Biscuit Camp — Realistic Organic Volumetric WebGL Fire Shader ───── */

/**
 * Renders natural, organic turbulent campfire flames on an offscreen WebGL1
 * canvas with a smooth curved elliptical base nestled inside the crossed logs
 * (ZERO flat/square bottom edge!). Gracefully falls back to a multi-layered
 * organic radial Canvas2D flame if WebGL is unavailable.
 */
export function createFireRenderer() {
  const W = 180
  const H = 200
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H

  let mode = 'none'
  let gl = null
  let prog = null
  let uTime = null
  let uIntensity = null
  let fallbackCtx = null
  let disposed = false

  const initWebGL = () => {
    try {
      const ctx = canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: false,
        antialias: true,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: true
      })
      if (!ctx) return false

      const vsSrc = `
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
          vUv = vec2(aPos.x * 0.5 + 0.5, aPos.y * 0.5 + 0.5);
          gl_Position = vec4(aPos, 0.0, 1.0);
        }
      `

      // Smooth 2D value-noise fBM volumetric campfire shader with curved elliptical base
      const fsSrc = `
        precision mediump float;
        varying vec2 vUv;
        uniform float uTime;
        uniform float uIntensity;

        float hash(vec2 p) {
          p = fract(p * vec2(123.34, 456.21));
          p += dot(p, p + 45.32);
          return fract(p.x * p.y);
        }

        float noise(vec2 p) {
          vec2 i = floor(p);
          vec2 f = fract(p);
          vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(
            mix(hash(i + vec2(0.0, 0.0)), hash(i + vec2(1.0, 0.0)), u.x),
            mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), u.x),
            u.y
          );
        }

        float fbm(vec2 p) {
          float v = 0.0;
          float a = 0.52;
          for (int i = 0; i < 4; i++) {
            v += a * noise(p);
            p = p * 2.07 + vec2(1.7, 9.2);
            a *= 0.5;
          }
          return v;
        }

        void main() {
          if (uIntensity <= 0.01) {
            gl_FragColor = vec4(0.0);
            return;
          }

          // Center horizontally, lift base gently above bottom edge so ZERO border clips!
          vec2 uv = vUv;
          float x = (uv.x - 0.5) * 2.15;
          float y = (uv.y - 0.22) / 0.76; // y=0 at ember base center, y=1 near upper tip

          // Soft organic oval fade below the ember center (ZERO flat horizontal cut!)
          float baseEll = length(vec2(x * 1.15, min(0.0, y) * 3.1));
          float bottomMask = 1.0 - smoothstep(0.32, 0.88, baseEll);
          if (bottomMask <= 0.002) {
            gl_FragColor = vec4(0.0);
            return;
          }

          // Soft outer edge fade on left, right & top so canvas rectangle is NEVER visible
          float edgeMask = smoothstep(0.0, 0.14, uv.x) * smoothstep(1.0, 0.86, uv.x)
                         * smoothstep(0.0, 0.14, uv.y) * smoothstep(1.0, 0.84, uv.y);

          float t = uTime;
          // Upward-advected turbulent noise with gentle side-to-side breeze curl
          vec2 nUv = vec2(x * 1.75, y * 2.15 - t * 2.35);
          float warp = fbm(vec2(x * 1.5 + t * 0.45, y * 1.8 - t * 1.75)) - 0.5;
          float n1 = fbm(nUv + vec2(warp * 0.85, 0.0));
          float n2 = fbm(vec2(x * 3.1 - warp * 0.6, y * 3.4 - t * 3.4) + vec2(4.2, 1.8));
          float turb = mix(n1, n2, 0.38);

          // Sway increases naturally with height while base stays anchored on the logs
          float sway = warp * 0.42 * smoothstep(0.0, 0.85, max(0.0, y))
                     + sin(t * 2.8 + y * 3.0) * 0.05 * max(0.0, y);
          float dx = x + sway;

          // Curved teardrop / hearth envelope (wider rounded belly nestled on logs, tapering tips)
          float h = max(0.0, y);
          float width = mix(0.68, 0.06, pow(clamp(h, 0.0, 1.0), 0.78));
          width *= (0.85 + 0.15 * sin(t * 6.5) * smoothstep(0.1, 0.6, h));
          float shape = 1.0 - smoothstep(width * 0.32, width * 1.05, abs(dx));

          // Vertical energy dropoff with licking flame tongues from turbulence
          float heightMask = 1.0 - smoothstep(0.10, 0.96, h + (turb - 0.52) * 0.68);

          // Glowing rounded ember base right inside the crossed logs
          float emberGlow = exp(-dot(vec2(x * 1.45, (uv.y - 0.24) * 5.2), vec2(x * 1.45, (uv.y - 0.24) * 5.2))) * 0.78;

          float heat = shape * heightMask * (0.45 + 0.95 * turb) * bottomMask;
          heat = max(heat, emberGlow * edgeMask * 0.68);
          heat = clamp(heat * uIntensity, 0.0, 1.4);

          // Physically inspired blackbody campfire ramp (deep crimson -> rich orange -> bright gold -> warm white core)
          vec3 cDeep = vec3(0.76, 0.11, 0.02);
          vec3 cMid  = vec3(1.00, 0.42, 0.06);
          vec3 cGold = vec3(1.00, 0.79, 0.24);
          vec3 cCore = vec3(1.00, 0.97, 0.82);

          vec3 col = mix(cDeep, cMid, smoothstep(0.14, 0.44, heat));
          col = mix(col, cGold, smoothstep(0.42, 0.72, heat));
          col = mix(col, cCore, smoothstep(0.72, 1.08, heat));

          float alpha = smoothstep(0.10, 0.42, heat) * edgeMask;
          // Ensure gentle soft wisps stay luminous without murky grey edges
          alpha *= mix(0.78, 1.0, smoothstep(0.32, 0.85, heat));

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), clamp(alpha, 0.0, 0.96));
        }
      `

      const compile = (type, src) => {
        const sh = ctx.createShader(type)
        ctx.shaderSource(sh, src)
        ctx.compileShader(sh)
        if (!ctx.getShaderParameter(sh, ctx.COMPILE_STATUS)) {
          ctx.deleteShader(sh)
          return null
        }
        return sh
      }
      const vs = compile(ctx.VERTEX_SHADER, vsSrc)
      const fs = compile(ctx.FRAGMENT_SHADER, fsSrc)
      if (!vs || !fs) return false

      const program = ctx.createProgram()
      ctx.attachShader(program, vs)
      ctx.attachShader(program, fs)
      ctx.linkProgram(program)
      ctx.deleteShader(vs)
      ctx.deleteShader(fs)
      if (!ctx.getProgramParameter(program, ctx.LINK_STATUS)) {
        ctx.deleteProgram(program)
        return false
      }

      const buf = ctx.createBuffer()
      ctx.bindBuffer(ctx.ARRAY_BUFFER, buf)
      ctx.bufferData(ctx.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), ctx.STATIC_DRAW)
      ctx.useProgram(program)
      const aPos = ctx.getAttribLocation(program, 'aPos')
      ctx.enableVertexAttribArray(aPos)
      ctx.vertexAttribPointer(aPos, 2, ctx.FLOAT, false, 0, 0)

      uTime = ctx.getUniformLocation(program, 'uTime')
      uIntensity = ctx.getUniformLocation(program, 'uIntensity')

      gl = ctx
      prog = program
      mode = 'webgl'
      return true
    } catch {
      return false
    }
  }

  const initFallback2D = () => {
    fallbackCtx = canvas.getContext('2d')
    if (!fallbackCtx) return false
    mode = 'canvas2d'
    return true
  }

  if (!initWebGL()) initFallback2D()

  return {
    width: W,
    height: H,
    getMode: () => mode,

    update(clockSec, intensity = 1.0) {
      if (disposed || mode === 'none' || intensity <= 0.01) return null

      if (mode === 'webgl' && gl && prog) {
        gl.viewport(0, 0, W, H)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.useProgram(prog)
        gl.uniform1f(uTime, clockSec)
        gl.uniform1f(uIntensity, intensity)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        return canvas
      }

      if (mode === 'canvas2d' && fallbackCtx) {
        const ctx = fallbackCtx
        ctx.clearRect(0, 0, W, H)
        ctx.save()
        ctx.globalCompositeOperation = 'lighter'
        for (let i = 0; i < 6; i++) {
          const ph = clockSec * (6 + i * 0.9) + i * 1.3
          const cx = W * 0.5 + Math.sin(ph) * (10 + i * 2)
          const cy = H * (0.72 - i * 0.075) + Math.cos(ph * 1.4) * 5
          const rx = (34 - i * 3.8) * intensity
          const ry = (38 - i * 3.2) * intensity
          const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, Math.max(rx, ry))
          g.addColorStop(0, i < 2 ? 'rgba(255,244,185,0.72)' : 'rgba(255,152,42,0.58)')
          g.addColorStop(0.55, 'rgba(240,86,20,0.28)')
          g.addColorStop(1, 'rgba(200,32,8,0)')
          ctx.fillStyle = g
          ctx.beginPath()
          ctx.ellipse(cx, cy, Math.max(4, rx), Math.max(4, ry), 0, 0, Math.PI * 2)
          ctx.fill()
        }
        ctx.restore()
        return canvas
      }

      return null
    },

    dispose() {
      disposed = true
      if (gl) {
        try {
          if (prog) gl.deleteProgram(prog)
          gl.getExtension('WEBGL_lose_context')?.loseContext()
        } catch {}
        gl = null
      }
      fallbackCtx = null
    }
  }
}
