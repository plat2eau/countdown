(() => {
  function initLiquidChrome() {
    document.querySelectorAll('.art canvas:not([data-chrome-ready])').forEach((canvas) => {
    canvas.dataset.chromeReady = 'true';
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const gl = canvas.getContext('webgl', { antialias: false });
  if (!gl) return;

  const program = gl.createProgram();
  function shader(type, source) {
    const stage = gl.createShader(type);
    gl.shaderSource(stage, source);
    gl.compileShader(stage);
    if (!gl.getShaderParameter(stage, gl.COMPILE_STATUS)) {
      throw new Error(gl.getShaderInfoLog(stage));
    }
    gl.attachShader(program, stage);
    gl.deleteShader(stage);
  }
  shader(gl.VERTEX_SHADER, `
    attribute vec2 position;
    void main() { gl_Position = vec4(position, 0., 1.); }
  `);
  shader(gl.FRAGMENT_SHADER, `
    precision highp float;
    uniform vec2 size;
    uniform float preserveAspect;
    uniform float t;

    float light(float d, float width) {
      return 1. / (1. + d*d/(width*width));
    }
    // Project three interlocking, elliptical tubes. The frontmost
    // circular cross-section supplies both the depth and surface normal.
    void loopSurface(vec2 p, vec2 radii, float angle, float phase,
                     float thickness, inout vec4 hit) {
      float c = cos(angle), s = sin(angle);
      mat2 rotation = mat2(c,s,-s,c);
      vec2 q = p * rotation / radii;
      float len = max(length(q), .001);
      vec2 dir = q / len;
      float wave = dir.x*sin(phase) + dir.y*cos(phase);
      float ripple = sin(4.*wave + phase + dir.x*2.);
      vec2 grad = dir / radii;
      float d = (len - 1. - .085*ripple) / max(length(grad),.01);
      float radius = thickness*(1. + .25*wave + .12*ripple);
      if (abs(d) >= radius) return;
      float z = sqrt(radius*radius-d*d);
      float depth = z + .38*wave + .1*ripple;
      if (depth <= hit.w) return;
      vec2 normal = rotation * normalize(grad);
      vec2 tangent = vec2(-normal.y,normal.x);
      float bend = .14*sin(5.*wave+phase) + .09*sin(17.*d+4.*wave+t)
        + .037*sin(39.*d+7.*wave-t) + .012*sin(82.*d+12.*wave+t);
      hit = vec4(normalize(vec3(normal*d/radius + tangent*bend,z/radius)),depth);
    }
    vec3 metal(vec2 p) {
      vec4 hit = vec4(0.,0.,0.,-2.);
      loopSurface(p-vec2(-.38,.04),vec2(.79,.61),-.53+.18*sin(t),t*.65,.29,hit);
      loopSurface(p-vec2(.56,.05),vec2(.54,1.01),.36+.18*cos(t),2.1+t*.55,.32,hit);
      loopSurface(p-vec2(-.08,-.58),vec2(.87,.49),.32+.23*sin(t+.5),4.+t*.73,.31,hit);
      if (hit.w < -1.) return vec3(.002,.005,.012);
      vec3 r = reflect(normalize(vec3(.24*p,-1.)),hit.xyz);
      float u = r.y + .38*r.x + .22*sin(4.*r.x+t) + .15*r.z;
      float v = r.x - .42*r.z + .12*cos(5.*r.y-t);
      vec3 color = vec3(.005,.012,.03);
      color += vec3(.38,.54,.74)*light(u-.56,.21);
      color += vec3(1.1,1.22,1.32)*light(u-.54,.07);
      color += vec3(.65,.9,1.)*light(v+.58,.085);
      color += vec3(.01,.13,1.4)*light(u+.48,.16);
      color += vec3(.01,.44,1.3)*light(v-.42,.069);
      color += vec3(.19,1.,1.3)*light(u+.39,.022);
      color += vec3(.74,1.,.02)*light(v+.16,.058);
      color += vec3(.86,1.,.58)*light(v+.195,.016);
      color += vec3(.58,.8,1.)*light(u+.83,.012);
      color *= .62+.56*smoothstep(-.35,.42,hit.w);
      return color * (0.14 + 1.05*color);
    }
    void main() {
      vec2 p = gl_FragCoord.xy / size * 2. - 1.;
      p.x *= mix(1., size.x / size.y, preserveAspect);
      p *= mix(1., 1.35 * size.y / size.x, preserveAspect);
      gl_FragColor = vec4(metal(p), 1.);
    }
  `);
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1,-1, 3,-1, -1,3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'position');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);
  const size = gl.getUniformLocation(program, 'size');
  const preserveAspect = gl.getUniformLocation(program, 'preserveAspect');
  gl.uniform1f(preserveAspect, canvas.closest('.pass-header-edge') ? 1 : 0);
  const time = gl.getUniformLocation(program, 't');
  new ResizeObserver(() => {
    const scale = Math.min(devicePixelRatio, 1.5, 1100 / Math.max(canvas.clientWidth, canvas.clientHeight));
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, canvas.width, canvas.height);
    update();
  }).observe(canvas);
  const interval = 1000 / 60;
  let frame, next = 0;
  function draw(now) {
    frame = requestAnimationFrame(draw);
    if (now + 0.5 < next) return;
    next = (now - next >= interval ? now : next) + interval;
    gl.uniform1f(time, now * .00038);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
  function update() {
    cancelAnimationFrame(frame);
    if (document.hidden) return;
    if (reduced.matches) {
      gl.uniform1f(time, 0);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    } else {
      frame = requestAnimationFrame(draw);
    }
  }
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
  update();
  });
  }
  window.initLiquidChrome = initLiquidChrome;
  initLiquidChrome();
})();
