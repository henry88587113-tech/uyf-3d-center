// 의왕시청소년수련관 3D 체험관 — 밝고 활기찬 수련관 로비 + 4개 체험 존 + EXIT 3D 공간
// (☕ 바리스타·진로 존 / 🏀 농구·풋살 체육관 존 / 📜 한국사·교양 존 / 🔬 실험과학·큐로봇 존 / 🚪 EXIT)
import { THREE, canvasTex, labelSprite, roundRect } from './engine.js?v=20261221-muse1';
import { STATIONS, ZONES, ZONE_IDS, zoneById } from '../data/center.js?v=20261221-muse1';

// 걷기 가능 범위(로비 벽 안쪽) · 충돌 반경
export const CENTER_BOUNDS = { minX: -13.5, maxX: 13.5, minZ: -9.5, maxZ: 9.3 };
const AVATAR_R = 0.36;
const FONT = '"Pretendard","Noto Sans KR","Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif';

function std(color, opts = {}) {
  const { rough = 0.8, metal = 0.02, emissive = null, emissiveIntensity = 1, transparent = false, opacity = 1, map = null } = opts;
  const m = new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, transparent, opacity, map });
  if (emissive) { m.emissive = new THREE.Color(emissive); m.emissiveIntensity = emissiveIntensity; }
  return m;
}

export function createCenter(scene, { tex, engine = null } = {}) {
  const root = new THREE.Group();
  scene.add(root);
  const obstacles = []; // { minX, maxX, minZ, maxZ }
  const pickables = [];
  const updaters = [];
  const zoneDir = {}; // zone id → dynamic handles
  const glassMat = new THREE.MeshStandardMaterial({ color: '#dbeafe', roughness: 0.1, metalness: 0.1, transparent: true, opacity: 0.35 });

  function addObstacle(minX, maxX, minZ, maxZ) { obstacles.push({ minX, maxX, minZ, maxZ }); }

  function box(w, h, d, mat, x, y, z, { rotY = 0, rotX = 0, rotZ = 0, cast = true, recv = true, parent = root } = {}) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y, z);
    if (rotY) m.rotation.y = rotY;
    if (rotX) m.rotation.x = rotX;
    if (rotZ) m.rotation.z = rotZ;
    m.castShadow = cast; m.receiveShadow = recv;
    parent.add(m);
    return m;
  }
  function cyl(rt, rb, h, mat, x, y, z, { seg = 20, rotX = 0, rotZ = 0, cast = true, parent = root } = {}) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.set(x, y, z);
    if (rotX) m.rotation.x = rotX;
    if (rotZ) m.rotation.z = rotZ;
    m.castShadow = cast; m.receiveShadow = true;
    parent.add(m);
    return m;
  }
  // 벽면 사진 패널 / 그림 (빛 영향을 덜 받는 기본 재질)
  function mural(w, h, url, x, y, z, { rotY = 0, frame = '#ffffff', frameT = 0.08, parent = root } = {}) {
    const g = new THREE.Group();
    g.position.set(x, y, z); g.rotation.y = rotY;
    const fm = std(frame, { rough: 0.6 });
    const fw = 0.09;
    const f1 = new THREE.Mesh(new THREE.BoxGeometry(w + fw * 2, fw, 0.08), fm); f1.position.set(0, h / 2 + fw / 2, 0);
    const f2 = new THREE.Mesh(new THREE.BoxGeometry(w + fw * 2, fw, 0.08), fm); f2.position.set(0, -h / 2 - fw / 2, 0);
    const f3 = new THREE.Mesh(new THREE.BoxGeometry(fw, h, 0.08), fm); f3.position.set(-w / 2 - fw / 2, 0, 0);
    const f4 = new THREE.Mesh(new THREE.BoxGeometry(fw, h, 0.08), fm); f4.position.set(w / 2 + fw / 2, 0, 0);
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tex.load(url), toneMapped: false }));
    pic.position.z = 0.02;
    g.add(f1, f2, f3, f4, pic);
    parent.add(g);
    return g;
  }
  // 캔버스 글자 판 (벽면 간판·화면)
  function textPlate(w, h, draw, x, y, z, { rotY = 0, lit = true, parent = root } = {}) {
    const t = canvasTex(Math.round(w * 160), Math.round(h * 160), draw);
    const mat = lit ? new THREE.MeshBasicMaterial({ map: t, toneMapped: false }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.7, emissive: '#ffffff', emissiveMap: t, emissiveIntensity: 0.35 });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
    m.position.set(x, y, z); m.rotation.y = rotY;
    parent.add(m);
    return m;
  }
  // 픽 박스 (보이지 않지만 클릭 가능)
  function pickBox(w, h, d, x, y, z, data) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshBasicMaterial({ visible: false }));
    m.position.set(x, y, z);
    m.userData.pick = data;
    root.add(m);
    pickables.push(m);
    return m;
  }

  // ============================================================
  // 1) 기본 껍데기: 바닥 · 천장 · 벽
  // ============================================================
  // 메인 로비 바닥: 밝은 오크 플랭크 (절차적 캔버스 텍스처 · 차분하고 밝은 느낌)
  const lobbyFloorTex = canvasTex(512, 512, (c, w, h) => {
    c.fillStyle = '#eadcc2'; c.fillRect(0, 0, w, h);
    const rows = 4, ph = h / rows;
    for (let r = 0; r < rows; r++) {
      const y = r * ph;
      const shades = ['#efe3cc', '#e6d6b9', '#eddfc5', '#e2d1b1'];
      c.fillStyle = shades[r % shades.length]; c.fillRect(0, y, w, ph);
      // 플랭크 이음선
      c.fillStyle = 'rgba(150, 120, 80, 0.22)'; c.fillRect(0, y, w, 2);
      c.fillRect(0, y + ph - 2, w, 2);
      // 세로 이음선 (어긋나게)
      const off = (r % 2) * (w / 4);
      for (let k = 0; k < 2; k++) { const x = (off + k * (w / 2) + r * 37) % w; c.fillRect(x, y, 2, ph); }
      // 은은한 나뭇결
      c.globalAlpha = 0.08; c.fillStyle = '#a9814f';
      for (let g = 0; g < 6; g++) c.fillRect(0, y + 8 + g * (ph / 7), w, 3);
      c.globalAlpha = 1;
    }
  }, { repeat: [7, 5] });
  lobbyFloorTex.anisotropy = 8;
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), new THREE.MeshStandardMaterial({ map: lobbyFloorTex, roughness: 0.5, metalness: 0.03 }));
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const ceilMat = std('#f6f9fd', { rough: 0.95 });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(30, 22), ceilMat);
  ceiling.rotation.x = Math.PI / 2; ceiling.position.y = 6.8;
  root.add(ceiling);

  const wallCream = std('#f4efe4', { rough: 0.92 });
  const wallBlue = std('#e9f1fb', { rough: 0.92 });
  // 벽 4면
  box(30, 6.8, 0.25, wallBlue, 0, 3.4, -11.05, { cast: false });
  box(30, 6.8, 0.25, wallBlue, 0, 3.4, 11.05, { cast: false });
  box(0.25, 6.8, 22, wallCream, -15.05, 3.4, 0, { cast: false });
  box(0.25, 6.8, 22, wallBlue, 15.05, 3.4, 0, { cast: false });
  // 상단 파란 포인트 띠
  const stripBlue = std('#2f7dd1', { rough: 0.75 });
  box(30, 0.45, 0.08, stripBlue, 0, 6.45, -10.9, { cast: false });
  box(30, 0.45, 0.08, stripBlue, 0, 6.45, 10.9, { cast: false, rotY: 0 });
  box(0.08, 0.45, 22, stripBlue, -14.9, 6.45, 0, { cast: false });
  box(0.08, 0.45, 22, stripBlue, 14.9, 6.45, 0, { cast: false });
  // 천장 구조 빔 + 스카이라이트
  const beamMat = std('#e3ebf5', { rough: 0.85 });
  for (let x = -12; x <= 12; x += 6) box(0.28, 0.32, 22, beamMat, x, 6.58, 0, { cast: false });
  const skyMat = new THREE.MeshBasicMaterial({ color: '#f3faff', toneMapped: false });
  for (const sx of [-9, -3, 3, 9]) {
    for (const sz of [-6.5, 0, 6.5]) {
      const sk = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 2.2), skyMat);
      sk.rotation.x = Math.PI / 2; sk.position.set(sx, 6.72, sz);
      root.add(sk);
      const frame = std('#d7e3f1', { rough: 0.7 });
      box(3.7, 0.06, 0.1, frame, sx, 6.7, sz - 1.13, { cast: false });
      box(3.7, 0.06, 0.1, frame, sx, 6.7, sz + 1.13, { cast: false });
      box(0.1, 0.06, 2.3, frame, sx - 1.83, 6.7, sz, { cast: false });
      box(0.1, 0.06, 2.3, frame, sx + 1.83, 6.7, sz, { cast: false });
    }
  }

  // 앞쪽(입구) 큰 창문 2개 + 출입문
  const skyTex = tex.load('./assets/cloud-sky.jpg');
  function windowFront(x, w = 5.0, h = 3.2) {
    const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: skyTex, toneMapped: false }));
    pic.position.set(x, 3.9, 10.88); pic.rotation.y = Math.PI;
    root.add(pic);
    const fm = std('#ffffff', { rough: 0.6 });
    box(w + 0.24, 0.16, 0.12, fm, x, 3.9 + h / 2 + 0.08, 10.84, { cast: false });
    box(w + 0.24, 0.16, 0.12, fm, x, 3.9 - h / 2 - 0.08, 10.84, { cast: false });
    box(0.16, h, 0.12, fm, x - w / 2 - 0.08, 3.9, 10.84, { cast: false });
    box(0.16, h, 0.12, fm, x + w / 2 + 0.08, 3.9, 10.84, { cast: false });
    box(0.12, h, 0.12, fm, x, 3.9, 10.84, { cast: false });
    box(w, 0.1, 0.12, fm, x, 3.9, 10.84, { cast: false });
  }
  windowFront(-8.8); windowFront(8.8);
  // 입구 문 (앞쪽 가운데)
  box(3.0, 3.0, 0.12, std('#8a6a44', { rough: 0.7 }), 0, 1.5, 10.86, { cast: false });
  box(1.3, 2.5, 0.08, std('#cfe7ff', { rough: 0.2, metal: 0.3, emissive: '#dff1ff', emissiveIntensity: 0.4 }), -0.72, 1.4, 10.78, { cast: false });
  box(1.3, 2.5, 0.08, std('#cfe7ff', { rough: 0.2, metal: 0.3, emissive: '#dff1ff', emissiveIntensity: 0.4 }), 0.72, 1.4, 10.78, { cast: false });
  textPlate(3.4, 0.55, (c, w, h) => {
    c.fillStyle = '#1d4ed8'; c.fillRect(0, 0, w, h);
    c.fillStyle = '#fff'; c.font = `800 ${Math.round(h * 0.52)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('입구  ENTRANCE', w / 2, h / 2 + 2);
  }, 0, 3.25, 10.79, { rotY: Math.PI });

  // ============================================================
  // 2) 중앙 로비: 원형 카펫 · 안내 데스크 · 벤치 · 화분 · 배너
  // ============================================================
  const rugTex = canvasTex(1024, 1024, (c, w, h) => {
    const g = c.createRadialGradient(w / 2, h / 2, 60, w / 2, h / 2, w / 2);
    g.addColorStop(0, '#eaf4ff'); g.addColorStop(0.55, '#cfe6ff'); g.addColorStop(0.72, '#ffd166'); g.addColorStop(0.86, '#2f7dd1'); g.addColorStop(1, '#1b4f9c');
    c.fillStyle = g; c.beginPath(); c.arc(w / 2, h / 2, w / 2, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#1d4ed8'; c.font = `900 ${Math.round(w * 0.062)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('UIWANG YOUTH CENTER', w / 2, h * 0.44);
    c.fillStyle = '#0f766e'; c.font = `900 ${Math.round(w * 0.09)}px ${FONT}`;
    c.fillText('3D 체험관', w / 2, h * 0.555);
    c.fillStyle = '#b45309'; c.font = `800 ${Math.round(w * 0.042)}px ${FONT}`;
    c.fillText('☕  🏀  📜  🔬', w / 2, h * 0.65);
  });
  const rug = new THREE.Mesh(new THREE.CircleGeometry(2.7, 48), new THREE.MeshStandardMaterial({ map: rugTex, roughness: 0.95, transparent: true }));
  rug.rotation.x = -Math.PI / 2; rug.position.set(0, 0.03, 4.8); rug.receiveShadow = true;
  root.add(rug);

  // 안내 데스크 (오른쪽 앞)
  {
    const wood = tex.load('./assets/wood.jpg');
    const deskMat = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.6 });
    box(3.0, 1.05, 0.9, deskMat, 4.3, 0.52, 6.4);
    box(3.2, 0.1, 1.05, std('#ffffff', { rough: 0.45 }), 4.3, 1.09, 6.4);
    box(3.0, 0.55, 0.06, std('#2f7dd1', { rough: 0.7 }), 4.3, 0.52, 6.86);
    // 모니터
    box(0.7, 0.46, 0.05, std('#1f2937', { rough: 0.4, metal: 0.3 }), 4.7, 1.45, 6.15, { rotY: 0.2 });
    box(0.5, 0.3, 0.02, std('#7dd3fc', { rough: 0.3, emissive: '#38bdf8', emissiveIntensity: 0.7 }), 4.7, 1.45, 6.19, { rotY: 0.2 });
    cyl(0.18, 0.22, 0.06, std('#1f2937', { rough: 0.4, metal: 0.3 }), 4.7, 1.2, 6.15);
    textPlate(2.4, 0.5, (c, w, h) => {
      c.fillStyle = '#1d4ed8'; roundRect(c, 0, 0, w, h, 24); c.fill();
      c.fillStyle = '#fff'; c.font = `900 ${Math.round(h * 0.5)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('ℹ️ 안내 데스크', w / 2, h / 2 + 2);
    }, 4.3, 0.62, 6.89);
    addObstacle(2.7, 5.9, 5.85, 7.0);
    // 데스크 옆 화분
    potPlant(6.9, 0, 7.4);
    addObstacle(6.55, 7.25, 7.05, 7.75);
  }
  // 오늘의 체험 안내 보드 (오른쪽 벽면)
  textPlate(2.7, 2.3, (c, w, h) => {
    c.fillStyle = '#ffffff'; roundRect(c, 0, 0, w, h, 24); c.fill();
    c.fillStyle = '#1d4ed8'; roundRect(c, 0, 0, w, h * 0.17, 24); c.fill();
    c.fillStyle = '#fff'; c.font = `900 ${Math.round(h * 0.1)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('오늘의 체험 안내', w / 2, h * 0.09);
    const rows = [['☕', '바리스타·진로 존', '스탬프 3개', '#c26a1b'], ['🏀', '농구·풋살 체육관 존', '스탬프 2개', '#e2622a'], ['📜', '한국사·교양 존', '스탬프 2개', '#2f62c9'], ['🔬', '실험과학·큐로봇 존', '스탬프 3개', '#0f9a86'], ['🚪', 'EXIT 탈출', '스탬프 10개', '#15803d']];
    rows.forEach((r, i) => {
      const y = h * (0.27 + i * 0.145);
      c.fillStyle = r[3]; roundRect(c, w * 0.05, y - h * 0.052, w * 0.9, h * 0.105, 14); c.fill();
      c.fillStyle = '#fff'; c.textAlign = 'left'; c.font = `800 ${Math.round(h * 0.066)}px ${FONT}`;
      c.fillText(`${r[0]} ${r[1]}`, w * 0.08, y);
      c.textAlign = 'right'; c.font = `800 ${Math.round(h * 0.058)}px ${FONT}`;
      c.fillText(r[2], w * 0.93, y);
    });
  }, 14.86, 2.35, 6.5, { rotY: -Math.PI / 2 });

  function potPlant(x, y, z, s = 1) {
    const g = new THREE.Group(); g.position.set(x, y, z); g.scale.setScalar(s);
    cyl(0.32 * s, 0.24 * s, 0.5 * s, std('#e7e5e4', { rough: 0.8 }), 0, 0.25 * s, 0);
    cyl(0.3 * s, 0.3 * s, 0.05 * s, std('#4b3621', { rough: 1 }), 0, 0.5 * s, 0);
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.24 * s, 10, 8), std(i % 2 ? '#2f9e5b' : '#237a45', { rough: 0.85 }));
      leaf.position.set(Math.cos(a) * 0.2 * s, (0.85 + (i % 3) * 0.16) * s, Math.sin(a) * 0.2 * s);
      leaf.scale.set(1, 1.25, 0.6);
      leaf.castShadow = true;
      g.add(leaf);
    }
    cyl(0.05 * s, 0.07 * s, 0.55 * s, std('#3f6b3a', { rough: 0.9 }), 0, 0.75 * s, 0);
    root.add(g);
    return g;
  }
  potPlant(-5.9, 0, 8.7, 1.05); addObstacle(-6.4, -5.4, 8.2, 9.2);
  potPlant(11.2, 0, 8.7, 1.0); addObstacle(10.7, 11.7, 8.2, 9.2);
  potPlant(-5.0, 0, -1.9, 0.9); addObstacle(-5.4, -4.6, -2.3, -1.5);

  // 로비 벤치 2개 (좌판 윗면 y = 0.53 — 착석 지점)
  const benches = [];
  function bench(x, z, rotY = 0) {
    const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = rotY;
    const seat = std('#2f7dd1', { rough: 0.8 });
    const leg = std('#64748b', { rough: 0.5, metal: 0.4 });
    box(2.2, 0.14, 0.62, seat, 0, 0.46, 0, { parent: g });
    box(2.2, 0.5, 0.12, seat, 0, 0.76, -0.28, { parent: g });
    box(0.1, 0.4, 0.5, leg, -0.9, 0.2, 0, { parent: g });
    box(0.1, 0.4, 0.5, leg, 0.9, 0.2, 0, { parent: g });
    root.add(g);
    benches.push({ id: 'bench-' + (benches.length + 1), x, z, seatTop: 0.53, rotY });
  }
  bench(-3.4, 8.6, 0); addObstacle(-4.6, -2.2, 8.2, 9.0);
  bench(3.2, 8.7, 0); addObstacle(2.0, 4.4, 8.3, 9.1);

  // ============================================================
  // 3) 뒤쪽 벽: 메인 간판 + 승인본 로고 슬롯 + EXIT 문
  // ============================================================
  // 메인 간판
  textPlate(9.6, 1.3, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, w, 0);
    g.addColorStop(0, '#1e3a8a'); g.addColorStop(0.5, '#2563eb'); g.addColorStop(1, '#0f766e');
    c.fillStyle = g; roundRect(c, 0, 0, w, h, 28); c.fill();
    c.fillStyle = '#ffffff'; c.font = `900 ${Math.round(h * 0.4)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('의왕시청소년수련관 3D 체험관', w / 2, h * 0.42);
    c.fillStyle = '#dbeafe'; c.font = `800 ${Math.round(h * 0.17)}px ${FONT}`;
    c.fillText('UIWANG YOUTH CENTER · 3D EXPERIENCE', w / 2, h * 0.78);
  }, 0, 5.05, -10.88);
  // 하단 안내 문구 띠
  textPlate(4.2, 0.34, (c, w, h) => {
    c.fillStyle = 'rgba(29,78,216,0.9)'; roundRect(c, 0, 0, w, h, 14); c.fill();
    c.fillStyle = '#fff'; c.font = `800 ${Math.round(h * 0.42)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('4개 체험 존 · 스탬프 10개 모아 EXIT 탈출!', w / 2, h / 2 + 1);
  }, 1.1, 4.14, -10.88);

  // 승인본 로고 슬롯 (기본: 자리 표시 · 업로드 시 교체)
  const logoCanvas = document.createElement('canvas');
  logoCanvas.width = 640; logoCanvas.height = 384;
  const logoCtx = logoCanvas.getContext('2d');
  const logoTexture = new THREE.CanvasTexture(logoCanvas);
  logoTexture.colorSpace = THREE.SRGBColorSpace;
  function drawLogoPlaceholder() {
    const c = logoCtx, w = logoCanvas.width, h = logoCanvas.height;
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; roundRect(c, 0, 0, w, h, 34); c.fill();
    c.strokeStyle = '#2563eb'; c.lineWidth = 10; c.setLineDash([22, 14]); roundRect(c, 8, 8, w - 16, h - 16, 30); c.stroke(); c.setLineDash([]);
    c.fillStyle = '#2563eb'; c.font = `900 ${Math.round(h * 0.15)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('🏛️ 의왕시청소년수련관', w / 2, h * 0.36);
    c.fillStyle = '#64748b'; c.font = `800 ${Math.round(h * 0.085)}px ${FONT}`;
    c.fillText('UIWANG YOUTH CENTER', w / 2, h * 0.62);
    c.font = `700 ${Math.round(h * 0.09)}px ${FONT}`;
    c.fillText('3D 체험관', w / 2, h * 0.82);
    logoTexture.needsUpdate = true;
  }
  function drawLogoImage(img) {
    const c = logoCtx, w = logoCanvas.width, h = logoCanvas.height;
    c.clearRect(0, 0, w, h);
    c.fillStyle = '#ffffff'; roundRect(c, 0, 0, w, h, 34); c.fill();
    const r = Math.min((w - 36) / img.width, (h - 36) / img.height);
    const dw = img.width * r, dh = img.height * r;
    c.drawImage(img, (w - dw) / 2, (h - dh) / 2, dw, dh);
    logoTexture.needsUpdate = true;
  }
  drawLogoPlaceholder();
  const logoPlate = new THREE.Mesh(new THREE.PlaneGeometry(2.3, 1.38), new THREE.MeshBasicMaterial({ map: logoTexture, transparent: true, toneMapped: false }));
  logoPlate.position.set(-6.35, 4.92, -10.87);
  root.add(logoPlate);
  textPlate(1.9, 0.34, (c, w, h) => {
    c.fillStyle = 'rgba(255,255,255,0.92)'; roundRect(c, 0, 0, w, h, 14); c.fill();
    c.fillStyle = '#1d4ed8'; c.font = `800 ${Math.round(h * 0.42)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.fillText('의왕시청소년수련관 3D 체험관', w / 2, h / 2 + 1);
  }, -6.35, 4.18, -10.87);

  // EXIT 문 (뒤쪽 가운데)
  const exitGroup = new THREE.Group();
  exitGroup.position.set(0, 0, -10.82);
  root.add(exitGroup);
  {
    const frame = std('#334155', { rough: 0.5, metal: 0.3 });
    box(3.3, 0.22, 0.24, frame, 0, 3.05, 0, { parent: exitGroup });
    box(0.22, 3.1, 0.24, frame, -1.55, 1.55, 0, { parent: exitGroup });
    box(0.22, 3.1, 0.24, frame, 1.55, 1.55, 0, { parent: exitGroup });
    box(0.86, 0.62, 0.06, std('#0ea5e9', { rough: 0.3, metal: 0.4, emissive: '#38bdf8', emissiveIntensity: 0.25 }), 0, 2.65, 0.08, { parent: exitGroup }); // 비상구 표시등 자리
  }
  const exitDoorMat = std('#9aa7b8', { rough: 0.6, metal: 0.25, emissive: '#000000', emissiveIntensity: 0.0 });
  const exitDoorL = box(1.38, 2.85, 0.14, exitDoorMat, -0.72, 1.43, -0.02, { parent: exitGroup });
  const exitDoorR = box(1.38, 2.85, 0.14, exitDoorMat, 0.72, 1.43, -0.02, { parent: exitGroup });
  box(0.06, 0.5, 0.08, std('#e2e8f0', { rough: 0.3, metal: 0.6 }), -0.12, 1.25, 0.08, { parent: exitGroup });
  box(0.06, 0.5, 0.08, std('#e2e8f0', { rough: 0.3, metal: 0.6 }), 0.12, 1.25, 0.08, { parent: exitGroup });
  // EXIT 사인 (동적)
  const exitSignCanvas = document.createElement('canvas');
  exitSignCanvas.width = 720; exitSignCanvas.height = 220;
  const exitSignCtx = exitSignCanvas.getContext('2d');
  const exitSignTex = new THREE.CanvasTexture(exitSignCanvas);
  exitSignTex.colorSpace = THREE.SRGBColorSpace;
  const exitSign = new THREE.Mesh(new THREE.PlaneGeometry(2.9, 0.8), new THREE.MeshBasicMaterial({ map: exitSignTex, toneMapped: false }));
  exitSign.position.set(0, 3.56, -10.6);
  root.add(exitSign);
  function drawExitSign(open) {
    const c = exitSignCtx, w = exitSignCanvas.width, h = exitSignCanvas.height;
    c.fillStyle = open ? '#16a34a' : '#475569';
    roundRect(c, 0, 0, w, h, 26); c.fill();
    c.strokeStyle = open ? '#bbf7d0' : '#94a3b8'; c.lineWidth = 10; roundRect(c, 6, 6, w - 12, h - 12, 22); c.stroke();
    c.fillStyle = '#ffffff'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = `900 ${Math.round(h * 0.44)}px ${FONT}`;
    c.fillText(open ? '🚪 EXIT · 열림!' : '🔒 EXIT · 잠김', w / 2, h * 0.4);
    c.font = `800 ${Math.round(h * 0.19)}px ${FONT}`;
    c.fillStyle = open ? '#dcfce7' : '#e2e8f0';
    c.fillText(open ? '문을 열고 밖으로 나가요!' : '스탬프 10개를 모으면 열려요', w / 2, h * 0.76);
    exitSignTex.needsUpdate = true;
  }
  drawExitSign(false);
  // 출구 바닥 매트 + 링
  const exitMatMesh = new THREE.Mesh(new THREE.PlaneGeometry(3.0, 1.5), new THREE.MeshStandardMaterial({ color: '#16a34a', roughness: 0.9, transparent: true, opacity: 0.35, emissive: '#16a34a', emissiveIntensity: 0.15 }));
  exitMatMesh.rotation.x = -Math.PI / 2; exitMatMesh.position.set(0, 0.035, -9.8);
  root.add(exitMatMesh);
  const exitRing = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.05, 44), new THREE.MeshBasicMaterial({ color: '#94a3b8', transparent: true, opacity: 0.55, side: THREE.DoubleSide }));
  exitRing.rotation.x = -Math.PI / 2; exitRing.position.set(0, 0.04, -8.6);
  root.add(exitRing);
  pickBox(3.4, 3.4, 1.6, 0, 1.7, -10.2, { kind: 'exit' });

  // ============================================================
  // 공통: 체험 존 간판 + 키오스크 + 바닥 링
  // ============================================================
  function makeZoneKiosk(zone, kx, kz) {
    const g = new THREE.Group(); g.position.set(kx, 0, kz); root.add(g);
    const zc = new THREE.Color(zone.color);
    // 받침 + 본체 + 화면
    box(0.9, 0.14, 0.7, std('#475569', { rough: 0.5, metal: 0.3 }), 0, 0.07, 0, { parent: g });
    box(0.72, 1.5, 0.5, std('#ffffff', { rough: 0.5 }), 0, 0.85, 0, { parent: g });
    box(0.8, 0.16, 0.56, std(zone.color, { rough: 0.5 }), 0, 1.62, 0, { parent: g });
    const txt = `${zone.emoji} ${zone.short}\n문제 도전!`;
    const screenTex = canvasTex(360, 320, (c, w, h) => {
      const grad = c.createLinearGradient(0, 0, 0, h); grad.addColorStop(0, zone.color); grad.addColorStop(1, '#0f172a');
      c.fillStyle = grad; roundRect(c, 0, 0, w, h, 26); c.fill();
      c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.font = `900 ${Math.round(h * 0.36)}px ${FONT}`; c.fillText(zone.emoji, w / 2, h * 0.32);
      c.font = `900 ${Math.round(h * 0.15)}px ${FONT}`; c.fillText(zone.short, w / 2, h * 0.62);
      c.font = `800 ${Math.round(h * 0.1)}px ${FONT}`; c.fillStyle = '#fde68a'; c.fillText(`스탬프 ${zone.stamps}개 도전`, w / 2, h * 0.8);
    });
    const scr = new THREE.Mesh(new THREE.PlaneGeometry(0.6, 0.54), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
    scr.position.set(0, 1.12, 0.26); g.add(scr);
    // 화면 위 작은 발광 띠
    box(0.62, 0.05, 0.04, std(zone.color, { rough: 0.4, emissive: zone.color, emissiveIntensity: 0.8 }), 0, 1.53, 0.28, { parent: g });
    // 바닥 링
    const ring = new THREE.Mesh(new THREE.RingGeometry(0.82, 1.04, 44), new THREE.MeshBasicMaterial({ color: zone.color, transparent: true, opacity: 0.6, side: THREE.DoubleSide }));
    ring.rotation.x = -Math.PI / 2; ring.position.set(0, 0.042, 0); root.add(ring);
    // 머리 위 라벨 (동적)
    const label = labelSprite(`${zone.emoji} ${zone.ko}\n스탬프 0/${zone.stamps}`, { bg: 'rgba(17,24,39,.88)', color: '#ffffff', size: 40, border: zone.color, scale: 1.05 });
    label.position.set(kx, 2.75, kz); root.add(label);
    // 픽 박스 (키오스크 + 링)
    pickBox(1.7, 2.6, 1.7, kx, 1.3, kz, { kind: 'zone', id: zone.id });
    addObstacle(kx - 0.48, kx + 0.48, kz - 0.4, kz + 0.4);
    zoneDir[zone.id] = { ring, label, kiosk: g, zone };
  }

  // ============================================================
  // 4) ☕ 바리스타·진로 존 (왼쪽 앞)
  // ============================================================
  {
    const zone = zoneById('barista');
    // 존 바닥 (우드 플랭크)
    const zf = new THREE.Mesh(new THREE.PlaneGeometry(8.6, 8.2), new THREE.MeshStandardMaterial({ map: tex.load('./assets/wood-floor.jpg', { repeat: [4, 4] }), color: '#f0dcc0', roughness: 0.6 }));
    zf.rotation.x = -Math.PI / 2; zf.position.set(-10.3, 0.02, 1.0); zf.receiveShadow = true; root.add(zf);
    // 파티션 벽 (z=-3.1, 남쪽은 역사 존 벽면) — 가운데 통로(x -5.8~5.8)로만 뒤쪽 존에 들어감
    box(9.2, 4.3, 0.24, std('#f3e8d8', { rough: 0.9 }), -10.4, 2.15, -3.12);
    addObstacle(-15.0, -5.8, -3.26, -2.98);
    // 벽돌 포인트 월 (뒤쪽 벽면 일부)
    const brick = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 3.4), new THREE.MeshStandardMaterial({ map: tex.load('./assets/brick.jpg', { repeat: [3, 1.4] }), roughness: 0.9 }));
    brick.position.set(-10.3, 1.9, -2.98); root.add(brick);
    // 카페 메뉴 칠판
    textPlate(3.6, 1.7, (c, w, h) => {
      c.fillStyle = '#1f2a24'; roundRect(c, 0, 0, w, h, 18); c.fill();
      c.strokeStyle = '#8b5a2b'; c.lineWidth = 16; roundRect(c, 8, 8, w - 16, h - 16, 12); c.stroke();
      c.fillStyle = '#fff7e6'; c.textAlign = 'center'; c.font = `900 ${Math.round(h * 0.16)}px ${FONT}`;
      c.fillText('☕ BARISTA MENU', w / 2, h * 0.24);
      c.textAlign = 'left'; c.font = `800 ${Math.round(h * 0.115)}px ${FONT}`;
      const items = [['아메리카노', '3,000원'], ['카페라테', '3,500원'], ['카푸치노', '3,500원'], ['바닐라라테', '4,000원']];
      items.forEach((it, i) => { const y = h * (0.42 + i * 0.14); c.fillText(it[0], w * 0.1, y); c.textAlign = 'right'; c.fillText(it[1], w * 0.9, y); c.textAlign = 'left'; });
      c.fillStyle = '#fbbf24'; c.textAlign = 'center'; c.font = `800 ${Math.round(h * 0.09)}px ${FONT}`; c.fillText('오늘도 정성껏! ✨', w / 2, h * 0.93);
    }, -10.2, 2.65, -2.93);
    // 카페 실사 패널들
    mural(1.9, 1.35, './assets/cafe-interior-a.jpg', -13.25, 2.55, -2.92);
    mural(1.5, 1.2, './assets/cafe-interior-c.jpg', -13.2, 1.15, -2.92);
    mural(1.5, 1.2, './assets/barista.jpg', -7.25, 2.6, -2.92);
    mural(1.3, 1.05, './assets/coffee-cup.jpg', -7.25, 1.35, -2.92);
    // 카운터 (z -1.3 ~ -0.35 · x -13.9 ~ -8.1)
    const woodMat = new THREE.MeshStandardMaterial({ map: tex.load('./assets/wood.jpg'), roughness: 0.55 });
    box(5.8, 1.02, 0.95, woodMat, -11.0, 0.51, -0.88);
    box(6.0, 0.1, 1.1, std('#f8fafc', { rough: 0.35 }), -11.0, 1.03, -0.88);
    box(5.8, 0.16, 0.06, std('#c26a1b', { rough: 0.6 }), -11.0, 0.98, -0.39);
    addObstacle(-13.95, -8.05, -1.48, -0.32);
    // 에스프레소 머신
    box(1.15, 0.72, 0.62, std('#cbd5e1', { rough: 0.3, metal: 0.7 }), -12.35, 1.46, -0.86);
    const espPanel = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.55), new THREE.MeshBasicMaterial({ map: tex.load('./assets/espresso.jpg'), toneMapped: false }));
    espPanel.position.set(-12.35, 1.48, -0.54); root.add(espPanel);
    cyl(0.05, 0.05, 0.16, std('#334155', { rough: 0.3, metal: 0.7 }), -12.65, 1.2, -0.56);
    cyl(0.05, 0.05, 0.16, std('#334155', { rough: 0.3, metal: 0.7 }), -12.05, 1.2, -0.56);
    box(1.2, 0.1, 0.4, std('#1f2937', { rough: 0.4 }), -12.35, 1.1, -0.66);
    box(0.5, 0.5, 0.45, std('#334155', { rough: 0.4, metal: 0.4 }), -11.4, 1.33, -0.86); // 그라인더
    cyl(0.13, 0.16, 0.32, std('#78350f', { rough: 0.8 }), -11.4, 1.7, -0.86);
    // 컵 stacks + 레지스터
    for (let i = 0; i < 3; i++) cyl(0.07, 0.055, 0.22, std('#f8fafc', { rough: 0.5 }), -10.9 + i * 0.18, 1.2, -0.78);
    box(0.5, 0.36, 0.35, std('#334155', { rough: 0.4 }), -9.9, 1.26, -0.85, { rotY: -0.15 });
    box(0.42, 0.26, 0.03, std('#7dd3fc', { rough: 0.3, emissive: '#38bdf8', emissiveIntensity: 0.6 }), -9.9, 1.29, -0.66, { rotY: -0.15 });
    // 유리 케이크 쇼케이스
    box(1.25, 0.62, 0.62, glassMat, -8.65, 1.38, -0.86, { cast: false });
    box(1.25, 0.06, 0.62, std('#e2e8f0', { rough: 0.4 }), -8.65, 1.07, -0.86);
    cyl(0.16, 0.16, 0.14, std('#fbcfe8', { rough: 0.7 }), -8.95, 1.22, -0.86);
    cyl(0.16, 0.16, 0.16, std('#fde68a', { rough: 0.7 }), -8.55, 1.24, -0.86);
    cyl(0.16, 0.16, 0.14, std('#bbf7d0', { rough: 0.7 }), -8.2, 1.22, -0.86);
    // 펜던트 램프 3개
    for (const lx of [-12.6, -10.9, -9.2]) {
      cyl(0.02, 0.02, 1.1, std('#334155', { rough: 0.5 }), lx, 4.3, -0.88);
      cyl(0.12, 0.34, 0.34, std('#f59e0b', { rough: 0.5, emissive: '#fbbf24', emissiveIntensity: 0.5 }), lx, 3.66, -0.88);
      const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: '#fff7cc', toneMapped: false }));
      bulb.position.set(lx, 3.5, -0.88); root.add(bulb);
    }
    // 카페 테이블 2개 + 스툴
    function cafeTable(x, z) {
      box(1.25, 0.08, 1.25, woodMat, x, 1.0, z);
      cyl(0.08, 0.12, 0.98, std('#475569', { rough: 0.4, metal: 0.4 }), x, 0.5, z);
      box(0.7, 0.06, 0.7, std('#475569', { rough: 0.4, metal: 0.4 }), x, 0.04, z);
      for (const [dx, dz] of [[-0.85, 0], [0.85, 0], [0, -0.85], [0, 0.85]]) {
        cyl(0.18, 0.16, 0.56, std('#b45309', { rough: 0.75 }), x + dx, 0.3, z + dz);
      }
      // 컵 소품
      cyl(0.07, 0.055, 0.15, std('#ffffff', { rough: 0.5 }), x + 0.2, 1.12, z - 0.15);
      cyl(0.07, 0.055, 0.15, std('#ffffff', { rough: 0.5 }), x - 0.2, 1.12, z + 0.15);
      addObstacle(x - 1.05, x + 1.05, z - 1.05, z + 1.05);
    }
    cafeTable(-11.9, 3.4);
    cafeTable(-9.8, 4.3);
    // 화분 + 현수막
    potPlant(-14.0, 0, 4.4, 1.05);
    addObstacle(-14.55, -13.45, 3.85, 4.95); // 화분 관통 금지 (캐릭터가 화분을 뚫고 지나가지 않도록)
    textPlate(3.6, 0.62, (c, w, h) => {
      c.fillStyle = '#c26a1b'; roundRect(c, 0, 0, w, h, 20); c.fill();
      c.fillStyle = '#fff'; c.font = `900 ${Math.round(h * 0.5)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('☕ 바리스타·진로 존', w / 2, h / 2 + 2);
    }, -8.9, 4.1, -2.9);
    makeZoneKiosk(zone, -9.2, 1.65);
  }

  // ============================================================
  // 5) 🏀 농구·풋살 체육관 존 (오른쪽 앞)
  // ============================================================
  {
    const zone = zoneById('gym');
    // 파티션 벽 (z=-3.1)
    box(9.2, 4.3, 0.24, std('#e6eef8', { rough: 0.9 }), 10.4, 2.15, -3.12);
    addObstacle(5.8, 15.0, -3.26, -2.98);
    // 코트 바닥 (절차적 우드 코트 + 라인)
    const courtTex = canvasTex(1024, 1024, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#e8c48a'); g.addColorStop(1, '#d9ad6a');
      c.fillStyle = g; c.fillRect(0, 0, w, h);
      for (let y = 0; y < h; y += 64) { c.fillStyle = 'rgba(120,72,20,0.18)'; c.fillRect(0, y, w, 3); }
      for (let x = 0; x < w; x += 128) { c.fillStyle = 'rgba(255,255,255,0.07)'; c.fillRect(x, 0, 2, h); }
      c.strokeStyle = '#ffffff'; c.lineWidth = 10;
      c.strokeRect(26, 26, w - 52, h - 52);
      c.beginPath(); c.moveTo(26, h / 2); c.lineTo(w - 26, h / 2); c.stroke();
      c.beginPath(); c.arc(w / 2, h / 2, 110, 0, Math.PI * 2); c.stroke();
      // 키(페인트존) 위쪽(골대 쪽)
      c.strokeStyle = '#1d4ed8'; c.lineWidth = 10;
      c.strokeRect(w / 2 - 130, 26, 260, 250);
      c.beginPath(); c.arc(w / 2, 276, 130, 0, Math.PI); c.stroke();
      c.beginPath(); c.arc(w / 2, 90, 290, 0, Math.PI); c.stroke(); // 3점 라인
      c.strokeStyle = '#e2622a'; c.beginPath(); c.arc(w / 2, 276, 40, 0, Math.PI * 2); c.stroke();
    });
    const court = new THREE.Mesh(new THREE.PlaneGeometry(8.2, 7.6), new THREE.MeshStandardMaterial({ map: courtTex, roughness: 0.55 }));
    court.rotation.x = -Math.PI / 2; court.position.set(10.3, 0.025, 1.0); court.receiveShadow = true; root.add(court);
    // 오른쪽 벽 창문 (하늘)
    function windowSide(z, w = 3.2, h = 2.3) {
      const pic = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: skyTex, toneMapped: false }));
      pic.position.set(14.88, 4.4, z); pic.rotation.y = -Math.PI / 2; root.add(pic);
      const fm = std('#ffffff', { rough: 0.6 });
      box(0.12, h + 0.24, 0.16, fm, 14.84, 4.4, z - w / 2 - 0.08, { cast: false });
      box(0.12, h + 0.24, 0.16, fm, 14.84, 4.4, z + w / 2 + 0.08, { cast: false });
      box(0.12, 0.16, w, fm, 14.84, 4.4 + h / 2 + 0.08, z, { cast: false });
      box(0.12, 0.16, w, fm, 14.84, 4.4 - h / 2 - 0.08, z, { cast: false });
      box(0.12, h, 0.1, fm, 14.84, 4.4, z, { cast: false });
    }
    windowSide(-0.8); windowSide(2.6);
    // 벽 패딩 (파란 쿠션)
    box(0.18, 1.3, 7.6, std('#2563eb', { rough: 0.9 }), 14.82, 0.65, 1.0, { cast: false });
    // 농구대 (파티션 벽면 부착)
    const board = box(1.9, 1.1, 0.1, std('#ffffff', { rough: 0.4 }), 10.3, 3.05, -2.94);
    box(0.7, 0.5, 0.04, std('#e2622a', { rough: 0.5 }), 10.3, 2.92, -2.87);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.03, 10, 24), std('#f97316', { rough: 0.35, metal: 0.5 }));
    rim.rotation.x = Math.PI / 2; rim.position.set(10.3, 2.6, -2.55); rim.castShadow = true; root.add(rim);
    // 그물
    const netMat = new THREE.MeshBasicMaterial({ color: '#ffffff', wireframe: true, transparent: true, opacity: 0.75 });
    const net = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.14, 0.42, 10, 3, true), netMat);
    net.position.set(10.3, 2.39, -2.55); root.add(net);
    // 스코어보드
    textPlate(3.0, 0.78, (c, w, h) => {
      c.fillStyle = '#0f172a'; roundRect(c, 0, 0, w, h, 14); c.fill();
      c.fillStyle = '#f97316'; c.font = `900 ${Math.round(h * 0.28)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('🏀 UIWANG GYM', w / 2, h * 0.24);
      c.fillStyle = '#fde047'; c.font = `900 ${Math.round(h * 0.42)}px ${FONT}`;
      c.fillText('HOME 10 : 10 AWAY', w / 2, h * 0.67);
    }, 10.3, 4.0, -2.95);
    // 벽면 스포츠 포스터 (생성 이미지 + 규칙 안내)
    mural(1.7, 1.15, './assets/zone-gym.jpg', 7.1, 2.75, -2.95);
    textPlate(1.9, 1.15, (c, w, h) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#e2622a'; c.fillRect(0, 0, w, h * 0.2);
      c.fillStyle = '#fff'; c.font = `900 ${Math.round(h * 0.13)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('체육관 이용 규칙', w / 2, h * 0.1);
      c.fillStyle = '#334155'; c.textAlign = 'left'; c.font = `800 ${Math.round(h * 0.105)}px ${FONT}`;
      ['1. 미끄러지지 않는 운동화', '2. 준비운동 먼저!', '3. 친구 배려 · 안전', '4. 공은 제자리에'].forEach((s, i) => c.fillText(s, w * 0.07, h * (0.33 + i * 0.16)));
    }, 7.1, 1.45, -2.95);
    // 풋살 미니 골대 (오른쪽 뒤)
    {
      const gm = std('#ffffff', { rough: 0.4, metal: 0.4 });
      const gx = 13.6, gz = -1.05;
      box(0.09, 1.15, 0.09, gm, gx, 0.57, gz - 0.95);
      box(0.09, 1.15, 0.09, gm, gx, 0.57, gz + 0.95);
      box(0.09, 0.09, 1.99, gm, gx, 1.15, gz);
      box(0.6, 0.09, 0.09, gm, gx + 0.3, 0.06, gz - 0.95);
      box(0.6, 0.09, 0.09, gm, gx + 0.3, 0.06, gz + 0.95);
      const netG = canvasTex(256, 128, (c, w, h) => {
        c.clearRect(0, 0, w, h); c.strokeStyle = 'rgba(255,255,255,0.9)'; c.lineWidth = 3;
        for (let x = 0; x <= w; x += 20) { c.beginPath(); c.moveTo(x, 0); c.lineTo(x, h); c.stroke(); }
        for (let y = 0; y <= h; y += 20) { c.beginPath(); c.moveTo(0, y); c.lineTo(w, y); c.stroke(); }
      });
      const net2 = new THREE.Mesh(new THREE.PlaneGeometry(1.9, 1.1), new THREE.MeshBasicMaterial({ map: netG, transparent: true, side: THREE.DoubleSide }));
      net2.rotation.y = Math.PI / 2; net2.position.set(gx + 0.58, 0.58, gz); root.add(net2);
      // 공 몇 개
      const ballB = std('#ea580c', { rough: 0.8 });
      const b1 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 14), ballB); b1.position.set(8.2, 0.2, 3.9); b1.castShadow = true; root.add(b1);
      const b2 = new THREE.Mesh(new THREE.SphereGeometry(0.18, 18, 14), ballB); b2.position.set(12.6, 0.2, 3.9); b2.castShadow = true; root.add(b2);
      const ballW = std('#f8fafc', { rough: 0.7 });
      const b3 = new THREE.Mesh(new THREE.SphereGeometry(0.16, 18, 14), ballW); b3.position.set(12.2, 0.16, -2.0); b3.castShadow = true; root.add(b3);
      // 콘 4개
      for (let i = 0; i < 4; i++) cyl(0.02, 0.14, 0.36, std('#f97316', { rough: 0.7 }), 11.4 + i * 0.4, 0.18, 4.3);
      addObstacle(13.0, 14.75, -2.15, 0.1); // 골대
    }
    // 3단 계단식 관람석 (오른쪽 앞)
    box(0.7, 0.45, 3.6, std('#dbeafe', { rough: 0.8 }), 14.3, 0.22, 2.6);
    box(0.7, 0.45, 3.6, std('#bfdbfe', { rough: 0.8 }), 14.3, 0.67, 2.6);
    box(0.7, 0.45, 3.6, std('#93c5fd', { rough: 0.8 }), 14.3, 1.12, 2.6);
    addObstacle(13.9, 14.75, 0.75, 4.45);
    // 존 간판
    textPlate(3.6, 0.62, (c, w, h) => {
      c.fillStyle = '#e2622a'; roundRect(c, 0, 0, w, h, 20); c.fill();
      c.fillStyle = '#fff'; c.font = `900 ${Math.round(h * 0.48)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('🏀 농구·풋살 체육관 존', w / 2, h / 2 + 2);
    }, 9.0, 4.1, -2.9);
    makeZoneKiosk(zone, 7.9, 1.8);
  }

  // ============================================================
  // 6) 📜 한국사·교양 존 (왼쪽 뒤)
  // ============================================================
  {
    const zone = zoneById('history');
    // 한옥 마루 바닥
    const hf = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 6.2), new THREE.MeshStandardMaterial({ map: tex.load('./assets/wood.jpg', { repeat: [6, 4] }), color: '#d8b382', roughness: 0.6 }));
    hf.rotation.x = -Math.PI / 2; hf.position.set(-10.2, 0.022, -6.3); hf.receiveShadow = true; root.add(hf);
    // 파티션 남쪽 면 (바리스타 존 벽의 반대쪽): 광화문 사진 벽면
    const gwang = new THREE.Mesh(new THREE.PlaneGeometry(5.6, 2.9), new THREE.MeshBasicMaterial({ map: tex.load('./assets/seoul-backdrop.jpg'), toneMapped: false }));
    gwang.position.set(-12.6, 2.3, -3.25); gwang.rotation.y = Math.PI; root.add(gwang);
    // 궁궐 문 구조 (뒤쪽 z=-9)
    {
      const gx = -10.1, gz = -8.85;
      const stone = new THREE.MeshStandardMaterial({ map: tex.load('./assets/gate-wall-brick.jpg'), roughness: 0.9 });
      box(6.0, 0.28, 1.7, std('#b9b3a7', { rough: 0.9 }), gx, 0.14, gz + 0.15);
      const pillMat = new THREE.MeshStandardMaterial({ map: tex.load('./assets/gate-dancheong.jpg'), roughness: 0.8 });
      box(0.5, 3.1, 0.5, pillMat, gx - 1.25, 1.8, gz);
      box(0.5, 3.1, 0.5, pillMat, gx + 1.25, 1.8, gz);
      // 문짝
      box(1.0, 2.45, 0.1, std('#6b2f1b', { rough: 0.7 }), gx - 0.5, 1.5, gz + 0.08);
      box(1.0, 2.45, 0.1, std('#6b2f1b', { rough: 0.7 }), gx + 0.5, 1.5, gz + 0.08);
      for (const sx of [-0.5, 0.5]) { for (let i = 0; i < 3; i++) { for (let j = 0; j < 2; j++) box(0.06, 0.06, 0.04, std('#fbbf24', { rough: 0.4, metal: 0.6 }), gx + sx - 0.3 + i * 0.3, 0.9 + j * 0.9, gz + 0.15); } }
      // 단청 들보
      box(3.4, 0.5, 0.55, pillMat, gx, 3.5, gz);
      // 기와 지붕 (앞뒤 경사)
      const roofMat = new THREE.MeshStandardMaterial({ map: tex.load('./assets/gate-roof.jpg'), roughness: 0.85 });
      box(6.4, 0.16, 1.55, roofMat, gx, 4.02, gz + 0.5, { rotX: -0.42 });
      box(6.4, 0.16, 1.55, roofMat, gx, 4.02, gz - 0.5, { rotX: 0.42 });
      box(6.6, 0.2, 0.26, std('#3f3f46', { rough: 0.7 }), gx, 4.42, gz);
      // 현판
      textPlate(1.9, 0.62, (c, w, h) => {
        c.fillStyle = '#1e293b'; roundRect(c, 0, 0, w, h, 12); c.fill();
        c.strokeStyle = '#fbbf24'; c.lineWidth = 8; roundRect(c, 6, 6, w - 12, h - 12, 8); c.stroke();
        c.fillStyle = '#fde68a'; c.font = `900 ${Math.round(h * 0.52)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
        c.fillText('역 사 관', w / 2, h / 2 + 2);
      }, gx, 3.52, gz + 0.31);
      // 돌담 옆 벽
      box(0.6, 2.3, 3.6, stone, -14.2, 1.15, -8.9);
      addObstacle(-13.6, -6.6, -9.7, -8.0);
    }
    // 태극기 + 훈민정음 액자 (뒤쪽 벽 우측)
    textPlate(1.5, 1.0, (c, w, h) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
      const cx = w / 2, cy = h / 2, r = h * 0.26;
      c.save(); c.translate(cx, cy);
      c.fillStyle = '#cd2e3a'; c.beginPath(); c.arc(0, 0, r, Math.PI, Math.PI * 2); c.fill();
      c.fillStyle = '#0047a0'; c.beginPath(); c.arc(0, 0, r, 0, Math.PI); c.fill();
      c.fillStyle = '#cd2e3a'; c.beginPath(); c.arc(-r / 2, 0, r / 2, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#0047a0'; c.beginPath(); c.arc(r / 2, 0, r / 2, 0, Math.PI * 2); c.fill();
      c.fillStyle = '#111'; const b = h * 0.03;
      const bars = [[-1, -1], [1, -1], [-1, 1], [1, 1]];
      bars.forEach(([sx, sy], bi) => {
        c.save(); c.translate(sx * r * 1.75, sy * r * 1.25); c.rotate(sx * sy * -0.58);
        for (let i = 0; i < 3; i++) { c.fillRect(-r * 0.52, (i - 1) * b * 2.6 - b / 2, r * 1.04, b); }
        if (bi % 2 === 0) { c.fillStyle = '#fff'; c.fillRect(0, -b * 1.3 - b / 2, r * 0.52, b); c.fillStyle = '#111'; }
        c.restore();
      });
      c.restore();
    }, -6.7, 2.5, -10.88);
    textPlate(1.4, 1.0, (c, w, h) => {
      c.fillStyle = '#f5f0e1'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#8b5a2b'; c.lineWidth = 14; c.strokeRect(8, 8, w - 16, h - 16);
      c.fillStyle = '#1f2937'; c.font = `900 ${Math.round(h * 0.24)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('훈민정음', w / 2, h * 0.3);
      c.font = `700 ${Math.round(h * 0.13)}px ${FONT}`;
      c.fillText('세종대왕 · 1446', w / 2, h * 0.55);
      c.fillStyle = '#b91c1c'; c.font = `800 ${Math.round(h * 0.16)}px ${FONT}`; c.fillText('한글', w / 2, h * 0.78);
    }, -6.7, 1.15, -10.88);
    // 책장 (왼쪽 벽)
    const bookTex = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#5b3a22'; c.fillRect(0, 0, w, h);
      const cols = ['#ef4444', '#f59e0b', '#10b981', '#3b82f6', '#8b5cf6', '#ec4899', '#14b8a6', '#f97316', '#eab308', '#64748b'];
      for (let row = 0; row < 4; row++) {
        const y0 = row * 128 + 18;
        let x = 10;
        while (x < w - 24) {
          const bw = 14 + ((x * 7 + row * 3) % 16), bh = 84 + ((x + row * 11) % 26);
          c.fillStyle = cols[(x + row * 5) % cols.length]; c.fillRect(x, y0 + (104 - bh), bw, bh);
          c.fillStyle = 'rgba(255,255,255,0.35)'; c.fillRect(x + 3, y0 + (104 - bh) + 12, bw - 6, 5);
          x += bw + 3;
        }
        c.fillStyle = '#3b2414'; c.fillRect(0, row * 128 + 122, w, 10);
      }
    });
    box(0.55, 2.6, 2.9, new THREE.MeshStandardMaterial({ map: bookTex, roughness: 0.8 }), -14.35, 1.3, -6.0);
    addObstacle(-14.75, -14.0, -7.5, -4.5);
    // 유물 진열장 1 (금관)
    {
      const gx = -7.2, gz = -6.95;
      box(1.3, 0.85, 1.0, std('#3f3f46', { rough: 0.6 }), gx, 0.43, gz);
      box(1.24, 0.72, 0.94, glassMat, gx, 1.22, gz, { cast: false });
      box(1.3, 0.06, 1.0, std('#3f3f46', { rough: 0.5 }), gx, 1.6, gz);
      const gold = std('#fbbf24', { rough: 0.3, metal: 0.8, emissive: '#f59e0b', emissiveIntensity: 0.25 });
      const crown = new THREE.Mesh(new THREE.TorusGeometry(0.19, 0.045, 10, 20), gold); crown.rotation.x = Math.PI / 2; crown.position.set(gx, 1.02, gz); root.add(crown);
      for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2; cyl(0.012, 0.035, 0.26, gold, gx + Math.cos(a) * 0.19, 1.16, gz + Math.sin(a) * 0.19); }
      addObstacle(gx - 0.72, gx + 0.72, gz - 0.56, gz + 0.56);
    }
    // 유물 진열장 2 (청자·토기)
    {
      const gx = -13.2, gz = -5.6;
      box(1.3, 0.85, 1.0, std('#3f3f46', { rough: 0.6 }), gx, 0.43, gz);
      box(1.24, 0.72, 0.94, glassMat, gx, 1.22, gz, { cast: false });
      box(1.3, 0.06, 1.0, std('#3f3f46', { rough: 0.5 }), gx, 1.6, gz);
      cyl(0.14, 0.2, 0.34, std('#5eb6a8', { rough: 0.25, metal: 0.15, emissive: '#0f766e', emissiveIntensity: 0.12 }), gx - 0.25, 1.05, gz);
      cyl(0.16, 0.12, 0.28, std('#b45309', { rough: 0.75 }), gx + 0.26, 1.02, gz);
      addObstacle(gx - 0.72, gx + 0.72, gz - 0.56, gz + 0.56);
    }
    // 전통 공부상 2개
    function studyTable(x, z) {
      const woodMat = new THREE.MeshStandardMaterial({ map: tex.load('./assets/wood.jpg'), roughness: 0.55 });
      box(1.4, 0.1, 0.9, woodMat, x, 0.62, z);
      box(1.2, 0.56, 0.08, woodMat, x, 0.28, z - 0.36);
      box(1.2, 0.56, 0.08, woodMat, x, 0.28, z + 0.36);
      box(0.5, 0.04, 0.36, std('#f8fafc', { rough: 0.8 }), x - 0.25, 0.7, z, { rotY: 0.15 });
      box(0.22, 0.05, 0.3, std('#b45309', { rough: 0.7 }), x + 0.35, 0.7, z + 0.08, { rotY: -0.2 });
      addObstacle(x - 0.8, x + 0.8, z - 0.55, z + 0.55);
    }
    studyTable(-9.7, -6.2);
    studyTable(-11.9, -4.8);
    // 붉은 등롱 2개
    for (const [lx, lz] of [[-7.4, -9.2], [-12.8, -8.6]]) {
      cyl(0.02, 0.02, 0.8, std('#334155', { rough: 0.5 }), lx, 3.3, lz);
      cyl(0.18, 0.18, 0.36, std('#dc2626', { rough: 0.6, emissive: '#ef4444', emissiveIntensity: 0.45 }), lx, 2.8, lz);
    }
    // 존 간판
    textPlate(3.4, 0.62, (c, w, h) => {
      c.fillStyle = '#2f62c9'; roundRect(c, 0, 0, w, h, 20); c.fill();
      c.fillStyle = '#fff'; c.font = `900 ${Math.round(h * 0.48)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('📜 한국사·교양 존', w / 2, h / 2 + 2);
    }, -9.0, 4.1, -3.3);
    makeZoneKiosk(zone, -8.8, -5.05);
  }

  // ============================================================
  // 7) 🔬 실험과학·큐로봇 존 (오른쪽 뒤)
  // ============================================================
  {
    const zone = zoneById('science');
    // 실험실 타일 바닥
    const tileTex = canvasTex(512, 512, (c, w, h) => {
      c.fillStyle = '#e8f1f5'; c.fillRect(0, 0, w, h);
      c.strokeStyle = '#c3d7e0'; c.lineWidth = 4;
      for (let i = 0; i <= 8; i++) { const p = (i / 8) * w; c.beginPath(); c.moveTo(p, 0); c.lineTo(p, h); c.stroke(); c.beginPath(); c.moveTo(0, p); c.lineTo(w, p); c.stroke(); }
    }, { repeat: [1, 1] });
    const sf = new THREE.Mesh(new THREE.PlaneGeometry(8.4, 6.2), new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.5 }));
    sf.rotation.x = -Math.PI / 2; sf.position.set(10.2, 0.022, -6.3); sf.receiveShadow = true; root.add(sf);
    // 파티션 남쪽 면: 큰 사이언스 스크린 + 주기율표 포스터
    textPlate(3.4, 1.9, (c, w, h) => {
      const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#0f172a'); g.addColorStop(0.6, '#0f766e'); g.addColorStop(1, '#155e75');
      c.fillStyle = g; roundRect(c, 0, 0, w, h, 26); c.fill();
      c.strokeStyle = '#5eead4'; c.lineWidth = 6; roundRect(c, 8, 8, w - 16, h - 16, 20); c.stroke();
      c.fillStyle = '#67e8f9'; c.font = `900 ${Math.round(h * 0.2)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('🔬 SCIENCE & ROBOT LAB', w / 2, h * 0.26);
      // 회로 라인 장식
      c.strokeStyle = 'rgba(94,234,212,0.7)'; c.lineWidth = 4;
      for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(w * 0.12, h * (0.46 + i * 0.1)); c.lineTo(w * 0.3, h * (0.46 + i * 0.1)); c.lineTo(w * 0.36, h * (0.4 + i * 0.1)); c.lineTo(w * 0.88, h * (0.4 + i * 0.1)); c.stroke(); c.beginPath(); c.arc(w * 0.88, h * (0.4 + i * 0.1), 6, 0, Math.PI * 2); c.fillStyle = '#fde047'; c.fill(); }
      c.fillStyle = '#e0f2fe'; c.font = `800 ${Math.round(h * 0.12)}px ${FONT}`;
      c.fillText('실험 · 관찰 · 코딩 · 큐로봇', w / 2, h * 0.86);
    }, 10.3, 2.7, -3.27, { rotY: Math.PI });
    textPlate(2.0, 1.5, (c, w, h) => {
      c.fillStyle = '#ffffff'; c.fillRect(0, 0, w, h);
      c.fillStyle = '#0f9a86'; c.fillRect(0, 0, w, h * 0.16);
      c.fillStyle = '#fff'; c.font = `900 ${Math.round(h * 0.11)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('원소 주기율표', w / 2, h * 0.08);
      const syms = ['H', 'He', 'Li', 'Be', 'B', 'C', 'N', 'O', 'F', 'Ne', 'Na', 'Mg', 'Al', 'Si', 'P', 'S', 'Cl', 'Ar', 'K', 'Ca', 'Fe', 'Cu', 'Zn', 'Ag'];
      const cols = 8; const cw = (w * 0.9) / cols, ch = (h * 0.62) / 3;
      syms.forEach((s, i) => {
        const x = w * 0.05 + (i % cols) * cw, y = h * 0.21 + Math.floor(i / cols) * ch;
        const hue = (i * 37) % 360;
        c.fillStyle = `hsl(${hue},65%,82%)`; c.fillRect(x + 2, y + 2, cw - 4, ch - 4);
        c.fillStyle = '#0f172a'; c.font = `900 ${Math.round(ch * 0.46)}px ${FONT}`; c.fillText(s, x + cw / 2, y + ch / 2);
      });
    }, 7.1, 2.55, -3.27, { rotY: Math.PI });
    // 벽 사진 머럴 (생성 이미지)
    mural(1.9, 1.25, './assets/zone-science.jpg', 12.9, 2.6, -3.28, { rotY: Math.PI });
    // 뒤쪽 벽 실험실 머럴
    mural(4.4, 2.4, './assets/zone-science.jpg', 10.0, 2.55, -10.86);

    // 실험대 2개 (흰 몸체 + 짙은 상판 + 유리 기구)
    function labBench(x, z) {
      box(2.8, 0.86, 0.95, std('#f8fafc', { rough: 0.5 }), x, 0.43, z);
      box(2.9, 0.1, 1.05, std('#1e3a5f', { rough: 0.4 }), x, 0.9, z);
      // 서랍 손잡이
      box(2.2, 0.05, 0.03, std('#94a3b8', { rough: 0.4 }), x, 0.56, z + 0.49);
      // 유리 기구 (삼각플라스크·비커·시험관)
      const glass = glassMat;
      const liquids = ['#22d3ee', '#a78bfa', '#f472b6', '#facc15', '#34d399'];
      for (let i = 0; i < 4; i++) {
        const fx = x - 0.95 + i * 0.55;
        // 플라스크(원뿔대) + 액체
        cyl(0.075, 0.14, 0.26, glass, fx, 1.09, z - 0.05, { seg: 14 });
        cyl(0.02, 0.02, 0.16, glass, fx, 1.29, z - 0.05, { seg: 10 });
        cyl(0.07, 0.12, 0.12, std(liquids[i % liquids.length], { rough: 0.25, transparent: true, opacity: 0.8, emissive: liquids[i % liquids.length], emissiveIntensity: 0.25 }), fx, 1.02, z - 0.05, { seg: 14 });
      }
      // 현미경
      const mx = x + 1.05;
      box(0.28, 0.08, 0.3, std('#1f2937', { rough: 0.4 }), mx, 0.99, z + 0.1);
      box(0.08, 0.42, 0.08, std('#1f2937', { rough: 0.4 }), mx, 1.22, z - 0.02);
      cyl(0.06, 0.08, 0.26, std('#334155', { rough: 0.3, metal: 0.4 }), mx, 1.38, z + 0.08, { rotX: 0.6 });
      cyl(0.05, 0.05, 0.1, std('#22d3ee', { rough: 0.2, emissive: '#22d3ee', emissiveIntensity: 0.5 }), mx, 1.22, z + 0.2);
      addObstacle(x - 1.5, x + 1.5, z - 0.6, z + 0.6);
    }
    labBench(7.8, -7.1);
    labBench(11.8, -7.1);
    // 시약 선반 (오른쪽 벽)
    box(0.5, 2.2, 2.4, std('#e2e8f0', { rough: 0.7 }), 14.3, 1.1, -7.9);
    for (let i = 0; i < 3; i++) {
      box(0.52, 0.06, 2.3, std('#0f9a86', { rough: 0.5 }), 14.3, 0.55 + i * 0.62, -7.9);
      for (let j = 0; j < 4; j++) cyl(0.09, 0.09, 0.28, std(['#22d3ee', '#a78bfa', '#f472b6', '#facc15'][(i + j) % 4], { rough: 0.3, transparent: true, opacity: 0.75 }), 14.2, 0.72 + i * 0.62, -8.6 + j * 0.45);
    }
    addObstacle(13.95, 14.75, -9.2, -6.6);

    // 큐로봇 (움직이는 로버)
    const robot = new THREE.Group();
    robot.position.set(9.0, 0, -6.05);
    root.add(robot);
    const body = box(0.52, 0.28, 0.42, std('#0f9a86', { rough: 0.4, metal: 0.2 }), 0, 0.3, 0, { parent: robot });
    box(0.56, 0.06, 0.46, std('#e2e8f0', { rough: 0.4 }), 0, 0.46, 0, { parent: robot });
    box(0.28, 0.2, 0.24, std('#f8fafc', { rough: 0.4 }), 0, 0.58, 0.02, { parent: robot });
    const eyeMat = new THREE.MeshBasicMaterial({ color: '#22d3ee', toneMapped: false });
    const eyeL = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), eyeMat); eyeL.position.set(-0.07, 0.6, 0.145); robot.add(eyeL);
    const eyeR = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), eyeMat); eyeR.position.set(0.07, 0.6, 0.145); robot.add(eyeR);
    cyl(0.012, 0.012, 0.22, std('#334155', { rough: 0.5 }), 0.1, 0.78, -0.04, { parent: robot });
    const antBall = new THREE.Mesh(new THREE.SphereGeometry(0.04, 10, 8), new THREE.MeshBasicMaterial({ color: '#f97316', toneMapped: false })); antBall.position.set(0.1, 0.9, -0.04); robot.add(antBall);
    for (const [wx, wz] of [[-0.22, 0.16], [0.22, 0.16], [-0.22, -0.16], [0.22, -0.16]]) {
      const w = cyl(0.1, 0.1, 0.07, std('#1f2937', { rough: 0.7 }), wx, 0.1, wz, { rotZ: Math.PI / 2, parent: robot });
      w.castShadow = true;
    }
    // 3D 프린터 (뒤쪽 코너)
    box(1.0, 0.75, 1.0, std('#f1f5f9', { rough: 0.6 }), 13.0, 0.38, -9.9);
    box(0.9, 0.9, 0.9, glassMat, 13.0, 1.2, -9.9, { cast: false });
    box(0.7, 0.08, 0.7, std('#0f9a86', { rough: 0.4 }), 13.0, 0.82, -9.9);
    box(0.2, 0.24, 0.2, std('#f97316', { rough: 0.6 }), 13.0, 1.02, -9.9);
    // 태양계 모빌 (천장에 매달려 회전)
    const solar = new THREE.Group(); solar.position.set(10.2, 4.9, -6.3); root.add(solar);
    cyl(0.03, 0.03, 1.9, std('#94a3b8', { rough: 0.5 }), 0, 0.95, 0, { parent: solar });
    const sunBall = new THREE.Mesh(new THREE.SphereGeometry(0.36, 20, 16), new THREE.MeshBasicMaterial({ color: '#fde047', toneMapped: false })); solar.add(sunBall);
    const planetCols = ['#94a3b8', '#f59e0b', '#3b82f6', '#ef4444', '#d97706', '#a78bfa'];
    const planets = planetCols.map((col, i) => {
      const orbit = new THREE.Group(); solar.add(orbit);
      const p = new THREE.Mesh(new THREE.SphereGeometry(0.09 + (i === 4 ? 0.05 : 0), 14, 12), std(col, { rough: 0.7, emissive: col, emissiveIntensity: 0.25 }));
      p.position.set(0.7 + i * 0.24, (i % 2 ? 1 : -1) * (0.14 + i * 0.05), 0); orbit.add(p);
      return { orbit, speed: 0.35 + i * 0.1 };
    });
    updaters.push((dt) => { planets.forEach((p) => { p.orbit.rotation.y += dt * p.speed; }); });

    // 존 간판
    textPlate(3.4, 0.62, (c, w, h) => {
      c.fillStyle = '#0f9a86'; roundRect(c, 0, 0, w, h, 20); c.fill();
      c.fillStyle = '#fff'; c.font = `900 ${Math.round(h * 0.48)}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle';
      c.fillText('🔬 실험과학·큐로봇 존', w / 2, h / 2 + 2);
    }, 9.2, 4.1, -3.3);
    makeZoneKiosk(zone, 8.8, -5.05);

    // 로버 움직임 (앞뒤로 부드럽게 왕복)
    let robotT = 0;
    updaters.push((dt, t) => {
      robotT += dt;
      const k = (Math.sin(robotT * 0.5) + 1) / 2; // 0..1
      const rx = 7.2 + k * 4.4;
      robot.position.x = rx;
      robot.rotation.y = Math.cos(robotT * 0.5) >= 0 ? Math.PI / 2 : -Math.PI / 2;
      robot.position.y = Math.abs(Math.sin(robotT * 6)) * 0.012;
      eyeMat.color.set(robotT % 4 < 2 ? '#22d3ee' : '#a5f3fc');
    });
  }

  // ============================================================
  // 8) 존 상태 · EXIT 상태 · 로고 교체 API
  // ============================================================
  const zoneState = {};
  function setZoneState(id, { done = false, have = 0, goal = null } = {}) {
    const D = zoneDir[id]; if (!D) return;
    const z = D.zone; const g = goal ?? z.stamps;
    zoneState[id] = { done, have, goal: g };
    // 라벨 교체
    const text = done ? `✅ ${z.ko}\n완성!` : `${z.ko}\n스탬프 ${have}/${g}`;
    const sp = labelSprite(text, { bg: done ? 'rgba(22,101,52,.92)' : 'rgba(17,24,39,.88)', color: '#ffffff', size: 38, border: done ? '#4ade80' : z.color, scale: 1.02 });
    sp.position.copy(D.label.position);
    root.remove(D.label); D.label.material.map?.dispose(); D.label.material.dispose();
    root.add(sp); D.label = sp;
    D.ring.material.color.set(done ? '#22c55e' : z.color);
    D.ring.userData.done = done;
  }

  let exitIsOpen = false;
  function setExitOpen(open) {
    exitIsOpen = !!open;
    drawExitSign(exitIsOpen);
    exitDoorMat.color.set(exitIsOpen ? '#16a34a' : '#9aa7b8');
    exitDoorMat.emissive.set(exitIsOpen ? '#16a34a' : '#000000');
    exitDoorMat.emissiveIntensity = exitIsOpen ? 0.45 : 0;
    exitRing.material.color.set(exitIsOpen ? '#22c55e' : '#94a3b8');
    exitMatMesh.material.opacity = exitIsOpen ? 0.55 : 0.25;
  }

  function setBranding(dataUrl) {
    if (!dataUrl) { drawLogoPlaceholder(); return; }
    const img = new Image();
    img.onload = () => drawLogoImage(img);
    img.src = dataUrl;
  }

  // ============================================================
  // 9) 업데이트 루프 (링 펄스 · 로봇 · 태양계)
  // ============================================================
  function update(dt, t) {
    Object.values(zoneDir).forEach((D, i) => {
      const base = D.ring.userData.done ? 0.55 : 0.42;
      D.ring.material.opacity = base + Math.sin(t * 2.4 + i) * 0.18;
      const s = 1 + Math.sin(t * 2.4 + i) * 0.035;
      D.ring.scale.set(s, s, 1);
    });
    exitRing.material.opacity = (exitIsOpen ? 0.65 : 0.4) + Math.sin(t * 2.8) * 0.14;
    updaters.forEach((fn) => { try { fn(dt, t); } catch (_) {} });
  }

  // ============================================================
  // 10) 충돌 · 바닥 클릭 · 픽
  // ============================================================
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  function collide(nx, nz, ox, oz) {
    nx = clamp(nx, CENTER_BOUNDS.minX, CENTER_BOUNDS.maxX);
    nz = clamp(nz, CENTER_BOUNDS.minZ, CENTER_BOUNDS.maxZ);
    const hit = (x, z) => obstacles.some((o) => x > o.minX - AVATAR_R && x < o.maxX + AVATAR_R && z > o.minZ - AVATAR_R && z < o.maxZ + AVATAR_R);
    if (!hit(nx, nz)) return { x: nx, z: nz };
    if (!hit(nx, oz)) return { x: nx, z: oz };
    if (!hit(ox, nz)) return { x: ox, z: nz };
    return { x: ox, z: oz };
  }
  // 클릭 지점이 장애물 안이면 바깥으로 밀어내 자유 좌표로
  function freePoint(x, z) {
    x = clamp(x, CENTER_BOUNDS.minX, CENTER_BOUNDS.maxX);
    z = clamp(z, CENTER_BOUNDS.minZ, CENTER_BOUNDS.maxZ);
    for (let iter = 0; iter < 6; iter++) {
      let moved = false;
      for (const o of obstacles) {
        if (x > o.minX - AVATAR_R && x < o.maxX + AVATAR_R && z > o.minZ - AVATAR_R && z < o.maxZ + AVATAR_R) {
          const dl = x - (o.minX - AVATAR_R), dr = (o.maxX + AVATAR_R) - x, du = z - (o.minZ - AVATAR_R), dd = (o.maxZ + AVATAR_R) - z;
          const m = Math.min(dl, dr, du, dd);
          if (m === dl) x = o.minX - AVATAR_R; else if (m === dr) x = o.maxX + AVATAR_R; else if (m === du) z = o.minZ - AVATAR_R; else z = o.maxZ + AVATAR_R;
          x = clamp(x, CENTER_BOUNDS.minX, CENTER_BOUNDS.maxX); z = clamp(z, CENTER_BOUNDS.minZ, CENTER_BOUNDS.maxZ);
          moved = true;
        }
      }
      if (!moved) break;
    }
    return { x, z };
  }

  const raycaster = new THREE.Raycaster();
  const floorPlane = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0);
  const ndc = new THREE.Vector2();
  const hitPt = new THREE.Vector3();
  function pick(clientX, clientY, camera) {
    const dom = engine ? engine.renderer.domElement : null;
    if (!dom) return null;
    const rect = dom.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    ndc.set(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hits = raycaster.intersectObjects(pickables, false);
    if (hits.length) return { ...hits[0].object.userData.pick };
    if (raycaster.ray.intersectPlane(floorPlane, hitPt)) {
      const p = freePoint(hitPt.x, hitPt.z);
      return { kind: 'floor', x: p.x, z: p.z, rawX: hitPt.x, rawZ: hitPt.z };
    }
    return null;
  }

  // 초기 상태
  ZONES.forEach((z) => setZoneState(z.id, { done: false, have: 0, goal: z.stamps }));
  setExitOpen(false);

  return {
    root, bounds: CENTER_BOUNDS, stations: STATIONS, obstacles, zoneDir, benches,
    update, setZoneState, setExitOpen, setBranding, collide, freePoint, pick,
    get exitOpen() { return exitIsOpen; },
    get zoneState() { return zoneState; },
  };
}
