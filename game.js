import * as THREE from "three";

const $ = (id) => document.getElementById(id);
const canvas = $("world");
const scene = new THREE.Scene();
scene.background = new THREE.Color("#b5d8ed");
scene.fog = new THREE.FogExp2("#dbeaf3", 0.0065);
const camera = new THREE.PerspectiveCamera(54, innerWidth / innerHeight, 0.1, 600);
camera.position.set(0, 5.2, 12);
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: "high-performance" });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.18;

scene.add(new THREE.HemisphereLight("#eaf7ff", "#8299a5", 2.1));
const sun = new THREE.DirectionalLight("#fff5db", 3.2);
sun.position.set(-16, 29, 19);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -25; sun.shadow.camera.right = 25;
sun.shadow.camera.top = 28; sun.shadow.camera.bottom = -28;
sun.shadow.bias = -0.0004;
scene.add(sun);

const mat = (color, roughness = 0.88, extra = {}) => new THREE.MeshStandardMaterial({ color, roughness, ...extra });
const snowMat = mat("#edf5fa");
const iceMat = mat("#9bc9e4", 0.28);
const darkMat = mat("#182631", 0.78);
const tubeMat = mat("#ff704a", 0.58);
const scarfMat = mat("#f7ca65", 0.64);
const snowflakeMat = new THREE.MeshBasicMaterial({ color: "#ffffff", transparent: true, opacity: 0.72 });
const obstaclesGroup = new THREE.Group();
const sceneryGroup = new THREE.Group();
const groundGroup = new THREE.Group();
scene.add(groundGroup, sceneryGroup, obstaclesGroup);

let state = "home";
let selectedLevel = 0;
let currentLevel = 0;
let distance = 0;
let speed = 0;
let lateral = 0;
let lateralVelocity = 0;
let steer = 0;
let elapsed = 0;
let score = 0;
let hitFlash = 0;
let bestDistance = Number(localStorage.getItem("mountainslide-best") || 0);
let unlocked = Math.max(1, Number(localStorage.getItem("mountainslide-unlocked") || 1));
let soundOn = localStorage.getItem("mountainslide-sound") !== "off";
let previousTime = performance.now();
let toastTimeout;

const worldDefs = [
  { name: "FROSTFALL", sky: "#9bc5e4", fog: "#d8e8f3", trees: "#3d775f", trunk: "#655146", houses: ["#e6e2d7", "#d0dce3", "#bbcad3"], accent: "#ff7854", type: "pine", sun: "#fff2d6" },
  { name: "NORTHSTAR", sky: "#788fc7", fog: "#b9c9e6", trees: "#294f67", trunk: "#60483f", houses: ["#cdd7e3", "#8da9c5", "#e7d6cf"], accent: "#f5d276", type: "aurora", sun: "#d6e5ff" },
  { name: "CANDY PEAK", sky: "#e7a9c4", fog: "#f2d8e2", trees: "#5c8c7c", trunk: "#805c52", houses: ["#f3c6b8", "#a9d1c7", "#f0dfa9"], accent: "#eb7188", type: "village", sun: "#ffefd2" },
  { name: "GLACIER BAY", sky: "#90cbd5", fog: "#d0e9ec", trees: "#478b91", trunk: "#685548", houses: ["#badfe5", "#e6f0ed", "#a5c4d2"], accent: "#f4a16e", type: "ice", sun: "#fff2d6" },
  { name: "PINE SHADOW", sky: "#759897", fog: "#cadcda", trees: "#204b43", trunk: "#5a493a", houses: ["#c7d2c5", "#98b0a7", "#e5d7c5"], accent: "#d9b968", type: "forest", sun: "#f4edcf" },
  { name: "SNOWBOUND CITY", sky: "#a7bfd6", fog: "#d9e3eb", trees: "#497a68", trunk: "#544944", houses: ["#d9d3ca", "#8fa8bc", "#c5a794"], accent: "#ed7656", type: "city", sun: "#fff0d4" },
  { name: "MOONLIT RIDGE", sky: "#7783a8", fog: "#c5c7d3", trees: "#3f5b69", trunk: "#61504c", houses: ["#c3cad7", "#9aa7bf", "#e1cdd4"], accent: "#b4d7e5", type: "night", sun: "#dce6ff" },
  { name: "WINDY SUMMIT", sky: "#a8cfdf", fog: "#e1edf0", trees: "#5c8969", trunk: "#745b45", houses: ["#e0e5df", "#b4c7c5", "#d9c9b8"], accent: "#f0805c", type: "ridge", sun: "#fff6df" },
  { name: "FROZEN HARBOR", sky: "#84b3c9", fog: "#d2e3e7", trees: "#3d7978", trunk: "#63564a", houses: ["#dce4df", "#7fa7b2", "#e2c6af"], accent: "#f4a065", type: "harbor", sun: "#fff0d2" },
  { name: "THE LAST DROP", sky: "#b9a7ce", fog: "#e6d9e9", trees: "#547868", trunk: "#715343", houses: ["#ebd3d8", "#c5bfde", "#f0dfc0"], accent: "#f07555", type: "summit", sun: "#ffe6cb" },
];
const routeNames = [
  ["Pinecone Pass", "Spruce Sprint", "Timberline", "Bearclaw Bend", "Evergreen Express"],
  ["Blue Hour", "Starfall", "Aurora Alley", "Polar Rush", "Night Owl"],
  ["Sugar Rush", "Gumdrops", "Marshmallow Mile", "Taffy Turn", "Frosting Falls"],
  ["Icebreaker", "Blue Lagoon", "Crystal Run", "Shiver River", "Deep Freeze"],
  ["Shadow Woods", "Mossy Switchback", "Quiet Pines", "Fox Hollow", "Hushabye Hill"],
  ["Uptown Down", "Cabin Fever", "Downtown Dash", "Taxi! Taxi!", "Main Street"],
  ["Moonshot", "Blue Comet", "Night Shift", "Silver Lining", "Dream Chaser"],
  ["High Country", "Windchill", "Cloud Nine", "Open Range", "Skyline"],
  ["Dock & Roll", "Tide Turner", "Ice Fleet", "Lighthouse Lane", "Last Port"],
  ["Final Frontier", "Edge of Winter", "Whiteout", "Long Way Home", "The Last Drop"],
];
const levels = Array.from({ length: 50 }, (_, index) => {
  const world = Math.floor(index / 5), within = index % 5;
  return {
    id: index + 1,
    world,
    name: routeNames[world][within],
    length: 780 + index * 19 + within * 34,
    difficulty: Math.min(5, 1 + Math.floor(index / 10)),
    seed: 163 + index * 71,
  };
});

function seeded(seed) {
  let x = seed >>> 0;
  return () => { x = (x * 1664525 + 1013904223) >>> 0; return x / 4294967296; };
}
function setTheme(index) {
  const theme = worldDefs[index];
  scene.background.set(theme.sky);
  scene.fog.color.set(theme.fog);
  sun.color.set(theme.sun);
  snowMat.color.set(index === 6 ? "#dfe3ed" : "#edf5fa");
}
function clearGroup(group) {
  for (const child of [...group.children]) {
    group.remove(child);
    child.traverse?.((part) => {
      if (part.geometry && part.geometry.userData.generated) part.geometry.dispose();
    });
  }
}
function makeMesh(geometry, material, parent, x, y, z, cast = true, receive = true) {
  geometry.userData.generated = true;
  const mesh = new THREE.Mesh(geometry, material);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = receive;
  parent.add(mesh);
  return mesh;
}
function addTree(x, z, scale, theme, random) {
  const tree = new THREE.Group();
  tree.position.set(x, 0, z); tree.scale.setScalar(scale);
  const trunk = makeMesh(new THREE.CylinderGeometry(.13, .22, 1, 6), mat(theme.trunk), tree, 0, .5, 0);
  for (let tier = 0; tier < 3; tier++) {
    const height = 1.35 - tier * .16, radius = .95 - tier * .17;
    const foliage = makeMesh(new THREE.ConeGeometry(radius, height, 7), mat(new THREE.Color(theme.trees).multiplyScalar(.82 + random() * .28)), tree, 0, 1.25 + tier * .7, 0);
    foliage.rotation.y = random() * .5;
  }
  sceneryGroup.add(tree);
}
function addHouse(x, z, scale, theme, random) {
  const house = new THREE.Group();
  house.position.set(x, 0, z);
  const width = 3 + random() * 2.3, height = 4 + random() * 4.5;
  const colors = theme.houses;
  makeMesh(new THREE.BoxGeometry(width, height, width * .8), mat(colors[Math.floor(random() * colors.length)]), house, 0, height / 2, 0);
  const roof = makeMesh(new THREE.ConeGeometry(width * .78, 1.8, 4), mat("#d8e7ed"), house, 0, height + .6, 0);
  roof.rotation.y = Math.PI / 4;
  const rows = Math.floor(height / 1.35);
  for (let row = 0; row < rows; row++) {
    for (let col = -1; col <= 1; col++) {
      const windowMesh = makeMesh(new THREE.BoxGeometry(.37, .52, .035), mat(random() > .35 ? "#a4cedf" : "#ffd891", .32, { emissive: random() > .35 ? "#234559" : "#6e4a18", emissiveIntensity: .25 }), house, col * width * .27, 1.05 + row * 1.25, width * .405, false, false);
      windowMesh.castShadow = false;
    }
  }
  house.scale.setScalar(scale);
  sceneryGroup.add(house);
}
function addRock(x, z, scale, color = "#c8d8df") {
  const rock = makeMesh(new THREE.DodecahedronGeometry(scale, 0), mat(color), sceneryGroup, x, scale * .58, z);
  rock.rotation.set(Math.random() * .4, Math.random() * 3, Math.random() * .5);
}
function buildCourse(level) {
  clearGroup(sceneryGroup); clearGroup(obstaclesGroup); clearGroup(groundGroup);
  removeSnow();
  const theme = worldDefs[level.world], random = seeded(level.seed);
  setTheme(level.world);
  const runLength = level.length;
  const ground = makeMesh(new THREE.PlaneGeometry(42, runLength + 150, 1, 100), snowMat, groundGroup, 0, -.2, -runLength / 2 + 25, false, true);
  ground.rotation.x = -Math.PI / 2;
  const track = makeMesh(new THREE.PlaneGeometry(11.8, runLength + 100), mat("#e6f0f5"), groundGroup, 0, -.06, -runLength / 2 + 20, false, true);
  track.rotation.x = -Math.PI / 2;
  const laneLineMat = mat("#b8d9e8", .4, { transparent: true, opacity: .42 });
  for (const x of [-3.95, 3.95]) {
    for (let z = 2; z > -runLength; z -= 32) {
      const line = makeMesh(new THREE.BoxGeometry(.045, .018, 13 + random() * 8), laneLineMat, groundGroup, x, -.025, z, false, false);
    }
  }
  const city = theme.type === "city" || theme.type === "village" || theme.type === "harbor";
  for (let z = 28; z > -runLength - 75; z -= 17 + random() * 15) {
    const edge = 8.5 + random() * 5.5;
    if (city && random() > .25) {
      addHouse(-edge, z, 1 + random() * .28, theme, random);
      addHouse(edge + 2, z - random() * 8, 1 + random() * .34, theme, random);
    } else {
      addTree(-edge, z, .8 + random() * .9, theme, random);
      addTree(edge, z - random() * 6, .85 + random() * .95, theme, random);
      if (random() > .45) addTree((-1 + random() * 2) * 13, z - 7, .45 + random() * .5, theme, random);
    }
    if (random() > .72) addRock((random() > .5 ? 1 : -1) * (7.5 + random() * 3), z - 4, .45 + random() * 1.1);
  }
  const count = 11 + Math.floor(level.id * .61);
  const occupied = [];
  for (let i = 0; i < count; i++) {
    const z = -60 - i * ((runLength - 100) / count) - random() * 16;
    const choices = [-4.6, -2.35, 0, 2.35, 4.6];
    let lane = choices[Math.floor(random() * choices.length)];
    if (occupied.length && Math.abs(occupied.at(-1).x - lane) < .2 && random() > .35) lane = choices[(choices.indexOf(lane) + 2) % choices.length];
    const kind = random();
    const type = kind < .34 ? "tree" : kind < .56 ? "snowman" : kind < .76 ? "rock" : kind < .91 ? "gate" : "star";
    occupied.push({ x: lane, z });
    addObstacle(type, lane, z, random, theme);
  }
  addFinishGate(runLength, theme);
  makeSnow(level.seed, runLength);
}
function addObstacle(type, x, z, random, theme) {
  const group = new THREE.Group();
  group.position.set(x, 0, z);
  group.userData = { type, hit: false };
  if (type === "tree") {
    makeMesh(new THREE.CylinderGeometry(.12, .22, 1.15, 6), mat("#69523e"), group, 0, .56, 0);
    for (let tier = 0; tier < 3; tier++) makeMesh(new THREE.ConeGeometry(.65 - tier * .08, 1.1, 7), mat(new THREE.Color(theme.trees).multiplyScalar(.88 + random() * .2)), group, 0, 1.1 + tier * .55, 0);
    group.userData.radius = .8;
  } else if (type === "snowman") {
    makeMesh(new THREE.SphereGeometry(.5, 12, 10), mat("#f6fbff"), group, 0, .5, 0);
    makeMesh(new THREE.SphereGeometry(.34, 12, 10), mat("#ffffff"), group, 0, 1.13, 0);
    makeMesh(new THREE.SphereGeometry(.055, 8, 6), darkMat, group, -.12, 1.2, .3, false, false);
    makeMesh(new THREE.SphereGeometry(.055, 8, 6), darkMat, group, .12, 1.2, .3, false, false);
    const nose = makeMesh(new THREE.ConeGeometry(.08, .3, 6), mat("#f28a48"), group, 0, 1.08, .39, false, false); nose.rotation.x = Math.PI / 2;
    group.userData.radius = .72;
  } else if (type === "rock") {
    const rock = makeMesh(new THREE.DodecahedronGeometry(.65, 0), mat("#aabdc8"), group, 0, .48, 0);
    rock.scale.set(1.3, .8, 1);
    group.userData.radius = .83;
  } else if (type === "gate") {
    const poleMat = mat("#f47c54");
    makeMesh(new THREE.CylinderGeometry(.07, .09, 2.6, 8), poleMat, group, -1.05, 1.3, 0);
    makeMesh(new THREE.CylinderGeometry(.07, .09, 2.6, 8), poleMat, group, 1.05, 1.3, 0);
    const bar = makeMesh(new THREE.CylinderGeometry(.065, .065, 2.1, 8), mat("#fff5da"), group, 0, 2.5, 0); bar.rotation.z = Math.PI / 2;
    group.userData.radius = 1.15;
    group.userData.type = "gate";
  } else {
    const star = makeMesh(new THREE.OctahedronGeometry(.5, 0), mat("#ffc851", .28, { emissive: "#ef9e22", emissiveIntensity: .5 }), group, 0, 1.35, 0, false, false);
    star.rotation.z = Math.PI / 4;
    group.userData.radius = .8;
  }
  obstaclesGroup.add(group);
}
function addFinishGate(length, theme) {
  const gate = new THREE.Group();
  gate.position.set(0, 0, -length);
  const pole = mat(theme.accent);
  makeMesh(new THREE.CylinderGeometry(.17, .2, 5.5, 8), pole, gate, -6.5, 2.75, 0);
  makeMesh(new THREE.CylinderGeometry(.17, .2, 5.5, 8), pole, gate, 6.5, 2.75, 0);
  const cross = makeMesh(new THREE.BoxGeometry(13, .48, .55), mat("#fff8e9"), gate, 0, 5.25, 0);
  gate.userData.finish = true;
  sceneryGroup.add(gate);
}
let snowPoints;
function makeSnow(seed, length) {
  const random = seeded(seed + 83);
  const count = 450;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (random() - .5) * 42;
    positions[i * 3 + 1] = 2 + random() * 18;
    positions[i * 3 + 2] = 20 - random() * Math.min(length, 230);
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.BufferAttribute(positions, 3));
  const flakes = new THREE.Points(geo, snowflakeMat);
  flakes.userData.snow = true;
  scene.add(flakes);
  snowPoints = flakes;
}
function removeSnow() {
  if (!snowPoints) return;
  scene.remove(snowPoints);
  snowPoints.geometry.dispose();
  snowPoints = null;
}
function makeRider() {
  const rider = new THREE.Group();
  const tube = makeMesh(new THREE.TorusGeometry(.72, .2, 12, 32), tubeMat, rider, 0, .38, 0);
  tube.rotation.x = Math.PI / 2;
  makeMesh(new THREE.CylinderGeometry(.53, .59, .13, 32), mat("#d84d35", .45), rider, 0, .35, 0);
  const body = makeMesh(new THREE.CapsuleGeometry(.39, .58, 5, 10), mat("#263d57"), rider, 0, .96, .08);
  body.rotation.x = -.35;
  makeMesh(new THREE.SphereGeometry(.29, 16, 12), mat("#192633", .55), rider, 0, 1.47, -.08);
  const visor = makeMesh(new THREE.SphereGeometry(.18, 12, 8, 0, Math.PI * 2, 0, Math.PI * .48), mat("#9fd8e9", .2, { metalness: .35 }), rider, 0, 1.48, .14, false, false);
  visor.scale.set(1.15, .55, .28);
  const scarf = makeMesh(new THREE.CapsuleGeometry(.075, .52, 4, 8), scarfMat, rider, 0, 1.03, .12);
  scarf.rotation.z = Math.PI / 2;
  const tail = makeMesh(new THREE.BoxGeometry(.12, .08, .52), scarfMat, rider, .26, .95, .4);
  tail.rotation.x = -.3;
  return rider;
}
const rider = makeRider();
scene.add(rider);

function setState(next) {
  state = next;
  $("home-screen").classList.toggle("hidden", next !== "home");
  $("levels-screen").classList.toggle("hidden", next !== "levels");
  $("pause-screen").classList.toggle("hidden", next !== "paused");
  $("finish-screen").classList.toggle("hidden", next !== "finished" && next !== "crashed");
  $("hud").classList.toggle("hidden", next !== "playing");
  $("pause-button").classList.toggle("hidden", next !== "playing" && next !== "paused");
  $("mobile-hint").classList.toggle("hidden", next !== "playing");
  $("footer-note").style.opacity = next === "playing" ? "0" : "1";
  $("finish-label").textContent = next === "crashed" ? "WIPEOUT" : "TRAIL COMPLETE";
  $("finish-title").innerHTML = next === "crashed" ? "Snow way.<br /><em>Try again.</em>" : "That was<br /><em>all you.</em>";
  $("finish-copy").textContent = next === "crashed" ? "The mountain got the better of you this time. Shake it off and send it again." : "You found your line all the way down.";
  $("next-button").classList.toggle("hidden", next === "crashed" || currentLevel >= 49);
  $("again-button").textContent = next === "crashed" ? "TRY AGAIN  ↗" : "RUN IT BACK  →";
}
function updateLevelGrid() {
  const grid = $("level-grid");
  grid.innerHTML = "";
  levels.forEach((level, index) => {
    const button = document.createElement("button");
    button.className = `level-card${index === selectedLevel ? " selected" : ""}`;
    button.disabled = index >= unlocked;
    button.innerHTML = `<b>${String(index + 1).padStart(2, "0")}</b><small>${level.name}</small><i>${index < unlocked ? "✦" : "▣"}</i>`;
    button.addEventListener("click", () => { selectedLevel = index; updateLevelGrid(); startRun(index); });
    grid.append(button);
  });
  $("unlocked-count").textContent = unlocked;
  $("unlock-progress").style.width = `${Math.max(2, unlocked / 50 * 100)}%`;
}
function showToast(message) {
  const toast = $("toast");
  toast.textContent = message;
  toast.classList.remove("hidden");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.add("hidden"), 1800);
}
function startRun(index) {
  currentLevel = index;
  selectedLevel = index;
  distance = 0; speed = 54 + Math.min(index, 20) * 1.15;
  lateral = 0; lateralVelocity = 0; steer = 0; elapsed = 0; score = 0; hitFlash = 0;
  buildCourse(levels[index]);
  rider.visible = true;
  rider.position.set(0, .03, 1.5);
  camera.position.set(0, 5.1, 12);
  camera.lookAt(0, 1.2, -9);
  updateHud();
  setState("playing");
}
function endRun(crashed = false) {
  if (state !== "playing") return;
  if (!crashed) {
    unlocked = Math.max(unlocked, Math.min(50, currentLevel + 2));
    localStorage.setItem("mountainslide-unlocked", String(unlocked));
    if (currentLevel < 49) {
      $("next-button").textContent = "NEXT RUN  ↗";
    } else {
      $("next-button").textContent = "BACK TO THE TOP  ↗";
    }
  } else {
    $("next-button").classList.add("hidden");
  }
  bestDistance = Math.max(bestDistance, Math.floor(distance));
  localStorage.setItem("mountainslide-best", String(bestDistance));
  $("home-best").textContent = bestDistance.toLocaleString();
  $("final-distance").textContent = Math.floor(distance).toLocaleString();
  $("final-stars").textContent = score >= 8 ? "✦ ✦ ✦" : score >= 4 ? "✦ ✦ ·" : "✦ · ·";
  updateLevelGrid();
  setState(crashed ? "crashed" : "finished");
}
function updateHud() {
  const level = levels[currentLevel], theme = worldDefs[level.world];
  $("distance").textContent = Math.floor(distance).toLocaleString();
  $("speed").textContent = Math.round(speed);
  $("progress").style.width = `${Math.min(100, distance / level.length * 100)}%`;
  $("world-name").textContent = theme.name;
  $("level-number").textContent = String(currentLevel + 1).padStart(2, "0");
  $("level-title").textContent = level.name;
}
function setSteerFromPointer(event) {
  const rect = canvas.getBoundingClientRect();
  const normalized = ((event.clientX - rect.left) / rect.width - .5) * 2;
  steer = THREE.MathUtils.clamp(normalized * 1.12, -1, 1);
}
canvas.addEventListener("pointerdown", (event) => {
  canvas.setPointerCapture(event.pointerId);
  if (state === "playing") setSteerFromPointer(event);
});
canvas.addEventListener("pointermove", (event) => {
  if (state === "playing" && (event.buttons > 0 || event.pointerType === "touch")) setSteerFromPointer(event);
});
canvas.addEventListener("pointerup", () => { steer = 0; });
canvas.addEventListener("pointercancel", () => { steer = 0; });
window.addEventListener("keydown", (event) => {
  if (["ArrowLeft", "ArrowRight", " "].includes(event.key)) event.preventDefault();
  if (event.key === "ArrowLeft" || event.key.toLowerCase() === "a") steer = -1;
  if (event.key === "ArrowRight" || event.key.toLowerCase() === "d") steer = 1;
  if (event.key === "Escape" && state === "playing") setState("paused");
  else if (event.key === "Escape" && state === "paused") setState("playing");
});
window.addEventListener("keyup", (event) => {
  if (["ArrowLeft", "a", "A"] .includes(event.key) && steer < 0) steer = 0;
  if (["ArrowRight", "d", "D"].includes(event.key) && steer > 0) steer = 0;
});

$("play-button").addEventListener("click", () => startRun(selectedLevel < unlocked ? selectedLevel : 0));
$("levels-button").addEventListener("click", () => { updateLevelGrid(); setState("levels"); });
$("open-levels").addEventListener("click", () => { updateLevelGrid(); setState("levels"); });
$("close-levels").addEventListener("click", () => setState("home"));
$("pause-button").addEventListener("click", () => setState("paused"));
$("resume-button").addEventListener("click", () => setState("playing"));
$("quit-button").addEventListener("click", () => setState("home"));
$("again-button").addEventListener("click", () => startRun(currentLevel));
$("next-button").addEventListener("click", () => startRun((currentLevel + 1) % levels.length));
$("sound-toggle").addEventListener("click", () => {
  soundOn = !soundOn;
  localStorage.setItem("mountainslide-sound", soundOn ? "on" : "off");
  $("sound-toggle").textContent = soundOn ? "♫" : "♪";
});

function update(dt) {
  elapsed += dt;
  if (state === "playing") {
    distance += speed * dt / 3.6;
    const worldStep = speed * dt / 3.6;
    sceneryGroup.children.forEach((object) => { object.position.z += worldStep; });
    obstaclesGroup.children.forEach((object) => { object.position.z += worldStep; });
    const accel = steer * (15 + speed * .09);
    lateralVelocity += accel * dt;
    lateralVelocity *= Math.exp(-2.8 * dt);
    lateral = THREE.MathUtils.clamp(lateral + lateralVelocity * dt, -5.7, 5.7);
    speed = Math.min(112, speed + dt * 1.3);
    obstaclesGroup.children.forEach((obstacle) => {
      const relativeZ = obstacle.position.z - rider.position.z;
      if (relativeZ > 1 || relativeZ < -8 || obstacle.userData.hit) return;
      const dx = Math.abs(obstacle.position.x - lateral);
      if (dx < (obstacle.userData.radius || .8)) {
        obstacle.userData.hit = true;
        if (obstacle.userData.type === "star") {
          score++;
          speed = Math.min(118, speed + 7);
          obstacle.visible = false;
          showToast("✦ Nice line! +1 trail star");
        } else {
          speed *= .58;
          hitFlash = .45;
          lateralVelocity += (lateral < obstacle.position.x ? -1 : 1) * 3.4;
          showToast("Oof! Watch the line");
          if (speed < 34) { endRun(true); return; }
        }
      }
    });
    if (distance >= levels[currentLevel].length) { distance = levels[currentLevel].length; endRun(false); }
    rider.position.x = lateral;
    rider.position.z = 1.5;
    rider.rotation.z = -lateralVelocity * .027;
    rider.rotation.x = Math.sin(elapsed * 6) * .025 + (hitFlash > 0 ? Math.sin(elapsed * 40) * .04 : 0);
    camera.position.x += (lateral * .43 - camera.position.x) * (1 - Math.exp(-3.2 * dt));
    camera.position.y += (5.05 + Math.abs(lateralVelocity) * .018 - camera.position.y) * (1 - Math.exp(-2 * dt));
    camera.lookAt(lateral * .27, .7, -9);
    if (snowPoints) {
      const positions = snowPoints.geometry.attributes.position.array;
      for (let i = 0; i < positions.length; i += 3) {
        positions[i + 1] -= dt * (2.3 + speed * .015);
        positions[i + 2] += dt * (speed / 3.6) * .9;
        if (positions[i + 1] < .6) positions[i + 1] = 17 + Math.random() * 3;
        if (positions[i + 2] > 15) positions[i + 2] = -175 - Math.random() * 55;
      }
      snowPoints.geometry.attributes.position.needsUpdate = true;
    }
    hitFlash = Math.max(0, hitFlash - dt);
    updateHud();
  } else {
    rider.position.y = .03 + Math.sin(elapsed * 1.6) * .035;
    rider.rotation.z = Math.sin(elapsed * .34) * .035;
    camera.position.x += (Math.sin(elapsed * .18) * .85 - camera.position.x) * (1 - Math.exp(-.6 * dt));
    camera.lookAt(0, .8, -9);
  }
}
function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min(.04, (now - previousTime) / 1000 || 0);
  previousTime = now;
  update(dt);
  renderer.render(scene, camera);
}
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.fov = innerWidth < 680 ? 61 : 54;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.setSize(innerWidth, innerHeight);
}
window.addEventListener("resize", resize);

// Show the first trail in the background so the opening screen is already in motion.
buildCourse(levels[0]);
updateLevelGrid();
$("home-best").textContent = bestDistance.toLocaleString();
$("sound-toggle").textContent = soundOn ? "♫" : "♪";
setState("home");
requestAnimationFrame(animate);
