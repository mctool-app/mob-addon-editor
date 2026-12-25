/* 外部ライブラリ不要の純 WebGL Bedrock .geo.json + .png 3Dプレビュー（ダミープレイヤー枠付き） */
(function (global) {
  'use strict';

  function degToRad(d) { return (d || 0) * Math.PI / 180; }

  function mat4Identity() {
    return new Float32Array([
      1, 0, 0, 0,
      0, 1, 0, 0,
      0, 0, 1, 0,
      0, 0, 0, 1
    ]);
  }

  function mat4Multiply(a, b) {
    const out = new Float32Array(16);
    for (let j = 0; j < 4; j++) {
      for (let i = 0; i < 4; i++) {
        out[j * 4 + i] =
          a[i] * b[j * 4] +
          a[4 + i] * b[j * 4 + 1] +
          a[8 + i] * b[j * 4 + 2] +
          a[12 + i] * b[j * 4 + 3];
      }
    }
    return out;
  }

  function mat4Translate(m, x, y, z) {
    const o = new Float32Array(m);
    o[12] += o[0] * x + o[4] * y + o[8] * z;
    o[13] += o[1] * x + o[5] * y + o[9] * z;
    o[14] += o[2] * x + o[6] * y + o[10] * z;
    o[15] += o[3] * x + o[7] * y + o[11] * z;
    return o;
  }

  function mat4RotateX(m, rad) {
    if (!rad) return m;
    const o = new Float32Array(m);
    const c = Math.cos(rad), s = Math.sin(rad);
    for (let i = 0; i < 4; i++) {
      const a1 = m[4 + i], a2 = m[8 + i];
      o[4 + i] = a1 * c + a2 * s;
      o[8 + i] = a2 * c - a1 * s;
    }
    return o;
  }

  function mat4RotateY(m, rad) {
    if (!rad) return m;
    const o = new Float32Array(m);
    const c = Math.cos(rad), s = Math.sin(rad);
    for (let i = 0; i < 4; i++) {
      const a0 = m[i], a2 = m[8 + i];
      o[i] = a0 * c - a2 * s;
      o[8 + i] = a0 * s + a2 * c;
    }
    return o;
  }

  function mat4RotateZ(m, rad) {
    if (!rad) return m;
    const o = new Float32Array(m);
    const c = Math.cos(rad), s = Math.sin(rad);
    for (let i = 0; i < 4; i++) {
      const a0 = m[i], a1 = m[4 + i];
      o[i] = a0 * c + a1 * s;
      o[4 + i] = a1 * c - a0 * s;
    }
    return o;
  }

  function mat4Scale(m, sx, sy, sz) {
    const o = new Float32Array(m);
    for (let i = 0; i < 4; i++) {
      o[i] *= sx;
      o[4 + i] *= sy;
      o[8 + i] *= sz;
    }
    return o;
  }

  function mat4Perspective(fovRad, aspect, near, far) {
    const f = 1 / Math.tan(fovRad / 2);
    const nf = 1 / (near - far);
    const out = new Float32Array(16);
    out[0] = f / Math.max(0.01, aspect);
    out[5] = f;
    out[10] = (far + near) * nf;
    out[11] = -1;
    out[14] = (2 * far * near) * nf;
    return out;
  }

  function mat4LookAt(eye, target, up) {
    let zx = eye[0] - target[0], zy = eye[1] - target[1], zz = eye[2] - target[2];
    let zLen = Math.hypot(zx, zy, zz) || 1;
    zx /= zLen; zy /= zLen; zz /= zLen;

    let xx = up[1] * zz - up[2] * zy;
    let xy = up[2] * zx - up[0] * zz;
    let xz = up[0] * zy - up[1] * zx;
    let xLen = Math.hypot(xx, xy, xz) || 1;
    xx /= xLen; xy /= xLen; xz /= xLen;

    const yx = zy * xz - zz * xy;
    const yy = zz * xx - zx * xz;
    const yz = zx * xy - zy * xx;

    return new Float32Array([
      xx, yx, zx, 0,
      xy, yy, zy, 0,
      xz, yz, zz, 0,
      -(xx * eye[0] + xy * eye[1] + xz * eye[2]),
      -(yx * eye[0] + yy * eye[1] + yz * eye[2]),
      -(zx * eye[0] + zy * eye[1] + zz * eye[2]),
      1
    ]);
  }

  function transformPt(m, x, y, z) {
    return [
      m[0] * x + m[4] * y + m[8] * z + m[12],
      m[1] * x + m[5] * y + m[9] * z + m[13],
      m[2] * x + m[6] * y + m[10] * z + m[14]
    ];
  }

  function transformDir(m, x, y, z) {
    const nx = m[0] * x + m[4] * y + m[8] * z;
    const ny = m[1] * x + m[5] * y + m[9] * z;
    const nz = m[2] * x + m[6] * y + m[10] * z;
    const len = Math.hypot(nx, ny, nz) || 1;
    return [nx / len, ny / len, nz / len];
  }

  function boxWireSegments(x0, y0, z0, x1, y1, z1) {
    const p = [
      [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1],
      [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]
    ];
    const edges = [
      [0, 1], [1, 2], [2, 3], [3, 0],
      [4, 5], [5, 6], [6, 7], [7, 4],
      [0, 4], [1, 5], [2, 6], [3, 7]
    ];
    const out = [];
    for (const [a, b] of edges) {
      out.push(...p[a], ...p[b]);
    }
    return out;
  }

  function buildDummyPlayerLines() {
    const verts = [];
    const parts = [
      [-4, 24, -4, 4, 32, 4],   // 頭
      [-4, 12, -2, 4, 24, 2],   // 胴体
      [-8, 12, -2, -4, 24, 2],  // 右腕
      [4, 12, -2, 8, 24, 2],    // 左腕
      [-4, 0, -2, 0, 12, 2],    // 右脚
      [0, 0, -2, 4, 12, 2]      // 左脚
    ];
    for (const [x0, y0, z0, x1, y1, z1] of parts) {
      verts.push(...boxWireSegments(x0, y0, z0, x1, y1, z1));
    }
    return new Float32Array(verts);
  }

  function buildGridLines(halfBlocks = 6) {
    const sub = [];
    const axis = [];
    const step = 16;
    const lim = halfBlocks * step;
    for (let i = -halfBlocks; i <= halfBlocks; i++) {
      const p = i * step;
      const target = (i === 0) ? axis : sub;
      target.push(-lim, 0, p, lim, 0, p);
      target.push(p, 0, -lim, p, 0, lim);
    }
    return { sub: new Float32Array(sub), axis: new Float32Array(axis) };
  }

  function parseBedrockGeometry(geoJson) {
    let geo = null;
    let tw = 64, th = 64;
    let id = 'geometry';

    if (geoJson && Array.isArray(geoJson['minecraft:geometry']) && geoJson['minecraft:geometry'].length > 0) {
      geo = geoJson['minecraft:geometry'][0];
      const desc = geo.description || {};
      tw = Number(desc.texture_width) || 64;
      th = Number(desc.texture_height) || 64;
      id = desc.identifier || 'geometry';
    } else if (geoJson && typeof geoJson === 'object') {
      const key = Object.keys(geoJson).find((k) => k.startsWith('geometry.'));
      if (key) {
        geo = geoJson[key];
        tw = Number(geo.texturewidth) || 64;
        th = Number(geo.textureheight) || 64;
        id = key;
      }
    }

    if (!geo || !Array.isArray(geo.bones)) {
      return { id, vertices: new Float32Array(0), bounds: { minX: -8, maxX: 8, minY: 0, maxY: 16, minZ: -8, maxZ: 8 } };
    }

    const boneMap = new Map();
    for (const b of geo.bones) {
      if (b && b.name) boneMap.set(b.name, b);
    }

    const worldCache = new Map();
    const visiting = new Set();

    function getBoneWorld(bone) {
      if (worldCache.has(bone.name)) return worldCache.get(bone.name);
      if (visiting.has(bone.name)) return mat4Identity();
      visiting.add(bone.name);

      let parentMat = mat4Identity();
      if (bone.parent && boneMap.has(bone.parent)) {
        parentMat = getBoneWorld(boneMap.get(bone.parent));
      }

      const piv = Array.isArray(bone.pivot) ? bone.pivot : [0, 0, 0];
      const rot = Array.isArray(bone.rotation) ? bone.rotation : [0, 0, 0];
      const px = -(piv[0] || 0), py = piv[1] || 0, pz = piv[2] || 0;

      let local = mat4Identity();
      local = mat4Translate(local, px, py, pz);
      local = mat4RotateZ(local, -degToRad(rot[2]));
      local = mat4RotateY(local, -degToRad(rot[1]));
      local = mat4RotateX(local, degToRad(rot[0]));
      local = mat4Translate(local, -px, -py, -pz);

      const world = mat4Multiply(parentMat, local);
      visiting.delete(bone.name);
      worldCache.set(bone.name, world);
      return world;
    }

    const data = [];
    let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity, minZ = Infinity, maxZ = -Infinity;

    function pushQuad(mat, p0, p1, p2, p3, u0, v0, u1, v1, normal) {
      const tp0 = transformPt(mat, ...p0);
      const tp1 = transformPt(mat, ...p1);
      const tp2 = transformPt(mat, ...p2);
      const tp3 = transformPt(mat, ...p3);
      const tn = transformDir(mat, ...normal);

      const pts = [tp0, tp1, tp2, tp3];
      for (const q of pts) {
        if (q[0] < minX) minX = q[0];
        if (q[0] > maxX) maxX = q[0];
        if (q[1] < minY) minY = q[1];
        if (q[1] > maxY) maxY = q[1];
        if (q[2] < minZ) minZ = q[2];
        if (q[2] > maxZ) maxZ = q[2];
      }

      data.push(
        tp0[0], tp0[1], tp0[2], u0, v0, tn[0], tn[1], tn[2],
        tp1[0], tp1[1], tp1[2], u1, v0, tn[0], tn[1], tn[2],
        tp2[0], tp2[1], tp2[2], u1, v1, tn[0], tn[1], tn[2],
        tp0[0], tp0[1], tp0[2], u0, v0, tn[0], tn[1], tn[2],
        tp2[0], tp2[1], tp2[2], u1, v1, tn[0], tn[1], tn[2],
        tp3[0], tp3[1], tp3[2], u0, v1, tn[0], tn[1], tn[2]
      );
    }

    for (const bone of geo.bones) {
      if (!Array.isArray(bone.cubes)) continue;
      const boneMat = getBoneWorld(bone);

      for (const cube of bone.cubes) {
        const org = cube.origin || [0, 0, 0];
        const size = cube.size || [0, 0, 0];
        const inf = Number(cube.inflate) || 0;
        const ox = org[0] || 0, oy = org[1] || 0, oz = org[2] || 0;
        const sx = size[0] || 0, sy = size[1] || 0, sz = size[2] || 0;

        const x0 = -(ox + sx) - inf, x1 = -ox + inf;
        const y0 = oy - inf, y1 = oy + sy + inf;
        const z0 = oz - inf, z1 = oz + sz + inf;

        let mat = boneMat;
        if (Array.isArray(cube.rotation)) {
          const cp = Array.isArray(cube.pivot) ? cube.pivot : (Array.isArray(bone.pivot) ? bone.pivot : [0, 0, 0]);
          const px = -(cp[0] || 0), py = cp[1] || 0, pz = cp[2] || 0;
          let cm = mat4Identity();
          cm = mat4Translate(cm, px, py, pz);
          cm = mat4RotateZ(cm, -degToRad(cube.rotation[2]));
          cm = mat4RotateY(cm, -degToRad(cube.rotation[1]));
          cm = mat4RotateX(cm, degToRad(cube.rotation[0]));
          cm = mat4Translate(cm, -px, -py, -pz);
          mat = mat4Multiply(boneMat, cm);
        }

        const mirror = cube.mirror !== undefined ? !!cube.mirror : !!bone.mirror;
        const isBoxUv = Array.isArray(cube.uv) || cube.uv === undefined;

        if (isBoxUv) {
          const uv = Array.isArray(cube.uv) ? cube.uv : [0, 0];
          const u = uv[0] || 0, v = uv[1] || 0;
          const bw = sx < 1 ? sx : Math.floor(sx);
          const bh = sy < 1 ? sy : Math.floor(sy);
          const bd = sz < 1 ? sz : Math.floor(sz);

          const uvRect = (rx, ry, rw, rh, flipX) => {
            const ua = rx / tw, ub = (rx + rw) / tw;
            const va = ry / th, vb = (ry + rh) / th;
            return flipX ? [ub, va, ua, vb] : [ua, va, ub, vb];
          };

          const north = uvRect(u + bd, v + bd, bw, bh, mirror);
          const south = uvRect(u + bd + bw + bd, v + bd, bw, bh, mirror);
          const east = mirror
            ? uvRect(u + bd + bw, v + bd, bd, bh, true)
            : uvRect(u, v + bd, bd, bh, false);
          const west = mirror
            ? uvRect(u, v + bd, bd, bh, true)
            : uvRect(u + bd + bw, v + bd, bd, bh, false);
          const up = uvRect(u + bd, v, bw, bd, mirror);
          const down = uvRect(u + bd + bw, v, bw, bd, mirror);

          pushQuad(mat, [x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0], north[0], north[1], north[2], north[3], [0, 0, -1]);
          pushQuad(mat, [x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1], south[0], south[1], south[2], south[3], [0, 0, 1]);
          pushQuad(mat, [x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0], east[0], east[1], east[2], east[3], [-1, 0, 0]);
          pushQuad(mat, [x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1], west[0], west[1], west[2], west[3], [1, 0, 0]);
          pushQuad(mat, [x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1], up[0], up[1], up[2], up[3], [0, 1, 0]);
          pushQuad(mat, [x1, y0, z1], [x0, y0, z1], [x0, y0, z0], [x1, y0, z0], down[0], down[1], down[2], down[3], [0, -1, 0]);
        } else if (cube.uv && typeof cube.uv === 'object') {
          const faces = {
            north: { pts: [[x1, y1, z0], [x0, y1, z0], [x0, y0, z0], [x1, y0, z0]], n: [0, 0, -1] },
            south: { pts: [[x0, y1, z1], [x1, y1, z1], [x1, y0, z1], [x0, y0, z1]], n: [0, 0, 1] },
            east:  { pts: [[x0, y1, z0], [x0, y1, z1], [x0, y0, z1], [x0, y0, z0]], n: [-1, 0, 0] },
            west:  { pts: [[x1, y1, z1], [x1, y1, z0], [x1, y0, z0], [x1, y0, z1]], n: [1, 0, 0] },
            up:    { pts: [[x1, y1, z0], [x0, y1, z0], [x0, y1, z1], [x1, y1, z1]], n: [0, 1, 0] },
            down:  { pts: [[x1, y0, z1], [x0, y0, z1], [x0, y0, z0], [x1, y0, z0]], n: [0, -1, 0] }
          };
          for (const [fname, fdef] of Object.entries(faces)) {
            const fu = cube.uv[fname];
            if (!fu || !Array.isArray(fu.uv)) continue;
            const u0 = fu.uv[0] / tw;
            const v0 = fu.uv[1] / th;
            const fsize = Array.isArray(fu.uv_size) ? fu.uv_size : [1, 1];
            const u1 = (fu.uv[0] + fsize[0]) / tw;
            const v1 = (fu.uv[1] + fsize[1]) / th;
            pushQuad(mat, fdef.pts[0], fdef.pts[1], fdef.pts[2], fdef.pts[3], u0, v0, u1, v1, fdef.n);
          }
        }
      }
    }

    if (!Number.isFinite(minX)) {
      minX = -8; maxX = 8; minY = 0; maxY = 16; minZ = -8; maxZ = 8;
    }

    return {
      id,
      vertices: new Float32Array(data),
      bounds: { minX, maxX, minY, maxY, minZ, maxZ }
    };
  }

  class BedrockViewer3D {
    constructor(canvas) {
      this.canvas = canvas;
      this.scale = 1.0;
      this.showDummy = true;
      this.yaw = 0.52;
      this.pitch = 0.28;
      this.distance = 86;
      this.target = [-8, 13, 0];
      this.bounds = { minX: -6, maxX: 6, minY: 0, maxY: 8, minZ: -6, maxZ: 6 };
      this.geoId = '未読込';
      this.vertexCount = 0;
      this.dragging = false;
      this.lastX = 0;
      this.lastY = 0;

      this.gl = canvas.getContext('webgl', { antialias: true, alpha: false });
      if (this.gl) {
        this._initGL();
      } else {
        this.ctx2d = canvas.getContext('2d');
      }

      this._bindEvents();
      this.resize();
      this.render();
    }

    _compile(type, src) {
      const gl = this.gl;
      const sh = gl.createShader(type);
      gl.shaderSource(sh, src);
      gl.compileShader(sh);
      return sh;
    }

    _link(vs, fs) {
      const gl = this.gl;
      const prog = gl.createProgram();
      gl.attachShader(prog, this._compile(gl.VERTEX_SHADER, vs));
      gl.attachShader(prog, this._compile(gl.FRAGMENT_SHADER, fs));
      gl.linkProgram(prog);
      return prog;
    }

    _initGL() {
      const gl = this.gl;
      const texVS = `
        attribute vec3 aPos;
        attribute vec2 aUV;
        attribute vec3 aNormal;
        uniform mat4 uProjView;
        uniform mat4 uModel;
        varying vec2 vUV;
        varying float vLight;
        void main() {
          gl_Position = uProjView * uModel * vec4(aPos, 1.0);
          vUV = aUV;
          vec3 n = normalize(mat3(uModel) * aNormal);
          vec3 ld = normalize(vec3(-0.35, 0.85, -0.55));
          vLight = 0.58 + 0.42 * max(0.0, abs(dot(n, ld)));
        }
      `;
      const texFS = `
        precision mediump float;
        uniform sampler2D uTex;
        varying vec2 vUV;
        varying float vLight;
        void main() {
          vec4 c = texture2D(uTex, vUV);
          if (c.a < 0.1) discard;
          gl_FragColor = vec4(c.rgb * vLight, 1.0);
        }
      `;

      const lineVS = `
        attribute vec3 aPos;
        uniform mat4 uProjView;
        uniform mat4 uModel;
        void main() {
          gl_Position = uProjView * uModel * vec4(aPos, 1.0);
        }
      `;
      const lineFS = `
        precision mediump float;
        uniform vec4 uColor;
        void main() { gl_FragColor = uColor; }
      `;

      this.texProg = this._link(texVS, texFS);
      this.lineProg = this._link(lineVS, lineFS);

      this.mobBuf = gl.createBuffer();
      this.dummyData = buildDummyPlayerLines();
      this.dummyBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.dummyBuf);
      gl.bufferData(gl.ARRAY_BUFFER, this.dummyData, gl.STATIC_DRAW);

      const grid = buildGridLines(6);
      this.gridSubCount = grid.sub.length / 3;
      this.gridSubBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.gridSubBuf);
      gl.bufferData(gl.ARRAY_BUFFER, grid.sub, gl.STATIC_DRAW);

      this.gridAxisCount = grid.axis.length / 3;
      this.gridAxisBuf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, this.gridAxisBuf);
      gl.bufferData(gl.ARRAY_BUFFER, grid.axis, gl.STATIC_DRAW);

      this.texture = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, this.texture);
      const fallback = new Uint8Array([
        180, 180, 180, 255,  130, 130, 130, 255,
        130, 130, 130, 255,  180, 180, 180, 255
      ]);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 2, 2, 0, gl.RGBA, gl.UNSIGNED_BYTE, fallback);
      this._setPixelTexParams();

      gl.enable(gl.DEPTH_TEST);
      gl.disable(gl.CULL_FACE);
      gl.clearColor(0.094, 0.094, 0.098, 1.0);
    }

    _setPixelTexParams() {
      const gl = this.gl;
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.NEAREST);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    }

    _bindEvents() {
      const c = this.canvas;
      c.addEventListener('pointerdown', (e) => {
        if (e.button !== 0) return;
        this.dragging = true;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        c.setPointerCapture(e.pointerId);
      });
      c.addEventListener('pointermove', (e) => {
        if (!this.dragging) return;
        const dx = e.clientX - this.lastX;
        const dy = e.clientY - this.lastY;
        this.lastX = e.clientX;
        this.lastY = e.clientY;
        this.yaw -= dx * 0.0085;
        this.pitch = Math.max(-1.42, Math.min(1.42, this.pitch + dy * 0.0085));
        this.render();
      });
      const end = () => { this.dragging = false; };
      c.addEventListener('pointerup', end);
      c.addEventListener('pointercancel', end);

      c.addEventListener('wheel', (e) => {
        e.preventDefault();
        const factor = e.deltaY > 0 ? 1.12 : 0.89;
        this.distance = Math.max(18, Math.min(1200, this.distance * factor));
        this.render();
      }, { passive: false });
    }

    resize() {
      const rect = this.canvas.parentElement
        ? this.canvas.parentElement.getBoundingClientRect()
        : { width: 400, height: 220 };
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      const w = Math.max(1, Math.floor(rect.width * dpr));
      const h = Math.max(1, Math.floor(rect.height * dpr));
      if (this.canvas.width !== w || this.canvas.height !== h) {
        this.canvas.width = w;
        this.canvas.height = h;
      }
      if (this.gl) this.gl.viewport(0, 0, w, h);
      this.render();
    }

    setGeometry(geoJson) {
      const parsed = parseBedrockGeometry(geoJson);
      this.geoId = parsed.id;
      this.bounds = parsed.bounds;
      this.vertexCount = parsed.vertices.length / 8;
      if (this.gl) {
        const gl = this.gl;
        gl.bindBuffer(gl.ARRAY_BUFFER, this.mobBuf);
        gl.bufferData(gl.ARRAY_BUFFER, parsed.vertices, gl.STATIC_DRAW);
      }
      this.resetView();
    }

    setTextureDataUrl(dataUrl) {
      if (!dataUrl || !this.gl) return;
      const img = new Image();
      img.onload = () => {
        const gl = this.gl;
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, img);
        this._setPixelTexParams();
        this.render();
      };
      img.src = dataUrl;
    }

    setScale(val) {
      const num = Number(val);
      this.scale = (Number.isFinite(num) && num > 0) ? Math.min(num, 50) : 1.0;
      this.render();
    }

    setShowDummy(flag) {
      this.showDummy = !!flag;
      this.render();
    }

    _getDummyOffsetX() {
      const mobRightEdge = Math.max(4, Math.abs(this.bounds.minX) * this.scale);
      return -(mobRightEdge + 8 + 10);
    }

    resetView() {
      const mobH = Math.max(8, (this.bounds.maxY - Math.min(0, this.bounds.minY)) * this.scale);
      const dummyH = this.showDummy ? 32 : 0;
      const maxH = Math.max(mobH, dummyH);
      const dummyX = this._getDummyOffsetX();
      const centerX = this.showDummy ? (dummyX - 8 + this.bounds.maxX * this.scale) * 0.5 : 0;
      this.target = [centerX, maxH * 0.45, 0];
      const span = Math.max(maxH, this.showDummy ? Math.abs(dummyX - 8) + this.bounds.maxX * this.scale : 24);
      this.distance = Math.max(54, Math.min(900, span * 1.95));
      this.yaw = 0.5;
      this.pitch = 0.28;
      this.render();
    }

    render() {
      if (!this.gl) {
        this._render2DFallback();
        return;
      }
      const gl = this.gl;
      const w = this.canvas.width || 1;
      const h = this.canvas.height || 1;
      gl.viewport(0, 0, w, h);
      gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);

      const eye = [
        this.target[0] + this.distance * Math.cos(this.pitch) * Math.sin(this.yaw),
        this.target[1] + this.distance * Math.sin(this.pitch),
        this.target[2] - this.distance * Math.cos(this.pitch) * Math.cos(this.yaw)
      ];
      const proj = mat4Perspective(degToRad(40), w / h, 0.5, 2500);
      const view = mat4LookAt(eye, this.target, [0, 1, 0]);
      const projView = mat4Multiply(proj, view);

      gl.useProgram(this.lineProg);
      const lPos = gl.getAttribLocation(this.lineProg, 'aPos');
      const lPV = gl.getUniformLocation(this.lineProg, 'uProjView');
      const lModel = gl.getUniformLocation(this.lineProg, 'uModel');
      const lCol = gl.getUniformLocation(this.lineProg, 'uColor');
      gl.uniformMatrix4fv(lPV, false, projView);
      gl.uniformMatrix4fv(lModel, false, mat4Identity());
      gl.enableVertexAttribArray(lPos);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.gridSubBuf);
      gl.vertexAttribPointer(lPos, 3, gl.FLOAT, false, 0, 0);
      gl.uniform4f(lCol, 0.2, 0.22, 0.24, 1.0);
      gl.drawArrays(gl.LINES, 0, this.gridSubCount);

      gl.bindBuffer(gl.ARRAY_BUFFER, this.gridAxisBuf);
      gl.vertexAttribPointer(lPos, 3, gl.FLOAT, false, 0, 0);
      gl.uniform4f(lCol, 0.34, 0.36, 0.4, 1.0);
      gl.drawArrays(gl.LINES, 0, this.gridAxisCount);

      if (this.showDummy) {
        const dm = mat4Translate(mat4Identity(), this._getDummyOffsetX(), 0, 0);
        gl.uniformMatrix4fv(lModel, false, dm);
        gl.bindBuffer(gl.ARRAY_BUFFER, this.dummyBuf);
        gl.vertexAttribPointer(lPos, 3, gl.FLOAT, false, 0, 0);
        gl.uniform4f(lCol, 0.31, 0.79, 0.69, 1.0);
        gl.drawArrays(gl.LINES, 0, this.dummyData.length / 3);
      }

      if (this.vertexCount > 0) {
        gl.useProgram(this.texProg);
        const tPos = gl.getAttribLocation(this.texProg, 'aPos');
        const tUV = gl.getAttribLocation(this.texProg, 'aUV');
        const tNorm = gl.getAttribLocation(this.texProg, 'aNormal');
        gl.uniformMatrix4fv(gl.getUniformLocation(this.texProg, 'uProjView'), false, projView);
        const mobMat = mat4Scale(mat4Identity(), this.scale, this.scale, this.scale);
        gl.uniformMatrix4fv(gl.getUniformLocation(this.texProg, 'uModel'), false, mobMat);
        gl.activeTexture(gl.TEXTURE0);
        gl.bindTexture(gl.TEXTURE_2D, this.texture);
        gl.uniform1i(gl.getUniformLocation(this.texProg, 'uTex'), 0);

        gl.bindBuffer(gl.ARRAY_BUFFER, this.mobBuf);
        const stride = 8 * 4;
        gl.enableVertexAttribArray(tPos);
        gl.vertexAttribPointer(tPos, 3, gl.FLOAT, false, stride, 0);
        gl.enableVertexAttribArray(tUV);
        gl.vertexAttribPointer(tUV, 2, gl.FLOAT, false, stride, 3 * 4);
        gl.enableVertexAttribArray(tNorm);
        gl.vertexAttribPointer(tNorm, 3, gl.FLOAT, false, stride, 5 * 4);

        gl.drawArrays(gl.TRIANGLES, 0, this.vertexCount);
      }
    }

    _render2DFallback() {
      const ctx = this.ctx2d;
      if (!ctx) return;
      const w = this.canvas.width, h = this.canvas.height;
      ctx.fillStyle = '#181818';
      ctx.fillRect(0, 0, w, h);
      ctx.fillStyle = '#cccccc';
      ctx.font = '13px sans-serif';
      ctx.fillText('WebGLが無効のため3D表示を簡易モードにしています', 14, 28);
    }
  }

  global.BedrockViewer3D = BedrockViewer3D;
})(window);
