/* ── Nous Biscuit Camp — Seamless Dual-Phase Flow-Map River Renderer ────── */

/**
 * Renders seamless downstream flowing river water inside `riverBounds` using
 * WebGL1 Valve/Vlachos dual-phase flow advection over the active scenery bitmap,
 * `river_mask`, `river_flow`, and periodic `water_noise`.
 *
 * Gracefully falls back to a smooth Canvas2D multi-phase ripple advection pass
 * if WebGL is unavailable in the host renderer.
 */
export function createRiverRenderer({ riverBounds, maskImg, flowImg, noiseImg }) {
  const b = riverBounds || { u0: 0.40, v0: 0.40, u1: 1.0, v1: 1.0 }
  const outW = Math.max(128, Math.round((b.u1 - b.u0) * 960))
  const outH = Math.max(128, Math.round((b.v1 - b.v0) * 540))

  const canvas = document.createElement('canvas')
  canvas.width = outW
  canvas.height = outH

  let mode = 'none'
  let gl = null
  let prog = null
  let uLocs = null
  let texScene = null
  let texMask = null
  let texFlow = null
  let texNoise = null
  let sceneSourceRef = null
  let sceneVersionRef = -1
  let fallbackCtx = null
  let fallbackMaskCanvas = null
  let disposed = false

  const initWebGL = () => {
    try {
      const ctx = canvas.getContext('webgl', {
        alpha: true,
        premultipliedAlpha: false,
        antialias: false,
        depth: false,
        stencil: false,
        preserveDrawingBuffer: true
      })
      if (!ctx) return false

      const vsSrc = `
        attribute vec2 aPos;
        varying vec2 vUv;
        void main() {
          vUv = vec2(aPos.x * 0.5 + 0.5, 1.0 - (aPos.y * 0.5 + 0.5));
          gl_Position = vec4(aPos, 0.0, 1.0);
        }
      `

      const fsSrc = `
        precision mediump float;
        varying vec2 vUv;
        uniform sampler2D uScene;
        uniform sampler2D uMask;
        uniform sampler2D uFlow;
        uniform sampler2D uNoise;
        uniform vec4 uBounds;
        uniform float uTime;
        uniform float uSpeed;
        uniform float uNightness;
        uniform float uSunsetness;
        uniform float uWinter;

        void main() {
          float mask = texture2D(uMask, vUv).r;
          if (mask < 0.02) {
            gl_FragColor = vec4(0.0);
            return;
          }

          // Flow vector encoded in RG [0..1] -> [-1..1] (strictly downstream top->bottom)
          vec2 rawFlow = texture2D(uFlow, vUv).rg * 2.0 - 1.0;
          float flowLen = length(rawFlow);
          vec2 dir = flowLen > 0.04 ? normalize(rawFlow) : vec2(-0.18, 0.98);
          float speedScale = mix(0.65, 1.15, clamp(flowLen, 0.0, 1.0));

          // Valve/Vlachos Dual-Phase seamless advection (zero popping/reset seam!)
          float rate = uTime * uSpeed * speedScale;
          float p0 = fract(rate);
          float p1 = fract(rate + 0.5);
          float blend = abs(2.0 * p0 - 1.0);

          // Perspective-scaled noise tiling: tighter distant stream, broader foreground water
          float persp = mix(1.0, 0.52, vUv.y);
          vec2 nBase = vec2(vUv.x * 3.8, vUv.y * 3.2) * mix(1.35, 0.72, vUv.y);
          vec2 shift0 = dir * p0 * 0.95;
          vec2 shift1 = dir * p1 * 0.95;

          vec2 n0 = texture2D(uNoise, nBase - shift0).rg;
          vec2 n1 = texture2D(uNoise, nBase * 1.17 - shift1 + vec2(0.37, 0.19)).rg;
          float h0 = n0.r;
          float h1 = n1.r;
          float ripple = mix(h0, h1, blend);

          // Secondary fine cross-current shimmer (strictly downstream)
          vec2 f0 = texture2D(uNoise, nBase * 2.15 - dir * fract(rate * 1.45) * 1.15).rg;
          vec2 f1 = texture2D(uNoise, nBase * 2.15 - dir * fract(rate * 1.45 + 0.5) * 1.15 + vec2(0.51, 0.23)).rg;
          float fine = mix(f0.g, f1.g, abs(2.0 * fract(rate * 1.45) - 1.0));

          // Subtle refraction distortion keeping underlying river stones & color cohesive
          vec2 sceneUv = vec2(
            mix(uBounds.x, uBounds.z, vUv.x),
            mix(uBounds.y, uBounds.w, vUv.y)
          );
          vec2 refractOff = vec2(ripple - 0.5, fine - 0.5) * vec2(0.0085, 0.0070) * persp * mask;
          refractOff += dir * (ripple - 0.5) * 0.0065 * mask;
          vec2 sUv = clamp(sceneUv + refractOff, vec2(uBounds.x, uBounds.y), vec2(uBounds.z, uBounds.w));

          vec3 baseCol = texture2D(uScene, sUv).rgb;

          // Flowing specular crest glints & soft foam ribbons
          float crest = smoothstep(0.56, 0.88, ripple * 0.62 + fine * 0.45);
          float streak = smoothstep(0.64, 0.92, fine) * (0.45 + 0.55 * smoothstep(0.2, 0.85, flowLen));

          // Subtle bank-edge foam kiss where mask transitions gently
          float bankFoam = smoothstep(0.08, 0.38, mask) * (1.0 - smoothstep(0.45, 0.85, mask));
          float bankPulse = 0.55 + 0.45 * sin(uTime * 2.4 + ripple * 8.0);

          vec3 glintCol = vec3(0.90, 0.98, 1.0);
          glintCol = mix(glintCol, vec3(1.0, 0.86, 0.68), uSunsetness * 0.72);
          glintCol = mix(glintCol, vec3(0.74, 0.88, 1.0), uNightness * 0.78);
          if (uWinter > 0.5) {
            glintCol = mix(glintCol, vec3(0.92, 0.97, 1.0), 0.45);
          }

          float strength = mix(0.36, 0.22, uWinter);
          vec3 col = baseCol;
          col += glintCol * (crest * strength + streak * strength * 0.65) * mix(1.0, 0.82, uNightness * 0.45);
          col += glintCol * bankFoam * bankPulse * 0.14;

          // Crisp soft depth trough for realistic glossy resin water flow
          float trough = smoothstep(0.42, 0.08, ripple);
          col *= (1.0 - trough * 0.09);

          gl_FragColor = vec4(clamp(col, 0.0, 1.0), mask);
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

      const makeTex = (img, wrap = ctx.CLAMP_TO_EDGE) => {
        const t = ctx.createTexture()
        ctx.bindTexture(ctx.TEXTURE_2D, t)
        ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_S, wrap)
        ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_WRAP_T, wrap)
        ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MIN_FILTER, ctx.LINEAR)
        ctx.texParameteri(ctx.TEXTURE_2D, ctx.TEXTURE_MAG_FILTER, ctx.LINEAR)
        if (img) ctx.texImage2D(ctx.TEXTURE_2D, 0, ctx.RGBA, ctx.RGBA, ctx.UNSIGNED_BYTE, img)
        return t
      }

      texScene = makeTex(null, ctx.CLAMP_TO_EDGE)
      texMask = makeTex(maskImg, ctx.CLAMP_TO_EDGE)
      texFlow = makeTex(flowImg, ctx.CLAMP_TO_EDGE)
      texNoise = makeTex(noiseImg, ctx.REPEAT)

      uLocs = {
        uScene: ctx.getUniformLocation(program, 'uScene'),
        uMask: ctx.getUniformLocation(program, 'uMask'),
        uFlow: ctx.getUniformLocation(program, 'uFlow'),
        uNoise: ctx.getUniformLocation(program, 'uNoise'),
        uBounds: ctx.getUniformLocation(program, 'uBounds'),
        uTime: ctx.getUniformLocation(program, 'uTime'),
        uSpeed: ctx.getUniformLocation(program, 'uSpeed'),
        uNightness: ctx.getUniformLocation(program, 'uNightness'),
        uSunsetness: ctx.getUniformLocation(program, 'uSunsetness'),
        uWinter: ctx.getUniformLocation(program, 'uWinter')
      }

      ctx.uniform1i(uLocs.uScene, 0)
      ctx.uniform1i(uLocs.uMask, 1)
      ctx.uniform1i(uLocs.uFlow, 2)
      ctx.uniform1i(uLocs.uNoise, 3)
      ctx.uniform4f(uLocs.uBounds, b.u0, b.v0, b.u1, b.v1)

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
    fallbackMaskCanvas = document.createElement('canvas')
    fallbackMaskCanvas.width = outW
    fallbackMaskCanvas.height = outH
    const mctx = fallbackMaskCanvas.getContext('2d')
    if (mctx && maskImg) {
      mctx.drawImage(maskImg, 0, 0, outW, outH)
    }
    mode = 'canvas2d'
    return true
  }

  if (maskImg && flowImg && noiseImg) {
    if (!initWebGL()) initFallback2D()
  }

  return {
    bounds: b,
    getMode: () => mode,

    update(sceneSource, sceneVersion, clockSec, { nightness = 0, sunsetness = 0, winter = false } = {}) {
      if (disposed || !sceneSource || mode === 'none') return null

      if (mode === 'webgl' && gl && prog) {
        if (sceneSourceRef !== sceneSource || sceneVersionRef !== sceneVersion) {
          gl.activeTexture(gl.TEXTURE0)
          gl.bindTexture(gl.TEXTURE_2D, texScene)
          gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, sceneSource)
          sceneSourceRef = sceneSource
          sceneVersionRef = sceneVersion
        }

        gl.viewport(0, 0, outW, outH)
        gl.clearColor(0, 0, 0, 0)
        gl.clear(gl.COLOR_BUFFER_BIT)
        gl.useProgram(prog)
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, texScene)
        gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, texMask)
        gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, texFlow)
        gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, texNoise)
        gl.uniform1f(uLocs.uTime, clockSec)
        gl.uniform1f(uLocs.uSpeed, winter ? 0.18 : 0.36)
        gl.uniform1f(uLocs.uNightness, nightness)
        gl.uniform1f(uLocs.uSunsetness, sunsetness)
        gl.uniform1f(uLocs.uWinter, winter ? 1.0 : 0.0)
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4)
        return canvas
      }

      if (mode === 'canvas2d' && fallbackCtx) {
        fallbackCtx.clearRect(0, 0, outW, outH)
        fallbackCtx.globalCompositeOperation = 'source-over'
        const speed = winter ? 18 : 34
        const offY = (clockSec * speed) % outH
        if (noiseImg) {
          fallbackCtx.globalAlpha = winter ? 0.16 : 0.24
          fallbackCtx.drawImage(noiseImg, 0, offY - outH, outW, outH)
          fallbackCtx.drawImage(noiseImg, 0, offY, outW, outH)
        }
        if (fallbackMaskCanvas) {
          fallbackCtx.globalAlpha = 1
          fallbackCtx.globalCompositeOperation = 'destination-in'
          fallbackCtx.drawImage(fallbackMaskCanvas, 0, 0, outW, outH)
          fallbackCtx.globalCompositeOperation = 'source-over'
        }
        return canvas
      }

      return null
    },

    dispose() {
      disposed = true
      if (gl) {
        try {
          if (texScene) gl.deleteTexture(texScene)
          if (texMask) gl.deleteTexture(texMask)
          if (texFlow) gl.deleteTexture(texFlow)
          if (texNoise) gl.deleteTexture(texNoise)
          if (prog) gl.deleteProgram(prog)
          gl.getExtension('WEBGL_lose_context')?.loseContext()
        } catch {}
        gl = null
      }
      fallbackCtx = null
      fallbackMaskCanvas = null
      sceneSourceRef = null
    }
  }
}
