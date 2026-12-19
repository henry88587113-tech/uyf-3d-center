// 의왕시청소년수련관 3D 체험관 — 체험 존(프로그램) 기본 데이터
// 대상: 초등 4~6학년 ~ 중등 3학년 (방과후아카데미 정원 60명 기준)
// 실제 운영 프로그램과 매칭한 4개 체험 존 · 스탬프 10개(3 + 2 + 2 + 3) → EXIT 탈출

export const ZONES = [
  {
    id: 'barista', ko: '바리스타·진로 존', short: '바리스타', emoji: '☕',
    color: '#c26a1b', light: '#fff4e2', stamps: 3, key: 'zone.barista', descKey: 'zone.baristaDesc',
    program: '바리스타·진로', photo: './assets/zone-barista.jpg',
  },
  {
    id: 'gym', ko: '농구·풋살 체육관 존', short: '체육관', emoji: '🏀',
    color: '#e2622a', light: '#ffeee6', stamps: 2, key: 'zone.gym', descKey: 'zone.gymDesc',
    program: '농구·풋살 체육관', photo: './assets/zone-gym.jpg',
  },
  {
    id: 'history', ko: '한국사·교양 존', short: '한국사', emoji: '📜',
    color: '#2f62c9', light: '#eaf1ff', stamps: 2, key: 'zone.history', descKey: 'zone.historyDesc',
    program: '한국사·교양', photo: './assets/zone-history.jpg',
  },
  {
    id: 'science', ko: '실험과학·큐로봇 존', short: '큐로봇', emoji: '🔬',
    color: '#0f9a86', light: '#e4faf6', stamps: 3, key: 'zone.science', descKey: 'zone.scienceDesc',
    program: '실험과학·큐로봇', photo: './assets/zone-science.jpg',
  },
];

export const ZONE_IDS = ZONES.map((z) => z.id);
export const STAMP_TOTAL = ZONES.reduce((a, z) => a + z.stamps, 0); // 10

export function zoneById(id) {
  return ZONES.find((z) => z.id === id) || null;
}

export function zoneByKo(text) {
  const t = String(text || '').trim().toLowerCase();
  return ZONES.find((z) => z.id === t || z.ko.toLowerCase() === t || z.short.toLowerCase() === t) || null;
}

// 체험 대상 학년 (관리자·샘플 데이터 공통 표기)
export const TARGET_GRADES = ['초4', '초5', '초6', '중1', '중2', '중3'];

// 3D 로비 стан션(도착 지점) 좌표 — center3d.js · move-commands.js 공용
export const STATIONS = {
  lobby: { x: 0, z: 6.4 },
  barista: { x: -8.2, z: 2.7 },
  gym: { x: 8.8, z: 2.8 },
  history: { x: -8.8, z: -4.0 },
  science: { x: 8.8, z: -4.0 },
  exit: { x: 0, z: -8.6 },
};

export const CENTER_INFO = {
  name: '의왕시청소년수련관',
  appName: '의왕시청소년수련관 3D 체험관',
  address: '경기 의왕시 문화공원로 33',
  phone: '031-477-1881',
  target: '초등 4~6학년 ~ 중등 3학년',
};
