import { WIDTH, HEIGHT, PLAYER } from './game.mjs';

const PITCH = 0.17;
const YAW = -0.25;
const BOARD_BOTTOM = 0.93;
const FACE = 0.27;
const SEGMENTS = 40;
const TAU = 2 * Math.PI;

const COLORS = {
  face: [0.34, 0.31, 0.94],
  rim: [0.40, 0.37, 1],
  edge: [0.27, 0.23, 0.78],
  slot: [0.16, 0.13, 0.53],
  foot: [0.27, 0.23, 0.76],
  coral: [1, 0.36, 0.31],
  coralRim: [1, 0.57, 0.50],
  gold: [1, 0.71, 0.19],
  goldRim: [1, 0.83, 0.39],
  win: [1, 0.95, 0.77],
};

const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const subtract = (a, b) => a.map((value, index) => value - b[index]);
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const normal = (a, b, c) => {
  const vector = cross(subtract(b, a), subtract(c, a));
  return vector.map(value => value / Math.hypot(...vector));
};
const coord = (column, row) => [column - 3, BOARD_BOTTOM + row + 0.5];

function triangle(vertices, points, color, normals) {
  for (const [index, point] of points.entries()) {
    vertices.push(...point, ...normals[index], ...color);
  }
}

function quad(vertices, a, b, c, d, color, normals) {
  const n = normals ?? Array(4).fill(normal(a, b, c));
  triangle(vertices, [a, b, c], color, [n[0], n[1], n[2]]);
  triangle(vertices, [a, c, d], color, [n[0], n[2], n[3]]);
}

function bands(vertices, rings, colors, normals) {
  for (let ring = 0; ring < rings.length - 1; ring++) {
    for (let index = 0; index < rings[ring].length; index++) {
      const next = (index + 1) % rings[ring].length;
      const n = normals && [normals[ring][index], normals[ring][next], normals[ring + 1][next], normals[ring + 1][index]];
      quad(vertices, rings[ring][index], rings[ring][next], rings[ring + 1][next], rings[ring + 1][index], colors[ring], n);
    }
  }
}

const angles = Array.from({ length: SEGMENTS }, (_, index) => {
  const angle = index * TAU / SEGMENTS;
  return [Math.cos(angle), Math.sin(angle)];
});

function slot(vertices, x, y) {
  const profiles = [
    [0.5, FACE, 0, 1, true],
    [0.435, FACE, 0, 1],
    [0.409, FACE - 0.012, -0.45, 0.89],
    [0.38, FACE - 0.059, -0.95, 0.31],
    [0.38, -FACE + 0.059, -1, 0],
    [0.409, -FACE + 0.012, -0.45, -0.89],
    [0.435, -FACE, 0, -1],
    [0.5, -FACE, 0, -1, true],
  ];

  const rings = profiles.map(([radius, z, , , square]) => angles.map(([u, v]) => {
    const length = square ? radius / Math.max(Math.abs(u), Math.abs(v)) : radius;
    return [x + u * length, y + v * length, z];
  }));
  const normals = profiles.map(([, , slope, z]) => angles.map(([u, v]) => [u * slope, v * slope, z]));
  bands(vertices, rings, [COLORS.face, COLORS.rim, COLORS.edge, COLORS.slot, COLORS.edge, COLORS.rim, COLORS.face], normals);
}

function roundedRing(x, y, z, width, height, radius) {
  const corners = [[1, 1], [-1, 1], [-1, -1], [1, -1]];
  return corners.flatMap(([dx, dy], corner) => Array.from({ length: 6 }, (_, step) => {
    const angle = (corner + step / 5) * TAU / 4;
    return [
      x + dx * (width / 2 - radius) + Math.cos(angle) * radius,
      y + dy * (height / 2 - radius) + Math.sin(angle) * radius,
      z,
    ];
  }));
}

function roundedBox(vertices, x, y, z, width, height, depth, radius, bevel, color) {
  const profiles = [
    [z - depth / 2, bevel],
    [z - depth / 2 + bevel, 0],
    [z + depth / 2 - bevel, 0],
    [z + depth / 2, bevel],
  ];
  const rings = profiles.map(([plane, offset]) => roundedRing(
    x, y, plane, width - 2 * offset, height - 2 * offset, radius - offset,
  ));

  bands(vertices, rings, [color, color, color]);
  for (const [ring, nz] of [[rings[0], -1], [rings[3], 1]]) {
    for (let i = 0; i < ring.length; i++) {
      triangle(vertices, [[x, y, ring[0][2]], ring[i], ring[(i + 1) % ring.length]], color, Array(3).fill([0, 0, nz]));
    }
  }
}

function disc(piece, indicator = false) {
  const own = piece === PLAYER;
  const fill = own ? COLORS.coral : COLORS.gold;
  const edge = own ? COLORS.coralRim : COLORS.goldRim;
  const profiles = indicator
    ? [[0.305, 0.115, 0, 1], [0.336, 0.115, 0, 1]]
    : [[0.002, -0.093, 0, -1], [0.322, -0.093, 0, -1], [0.363, -0.068, 0.85, -0.52],
       [0.363, 0.076, 0.96, 0.27], [0.337, 0.116, 0.58, 0.82], [0.314, 0.125, 0, 1],
       [0.299, 0.108, -0.6, 0.8], [0.002, 0.108, 0, 1]];
  const rings = profiles.map(([radius, z]) => angles.map(([u, v]) => [u * radius, v * radius, z]));
  const normals = profiles.map(([, , slope, z]) => angles.map(([u, v]) => [u * slope, v * slope, z]));
  const vertices = [];
  bands(vertices, rings, indicator ? [edge] : [fill, edge, fill, fill, edge, edge, fill], normals);
  return vertices;
}

function buildModel() {
  const geometry = [];
  for (let column = 0; column < WIDTH; column++) {
    for (let row = 0; row < HEIGHT; row++) {
      slot(geometry, ...coord(column, row));
    }
  }
  for (const side of [-1, 1]) {
    const x = side * 3.54;
    roundedBox(geometry, x, 3.75, 0, 0.19, 6.46, 0.66, 0.09, 0.035, COLORS.edge);
    roundedBox(geometry, x, 0.80, 0, 0.28, 1.42, 0.68, 0.12, 0.035, COLORS.edge);
    roundedBox(geometry, side * 3.31, 0.19, 0.13, 1.10, 0.32, 1.82, 0.15, 0.046, COLORS.foot);
  }
  roundedBox(geometry, 0, 7.00, 0, 7.20, 0.22, 0.68, 0.10, 0.040, COLORS.rim);
  roundedBox(geometry, 0, 0.91, 0.015, 7.18, 0.20, 0.65, 0.09, 0.038, COLORS.edge);
  return geometry;
}

const vertexSource = `
  precision mediump float;
  attribute vec3 aPoint;
  attribute vec3 aNormal;
  attribute vec3 aColor;
  uniform vec3 uRight;
  uniform vec3 uUp;
  uniform vec3 uEye;
  uniform vec2 uScale;
  uniform vec3 uOffset;
  uniform mat3 uRotation;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vPoint;
  void main() {
    vec3 p = uRotation * aPoint + uOffset - vec3(0., 3.59, 0.);
    gl_Position = vec4(vec2(dot(p, uRight), dot(p, uUp)) * uScale, -dot(p, uEye) * .075, 1.);
    vNormal = uRotation * aNormal;
    vColor = aColor;
    vPoint = p;
  }
`;

const fragmentSource = `
  precision mediump float;
  uniform vec3 uEye;
  uniform vec3 uTint;
  uniform float uAlpha;
  varying vec3 vNormal;
  varying vec3 vColor;
  varying vec3 vPoint;
  void main() {
    vec3 n = normalize(vNormal);
    vec3 light = normalize(vec3(-.57, .81, .96));
    float diffuse = max(0., dot(n, light));
    float soft = max(0., dot(n, normalize(vec3(.85, .4, .12))));
    float specular = pow(max(0., dot(n, normalize(light + uEye))), 32.);
    float height = clamp((vPoint.y + 3.6) / 7.2, 0., 1.);
    float grain = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) * .016;
    vec3 color = vColor * (.47 + diffuse * .51 + soft * .15 + height * .075 + grain) + specular * .15;
    gl_FragColor = vec4(mix(color, uTint, uTint.r * .3), uAlpha);
  }
`;

function shader(gl, type, source) {
  const result = gl.createShader(type);
  gl.shaderSource(result, source);
  gl.compileShader(result);
  if (!gl.getShaderParameter(result, gl.COMPILE_STATUS)) {
    throw new Error(gl.getShaderInfoLog(result));
  }
  return result;
}

function makeRenderer(canvas) {
  const gl = canvas.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: false });
  if (!gl) return null;
  const program = gl.createProgram();
  gl.attachShader(program, shader(gl, gl.VERTEX_SHADER, vertexSource));
  gl.attachShader(program, shader(gl, gl.FRAGMENT_SHADER, fragmentSource));
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(program));
  gl.useProgram(program);
  gl.enable(gl.DEPTH_TEST);
  gl.enable(gl.BLEND);
  gl.blendFuncSeparate(gl.SRC_ALPHA, gl.ONE_MINUS_SRC_ALPHA, gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
  gl.clearColor(0, 0, 0, 0);

  const attributes = ['aPoint', 'aNormal', 'aColor'].map(name => gl.getAttribLocation(program, name));
  for (const attribute of attributes) gl.enableVertexAttribArray(attribute);
  const uniforms = Object.fromEntries(
    ['uRight', 'uUp', 'uEye', 'uScale', 'uOffset', 'uRotation', 'uTint', 'uAlpha']
      .map(name => [name, gl.getUniformLocation(program, name)]),
  );

  function mesh(geometry) {
    const buffer = gl.createBuffer();
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(geometry), gl.STATIC_DRAW);
    return { buffer, count: geometry.length / 9 };
  }

  const model = mesh(buildModel());
  const coral = mesh(disc(PLAYER));
  const gold = mesh(disc(2));
  const indicator = mesh(disc(PLAYER, true));
  const origin = [0, 0, 0];
  const face = [1, 0, 0, 0, 1, 0, 0, 0, 1];
  const flat = [1, 0, 0, 0, 0, -1, 0, 1, 0];

  function draw({ buffer, count }, offset = origin, rotation = face, tint = origin, alpha = 1) {
    gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
    for (const [index, attribute] of attributes.entries()) {
      gl.vertexAttribPointer(attribute, 3, gl.FLOAT, false, 36, index * 12);
    }
    gl.uniform3fv(uniforms.uOffset, offset);
    gl.uniformMatrix3fv(uniforms.uRotation, false, rotation);
    gl.uniform3fv(uniforms.uTint, tint);
    gl.uniform1f(uniforms.uAlpha, alpha);
    gl.drawArrays(gl.TRIANGLES, 0, count);
  }

  return (camera, state, preview, falling) => {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.uniform3fv(uniforms.uRight, camera.right);
    gl.uniform3fv(uniforms.uUp, camera.up);
    gl.uniform3fv(uniforms.uEye, camera.eye);
    gl.uniform2fv(uniforms.uScale, camera.scale);
    draw(model);

    draw(coral, [-4.3, 0.13, 0.99], flat);
    draw(coral, [-4.38, 0.34, 1.01], flat);
    draw(coral, [-4.5, 0.13, -0.14], flat);
    draw(gold, [4.31, 0.13, 0.84], flat);
    draw(gold, [4.42, 0.34, 0.88], flat);
    draw(gold, [4.37, 0.55, 0.85], flat);
    draw(gold, [4.72, 0.13, -0.04], flat);

    for (let column = 0; column < WIDTH; column++) {
      for (let row = 0; row < HEIGHT; row++) {
        const piece = state.board[row * WIDTH + column];
        if (!piece) continue;
        const [x, y] = coord(column, row);
        const isFalling = falling?.column === column && falling?.row === row;
        const z = isFalling ? 0.09 : 0.075;
        const won = state.line.some(([cx, cy]) => cx === column && cy === row);
        draw(
          piece === PLAYER ? coral : gold,
          [x, isFalling ? falling.y : y, z],
          face,
          won ? COLORS.win : origin,
        );
        if (won) draw(indicator, [x, y, z + 0.057], face, COLORS.win);
      }
    }
    if (preview) {
      const [x, y] = coord(preview.column, preview.row);
      draw(indicator, [x, y, 0.08], face, origin, 0.83);
    }
  };
}

export function createBoardView({ canvas, scene, flatBoard, targets }) {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  let renderer;
  try {
    renderer = makeRenderer(canvas);
  } catch (error) {
    console.warn('The 3D renderer could not start.', error);
    renderer = null;
  }

  let width = 1;
  let height = 1;
  let zoom = 1;
  let state;
  let preview;
  let fall;
  let frame = 0;
  let front = false;
  let view = YAW;
  let viewStart = 0;
  let viewSource = YAW;
  let flatCells;

  function useFallback() {
    renderer = null;
    canvas.hidden = true;
    flatBoard.hidden = false;
    if (!flatCells) {
      flatCells = Array.from({ length: WIDTH * HEIGHT }, () => {
        const cell = document.createElement('span');
        cell.className = 'flat-cell';
        flatBoard.append(cell);
        return cell;
      });
    }
  }

  if (!renderer) useFallback();
  canvas.addEventListener('webglcontextlost', event => {
    event.preventDefault();
    useFallback();
    scene.dispatchEvent(new Event('flatview'));
    invalidate();
  });

  function project(camera, x, y, z = FACE) {
    const p = [x, y - 3.59, z];
    return [width / 2 + zoom * dot(camera.right, p), height / 2 - zoom * dot(camera.up, p)];
  }

  function positionTargets(camera) {
    if (!renderer) {
      const board = flatBoard.getBoundingClientRect();
      const area = scene.getBoundingClientRect();
      for (const [column, target] of targets.entries()) {
        Object.assign(target.style, {
          left: `${board.left - area.left + board.width * column / WIDTH}px`,
          top: `${board.top - area.top}px`,
          width: `${board.width / WIDTH}px`,
          height: `${board.height}px`,
          clipPath: '',
        });
      }
      return;
    }

    for (const [column, target] of targets.entries()) {
      const x = column - 3.5;
      const y = BOARD_BOTTOM;
      const corners = [
        project(camera, x, y + HEIGHT),
        project(camera, x + 1, y + HEIGHT),
        project(camera, x + 1, y),
        project(camera, x, y),
      ];
      const left = Math.min(...corners.map(point => point[0]));
      const right = Math.max(...corners.map(point => point[0]));
      const top = Math.min(...corners.map(point => point[1]));
      const bottom = Math.max(...corners.map(point => point[1]));
      Object.assign(target.style, {
        inset: `${top}px auto auto ${left}px`,
        width: `${right - left}px`,
        height: `${bottom - top}px`,
        clipPath: `polygon(${corners.map(([px, py]) => `${px - left}px ${py - top}px`).join(',')})`,
      });
    }
  }

  function renderFlat() {
    for (const [index, cell] of flatCells.entries()) {
      const row = HEIGHT - 1 - Math.floor(index / WIDTH);
      const column = index % WIDTH;
      cell.dataset.piece = state.board[row * WIDTH + column];
      cell.classList.toggle('winning', state.line.some(([cx, cy]) => cx === column && cy === row));
      cell.classList.toggle('preview', preview?.column === column && preview?.row === row);
    }
    positionTargets();
  }

  function render(now) {
    frame = 0;
    if (!state) return;
    if (!renderer) {
      renderFlat();
      return;
    }

    const progress = viewStart ? Math.min(1, (now - viewStart) / 270) : 1;
    const finalView = front ? 0 : YAW;
    view = viewSource + (finalView - viewSource) * (1 - (1 - progress) ** 3);
    if (progress >= 1) viewStart = 0;
    const pitch = PITCH * (0.32 + 0.68 * view / YAW);
    const s = Math.sin(view);
    const c = Math.cos(view);
    const p = Math.sin(pitch);
    const q = Math.cos(pitch);
    const camera = { right: [c, 0, -s], up: [-s * p, q, -c * p], eye: [s * q, p, c * q], scale: [2 * zoom / width, 2 * zoom / height] };

    let moving;
    if (fall) {
      const step = Math.min(1, (now - fall.start) / fall.duration);
      const target = coord(fall.column, fall.row)[1];
      const y = step < 0.85
        ? 7.3 + (target - 7.3) * (step / 0.85) ** 2
        : target + 0.12 * Math.sin((step - 0.85) / 0.15 * Math.PI);
      moving = { ...fall, y };
      if (step >= 1) fall = null;
    }

    positionTargets(camera);
    renderer(camera, state, preview, moving);
    if (viewStart || fall) invalidate();
  }

  function invalidate() {
    if (!frame) frame = requestAnimationFrame(render);
  }

  new ResizeObserver(() => {
    width = Math.max(1, scene.clientWidth);
    height = Math.max(1, scene.clientHeight);
    zoom = Math.min(width / 10.35, height / 7.64);
    const ratio = Math.min(2, devicePixelRatio || 1);
    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    scene.style.setProperty('--scene-height', `${height}px`);
    scene.style.setProperty('--shadow-width', `${zoom * 10.1}px`);
    scene.style.setProperty('--shadow-bottom', `${Math.max(0, height / 2 - zoom * 3.5)}px`);
    invalidate();
  }).observe(scene);

  return {
    get has3D() { return Boolean(renderer); },
    update(nextState) {
      state = nextState;
      invalidate();
    },
    point(value) {
      preview = value;
      invalidate();
    },
    drop(column, row) {
      if (motion.matches || !renderer) return 0;
      const duration = 220 + (HEIGHT - 1 - row) * 24;
      fall = { column, row, duration, start: performance.now() };
      invalidate();
      return duration;
    },
    reset() {
      fall = null;
      preview = null;
      invalidate();
    },
    setFront(value) {
      front = value;
      viewSource = view;
      viewStart = motion.matches ? 0 : performance.now();
      invalidate();
    },
  };
}
