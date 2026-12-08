"use strict";

(function startViewer() {
  const stage = document.querySelector("#stage");
  const canvas = document.querySelector("#view");
  const alert = document.querySelector("#error");
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: "high-performance"});
  } catch (error) {
    alert.textContent = "当前浏览器无法启用 WebGL。请使用支持 WebGL 的浏览器打开此页面。";
    alert.hidden = false;
    return;
  }
  const T = THREE;
  const scene = new T.Scene();
  const camera = new T.PerspectiveCamera(32, 1, .1, 90);
  const model = window.createPeacock();
  scene.add(model);
  renderer.outputColorSpace = T.SRGBColorSpace;
  renderer.toneMapping = T.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.13;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = T.PCFSoftShadowMap;

  scene.add(new T.HemisphereLight(0xf4f8ff, 0x968568, 2.40));
  const key = new T.DirectionalLight(0xfff3de, 2.16);
  key.position.set(-3.5, 8, 5);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  Object.assign(key.shadow.camera, {near: .1, far: 20, left: -6.5, right: 6.5, top: 6, bottom: -6});
  key.shadow.intensity = .53;
  key.shadow.normalBias = .024;
  scene.add(key);
  const rim = new T.DirectionalLight(0xd9eeff, 1.55);
  rim.position.set(3.5, 4, -5.5);
  scene.add(rim);
  const fill = new T.DirectionalLight(0xb9d4f1, .39);
  fill.position.set(4, 2, 2);
  scene.add(fill);

  const floor = new T.Mesh(new T.PlaneGeometry(180, 180), new T.ShaderMaterial({
    transparent: true, depthWrite: false,
    uniforms: {opened: {value: 1}},
    vertexShader: `
      varying vec2 ground;
      void main() {
        ground = position.xy;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float opened;
      varying vec2 ground;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = smoothstep(0.0, 1.0, fract(p));
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
                   mix(hash(i + vec2(0.0, 1.0)), hash(i + 1.0), f.x), f.y);
      }
      void main() {
        vec3 earth = mix(vec3(0.22, 0.242, 0.166), vec3(0.37, 0.361, 0.246),
                         noise(ground * 0.82) * .65 + noise(ground * 4.0) * .35);
        earth *= 0.92 + 0.16 * noise(ground * 41.0);
        float feet = exp(-dot(ground * vec2(1.75, 1.34), ground * vec2(1.75, 1.34)));
        vec2 tail = (ground - vec2(0.0, mix(2.2, 0.28, opened))) *
                    vec2(mix(1.75, .36, opened), mix(.47, 1.11, opened));
        earth *= 1.0 - 0.47 * feet - mix(.24, .13, opened) * exp(-dot(tail, tail));
        float fade = exp(-dot(ground, ground) * .018);
        gl_FragColor = vec4(earth, fade * .65);
      }`
  }));
  floor.rotation.x = -Math.PI / 2;
  floor.position.y = -.025;
  floor.renderOrder = -2;
  scene.add(floor);

  const shadowPlane = new T.Mesh(new T.PlaneGeometry(125, 125), new T.ShadowMaterial({opacity: .20, depthWrite: false}));
  shadowPlane.rotation.x = -Math.PI / 2;
  shadowPlane.position.y = -.021;
  shadowPlane.receiveShadow = true;
  shadowPlane.renderOrder = -1;
  scene.add(shadowPlane);

  const angles = {front: 0, oblique: .62, side: Math.PI / 2, rear: Math.PI};
  const cameraTarget = new T.Vector3();
  const orbit = {angle: .045, pitch: .079, zoom: 1};
  const destination = {...orbit};
  const motionPreference = matchMedia("(prefers-reduced-motion: reduce)");
  let targetPose = 1;
  let pointerMoved = false;
  let pose = 1;
  let poseStart = pose;
  let poseStartTime = 0;
  let poseDuration = 0;
  const fullPoseDuration = 1400;
  let selectedView = "front";
  const pointers = new Map();
  const clamp = T.MathUtils.clamp;
  let ready = false;

  function syncSize() {
    const {clientWidth: width, clientHeight: height} = stage;
    renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
    renderer.setSize(width, height, false);
    camera.aspect = width / Math.max(height, 1);
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(syncSize).observe(stage);
  syncSize();

  function selectView(name) {
    selectedView = name;
    stage.dataset.settled = "false";
    const base = angles[name] + (name === "front" ? .045 : 0);
    destination.angle = orbit.angle + Math.atan2(Math.sin(base - orbit.angle), Math.cos(base - orbit.angle));
    destination.pitch = name === "side" ? .085 : name === "rear" ? .16 : .079;
    destination.zoom = 1;
    document.querySelectorAll("[data-view]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.view === name));
    });
  }

  function selectPose(name) {
    const nextPose = name === "open" ? 1 : 0;
    if (nextPose === targetPose) return;
    poseStart = pose;
    poseStartTime = performance.now();
    poseDuration = Math.max(260, fullPoseDuration * Math.abs(nextPose - pose));
    targetPose = nextPose;
    stage.dataset.settled = "false";
    document.querySelectorAll("[data-pose]").forEach(button => {
      button.setAttribute("aria-pressed", String(button.dataset.pose === name));
    });
  }

  document.querySelectorAll("[data-view]").forEach(button => {
    button.addEventListener("click", () => selectView(button.dataset.view));
  });
  document.querySelectorAll("[data-pose]").forEach(button => {
    button.addEventListener("click", () => selectPose(button.dataset.pose));
  });

  canvas.addEventListener("pointerdown", event => {
    if (!pointers.size) pointerMoved = false;
    canvas.setPointerCapture(event.pointerId);
    pointers.set(event.pointerId, [event.clientX, event.clientY]);
  });
  canvas.addEventListener("pointermove", event => {
    const previous = pointers.get(event.pointerId);
    if (!previous) return;
    const next = [event.clientX, event.clientY];
    if (!pointerMoved && Math.hypot(next[0] - previous[0], next[1] - previous[1]) < 1) return;
    pointerMoved = true;
    if (pointers.size === 1) {
      destination.angle -= (next[0] - previous[0]) * .008;
      destination.pitch = clamp(destination.pitch + (next[1] - previous[1]) * .006, -.12, 1.34);
    } else if (pointers.size === 2) {
      const other = [...pointers.entries()].find(([pointer]) => pointer !== event.pointerId)[1];
      const before = Math.hypot(previous[0] - other[0], previous[1] - other[1]);
      const after = Math.hypot(next[0] - other[0], next[1] - other[1]);
      if (after > 1) destination.zoom = clamp(destination.zoom * before / after, .23, 2.8);
    }
    pointers.set(event.pointerId, next);
    if (selectedView) {
      selectedView = null;
      document.querySelectorAll("[data-view]").forEach(button => button.setAttribute("aria-pressed", "false"));
    }
  });
  for (const evt of ["pointerup", "pointercancel", "lostpointercapture"]) {
    canvas.addEventListener(evt, event => pointers.delete(event.pointerId));
  }
  canvas.addEventListener("wheel", event => {
    event.preventDefault();
    const delta = event.deltaY * (event.deltaMode === 1 ? 14 : event.deltaMode === 2 ? 100 : 1);
    destination.zoom = clamp(destination.zoom * Math.exp(delta * .0012), .23, 2.8);
  }, {passive: false});

  let previousTime = performance.now();
  renderer.setAnimationLoop(time => {
    const dt = clamp((time - previousTime) / 1000, 0, .06);
    previousTime = time;
    const immediate = motionPreference.matches;
    if (pose !== targetPose) {
      const progress = clamp((time - poseStartTime) / poseDuration, 0, 1);
      const eased = progress * progress * (3 - 2 * progress);
      pose = T.MathUtils.lerp(poseStart, targetPose, eased);
    }
    const end = immediate ? 1800 : 11;
    for (const field of ["angle", "pitch", "zoom"]) {
      orbit[field] = T.MathUtils.damp(orbit[field], destination[field], end, dt);
    }
    model.userData.setPose(pose, immediate ? 0 : time / 1000);
    floor.material.uniforms.opened.value = pose;

    const sin = Math.sin(orbit.angle);
    const cos = Math.cos(orbit.angle);
    // Fit the two poses in one framing so an open/close action never moves the camera.
    const sideAmount = Math.abs(sin);
    const rearAmount = Math.max(0, -cos);
    const targetY = 2.81 - .49 * rearAmount;
    const targetZ = -.38 - 1.43 * sideAmount - .55 * rearAmount;
    const width = Math.max(3.36 + Math.abs(cos) * 6.94, 1.62 + sideAmount * 6.49);
    const portrait = camera.aspect < .77;
    const rearClearance = rearAmount * (1.55 + 2.0 * Math.max(0, orbit.pitch - .16));
    const fittedHeight = Math.max((6.90 + rearClearance) / (portrait ? .74 : .79), width / (camera.aspect * .88));
    const dist = fittedHeight / (2 * Math.tan(T.MathUtils.degToRad(camera.fov / 2))) * orbit.zoom;
    cameraTarget.set(0, targetY + (portrait ? -.10 : .055), targetZ);
    const pitch = clamp(orbit.pitch, -.12, 1.36);
    const horizontal = dist * Math.cos(pitch);
    camera.position.set(sin * horizontal, cameraTarget.y + dist * Math.sin(pitch), targetZ + cos * horizontal);
    camera.lookAt(cameraTarget);
    renderer.render(scene, camera);
    if (!ready) {
      ready = true;
      stage.dataset.ready = "true";
    }
    stage.dataset.pose = pose === 1 ? "open" : pose === 0 ? "closed" : "transition";
    stage.dataset.settled = String(pose === targetPose &&
      Math.abs(orbit.angle - destination.angle) < .004 &&
      Math.abs(orbit.pitch - destination.pitch) < .004 &&
      Math.abs(orbit.zoom - destination.zoom) < .004);
  });
})();
