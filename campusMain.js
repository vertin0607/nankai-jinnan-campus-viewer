import * as THREE from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";

const app = document.querySelector("#app");
const status = document.querySelector("#status");

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.5));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.05;
app.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0xc5d0d6);

const camera = new THREE.PerspectiveCamera(45, window.innerWidth / window.innerHeight, 0.5, 8000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.maxDistance = 4000;

scene.add(new THREE.HemisphereLight(0xf2f4f8, 0x8d8680, 1.05));
const sun = new THREE.DirectionalLight(0xfff5ea, 1.25);
sun.position.set(220, 420, 160);
scene.add(sun);
const fill = new THREE.DirectionalLight(0xe7eef6, 0.4);
fill.position.set(-180, 120, -220);
scene.add(fill);

const views = {
  campus: { position: new THREE.Vector3(180, 820, 860), target: new THREE.Vector3(-80, 0, -260) },
  muzhai: { position: new THREE.Vector3(-590, 68, -300), target: new THREE.Vector3(-640, 12, -385) },
  library: { position: new THREE.Vector3(150, 100, 210), target: new THREE.Vector3(0, 18, 14) },
  top: { position: new THREE.Vector3(-100, 1600, -280), target: new THREE.Vector3(-100, 0, -280) },
};

function setView(name) {
  const view = views[name] || views.campus;
  camera.position.copy(view.position);
  controls.target.copy(view.target);
  controls.update();
}

document.querySelectorAll("[data-view]").forEach((button) => {
  button.addEventListener("click", () => setView(button.dataset.view));
});

const params = new URLSearchParams(location.search);
setView(params.get("view") || "campus");

const modelParts = ["./models/campus-a.bin", "./models/campus-b.bin"];

async function fetchPart(url, onProgress) {
  const response = await fetch(url);
  if (!response.ok) throw new Error("校区模型加载失败");
  const total = Number(response.headers.get("Content-Length")) || 0;
  if (!response.body) {
    const buffer = await response.arrayBuffer();
    onProgress(buffer.byteLength, total || buffer.byteLength);
    return buffer;
  }
  const reader = response.body.getReader();
  const chunks = [];
  let loaded = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    chunks.push(value);
    loaded += value.byteLength;
    onProgress(loaded, total);
  }
  const merged = new Uint8Array(loaded);
  let offset = 0;
  for (const chunk of chunks) {
    merged.set(chunk, offset);
    offset += chunk.byteLength;
  }
  return merged.buffer;
}

async function loadCampus() {
  const progress = modelParts.map(() => ({ loaded: 0, total: 0 }));
  const updateStatus = () => {
    const loaded = progress.reduce((sum, item) => sum + item.loaded, 0);
    const total = progress.reduce((sum, item) => sum + item.total, 0);
    if (!total) {
      status.textContent = "正在加载校区模型";
      return;
    }
    status.textContent = `正在加载 ${Math.min(99, Math.round((loaded / total) * 100))}%`;
  };
  const buffers = await Promise.all(
    modelParts.map((url, index) =>
      fetchPart(url, (loaded, total) => {
        progress[index] = { loaded, total };
        updateStatus();
      })
    )
  );
  const size = buffers.reduce((sum, buffer) => sum + buffer.byteLength, 0);
  const merged = new Uint8Array(size);
  let offset = 0;
  for (const buffer of buffers) {
    merged.set(new Uint8Array(buffer), offset);
    offset += buffer.byteLength;
  }
  status.textContent = "正在解析校区模型";
  new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).parse(
    merged.buffer,
    "",
    (gltf) => {
      const model = gltf.scene;
      model.name = "jinnanCampus";
      scene.add(model);
      window.__campusReady = true;
      status.textContent = "南开大学津南校区。可拖动旋转，滚轮缩放。";
    },
    (error) => {
      status.textContent = error.message || "校区模型加载失败";
    }
  );
}

loadCampus().catch((error) => {
  status.textContent = error.message || "校区模型加载失败";
});

window.addEventListener("resize", () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

function frame() {
  controls.update();
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
frame();
