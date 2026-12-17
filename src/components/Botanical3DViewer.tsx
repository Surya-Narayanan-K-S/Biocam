import React, { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ChevronDown, ChevronUp, Layers, RotateCcw, Sparkles } from 'lucide-react';

type SpecimenKind = 'monstera' | 'lotus' | 'chanterelle';

const SPECIMEN_INFO: Record<
  SpecimenKind,
  { title: string; latin: string; anatomyHint: string }
> = {
  monstera: {
    title: 'Monstera Leaf Specimen',
    latin: 'Monstera deliciosa',
    anatomyHint: 'Fenestrated lamina, central midrib petiole & surface dew condensation',
  },
  lotus: {
    title: 'Sacred Lotus Blossom',
    latin: 'Nelumbo nucifera',
    anatomyHint: 'Fibonacci petal whorl, seed receptacle torus & hydrophobic peltate pad',
  },
  chanterelle: {
    title: 'Chanterelle Cluster',
    latin: 'Cantharellus cibarius',
    anatomyHint: 'Decurrent false-gill hymenophore, fluted cap & woodland moss substrate',
  },
};

const isSoftwareGl = (() => {
  if (typeof document === 'undefined') return true;
  const gl = document.createElement('canvas').getContext('webgl2');
  if (!gl) return true;
  const ext = gl.getExtension('WEBGL_debug_renderer_info');
  const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
  const gpu = String(gl.getParameter(param));
  gl.getExtension('WEBGL_lose_context')?.loseContext();
  return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
})();

function createLeafTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 512, 512);
  grad.addColorStop(0, '#0f5132');
  grad.addColorStop(0.5, '#198754');
  grad.addColorStop(1, '#0a3622');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Subtle botanical venation lines
  ctx.strokeStyle = 'rgba(167, 243, 208, 0.25)';
  ctx.lineWidth = 2;
  for (let i = 0; i < 14; i++) {
    const y = 40 + i * 32;
    ctx.beginPath();
    ctx.moveTo(256, y);
    ctx.quadraticCurveTo(140, y - 18, 28, y - 34);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(256, y);
    ctx.quadraticCurveTo(372, y - 18, 484, y - 34);
    ctx.stroke();
  }

  ctx.strokeStyle = 'rgba(209, 250, 229, 0.4)';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(256, 20);
  ctx.lineTo(256, 492);
  ctx.stroke();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildBotanicalGroup(kind: SpecimenKind, maxAniso: number): {
  group: THREE.Group;
  parts: Array<{ obj: THREE.Object3D; basePos: THREE.Vector3; explodeOffset: THREE.Vector3 }>;
} {
  const group = new THREE.Group();
  const parts: Array<{ obj: THREE.Object3D; basePos: THREE.Vector3; explodeOffset: THREE.Vector3 }> = [];

  const leafTex = createLeafTexture();
  leafTex.anisotropy = maxAniso;

  const registerPart = (obj: THREE.Object3D, explodeOffset: THREE.Vector3) => {
    group.add(obj);
    parts.push({
      obj,
      basePos: obj.position.clone(),
      explodeOffset,
    });
  };

  // Pedestal base (grounded at y = 0)
  const soilMat = new THREE.MeshStandardMaterial({
    color: 0x1b2b22,
    roughness: 0.9,
    metalness: 0.05,
  });
  const rimMat = new THREE.MeshStandardMaterial({
    color: 0x2c4a3b,
    roughness: 0.45,
    metalness: 0.35,
  });
  const baseDisc = new THREE.Mesh(new THREE.CylinderGeometry(1.45, 1.55, 0.16, 40), soilMat);
  baseDisc.position.set(0, 0.08, 0);
  baseDisc.receiveShadow = true;
  registerPart(baseDisc, new THREE.Vector3(0, -0.35, 0));

  const rimRing = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.045, 12, 48), rimMat);
  rimRing.rotation.x = Math.PI / 2;
  rimRing.position.set(0, 0.16, 0);
  registerPart(rimRing, new THREE.Vector3(0, -0.35, 0));

  if (kind === 'monstera') {
    const stemMat = new THREE.MeshStandardMaterial({ color: 0x14532d, roughness: 0.55, metalness: 0.05 });
    const bladeMat = new THREE.MeshPhysicalMaterial({
      map: leafTex,
      roughness: 0.28,
      metalness: 0.02,
      clearcoat: 0.75,
      clearcoatRoughness: 0.18,
      side: THREE.DoubleSide,
    });
    const dewMat = new THREE.MeshPhysicalMaterial({
      color: 0xd1fae5,
      roughness: 0.06,
      metalness: 0.0,
      clearcoat: 1.0,
      transmission: isSoftwareGl ? 0 : 0.85,
      transparent: true,
      opacity: isSoftwareGl ? 0.55 : 1,
      ior: 1.33,
      thickness: 0.2,
    });

    // Curved petiole stem
    const stemCurve = new THREE.CatmullRomCurve3([
      new THREE.Vector3(0, 0.16, 0.2),
      new THREE.Vector3(0, 0.85, 0.05),
      new THREE.Vector3(0, 1.45, -0.2),
    ]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(stemCurve, 24, 0.055, 12, false), stemMat);
    stem.castShadow = true;
    registerPart(stem, new THREE.Vector3(0, 0, 0.2));

    // Main sculpted leaf shape with fenestration lobes
    const leafShape = new THREE.Shape();
    leafShape.moveTo(0, 0);
    leafShape.bezierCurveTo(0.45, 0.05, 0.95, 0.4, 0.9, 0.95);
    leafShape.lineTo(0.35, 0.98);
    leafShape.lineTo(0.86, 1.16);
    leafShape.bezierCurveTo(0.75, 1.55, 0.45, 1.85, 0, 2.05);
    leafShape.bezierCurveTo(-0.45, 1.85, -0.75, 1.55, -0.86, 1.16);
    leafShape.lineTo(-0.35, 0.98);
    leafShape.lineTo(-0.9, 0.95);
    leafShape.bezierCurveTo(-0.95, 0.4, -0.45, 0.05, 0, 0);

    const leafGeo = new THREE.ExtrudeGeometry(leafShape, {
      depth: 0.025,
      bevelEnabled: true,
      bevelThickness: 0.015,
      bevelSize: 0.015,
      bevelSegments: 2,
    });
    leafGeo.center();
    const leafMesh = new THREE.Mesh(leafGeo, bladeMat);
    leafMesh.position.set(0, 1.55, 0.05);
    leafMesh.rotation.x = -0.48;
    leafMesh.castShadow = true;
    registerPart(leafMesh, new THREE.Vector3(0, 0.45, -0.2));

    // Secondary smaller side leaf
    const smallLeaf = new THREE.Mesh(leafGeo, bladeMat);
    smallLeaf.scale.set(0.58, 0.58, 0.58);
    smallLeaf.position.set(-0.62, 1.05, 0.25);
    smallLeaf.rotation.set(-0.3, 0.45, 0.35);
    smallLeaf.castShadow = true;
    registerPart(smallLeaf, new THREE.Vector3(-0.45, 0.2, 0.25));

    // Dewdrops on lamina
    const dewPositions = [
      [0.24, 1.72, -0.05],
      [-0.28, 1.48, 0.14],
      [0.12, 1.32, 0.24],
    ];
    dewPositions.forEach(([x, y, z], idx) => {
      const drop = new THREE.Mesh(new THREE.SphereGeometry(0.055, 16, 16), dewMat);
      drop.position.set(x, y, z);
      drop.scale.set(1, 0.72, 1);
      registerPart(drop, new THREE.Vector3((idx - 1) * 0.25, 0.75, 0.15));
    });
  } else if (kind === 'lotus') {
    const padMat = new THREE.MeshStandardMaterial({
      color: 0x15803d,
      roughness: 0.45,
      metalness: 0.02,
      side: THREE.DoubleSide,
    });
    const petalMat = new THREE.MeshPhysicalMaterial({
      color: 0xfdf2f8,
      emissive: 0x500724,
      emissiveIntensity: 0.08,
      roughness: 0.32,
      clearcoat: 0.35,
      side: THREE.DoubleSide,
    });
    const receptacleMat = new THREE.MeshStandardMaterial({
      color: 0xeab308,
      roughness: 0.65,
      metalness: 0.05,
    });

    // Floating peltate pad
    const padGeo = new THREE.CylinderGeometry(1.18, 1.18, 0.03, 36, 1, false, 0.15, Math.PI * 1.88);
    const pad = new THREE.Mesh(padGeo, padMat);
    pad.position.set(0, 0.22, 0);
    pad.receiveShadow = true;
    registerPart(pad, new THREE.Vector3(0, -0.15, 0));

    // Seed receptacle
    const pts = [
      new THREE.Vector2(0, 0),
      new THREE.Vector2(0.14, 0.05),
      new THREE.Vector2(0.28, 0.32),
      new THREE.Vector2(0.25, 0.36),
      new THREE.Vector2(0, 0.34),
    ];
    const receptacle = new THREE.Mesh(new THREE.LatheGeometry(pts, 24), receptacleMat);
    receptacle.position.set(0, 0.65, 0);
    receptacle.castShadow = true;
    registerPart(receptacle, new THREE.Vector3(0, 0.6, 0));

    // Petal whorl (2 tiers)
    const petalShape = new THREE.Shape();
    petalShape.moveTo(0, 0);
    petalShape.bezierCurveTo(0.22, 0.25, 0.2, 0.72, 0, 0.95);
    petalShape.bezierCurveTo(-0.2, 0.72, -0.22, 0.25, 0, 0);
    const petalGeo = new THREE.ExtrudeGeometry(petalShape, {
      depth: 0.015,
      bevelEnabled: true,
      bevelSize: 0.008,
      bevelThickness: 0.008,
    });

    for (let ring = 0; ring < 2; ring++) {
      const count = ring === 0 ? 8 : 6;
      const tilt = ring === 0 ? 0.95 : 0.55;
      const yOffset = ring === 0 ? 0.52 : 0.62;
      for (let i = 0; i < count; i++) {
        const angle = (i / count) * Math.PI * 2 + ring * 0.3;
        const pivot = new THREE.Group();
        pivot.position.set(0, yOffset, 0);
        pivot.rotation.y = angle;
        const petal = new THREE.Mesh(petalGeo, petalMat);
        petal.rotation.x = tilt;
        petal.position.z = 0.22;
        petal.castShadow = true;
        pivot.add(petal);
        registerPart(
          pivot,
          new THREE.Vector3(Math.sin(angle) * 0.4, 0.25 + ring * 0.25, Math.cos(angle) * 0.4),
        );
      }
    }
  } else {
    // Golden Chanterelle cluster
    const capMat = new THREE.MeshPhysicalMaterial({
      color: 0xf59e0b,
      roughness: 0.42,
      metalness: 0.04,
      clearcoat: 0.25,
      side: THREE.DoubleSide,
    });
    const stipeMat = new THREE.MeshStandardMaterial({
      color: 0xfbbf24,
      roughness: 0.65,
      metalness: 0.02,
    });
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x166534,
      roughness: 0.95,
    });

    // Moss mounds
    for (let i = 0; i < 4; i++) {
      const mound = new THREE.Mesh(new THREE.SphereGeometry(0.45, 18, 12, 0, Math.PI * 2, 0, Math.PI / 2), mossMat);
      mound.position.set(Math.cos(i * 1.6) * 0.55, 0.16, Math.sin(i * 1.6) * 0.55);
      mound.scale.set(1.2, 0.45, 1.0);
      registerPart(mound, new THREE.Vector3(0, -0.2, 0));
    }

    const specs = [
      { x: 0, z: 0, s: 1.05, tilt: 0.08 },
      { x: -0.52, z: 0.35, s: 0.78, tilt: -0.22 },
      { x: 0.48, z: -0.25, s: 0.64, tilt: 0.18 },
    ];
    specs.forEach((sp, idx) => {
      const mushGroup = new THREE.Group();
      mushGroup.position.set(sp.x, 0.18, sp.z);
      mushGroup.rotation.z = sp.tilt;

      const profile = [
        new THREE.Vector2(0.08, 0),
        new THREE.Vector2(0.11, 0.45),
        new THREE.Vector2(0.24, 0.85),
        new THREE.Vector2(0.56, 1.12),
        new THREE.Vector2(0.54, 1.18),
        new THREE.Vector2(0.2, 1.05),
        new THREE.Vector2(0, 0.98),
      ];
      const cap = new THREE.Mesh(new THREE.LatheGeometry(profile, 28), capMat);
      cap.scale.setScalar(sp.s);
      cap.castShadow = true;
      mushGroup.add(cap);

      const stipe = new THREE.Mesh(new THREE.CylinderGeometry(0.11 * sp.s, 0.09 * sp.s, 0.45 * sp.s, 14), stipeMat);
      stipe.position.y = 0.22 * sp.s;
      mushGroup.add(stipe);

      registerPart(mushGroup, new THREE.Vector3((idx - 1) * 0.35, 0.4, 0));
    });
  }

  return { group, parts };
}

export const Botanical3DViewer: React.FC = () => {
  const mountRef = useRef<HTMLDivElement | null>(null);
  const [specimen, setSpecimen] = useState<SpecimenKind>('monstera');
  const [exploded, setExploded] = useState(false);
  const [autoSpin, setAutoSpin] = useState(true);
  const [dockOpen, setDockOpen] = useState(true);

  const explodedRef = useRef(exploded);
  explodedRef.current = exploded;
  const autoSpinRef = useRef(autoSpin);
  autoSpinRef.current = autoSpin;
  const resetCamRef = useRef<(() => void) | null>(null);

  useEffect(() => {
    const container = mountRef.current;
    if (!container) return;

    const width = container.clientWidth || 640;
    const height = container.clientHeight || 420;

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x07120d);
    scene.fog = new THREE.FogExp2(0x07120d, 0.085);

    const camera = new THREE.PerspectiveCamera(42, width / height, 0.1, 50);
    camera.position.set(2.4, 2.2, 3.6);

    const renderer = new THREE.WebGLRenderer({
      antialias: !isSoftwareGl,
      powerPreference: 'high-performance',
    });
    renderer.setSize(width, height);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.1;
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;

    container.innerHTML = '';
    container.appendChild(renderer.domElement);

    const pmrem = new THREE.PMREMGenerator(renderer);
    scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    pmrem.dispose();

    const hemi = new THREE.HemisphereLight(0xa7f3d0, 0x064e3b, 0.7);
    scene.add(hemi);

    const keyLight = new THREE.DirectionalLight(0xfffbeb, 1.8);
    keyLight.position.set(4, 6, 4);
    keyLight.castShadow = !isSoftwareGl;
    keyLight.shadow.bias = -0.0005;
    keyLight.shadow.normalBias = 0.02;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0x34d399, 0.9);
    rimLight.position.set(-4, 3, -3);
    scene.add(rimLight);

    const controls = new OrbitControls(camera, renderer.domElement);
    controls.target.set(0, 1.0, 0);
    controls.enableDamping = !isSoftwareGl;
    controls.dampingFactor = 0.06;
    controls.minDistance = 2.0;
    controls.maxDistance = 7.0;
    controls.maxPolarAngle = Math.PI * 0.52;

    const maxAniso = renderer.capabilities.getMaxAnisotropy();
    const { group, parts } = buildBotanicalGroup(specimen, maxAniso);
    scene.add(group);

    resetCamRef.current = () => {
      camera.position.set(2.4, 2.2, 3.6);
      controls.target.set(0, 1.0, 0);
      controls.update();
    };

    const clock = new THREE.Clock();
    let explodeAlpha = 0;
    let frameId = 0;
    let disposed = false;

    function afterDraw(cb: () => void) {
      const gl = renderer.getContext() as WebGL2RenderingContext;
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (disposed) return;
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          frameId = window.setTimeout(poll, 5);
        } else {
          if (sync) gl.deleteSync(sync);
          frameId = window.setTimeout(cb, 80);
        }
      };
      frameId = window.setTimeout(poll, 5);
    }

    function tick() {
      if (disposed) return;
      const delta = Math.min(clock.getDelta(), 0.1);
      const targetExplode = explodedRef.current ? 1 : 0;
      explodeAlpha = THREE.MathUtils.damp(explodeAlpha, targetExplode, 6, delta);

      for (const part of parts) {
        part.obj.position.copy(part.basePos).addScaledVector(part.explodeOffset, explodeAlpha);
      }
      if (autoSpinRef.current) {
        group.rotation.y += delta * 0.35;
      }

      controls.update();
      renderer.render(scene, camera);

      if (isSoftwareGl) {
        afterDraw(tick);
      } else {
        frameId = requestAnimationFrame(tick);
      }
    }

    if (!isSoftwareGl) {
      renderer.compile(scene, camera);
    }
    tick();

    const handleResize = () => {
      if (!container) return;
      const w = container.clientWidth || 640;
      const h = container.clientHeight || 420;
      camera.aspect = w / h;
      camera.updateProjectionMatrix();
      renderer.setSize(w, h);
    };
    window.addEventListener('resize', handleResize);

    return () => {
      disposed = true;
      window.removeEventListener('resize', handleResize);
      cancelAnimationFrame(frameId);
      clearTimeout(frameId);
      controls.dispose();
      scene.traverse((obj) => {
        if (obj instanceof THREE.Mesh) {
          obj.geometry.dispose();
          if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
          else obj.material.dispose();
        }
      });
      renderer.dispose();
    };
  }, [specimen]);

  const meta = SPECIMEN_INFO[specimen];

  return (
    <div className="relative w-full h-[420px] md:h-[460px] rounded-2xl overflow-hidden border border-emerald-900/20 dark:border-emerald-200/15 bg-[#07120D]">
      {/* Dedicated WebGL Mount Container */}
      <div ref={mountRef} className="w-full h-full cursor-grab active:cursor-grabbing" />

      {/* Minimal Top-Left Specimen Title */}
      <div className="pointer-events-none absolute top-4 left-4 rounded-xl bg-[#07120D]/85 border border-emerald-400/20 px-3.5 py-2 text-[#F4F3EE]">
        <div className="text-sm font-semibold">{meta.title}</div>
        <div className="text-xs italic text-emerald-300/90">{meta.latin}</div>
        <div className="mt-0.5 text-[11px] text-emerald-100/70">{meta.anatomyHint}</div>
      </div>

      {/* Collapsible Bottom Control Dock (no backdrop-filter over WebGL) */}
      <div className="absolute bottom-3 left-1/2 -translate-x-1/2 flex flex-col items-center max-w-[94%]">
        <button
          type="button"
          onClick={() => setDockOpen((v) => !v)}
          className="mb-1.5 inline-flex items-center gap-1 rounded-t-lg bg-[#0D1E16] border border-emerald-400/25 px-3 py-1 text-[11px] font-medium text-emerald-100 hover:bg-[#13291E] transition-colors"
        >
          {dockOpen ? <ChevronDown className="w-3.5 h-3.5" /> : <ChevronUp className="w-3.5 h-3.5" />}
          {dockOpen ? 'Hide 3D Controls' : 'Show 3D Controls'}
        </button>

        {dockOpen && (
          <div className="flex flex-wrap items-center justify-center gap-2 rounded-xl bg-[#0D1E16]/95 border border-emerald-400/25 px-3 py-2 shadow-xl">
            <div className="flex items-center gap-1 bg-[#07120D] rounded-lg p-1">
              {(['monstera', 'lotus', 'chanterelle'] as SpecimenKind[]).map((kind) => (
                <button
                  key={kind}
                  type="button"
                  onClick={() => setSpecimen(kind)}
                  className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 ${
                    specimen === kind
                      ? 'bg-emerald-600 text-white'
                      : 'text-emerald-100/75 hover:text-white'
                  }`}
                >
                  {kind === 'monstera' ? 'Monstera' : kind === 'lotus' ? 'Lotus' : 'Fungi'}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => setExploded((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                exploded
                  ? 'bg-emerald-600 border-emerald-500 text-white'
                  : 'border-emerald-400/25 text-emerald-100 hover:bg-emerald-900/50'
              }`}
            >
              <Layers className="w-3.5 h-3.5" />
              {exploded ? 'Assemble' : 'Explode Layers'}
            </button>

            <button
              type="button"
              onClick={() => setAutoSpin((v) => !v)}
              className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                autoSpin
                  ? 'bg-emerald-900/70 border-emerald-400/40 text-emerald-200'
                  : 'border-emerald-400/25 text-emerald-100 hover:bg-emerald-900/50'
              }`}
            >
              <Sparkles className="w-3.5 h-3.5" />
              {autoSpin ? 'Orbiting' : 'Paused'}
            </button>

            <button
              type="button"
              onClick={() => resetCamRef.current?.()}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium rounded-lg border border-emerald-400/25 text-emerald-100 hover:bg-emerald-900/50 transition-colors whitespace-nowrap shrink-0"
              aria-label="Reset 3D camera"
            >
              <RotateCcw className="w-3.5 h-3.5" />
              Reset
            </button>
          </div>
        )}
      </div>
    </div>
  );
};
