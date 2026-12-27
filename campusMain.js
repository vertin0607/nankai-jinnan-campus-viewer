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

new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).load(
  "./models/nankai-jinnan.glb",
  (gltf) => {
    const model = gltf.scene;
    model.name = "jinnanCampus";
    scene.add(model);
    window.__campusReady = true;
    status.textContent = "南开大学津南校区。可拖动旋转，滚轮缩放。";
  },
  (event) => {
    if (!event.total) return;
    status.textContent = `正在加载 ${Math.round((event.loaded / event.total) * 100)}%`;
  },
  (error) => {
    status.textContent = error.message || "校区模型加载失败";
  }
);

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
