(() => {
  const canvas = document.querySelector('.art canvas');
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
    uniform float t;

    // Several travelling waves displace a curved metal surface.
    float surface(vec2 p) {
      float a = sin(p.y*3.2 + t) + .5*cos(p.x*4. - t*.7);
      float b = sin(p.x*3. + p.y*2. + a + t*.6);
      return .25*a + .18*b + .09*sin(p.x*6. - p.y*3. + 2.*b - t)
        + .035*cos(10.*p.y + 3.*a + 2.*b + t*.8)
        + .014*sin(15.*p.x + 8.*p.y + 4.*b - t*.5);
    }
    float light(float d, float width) {
      return 1. / (1. + d*d/(width*width));
    }
    void main() {
      vec2 p = (gl_FragCoord.xy - size*.5) / min(size.x,size.y)*2.;
      vec2 e = vec2(.002,0.);
      float h = surface(p);
      vec3 n = normalize(vec3(h-surface(p+e), h-surface(p+e.yx), e.x));
      vec3 r = reflect(normalize(vec3(p*.25,-1.)), n);
      // Reflected softboxes and narrow blue and lime strip lights.
      float s = r.y + .32*r.x - .22*r.z;
      float v = r.x - .48*r.y + .25*r.z;
      vec3 c = vec3(.018,.028,.055);
      c += vec3(.48,.64,.78)*light(s-.48,.18);
      c += vec3(.9,1.,1.)*light(s-.38,.036);
      c += vec3(.32,.52,.69)*light(v+.38,.12);
      c += vec3(.8,.96,1.)*light(v+.48,.018);
      c += vec3(.01,.18,1.2)*light(s+.5,.078);
      c += vec3(.02,.76,1.)*light(s+.59,.012);
      c += vec3(.72,1.,.015)*light(v-.72,.042);
      c *= .62 + .38*smoothstep(-.4,.4,h);
      gl_FragColor = vec4(c,1.);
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
  const time = gl.getUniformLocation(program, 't');
  new ResizeObserver(() => {
    const scale = Math.min(devicePixelRatio, 1.5, 1100 / Math.max(canvas.clientWidth, canvas.clientHeight));
    canvas.width = Math.round(canvas.clientWidth * scale);
    canvas.height = Math.round(canvas.clientHeight * scale);
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.uniform2f(size, canvas.width, canvas.height);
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
    if (!document.hidden && !reduced.matches) frame = requestAnimationFrame(draw);
  }
  document.addEventListener('visibilitychange', update);
  reduced.addEventListener('change', update);
  update();
})();
