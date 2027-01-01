/* WebGL painter for the homepage globe surface.
   Falls back silently: app.js keeps the canvas-2d globe if this cannot start. */

window.GlobePaint = (() => {
  const VERT = `
    attribute vec2 a_pos;
    varying vec2 v_uv;
    void main() {
      v_uv = a_pos * 0.5 + 0.5;
      gl_Position = vec4(a_pos, 0.0, 1.0);
    }
  `;

  let canvas = null;
  let gl = null;
  let program = null;
  let landTex = null;
  let buf = null;
  let uniforms = {};
  let active = false;
  let paused = false;
  let frozen = false;
  let time0 = 0;
  let pausedAt = 0;
  let raf = 0;
  let lastG = null;
  let lastRot = [0, 0, 0];
  let frameCb = null;
  let shaderSource = "";

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      gl.deleteShader(sh);
      return null;
    }
    return sh;
  }

  function makeProgram(fragSrc) {
    const vs = compile(gl.VERTEX_SHADER, VERT);
    const fs = compile(gl.FRAGMENT_SHADER, fragSrc);
    if (!vs || !fs) return null;
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.bindAttribLocation(prog, 0, "a_pos");
    gl.linkProgram(prog);
    gl.deleteShader(vs);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      gl.deleteProgram(prog);
      return null;
    }
    return prog;
  }

  function rasterizeLand(land) {
    const W = 2048, H = 1024;
    const c = document.createElement("canvas");
    c.width = W;
    c.height = H;
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#000";
    ctx.fillRect(0, 0, W, H);
    if (land) {
      const proj = d3.geoEquirectangular()
        .translate([W / 2, H / 2])
        .scale(W / (2 * Math.PI))
        .precision(0.2);
      const path = d3.geoPath(proj, ctx);
      ctx.fillStyle = "#fff";
      ctx.beginPath();
      path(land);
      ctx.fill();
      ctx.filter = "blur(1.15px)";
      ctx.drawImage(c, 0, 0);
      ctx.filter = "none";
    }
    return c;
  }

  function uploadLand(land) {
    const src = rasterizeLand(land);
    if (!landTex) landTex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, landTex);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, src);
  }

  function nowTime() {
    if (frozen) return 0;
    const t = paused ? pausedAt : performance.now();
    return (t - time0) / 1000;
  }

  function resize(G) {
    if (!active || !G || !G.W) return;
    const w = Math.round(G.W * G.dpr);
    const h = Math.round(G.H * G.dpr);
    if (canvas.width !== w || canvas.height !== h) {
      canvas.width = w;
      canvas.height = h;
    }
    canvas.style.width = G.W + "px";
    canvas.style.height = G.H + "px";
    lastG = G;
  }

  function draw(G, rot) {
    if (!active || !G || !G.W) return;
    lastG = G;
    lastRot = rot ? rot.slice() : lastRot;
    resize(G);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.useProgram(program);
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    gl.uniform2f(uniforms.u_resolution, canvas.width, canvas.height);
    gl.uniform2f(uniforms.u_center, G.cx, G.cy);
    gl.uniform1f(uniforms.u_radius, G.R);
    gl.uniform1f(uniforms.u_dpr, G.dpr);
    gl.uniform3f(uniforms.u_rot, lastRot[0], lastRot[1], lastRot[2] || 0);
    gl.uniform1f(uniforms.u_time, nowTime());
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, landTex);
    gl.uniform1i(uniforms.u_land, 0);
    gl.drawArrays(gl.TRIANGLES, 0, 6);
  }

  function tick() {
    raf = 0;
    if (!active || paused || frozen) return;
    if (frameCb) frameCb();
    raf = requestAnimationFrame(tick);
  }

  function startLoop() {
    if (!active || paused || frozen || raf) return;
    raf = requestAnimationFrame(tick);
  }

  function stopLoop() {
    if (raf) cancelAnimationFrame(raf);
    raf = 0;
  }

  function setPaused(next) {
    if (!active) return;
    if (next && !paused) {
      pausedAt = performance.now();
      paused = true;
      stopLoop();
      if (frameCb) frameCb();
    } else if (!next && paused) {
      time0 += performance.now() - pausedAt;
      paused = false;
      startLoop();
    }
  }

  function setFrozen(next) {
    frozen = !!next;
    if (frozen) stopLoop();
    else if (!paused) startLoop();
    if (frameCb) frameCb();
  }

  async function init(opts) {
    canvas = opts.canvas;
    frameCb = opts.onFrame || null;
    frozen = !!opts.frozen;
    try {
      gl = canvas.getContext("webgl", {
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
        preserveDrawingBuffer: true
      }) || canvas.getContext("experimental-webgl", {
        alpha: true,
        antialias: true,
        premultipliedAlpha: false,
        preserveDrawingBuffer: true
      });
    } catch (e) {
      gl = null;
    }
    if (!gl) return false;

    try {
      const res = await fetch("js/globe-paint.glsl");
      if (!res.ok) return false;
      shaderSource = await res.text();
    } catch (e) {
      return false;
    }

    program = makeProgram(shaderSource);
    if (!program) return false;

    buf = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buf);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([
      -1, -1, 1, -1, -1, 1,
      -1, 1, 1, -1, 1, 1
    ]), gl.STATIC_DRAW);

    uniforms = {
      u_resolution: gl.getUniformLocation(program, "u_resolution"),
      u_center: gl.getUniformLocation(program, "u_center"),
      u_radius: gl.getUniformLocation(program, "u_radius"),
      u_dpr: gl.getUniformLocation(program, "u_dpr"),
      u_rot: gl.getUniformLocation(program, "u_rot"),
      u_time: gl.getUniformLocation(program, "u_time"),
      u_land: gl.getUniformLocation(program, "u_land")
    };

    gl.disable(gl.DEPTH_TEST);
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA);

    uploadLand(opts.land || null);
    time0 = performance.now();
    pausedAt = time0;
    active = true;
    canvas.hidden = false;
    canvas.classList.add("is-on");

    canvas.addEventListener("webglcontextlost", e => {
      e.preventDefault();
      active = false;
      stopLoop();
      canvas.classList.remove("is-on");
      if (opts.onFallback) opts.onFallback();
    });

    if (!frozen) startLoop();
    return true;
  }

  return {
    init,
    draw,
    resize,
    setPaused,
    setFrozen,
    get active() { return active; }
  };
})();
