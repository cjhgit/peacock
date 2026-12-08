"use strict";

window.createPeacock = function createPeacock() {
  const T = THREE;
  const bird = new T.Group();
  const anatomy = new T.Group();
  const legs = new T.Group();
  const train = new T.Group();
  const trueTail = new T.Group();
  const head = new T.Group();
  const headShift = .15;
  head.position.z = headShift;
  const rootY = 1.47;
  const rootZ = -.91;
  const foldAngle = -1.63;
  train.position.set(0, rootY, rootZ);
  trueTail.position.copy(train.position);
  anatomy.add(head);
  bird.add(train, trueTail, anatomy, legs);

  let seed = 11042;
  function random() {
    seed = (Math.imul(1664525, seed) + 1013904223) >>> 0;
    return seed / 4294967296;
  }
  const v = (x, y, z) => new T.Vector3(x, y, z);
  const color = hex => new T.Color(hex);
  const mix = T.MathUtils.lerp;
  const clamp = T.MathUtils.clamp;
  function smooth(a, b, x) {
    const t = clamp((x - a) / (b - a), 0, 1);
    return t * t * (3 - 2 * t);
  }

  function material(hex, roughness, options = {}) {
    return new T.MeshStandardMaterial({color: hex, roughness, ...options});
  }

  // A grazing-angle shift and directional microstructure mimic the sheen of barbules.
  const fold = {value: 0};

  function plumage(roughness, strength, trainVane = false, rachis = false) {
    const mat = material(0xffffff, roughness, {vertexColors: true, side: T.DoubleSide});
    mat.onBeforeCompile = shader => {
      shader.uniforms.fold = fold;
      shader.vertexShader = shader.vertexShader
        .replace("#include <common>", "#include <common>\nattribute vec3 fiber; varying vec3 vFiber; attribute vec2 ocellus; varying vec2 vOcellus; varying float vCrownSide;")
        .replace("#include <begin_vertex>", `#include <begin_vertex>
          vFiber = fiber;
          vOcellus = ocellus;
          vec3 worldPoint = (modelMatrix * vec4(position, 1.0)).xyz;
          vCrownSide = dot(normalize((modelMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz),
                           normalize(cameraPosition - worldPoint));
        `);
      shader.fragmentShader = shader.fragmentShader
        .replace("#include <common>", "#include <common>\nvarying vec3 vFiber; varying vec2 vOcellus; uniform float fold; varying float vCrownSide;")
        .replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>
          float wave = vFiber.x + sin(vFiber.y * 46.0) * 0.30;
          float striation = abs(sin(wave));
          striation = mix(striation, 0.64, smoothstep(0.4, 2.6, fwidth(wave)));
          float filament = smoothstep(0.18, 0.84, striation);
          float nDotV = abs(dot(normal, normalize(vViewPosition)));
          float flash = smoothstep(0.14, 0.86, nDotV);
          float blue = smoothstep(0.015, 0.12, diffuseColor.b - diffuseColor.r);
          float shift = ${strength.toFixed(3)} * (flash - 0.38);
          if (${rachis ? "true" : "false"}) {
            float fromFront = smoothstep(-.06, .44, vCrownSide);
            vec3 lit = mix(vec3(1.13, 1.17, 1.20), vec3(.37, .29, .16), fromFront);
            diffuseColor.rgb *= mix(lit, vec3(.29, .42, .24), fold * .89);
          }
          if (${trainVane ? "true" : "false"}) {
            float x = vOcellus.x * mix(1.0, .92, fold);
            float y = vOcellus.y * mix(1.0, .96, fold);
            float r = length(vec2(x * (1.0 - 0.11 * clamp(y, -1.2, 1.2)), y));
            float eye = 1.0 - smoothstep(0.95, 1.19, r);

            vec3 amber = vec3(0.276, 0.133, 0.043);
            vec3 umber = vec3(0.070, 0.054, 0.021);
            vec3 evergreen = vec3(0.037, 0.152, 0.065);
            vec3 aquamarine = mix(vec3(0.009, 0.229, 0.233), vec3(0.023, 0.383, 0.21), flash);
            vec3 sapphire = mix(vec3(0.011, 0.051, 0.14), vec3(0.012, 0.134, 0.25), flash);
            vec3 pupil = vec3(0.004, 0.009, 0.023);
            if (gl_FrontFacing) {
              float glint = .5 + .5 * sin(vFiber.y * 19.0 + vFiber.z * 2.6);
              vec3 dry = vec3(1.025, 1.04, .92);
              vec3 live = vec3(.51, 1.13, 1.02);
              float bronzeView = 1.0 - smoothstep(.14, .85, vCrownSide);
              float greenFlash = smoothstep(.31, .92, flash) * (.17 + .41 * glint);
              diffuseColor.rgb *= mix(dry, live, greenFlash) *
                mix(vec3(1.0), vec3(1.20, .99, .67), (1.0 - fold) * bronzeView * .68);
              diffuseColor.rgb *= mix(vec3(1.0), vec3(.56, 1.02, 1.38), fold);
              diffuseColor.rgb = mix(diffuseColor.rgb, umber, eye * .85);
              diffuseColor.rgb = mix(diffuseColor.rgb, mix(amber, vec3(.092, .185, .074), fold * .76),
                                    1.0 - smoothstep(.85, 1.05, r));
              diffuseColor.rgb = mix(diffuseColor.rgb, evergreen, 1.0 - smoothstep(.658, .80, r));
              diffuseColor.rgb = mix(diffuseColor.rgb, aquamarine, 1.0 - smoothstep(.51, .68, r));
              diffuseColor.rgb = mix(diffuseColor.rgb, sapphire, 1.0 - smoothstep(.39, .51, r));
              float notch = .37 * exp(-x * x * 24.0);
              float heart = length(vec2(x * 1.33, (y - .09 - notch) * 1.92));
              diffuseColor.rgb = mix(diffuseColor.rgb, pupil, 1.0 - smoothstep(.43, .55, heart));
            } else {
              float ink = dot(diffuseColor.rgb, vec3(0.24, 0.60, 0.16));
              vec3 down = mix(vec3(.021, .025, .014), vec3(.41, .306, .179), ink * 1.62);
              diffuseColor.rgb = mix(down, down * vec3(.82, 1.26, 1.17) + vec3(.003, .008, .003), fold);
              diffuseColor.rgb *= 1.0 - .21 * eye;
            }
          }
          diffuseColor.rgb *= (0.76 + 0.29 * filament) *
            (vec3(1.0) + shift * mix(vec3(-0.24, 0.95, 0.49), vec3(-0.25, 1.18, -0.18), blue));
          `);
    };
    mat.customProgramCacheKey = () => `plumage-${strength}-${trainVane}-${rachis}`;
    return mat;
  }

  class Surface {
    constructor() {
      this.xyz = [];
      this.rgb = [];
      this.uv = [];
      this.ocelli = [];
      this.indices = [];
      this.folded = [];
    }
    grid(columns, rows, sample) {
      const start = this.xyz.length / 3;
      for (let j = 0; j <= rows; j++) {
        for (let i = 0; i <= columns; i++) {
          const [point, tint, phase, length, closed, cross = 0, eyeU = 5, eyeV = 5] = sample(i / columns, j / rows);
          this.xyz.push(point.x, point.y, point.z);
          this.rgb.push(tint.r, tint.g, tint.b);
          this.uv.push(phase, length, cross);
          this.ocelli.push(eyeU, eyeV);
          if (closed) this.folded.push(closed.x, closed.y, closed.z);
          if (i < columns && j < rows) {
            const a = start + j * (columns + 1) + i;
            this.indices.push(a, a + 1, a + columns + 1, a + 1, a + columns + 2, a + columns + 1);
          }
        }
      }
    }
    mesh(mat, parent) {
      const g = new T.BufferGeometry();
      g.setIndex(this.indices);
      g.setAttribute("position", new T.Float32BufferAttribute(this.xyz, 3));
      g.setAttribute("color", new T.Float32BufferAttribute(this.rgb, 3));
      g.setAttribute("fiber", new T.Float32BufferAttribute(this.uv, 3));
      g.setAttribute("ocellus", new T.Float32BufferAttribute(this.ocelli, 2));
      g.computeVertexNormals();
      if (this.folded.length) {
        const folded = new T.Float32BufferAttribute(this.folded, 3);
        const base = g.getAttribute("position");
        const normals = g.getAttribute("normal");
        g.setAttribute("position", folded);
        g.deleteAttribute("normal");
        g.computeVertexNormals();
        g.morphAttributes.position = [folded];
        g.morphAttributes.normal = [g.getAttribute("normal")];
        g.setAttribute("position", base);
        g.setAttribute("normal", normals);
      }
      const mesh = new T.Mesh(g, mat);
      mesh.castShadow = true;
      if (this.folded.length) mesh.frustumCulled = false;
      parent.add(mesh);
      return mesh;
    }
  }

  const trainVanes = new Surface();
  const trainShafts = new Surface();
  const axisX = v(1, 0, 0);
  const olive = color(0x56472d);
  const green = color(0x486239);
  const brass = color(0x7a6141);
  const shaftColor = color(0xcfcdba);
  const foldedUp = v(0, 1, 0).applyAxisAngle(axisX, -foldAngle);
  const restingTrainHeight = .048 - rootY;

  function groundedTrainHeight(distance) {
    const remaining = 1 - clamp(distance / 3.70, 0, 1);
    return restingTrainHeight + (.047 - restingTrainHeight) *
      remaining ** 2 * (1 + .64 * (1 - remaining));
  }

  function foldedTrainThickness(distance) {
    return .085 + .36 * smooth(-.12, 1.25, distance) * (1 - .77 * smooth(2.0, 4.26, distance));
  }

  function foldedTrainWidth(distance) {
    return .37 + .55 * smooth(0, 2.85, distance) - .10 * smooth(3.95, 5.10, distance);
  }

  function addTrainFeather(theta, fraction, tier, type) {
    const outer = type === "edge";
    const short = type === "covert";
    const baseCovert = type === "base";
    const hem = type === "hem";
    const wobble = (random() - .5) * .15;
    const hue = random();
    const soft = random();
    const eye = baseCovert || hem || short ? .79 : .865 + (random() - .5) * .059;
    const eyeLength = (baseCovert ? .061 : hem || short ? .046 : .036) / Math.sqrt(fraction);
    const bend = clamp(Math.abs(theta) / 1.86, 0, 1);
    const foldedLane = clamp(theta / 2.04 + (random() - .5) * .13, -1, 1);
    const closedRoll = (random() - .50) * .42 - .31 * foldedLane;
    const endZ = -(4.46 + .53 * soft) * (fraction ** .85);
    const dx = Math.sin(theta) * 4.99 * fraction;
    const elevation = Math.cos(theta);
    const dy = elevation * (elevation > 0 ? 4.69 : 3.39) * fraction
      - .46 * bend ** 2 * (1 - fraction) - .09 * bend ** 3;
    const depth = .10 + .92 * bend ** 2.3 + .16 * soft;
    const halfWidth = (baseCovert ? .091 : hem ? .105 : outer ? .188 : short ? .108 : .186 + .077 * hue) *
      (short ? .89 : (.72 + fraction * .30));
    const shiftX = (random() - .5) * (.23 + .18 * bend);
    const shiftY = (random() - .5) * .135;
    const sideX = Math.cos(theta);
    const sideY = -Math.sin(theta);
    const eyeWidth = (baseCovert ? .29 : hem ? .49 : .40) + (random() - .5) * .16;
    const featherBase = olive.clone().lerp(green, hue).lerp(brass, .20 * soft + .21 * bend);
    if (baseCovert || hem) featherBase.lerp(color(0x245539), .60 + .25 * soft);
    const beard = outer ? 1.0 : .52;
    const forwardReach = baseCovert ? .12 + .046 * (tier - 7) : .04 * fraction;

    function points(t, across, ridge = 0) {
      const arc = Math.sin(Math.PI * t);
      const flare = across / halfWidth;
      const margin = hem ? -.05 * Math.sin(Math.PI * t) - .12 * t : 0;
      const y = dy * t + shiftY * arc + sideY * across + margin;
      const open = v(dx * t + shiftX * arc + sideX * across,
        Math.max(-rootY + .19 + Math.abs(across) * .075, y),
        .054 + tier * .046 * smooth(0, .38, t) - .20 * arc * t
          - depth * t ** 2.65 + wobble * arc + ridge
          + flare * Math.sin(t * 6 + soft * 7) * .011 * t);
      const distance = -endZ * t - forwardReach * (1 - t) ** 2;
      const shoulder = smooth(-.09, .71, distance);
      const stack = clamp((tier + 1) / 9, 0, 1);
      const surfaceLift = outer ? 0 : .41 * smooth(.48, eye - .06, t);
      const crown = 1 - .43 * Math.abs(foldedLane) ** 1.7;
      const height = foldedTrainThickness(distance) * crown *
        (.17 + .53 * stack + surfaceLift * (.80 - .24 * stack) + .12 * soft);
      const vane = across * Math.cos(closedRoll) * (1 + .16 * shoulder);
      const twist = across * Math.sin(closedRoll) * (.42 + .58 * shoulder);
      const looseTip = .073 * soft * smooth(3.87, 4.90, distance) * t ** 5;
      const closed = v(foldedLane * foldedTrainWidth(distance) + vane,
        Math.max(restingTrainHeight - .012, groundedTrainHeight(distance) + height + twist + ridge + looseTip),
        -distance + across * foldedLane * .17);
      closed.applyAxisAngle(axisX, -foldAngle);
      return [open, closed];
    }
    function width(t) {
      const end = smooth(0, outer ? .24 : .095, 1 - t) ** .41;
      const body = baseCovert || hem ? .13 + .87 * smooth(.08, .76, t) :
        outer ? .04 + .96 * smooth(.16, .77, t) : .023 + .977 * smooth(.22, .79, t);
      return halfWidth * body * end;
    }

    function sample(t, u, barbTint = 1) {
      const fringe = .96 + beard * .115 * Math.sin(t * 169 + hue * 57) + .043 * Math.sin(t * 56);
      const fork = outer ? .14 * Math.max(0, 1 - Math.abs(u)) ** 1.6 * smooth(.70, 1, t) : 0;
      const featherT = t - fork;
      const [open, closed] = points(featherT, u * width(t) * fringe, -u * u * width(t) * .08);
      const fibers = featherT * 477 - Math.abs(u) * 41 + hue * 50;
      const tintedEdge = (.16 + .44 * Math.abs(u) ** 1.8) * (.62 + .38 * Math.sin(t * 3.7));
      const tint = featherBase.clone().lerp(brass, tintedEdge)
        .lerp(green, (.04 + .17 * u * u) * smooth(.44, 1.0, t))
        .lerp(brass, .21 * (1 - smooth(.32, .79, t)) * (.29 + .71 * soft))
        .multiplyScalar((.78 + .41 * smooth(.17, .79, t)) * (.74 + hue * .38) * barbTint);
      return [open, tint, fibers, t, closed, u,
        outer ? 5 : (u + (soft - .5) * .17) / eyeWidth,
        outer ? 5 : (featherT - eye) / eyeLength];
    }

    // Each ribbon runs obliquely from the rachis to the edge and narrows at its tip.
    const barbs = Math.round((baseCovert ? 58 : outer ? 103 : 112) * (.63 + fraction * .37));
    const step = .895 / barbs;
    for (const side of [-1, 1]) {
      for (let i = 0; i < barbs; i++) {
        const origin = .058 + i * step + random() * step * .49;
        const sweep = (.043 + .074 * random()) * Math.sin(Math.PI * origin) + .022;
        const tip = .82 + .24 * random();
        const brightness = .69 + .58 * random();
        trainVanes.grid(5, 1, (q, row) => {
          const u = q * tip;
          const t = Math.min(origin + sweep * q ** .76, .9993);
          const eyeZone = !outer && Math.abs(t - eye) < eyeLength * 1.32 && u < eyeWidth * 1.36;
          const wide = eyeZone ? 1.32 : mix(baseCovert || hem ? 1.32 : .93, baseCovert ? .53 : .33, q ** .69);
          const edge = side > 0 ? row - .5 : .5 - row;
          return sample(clamp(t + edge * step * wide, .002, .9999), side * u, brightness);
        });
      }
    }
    if (!outer) {
      // Tightly interlocked barbules form a continuous surface around the ocellus.
      trainVanes.grid(12, 19, (q, t) => {
        const u = (q * 2 - 1) * eyeWidth * 1.12 * Math.sin(t * Math.PI) ** .60;
        return sample(eye + (t - .5) * eyeLength * 2.46, u, .94);
      });
    }

    trainShafts.grid(6, 30, (s, t) => {
      const phi = s * Math.PI * 2;
      const r = (.0097 - .0090 * t) * (.74 + .36 * fraction);
      const [open, closed] = points(t * .983, Math.cos(phi) * r,
        Math.sin(phi) * r - .028 * Math.sin(t * Math.PI) - .006);
      const clearance = closed.dot(foldedUp) - restingTrainHeight + .023;
      closed.addScaledVector(foldedUp, -Math.min(.034 + .012 * t, Math.max(0, clearance)));
      return [open, shaftColor.clone().lerp(featherBase, smooth(.42, 1, t) * .48)
        .multiplyScalar(.81 + .24 * hue), t * 170, t, closed];
    });
  }

  const tiers = [
    {count: 40, radius: 1, arc: 1.86, jitter: .089},
    {count: 36, radius: .90, arc: 1.89, jitter: .090},
    {count: 33, radius: .79, arc: 1.97, jitter: .096},
    {count: 27, radius: .69, arc: 2.08, jitter: .101},
    {count: 22, radius: .59, arc: 2.23, jitter: .093},
    {count: 18, radius: .48, arc: 2.35, jitter: .103},
    {count: 13, radius: .37, arc: 2.40, jitter: .083}
  ];
  tiers.forEach(({count, radius, arc, jitter}, tier) => {
    for (let i = 0; i < count; i++) {
      const theta = mix(-arc, arc, (i + .27 * (tier % 2) + .26) / (count - .49)) + (random() - .5) * .079;
      addTrainFeather(theta, radius + (random() - .5) * jitter, tier, tier === 6 ? "covert" : "eye");
    }
  });
  for (let i = 0; i < 52; i++) {
    const theta = mix(-1.87, 1.89, i / 51) + (random() - .5) * .075;
    addTrainFeather(theta, 1.03 + (random() - .5) * .081, -1, "edge");
  }
  for (let row = 0; row < 5; row++) {
    const count = 11 - row;
    for (let i = 0; i < count; i++) {
      const theta = mix(-1.41, 1.41, (i + .4 * (row % 2)) / (count - .56)) + (random() - .5) * .16;
      addTrainFeather(theta, .295 - row * .040 + (random() - .5) * .046, 7 + row, "base");
    }
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 13; i++) {
      const radius = .34 + .053 * i;
      const theta = side * (2.28 - .37 * smooth(.3, .98, radius)) + (random() - .5) * .037;
      addTrainFeather(theta, radius, 1.9 + .8 * (1 - radius), "hem");
    }
  }
  const vanes = trainVanes.mesh(plumage(.76, .41, true), train);
  const shafts = trainShafts.mesh(plumage(.76, .04, false, true), train);
  vanes.castShadow = false;
  shafts.castShadow = false;

  // A low-resolution fan follows the same pose to cast the train's soft ground shadow.
  const shadowFan = new Surface();
  shadowFan.grid(40, 8, (s, t) => {
    const angle = (s * 2 - 1) * 1.89;
    const edge = Math.sin(s * 111 + .52) * .028 + .94;
    const height = Math.cos(angle);
    const open = v(Math.sin(angle) * 4.99 * t * edge,
      Math.max(.22 - rootY, height * (height > 0 ? 4.69 : 3.39) * t * edge),
      -.14 * Math.sin(Math.PI * t) - (.76 * Math.abs(s * 2 - 1) ** 3 + .17) * t ** 2.65);
    const distance = 4.76 * t;
    const closed = v((s * 2 - 1) * foldedTrainWidth(distance),
      groundedTrainHeight(distance) + .53 * foldedTrainThickness(distance), -distance);
    closed.applyAxisAngle(axisX, -foldAngle);
    return [open, color(0xffffff), 0, t, closed];
  });
  const trainShadow = shadowFan.mesh(new T.MeshBasicMaterial({
    colorWrite: false, depthWrite: false, side: T.DoubleSide
  }), train);

  function ellipsoid(parent, mat, position, scale, rotation) {
    const mesh = new T.Mesh(new T.SphereGeometry(1, 35, 24), mat);
    mesh.position.fromArray(position);
    mesh.scale.fromArray(scale);
    if (rotation) mesh.rotation.set(...rotation);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const cobalt = color(0x104ba7);
  const royal = color(0x16358d);
  const teal = color(0x115d65);
  const belly = color(0x111c28);
  const body = new Surface();
  // Cross sections run continuously from the keel to the crown.
  const bodyRings = [
    [0, .90, -.07, .012, .070], [0, .96, -.13, .205, .36],
    [0, 1.07, -.17, .301, .59], [0, 1.21, -.152, .361, .77],
    [0, 1.36, -.123, .376, .880], [0, 1.48, -.114, .359, .923],
    [0, 1.58, -.083, .322, .895], [0, 1.67, .026, .280, .807],
    [0, 1.76, .221, .211, .628], [0, 1.86, .413, .164, .429],
    [0, 1.98, .548, .122, .270], [0, 2.12, .622, .098, .191],
    [0, 2.29, .669, .085, .138], [0, 2.47, .714, .081, .106],
    [0, 2.59, .742, .082, .105], [0, 2.66, .761, .096, .119],
    [0, 2.71, .798, .111, .151], [0, 2.765, .817, .124, .168],
    [0, 2.822, .804, .126, .155], [0, 2.866, .796, .112, .130],
    [0, 2.909, .774, .085, .087], [0, 2.932, .756, .050, .049],
    [0, 2.943, .747, .002, .003]
  ];
  const centerline = new T.CatmullRomCurve3(bodyRings.map(r => v(...r.slice(0, 3))));
  const bodyGirth = new T.CatmullRomCurve3(bodyRings.map(r => v(r[3], r[4], 0)));
  const neckEnd = 15 / (bodyRings.length - 1);

  function skullRelief(y, z) {
    const contour = (height, depth, vertical, longitudinal) => {
      const dy = (y - height) / vertical;
      const dz = (z - depth) / longitudinal;
      return Math.exp(-(dy * dy + dz * dz));
    };
    const brow = .025 * contour(2.816, .879, .034, .078);
    const socket = .010 * contour(2.775, .850, .039, .076);
    const cheek = .021 * contour(2.735, .770, .040, .079);
    const jaw = .018 * contour(2.700, .883, .030, .091);
    const temple = .013 * contour(2.816, .686, .067, .056);
    return brow + cheek + jaw - socket - temple;
  }

  function profilePoint(t, a, offset = 0) {
    const p = centerline.getPoint(t);
    const w = bodyGirth.getPoint(t);
    const side = Math.sin(a);
    const forward = Math.cos(a);
    p.z += forward * w.y;
    const relief = p.y > 2.61 ? skullRelief(p.y, p.z) * smooth(2.61, 2.70, p.y) : 0;
    p.x += side * (w.x * .945 + relief * side * side + offset);
    const forehead = smooth(2.847, 2.884, p.y) * (1 - smooth(2.898, 2.934, p.y));
    p.z += forward * offset - .016 * Math.max(0, forward) ** 12 * forehead;
    return p;
  }

  function bodyPoint(t, a, offset = 0) {
    return profilePoint(t * neckEnd, a, offset);
  }

  function bodyTint(t, a) {
    const facing = Math.cos(a);
    const blue = smooth(-.30, .96, facing) * (.32 + .59 * smooth(.12, .73, t));
    const neck = royal.clone().lerp(cobalt, blue);
    const underside = belly.clone().lerp(teal, smooth(.04, .33, t) * (.24 + .67 * smooth(-.14, .94, facing)));
    const middle = smooth(.10, .48, t) + .14 * smooth(.58, .99, facing) * smooth(.03, .22, t);
    return underside.lerp(neck, Math.min(1, middle))
      .lerp(teal, .19 * smooth(-.22, -1.0, facing) * (1 - smooth(.46, .79, t)));
  }
  function headTint(t, angle) {
    const crownLight = smooth(.81, .96, t);
    return royal.clone().lerp(cobalt, .32 + .39 * crownLight)
      .lerp(teal, (.62 - .29 * crownLight) * Math.abs(Math.sin(angle)));
  }

  body.grid(104, 156, (s, t) => {
    const a = s * 2 * Math.PI;
    const shade = .94 + .075 * Math.sin(a * 21 + t * 87) * Math.cos(t * 143);
    const tint = bodyTint(Math.min(1, t / neckEnd), a).lerp(headTint(t, a), smooth(.67, .81, t));
    return [profilePoint(t, a), tint.multiplyScalar(shade), t * 1450 + a * 33, t];
  });
  body.mesh(plumage(.65, .55), anatomy);

  function leafFeather(surface, origin, axis, side, width, tintAt, bend = .019, rows = 12) {
    const normal = side.clone().cross(axis).normalize();
    surface.grid(9, rows, (s, t) => {
      const u = s * 2 - 1;
      const taper = Math.sin(Math.PI * (t * .97 + .013)) ** .53 * (.73 + .27 * t);
      const p = origin.clone().addScaledVector(axis, t).addScaledVector(side, u * taper * width);
      p.addScaledVector(normal, (1 - u * u) * Math.sin(t * Math.PI) * bend);
      return [p, tintAt(t, u), t * 159 + Math.abs(u) * 11, t];
    });
  }

  const breastFeathers = new Surface();
  for (let row = 0; row < 61; row++) {
    const t = mix(.051, .943, row / 60);
    const w = bodyGirth.getPoint(t);
    const circumference = Math.PI * Math.sqrt(2 * (w.x * w.x + w.y * w.y));
    const count = Math.round(33 + circumference * 13);
    for (let i = 0; i < count; i++) {
      const a = (i + .5 * (row % 2) + .45 * random()) / count * Math.PI * 2;
      const f = random();
      const tint = bodyTint(t, a).multiplyScalar(.87 + .25 * f);
      const step = (.022 + .019 * f) * (t < .53 ? .87 : 1);
      const span = (1.17 + f * .49) * Math.PI / count;
      breastFeathers.grid(5, 6, (u, q) => {
        const edge = (u * 2 - 1);
        const taper = Math.sin(Math.PI * (.09 + q * .88)) ** .59;
        const p = bodyPoint(t - step * q, a - span * taper * edge,
          (.0008 + (1 - edge * edge) * .0019) * Math.sin(Math.PI * q) + .0016);
        const shade = .91 + .17 * Math.sin(q * 2.23) - .076 * Math.abs(edge);
        return [p, tint.clone().multiplyScalar(shade), q * 101 + edge * 17, t];
      });
    }
  }
  breastFeathers.mesh(plumage(.66, .81), anatomy);

  const wingFeathers = new Surface();
  const fly = color(0x242522);
  const russet = color(0x985529);
  const cream = color(0xb5a58e);
  const coverts = color(0x423e35);
  const mantle = color(0x4c6747);

  function wingPoint(side, q, a, offset) {
    const width = Math.sin(Math.PI * (.014 + .972 * q)) ** .61;
    return v(side * (.215 + (.220 * Math.cos(a) + offset) * width),
      1.571 - .325 * q + (.274 + offset) * Math.sin(a) * width,
      .389 - 1.585 * q);
  }

  for (const side of [-1, 1]) {
    wingFeathers.grid(53, 39, (s, q) => {
      const angle = mix(-1.38, 1.48, s);
      const tint = fly.clone().lerp(russet, .62 * smooth(-.17, -1.18, angle) * smooth(.12, .55, q));
      return [wingPoint(side, q, angle, 0), tint, q * 1820 + s * 80, q];
    });
    for (let row = 0; row < 9; row++) {
      const a = mix(-1.29, -.06, row / 8);
      const origin = .19 + row * .022;
      const span = .42 + row * .024;
      const tint = fly.clone().lerp(royal, .20 + .31 * smooth(0, 8, row))
        .lerp(russet, .095 + .61 * smooth(5.1, 0, row));
      wingFeathers.grid(8, 19, (u, t) => {
        const edge = u * 2 - 1;
        const q = origin + t * span;
        const angle = a + edge * (.19 + row * .007) * Math.sin(Math.PI * (.10 + .87 * t)) ** .55;
        return [wingPoint(side, q, angle, .004 + .013 * (1 - edge * edge) * Math.sin(t * Math.PI)),
          tint.clone().multiplyScalar(.75 + .27 * t - .11 * edge ** 2), t * 269 + Math.abs(edge) * 17, t];
      });
    }
    for (let row = 0; row < 13; row++) {
      const f = row / 12;
      const count = Math.round(mix(9, 15, Math.sin(Math.PI * (.16 + .79 * f))));
      for (let i = 0; i < count; i++) {
        const g = (i + .38 * (row % 2) + .20 * random()) / (count - .27);
        const a = mix(-.37 + .42 * Math.abs(2 * f - 1), 1.56, g);
        const luck = random();
        const position = .050 + f * .745;
        const length = .127 + luck * .054 + .034 * f;
        wingFeathers.grid(7, 22, (u, t) => {
          const edge = u * 2 - 1;
          const taper = Math.sin(Math.PI * (.066 + .90 * t)) ** .50;
          const angle = a + edge * .124 * taper - .066 * t;
          const p = wingPoint(side, Math.min(.996, position + length * t), angle,
            .012 + .007 * (1 - edge * edge) * taper);
          const ripple = Math.sin(t * 34 + Math.abs(edge) * 7.1 + .61 * Math.sin(edge * 11 + luck * 3.4) + luck * 5.6);
          const band = smooth(-.38, .76, ripple) * (.69 + .22 * luck);
          const tint = coverts.clone().lerp(cream, band)
            .multiplyScalar((.80 + .24 * luck) * (1 - .17 * edge * edge));
          return [p, tint, t * 163 + Math.abs(edge) * 15, t];
        });
      }
    }
  }
  for (let row = 0; row < 13; row++) {
    const q = row / 12;
    for (let i = 0; i < 17; i++) {
      const a = Math.PI + (i / 16 - .5) * (1.2 + .55 * Math.sin(q * Math.PI));
      const t = .522 - .246 * q;
      const hue = random();
      const tint = mantle.clone().lerp(teal, hue * .54);
      wingFeathers.grid(7, 11, (u, v) => {
        const edge = u * 2 - 1;
        const angle = a + edge * .069 * Math.sin(Math.PI * (.06 + v * .91)) ** .5;
        const p = bodyPoint(t - (.068 + q * .040) * v, angle, .012 + .008 * (1 - edge * edge));
        return [p, tint.clone().lerp(brass, smooth(.84, 1, v) * .20)
          .multiplyScalar(.75 + .28 * Math.sin(Math.PI * v) + .15 * Math.abs(edge)), v * 161, v];
      });
    }
  }
  wingFeathers.mesh(plumage(.73, .34), anatomy);

  const flank = new Surface();
  for (const side of [-1, 1]) {
    for (let row = 0; row < 9; row++) {
      for (let i = 0; i < 13; i++) {
        const f = row / 8;
        const a = i / 12 * Math.PI * .97;
        const x = side * (.106 + Math.sin(a) * (.22 - .065 * f));
        const y = 1.21 - f * .19 + .039 * random();
        const z = -.37 - .42 * Math.cos(a) - .16 * f;
        const tint = belly.clone().lerp(russet, smooth(.21, .79, Math.cos(a)) * (.59 + .35 * random()));
        leafFeather(flank, v(x, y, z), v(-side * .036, -.091, -.152),
          v(side * Math.cos(a), 0, -Math.sin(a)), .055, (t, u) => tint.clone()
            .multiplyScalar(.78 + .26 * t - .29 * Math.abs(u) ** 2), .017, 8);
      }
    }
  }
  flank.mesh(plumage(.79, .09), anatomy);

  const down = new Surface();
  for (let i = 0; i < 260; i++) {
    const a = (random() - .5) * 2.55;
    const row = random();
    const length = .060 + .062 * random() + .040 * row;
    const root = v(Math.sin(a) * (.27 + .12 * row), rootY - .059 + .145 * row, rootZ - .17 - .048 * random());
    const quill = v(Math.sin(a) * length, length * (.19 + .53 * row), -.041 - .088 * random());
    const tint = color(0x79736a).lerp(color(0xcfc6b6), row * .65 + .22 * random());
    leafFeather(down, root, quill, v(Math.cos(a), -Math.sin(a), 0), .009 + .012 * random(),
      (t, u) => tint.clone().multiplyScalar(.64 + .4 * t - Math.abs(u) * .14), .008, 7);
  }
  const tailDown = down.mesh(plumage(.94, .01), anatomy);

  const rectrices = new Surface();
  for (let i = 0; i < 19; i++) {
    const a = (i / 18 - .5) * 1.32;
    const length = 1.98 - .60 * (Math.abs(a) / .66) ** 1.50 + (random() - .5) * .11;
    leafFeather(rectrices, v(a * .13, .05, -.13),
      v(Math.sin(a) * length, Math.cos(a) * length, -.24 + Math.abs(a) * .12),
      v(Math.cos(a), -Math.sin(a), 0), .088,
      (t, u) => color(0x514b42).lerp(color(0xd5cbb7), .78 * (1 - Math.abs(u)) ** 17 + .06 * Math.sin(t * 5))
        .multiplyScalar(.94 - .16 * t), .019, 24);
  }
  rectrices.mesh(plumage(.84, .03), trueTail);

  const bill = material(0xffffff, .65, {vertexColors: true, side: T.DoubleSide});
  function face(side, y, z, inset = 0) {
    let low = .68;
    let high = 1;
    for (let i = 0; i < 14; i++) {
      const middle = (low + high) * .5;
      if (centerline.getPoint(middle).y < y) low = middle;
      else high = middle;
    }
    const t = (low + high) * .5;
    const center = centerline.getPoint(t);
    const width = bodyGirth.getPoint(t).y;
    const angle = Math.acos(clamp((z + headShift - center.z) / width, -.9995, .9995));
    const point = profilePoint(t, side * angle, inset);
    point.z -= headShift;
    return point;
  }

  const faceMask = new Surface();
  const eyePatches = new Surface();
  const eyes = new Surface();
  const darkFace = color(0x132024);
  const ivory = color(0xd8d6c6);
  const lightIvory = color(0xf5eddb);
  const eyelid = color(0x201c1c);
  const iris = color(0x69482e);
  const pupil = color(0x080a0c);
  const catchlight = color(0xbfc9cc);
  for (const side of [-1, 1]) {
    faceMask.grid(23, 22, (across, t) => {
      const z = mix(.546, .812, t);
      const width = .045 * Math.sin(Math.PI * t) ** .64;
      const y = 2.788 - .060 * t + .014 * Math.sin(t * Math.PI) + (2 * across - 1) * width;
      return [face(side, y, z, .0018), darkFace.clone().lerp(teal, .24 + .22 * t), across * 88, t];
    });
    eyePatches.grid(9, 30, (across, t) => {
      const z = mix(.575, .731, t);
      const center = 2.734 + .079 * (1 - t) ** 2.5 - .013 * Math.sin(Math.PI * t);
      const width = .0172 * Math.sin(Math.PI * (t * .98 + .01)) ** .67;
      const y = center + (across * 2 - 1) * width;
      return [face(side, y, z, .004), ivory.clone().lerp(lightIvory, .52 + .18 * t), t * 168, t];
    });
    eyePatches.grid(8, 26, (across, t) => {
      const z = mix(.658, .800, t);
      const center = 2.819 - .078 * t ** 1.48 + .010 * Math.sin(Math.PI * t);
      const width = .010 * Math.sin(Math.PI * (t * .96 + .017)) ** .68;
      const y = center + (across * 2 - 1) * width;
      return [face(side, y, z, .0042), ivory.clone().lerp(lightIvory, .64 + .17 * t), t * 185, t];
    });
    // The lid stays flush while the cornea rises toward the front of the eye.
    eyes.grid(36, 38, (s, t) => {
      const horizontal = 2 * t - 1;
      const height = Math.sqrt(Math.max(0, 1 - horizontal * horizontal));
      const vertical = (2 * s - 1) * height;
      const z = .709 + horizontal * .036;
      const y = 2.774 + vertical * .029 - .006 * horizontal;
      const lens = Math.max(0, 1 - horizontal ** 2 - vertical ** 2);
      const radialX = (horizontal - .08) * 1.36;
      const ring = Math.hypot(radialX, vertical);
      const angle = Math.atan2(vertical, radialX);
      const tint = eyelid.clone()
        .lerp(iris, (1 - smooth(.73, .91, ring)) * (.83 + .13 * Math.cos(angle * 18)))
        .lerp(pupil, 1 - smooth(.37, .48, ring))
        .lerp(catchlight, .72 * (1 - smooth(.065, .127, Math.hypot(horizontal - .26, vertical - .29))));
      const cornea = lens ** 1.45 * (.88 + .18 * horizontal);
      return [face(side, y, z, .0038 + .020 * cornea), tint, 0, t];
    });
  }
  faceMask.mesh(plumage(.87, .04), head);
  eyePatches.mesh(plumage(.77, .05), head);
  eyes.mesh(material(0xffffff, .36, {vertexColors: true, side: T.DoubleSide}), head);

  const crown = new Surface();
  for (let i = 0; i < 340; i++) {
    const t = .78 + .213 * random();
    const a = random() * Math.PI * 2;
    const p = profilePoint(t, a, .0015);
    p.z -= headShift;
    if (p.y < 2.841 && p.z > .546 && p.z < .816 && Math.abs(Math.sin(a)) > .39) continue;
    const tint = headTint(t, a).multiplyScalar(.91 + .19 * random());
    const length = mix(.49, 1, smooth(-.89, -.45, Math.cos(a)));
    leafFeather(crown, p, v(Math.sin(a) * .013 * length, -.007, Math.cos(a) * .016 * length),
      v(Math.cos(a), 0, -Math.sin(a)), .006 + .004 * random(),
      (q, u) => tint.clone().multiplyScalar(.77 + .28 * q - .19 * Math.abs(u)), .0021, 4);
  }
  crown.mesh(plumage(.64, .55), head);

  function billShape(sections, upper) {
    const surface = new Surface();
    const centers = new T.CatmullRomCurve3(sections.map(r => v(0, r[0], r[1])));
    const widths = new T.CatmullRomCurve3(sections.map(r => v(r[2], r[3], 0)));
    const hornBase = color(upper ? 0x69616a : 0x777169);
    const hornTip = color(upper ? 0xb4a89a : 0xa59983);
    const nostrilTint = color(0x352b2b);
    surface.grid(72, 54, (u, t) => {
      const angle = u * Math.PI * 2;
      const vertical = Math.sin(angle);
      const width = widths.getPoint(t);
      const p = centers.getPoint(t);
      // The dark interior follows a physical depression in the horn near the base.
      const slit = Math.hypot((t - .287) / .087, (vertical - .38 + .22 * (t - .287)) / .21);
      const nostril = upper ? 1 - smooth(.63, 1.22, slit) : 0;
      const gapeDistance = Math.abs(vertical + .58 - .30 * t);
      const gape = upper ? (1 - smooth(.070, .18, gapeDistance)) * smooth(.05, .20, t) *
        (1 - smooth(.77, .96, t)) : 0;
      p.x = Math.cos(angle) * Math.max(.0005, width.x * .92 - .006 * nostril);
      p.y += vertical * Math.max(.0005, width.y);
      const tint = hornBase.clone().lerp(hornTip, smooth(.10, .88, t) * .63 + .22 * (1 - Math.abs(vertical)))
        .lerp(nostrilTint, Math.max(nostril * .84, gape * .70));
      return [p, tint, 0, t];
    });
    surface.mesh(bill, head);
  }
  billShape([[2.748, .765, .067, .051], [2.737, .831, .060, .047], [2.718, .890, .050, .035],
    [2.690, .950, .033, .022], [2.664, .983, .011, .012], [2.649, .990, .001, .002]], true);
  billShape([[2.715, .776, .057, .026], [2.698, .834, .053, .022], [2.679, .892, .042, .017],
    [2.662, .944, .023, .010], [2.650, .982, .002, .002]], false);

  function tube(parent, mat, points, radius, segments = 16) {
    const path = new T.CatmullRomCurve3(points);
    const mesh = new T.Mesh(new T.TubeGeometry(path, segments, radius, 6, false), mat);
    mesh.castShadow = true;
    parent.add(mesh);
    return mesh;
  }

  const crestFeathers = new Surface();
  const crestStem = material(0x665a43, .78);
  for (let i = 0; i < 21; i++) {
    const spread = i / 10 - 1;
    const stagger = Math.sin(i * 2.39996);
    const from = v(spread * .031, 2.89 + .010 * random(), .590 + .022 * spread + .025 * random());
    const tip = v(spread * (.169 + .011 * random()),
      3.078 + .071 * (1 - spread ** 2) + .031 * stagger + .017 * random(),
      .438 + .107 * spread + .048 * stagger + .018 * random());
    const delta = tip.clone().sub(from);
    const middle = from.clone().lerp(tip, .54).add(v(-spread * .018, .01, .026));
    tube(head, crestStem, [from, middle, tip], .0022, 10);
    const tipWidth = v(.87, -spread * .18, -.48 - .19 * stagger).normalize();
    leafFeather(crestFeathers, tip.clone().addScaledVector(delta, -.15), delta.clone().multiplyScalar(.23),
      tipWidth, .017 + random() * .006,
      (t, u) => teal.clone().lerp(royal, .22 + .41 * t)
        .multiplyScalar(.83 + .27 * Math.sin(t * Math.PI) - .12 * Math.abs(u)), .004);
  }
  crestFeathers.mesh(plumage(.67, .52), head);

  const legSurface = new Surface();
  const hornSurface = new Surface();
  const thighFeathers = new Surface();
  const skinBase = color(0x746d63);
  const scuteBase = color(0x94836e);
  const skinCrease = color(0x63594e);
  const shankDown = color(0x4a453d);
  const hornBase = color(0x77705f);
  const hornTip = color(0x514c42);
  const groundNormal = v(0, 1, 0);

  function limbSurface(surface, path, radii, outward, scuteCount, part) {
    const bands = new T.CatmullRomCurve3(radii.map(([wide, deep]) => v(wide, deep, 0)));
    surface.grid(scuteCount > 10 ? 40 : 28, scuteCount ? scuteCount * 10 : 32, (s, t) => {
      const theta = s * Math.PI * 2;
      const along = path.getTangent(t);
      const forward = outward.clone().addScaledVector(along, -along.dot(outward)).normalize();
      const across = along.clone().cross(forward).normalize();
      const dorsal = Math.cos(theta);
      const width = bands.getPoint(t);
      const p = path.getPoint(t);
      const plate = t * scuteCount + .18 * (1 - dorsal) + .06 * Math.sin(t * 44 + dorsal * 2);
      const phase = plate - Math.floor(plate);
      const strip = smooth(.32, .81, dorsal);
      const edge = (1 - smooth(0, .13, phase)) + smooth(.82, 1, phase);
      const cells = Math.abs(Math.sin(theta * 15 + 1.5 * Math.sin(t * 48)) *
        Math.sin(t * scuteCount * 5.0 + 1.9 * Math.sin(theta * 7)));
      const relief = scuteCount ? mix(.0018 * cells, .0030 * (1 - edge), strip) : 0;
      const height = relief * (part === "shank" ? smooth(.20, .40, t) : 1);
      p.addScaledVector(across, Math.sin(theta) * (width.x + height));
      p.addScaledVector(forward, dorsal * (width.y + height));
      p.y = Math.max(.005, p.y);
      const tint = scuteCount
        ? skinBase.clone().lerp(scuteBase, (.20 + .66 * strip) * (.78 + .22 * cells))
            .lerp(skinCrease, .32 * edge * strip)
        : hornBase.clone().lerp(hornTip, smooth(.57, 1, t) * (part === "spur" ? .39 : .76));
      if (part === "shank") tint.lerp(shankDown, 1 - smooth(.23, .39, t));
      return [p, tint, 0, t];
    });
  }

  for (const side of [-1, 1]) {
    const stride = side * .080;
    const hip = v(side * .173, 1.143, .016 + stride * .25);
    const hock = v(side * .194, .757, -.154 + stride * .48);
    const palm = v(side * .218, .064, -.020 + stride);
    const shaft = new T.CatmullRomCurve3([hip, v(side * .181, .921, -.072 + stride * .37), hock,
      hock.clone().lerp(palm, .52), palm.clone().add(v(0, .082, -.018)), palm,
      palm.clone().add(v(0, -.044, .018))]);
    limbSurface(legSurface, shaft,
      [[.054, .060], [.048, .048], [.044, .046], [.034, .040], [.035, .041], [.049, .053], [.009, .011]],
      v(0, 0, 1), 23, "shank");

    // The feathering on the short shank ends just above the hock.
    for (let i = 0; i < 74; i++) {
      const angle = random() * Math.PI * 2;
      const t = .05 + .27 * random();
      const radial = v(Math.cos(angle), 0, Math.sin(angle));
      const p = shaft.getPoint(t).addScaledVector(radial, .048);
      const tint = belly.clone().lerp(color(0x6e685e), .18 + .50 * random());
      leafFeather(thighFeathers, p, radial.clone().multiplyScalar(.010).add(v(0, -.052 - .079 * random(), -.011)),
        v(Math.sin(angle), 0, -Math.cos(angle)), .013 + .010 * random(),
        (q, u) => tint.clone().multiplyScalar(.76 + .26 * q - .11 * Math.abs(u)), .004, 6);
    }

    const spurRoot = shaft.getPoint(.52).add(v(-side * .018, 0, -.030));
    const spur = new T.CatmullRomCurve3([spurRoot,
      spurRoot.clone().add(v(-side * .016, .002, -.039)),
      spurRoot.clone().add(v(-side * .038, .016, -.073))]);
    limbSurface(hornSurface, spur,
      [[.025, .024], [.016, .016], [.001, .001]], groundNormal, 0, "spur");

    const digits = [
      {start: -.024, angle: -.47, length: .249, width: .023, scales: 9},
      {start: .004, angle: .045, length: .334, width: .026, scales: 11},
      {start: .030, angle: .63, length: .237, width: .023, scales: 9},
      {start: -.018, angle: -2.43, length: .146, width: .021, scales: 6},
    ];
    for (const {start, angle, length, width, scales} of digits) {
      const direction = v(side * Math.sin(angle), 0, Math.cos(angle));
      const branch = palm.clone().add(v(side * start, -.015, length < .2 ? -.027 : .026));
      const knuckle = branch.clone().addScaledVector(direction, length * .37);
      knuckle.y = .036;
      const joint = branch.clone().addScaledVector(direction, length * .71);
      joint.y = .031;
      const tip = branch.clone().addScaledVector(direction, length);
      tip.y = .027;
      const toe = new T.CatmullRomCurve3([branch, knuckle, joint, tip]);
      limbSurface(legSurface, toe,
        [[width * 1.25, .025], [width, .022], [width * .84, .020], [width * .60, .014]],
        groundNormal, scales);

      const nailRoot = tip.clone().addScaledVector(direction, -.008).add(v(0, .004, 0));
      const nailCurve = nailRoot.clone().addScaledVector(direction, length * .14).add(v(0, .001, 0));
      const nailTip = nailRoot.clone().addScaledVector(direction, length * .24);
      nailTip.y = .009;
      const nail = new T.CatmullRomCurve3([nailRoot, nailCurve, nailTip]);
      limbSurface(hornSurface, nail,
        [[width * .57, .012], [width * .35, .009], [.001, .001]], groundNormal, 0);
    }
  }
  legSurface.mesh(material(0xffffff, .86, {vertexColors: true, side: T.DoubleSide}), legs);
  hornSurface.mesh(material(0xffffff, .68, {vertexColors: true, side: T.DoubleSide}), legs);
  thighFeathers.mesh(plumage(.85, .06), legs);

  bird.userData.setPose = (opened, time) => {
    const spread = smooth(.08, .94, opened);
    fold.value = 1 - spread;
    const downScale = mix(.32, 1, spread);
    tailDown.scale.setScalar(downScale);
    tailDown.position.set(0, rootY * (1 - downScale), (rootZ + .12) * (1 - downScale));
    anatomy.position.y = -.123 * opened;
    anatomy.scale.y = mix(1, .964, opened);
    legs.scale.y = mix(1, .81, opened);
    train.position.y = rootY - .142 * opened;
    trueTail.position.y = train.position.y;
    vanes.morphTargetInfluences[0] = 1 - spread;
    shafts.morphTargetInfluences[0] = 1 - spread;
    trainShadow.morphTargetInfluences[0] = 1 - spread;
    train.rotation.x = mix(foldAngle, 0, smooth(0, .94, opened));
    trueTail.rotation.x = mix(-1.67, .05, smooth(0, .88, opened));
    trueTail.scale.set(mix(.36, 1, opened), mix(.62, 1, opened), 1);
    train.rotation.z = Math.sin(time * 2.15) * .0045 * opened;
  };
  return bird;
};
