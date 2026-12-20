// 의왕시청소년수련관 3D 체험관 — 자체 제작 문제은행 (60문항 = 4개 체험 존 × 15문항)
// · 초등 4~6학년 ~ 중등 3학년 눈높이 (level: 'e' 초등 / 'm' 중등)
// · 모든 문항 4지선다 · 단일 정답(answer: 0~3) · 쉬운 해설(explain)
// · 출판사 교과서·문제집 지문 복사 없이 자체 작성
import { ZONES, ZONE_IDS, zoneById } from './center.js?v=20261220-polish1';

export const QUESTIONS = [
  // ============================== ☕ 바리스타·진로 존 (15) ==============================
  { id: 'b-01', zone: 'barista', level: 'e', q: '에스프레소 머신에서 높은 압력의 뜨거운 물이 커피 가루를 지나가며 진한 커피를 만드는 음료는?', options: ['아메리카노', '에스프레소', '핫초코', '밀크티'], answer: 1, explain: '에스프레소는 고압의 뜨거운 물로 커피 가루를 짧게 추출한 진한 커피예요.' },
  { id: 'b-02', zone: 'barista', level: 'e', q: '에스프레소 위에 데운 우유와 부드러운 우유 거품을 올린 커피는?', options: ['아메리카노', '콜드브루', '카푸치노', '에스프레소'], answer: 2, explain: '카푸치노는 에스프레소에 우유와 풍성한 우유 거품을 올린 음료예요.' },
  { id: 'b-03', zone: 'barista', level: 'e', q: '바리스타가 음료를 만들기 전에 가장 먼저 챙겨야 할 위생 습관은?', options: ['손을 깨끗이 씻고 앞치마를 맨다', '손님에게 먼저 계산을 받는다', '원두를 볶아서 손님에게 보여 준다', '영수증을 모아서 버린다'], answer: 0, explain: '음식을 다루는 일은 손 씻기와 앞치마·위생 장비를 챙기는 것에서 시작해요.' },
  { id: 'b-04', zone: 'barista', level: 'e', q: '카페에서 손님을 응대할 때 알맞은 말은?', options: ['빨리 주문하세요!', '여기 서 있지 마세요.', '아무 말 없이 쳐다본다.', '주문하시겠어요? 하고 웃으며 묻는다.'], answer: 3, explain: '손님에게는 밝은 표정과 공손한 말로 먼저 다가가야 해요.' },
  { id: 'b-05', zone: 'barista', level: 'e', q: '카페 라테의 특징으로 알맞은 것은?', options: ['커피가 전혀 들어가지 않는다', '우유가 전혀 들어가지 않는다', '에스프레소에 데운 우유를 넣은 음료이다', '얼음만 가득 담은 음료이다'], answer: 2, explain: '라테는 에스프레소에 데운 우유를 넉넉히 넣어 부드러운 맛이 나요.' },
  { id: 'b-06', zone: 'barista', level: 'e', q: '아메리카노 3,000원짜리 2잔과 쿠키 2,000원짜리 1개를 샀어요. 모두 얼마일까요?', options: ['5,000원', '6,000원', '7,000원', '8,000원'], answer: 3, explain: '3,000 × 2 = 6,000원, 여기에 2,000원을 더하면 8,000원이에요.' },
  { id: 'b-07', zone: 'barista', level: 'e', q: '카페에서 재료의 유통기한을 꼭 확인해야 하는 까닭은?', options: ['음료를 더 비싸게 팔려고', '신선하고 안전한 음료를 손님에게 주려고', '손님이 적게 오기를 바라서', '설거지를 줄이려고'], answer: 1, explain: '유통기한이 지난 재료를 쓰면 손님이 아플 수 있어요. 신선함과 안전이 가장 중요해요.' },
  { id: 'b-08', zone: 'barista', level: 'm', q: '바리스타라는 직업을 준비하는 태도로 가장 알맞은 것은?', options: ['위생·안전 교육을 받고 레시피를 꾸준히 연습한다', '손님과 말다툼하는 연습을 한다', '레시피는 외우지 않고 눈대중으로만 만든다', '재료를 만질 때 손을 씻지 않는다'], answer: 0, explain: '바리스타는 위생·안전을 지키면서 음료 만드는 기술을 꾸준히 연습해야 해요.' },
  { id: 'b-09', zone: 'barista', level: 'm', q: '커피 원두를 맛있게 보관하는 방법으로 알맞은 것은?', options: ['물에 담가 둔다', '뜨거운 난로 옆에 둔다', '직사광선을 피해 서늘하고 밀폐된 곳에 둔다', '창문을 열어 두고 바람에 말린다'], answer: 2, explain: '원두는 빛·열·습기를 피해 서늘하고 밀폐된 곳에 보관해야 향이 오래가요.' },
  { id: 'b-10', zone: 'barista', level: 'm', q: '우유를 데울 때 조심해야 하는 이유로 알맞은 것은?', options: ['우유를 소금에 절여야 해서', '지나치게 뜨거우면 손님이 화상을 입을 수 있어서', '우유는 항상 얼려야 해서', '우유 거품은 절대 만들면 안 돼서'], answer: 1, explain: '우유는 적정 온도로 데워야 맛도 좋고 손님이 화상을 입지 않아요.' },
  { id: 'b-11', zone: 'barista', level: 'm', q: '원가 1,000원인 음료를 2,500원에 팔면, 한 잔을 팔 때 남는 이익은 얼마일까요?', options: ['500원', '1,000원', '1,500원', '2,500원'], answer: 2, explain: '판매 가격에서 원가를 빼면 2,500 - 1,000 = 1,500원의 이익이 남아요.' },
  { id: 'b-12', zone: 'barista', level: 'm', q: '카푸치노 위에 올라가는 부드러운 우유 거품을 영어로 무엇이라고 할까요?', options: ['milk foam', 'coffee bean', 'hot water', 'paper cup'], answer: 0, explain: '우유 거품은 영어로 milk foam이라고 해요. bean은 원두, cup은 컵이에요.' },
  { id: 'b-13', zone: 'barista', level: 'e', q: '커피 원두는 커피나무의 어느 부분에서 얻을까요?', options: ['꽃잎', '뿌리', '잎사귀', '씨앗'], answer: 3, explain: '커피 원두는 커피나무 열매 안에 들어 있는 씨앗을 가공한 것이에요.' },
  { id: 'b-14', zone: 'barista', level: 'm', q: '손님 주문 메모에 “아메리카노 HOT 1잔, 카페라테 ICE 2잔”이라고 적혀 있어요. 모두 몇 잔을 만들어야 할까요?', options: ['3잔', '2잔', '1잔', '5잔'], answer: 0, explain: '1잔 + 2잔 = 3잔이에요. 주문 메모는 정확하게 읽는 것이 중요해요.' },
  { id: 'b-15', zone: 'barista', level: 'e', q: '바리스타가 하는 일로 가장 알맞은 것은?', options: ['버스를 운전한다', '커피와 음료를 만들고 손님을 응대한다', '건물을 설계한다', '약을 조제한다'], answer: 1, explain: '바리스타는 카페에서 커피와 음료를 만들고 손님을 친절하게 응대하는 일을 해요.' },

  // ============================== 🏀 농구·풋살 체육관 존 (15) ==============================
  { id: 'g-01', zone: 'gym', level: 'e', q: '농구에서 자유투를 성공시키면 몇 점을 얻을까요?', options: ['2점', '1점', '3점', '4점'], answer: 1, explain: '자유투는 1점, 일반 골은 2점, 3점 라인 밖에서 넣으면 3점이에요.' },
  { id: 'g-02', zone: 'gym', level: 'e', q: '농구에서 3점 라인 밖에서 공을 넣으면 몇 점을 얻을까요?', options: ['1점', '2점', '4점', '3점'], answer: 3, explain: '3점 라인 밖에서 성공한 골은 3점이에요.' },
  { id: 'g-03', zone: 'gym', level: 'e', q: '풋살은 한 팀에 골키퍼를 포함해 몇 명이 뛰나요?', options: ['7명', '11명', '5명', '3명'], answer: 2, explain: '풋살은 골키퍼를 포함해 한 팀 5명이 작은 경기장에서 뛰는 축구예요.' },
  { id: 'g-04', zone: 'gym', level: 'e', q: '풋살에서 골키퍼를 제외한 선수는 공을 손으로 만질 수 있을까요?', options: ['손을 쓸 수 없다', '언제나 손을 쓸 수 있다', '두 손을 자유롭게 쓴다', '손으로 패스해도 된다'], answer: 0, explain: '풋살에서 골키퍼가 아닌 선수는 손이 아니라 발로만 공을 다뤄요.' },
  { id: 'g-05', zone: 'gym', level: 'e', q: '운동을 하기 전에 준비운동(스트레칭)을 하는 이유는?', options: ['시간을 보내려고', '점수를 더 받으려고', '심판이 시켜서', '관절과 근육을 풀어 부상을 예방하려고'], answer: 3, explain: '준비운동으로 몸을 풀면 근육과 관절이 부드러워져 다치는 일을 줄일 수 있어요.' },
  { id: 'g-06', zone: 'gym', level: 'e', q: '농구에서 공을 손으로 튕기며 이동하는 것을 무엇이라고 할까요?', options: ['드리블', '패스', '슛', '리바운드'], answer: 0, explain: '드리블은 공을 바닥에 튕기며 이동하는 기술이에요.' },
  { id: 'g-07', zone: 'gym', level: 'm', q: '농구 골대(림)의 표준 높이는 약 몇 m일까요?', options: ['1.5m', '2.0m', '3.05m', '4.5m'], answer: 2, explain: '농구 골대의 높이는 약 3.05m로, 초등·중등 경기에서도 같은 높이를 써요.' },
  { id: 'g-08', zone: 'gym', level: 'e', q: '풋살에서 공을 상대 골대 안에 넣는 것을 무엇이라고 할까요?', options: ['골(득점)', '파울', '오프사이드', '코너킥'], answer: 0, explain: '공을 골대 안에 넣으면 골, 즉 득점이에요.' },
  { id: 'g-09', zone: 'gym', level: 'm', q: '경기 중 심판이 휘슬을 부는 까닭으로 알맞은 것은?', options: ['응원을 하려고', '반칙이나 경기 시작·중단을 알리려고', '노래를 부르려고', '시간을 늦추려고'], answer: 1, explain: '심판의 휘슬은 반칙, 경기 시작·중단 같은 중요한 순간을 알리는 신호예요.' },
  { id: 'g-10', zone: 'gym', level: 'm', q: '운동을 한 뒤 물을 마실 때 알맞은 방법은?', options: ['목이 마르지 않아도 조금씩 나누어 마신다', '한 번에 많이 참았다가 마신다', '전혀 마시지 않는다', '탄산음료만 마신다'], answer: 0, explain: '운동 후에는 물을 조금씩 나누어 마시는 것이 좋아요.' },
  { id: 'g-11', zone: 'gym', level: 'm', q: '농구에서 공격 팀이 공을 잡고 슛을 해야 하는 제한 시간은 몇 초일까요?', options: ['5초', '10초', '60초', '24초'], answer: 3, explain: '농구에서는 공격 팀이 24초 안에 슛을 시도해야 해요.' },
  { id: 'g-12', zone: 'gym', level: 'm', q: '국제 풋살 경기에서 전·후반 각각의 경기 시간은 몇 분일까요?', options: ['20분', '45분', '10분', '30분'], answer: 0, explain: '풋살은 전·후반 각 20분으로 진행되고, 일반 축구의 전·후반 45분보다 짧아요.' },
  { id: 'g-13', zone: 'gym', level: 'e', q: '농구공과 축구공의 공통점으로 알맞은 것은?', options: ['원통 모양이다', '둥근 공 모양이다', '네모난 상자다', '얇은 판이다'], answer: 1, explain: '농구공과 축구공은 모두 굴러가기 좋은 둥근 공 모양이에요.' },
  { id: 'g-14', zone: 'gym', level: 'm', q: '체육관에서 안전하게 운동하려는 행동으로 알맞은 것은?', options: ['신발을 벗고 뛴다', '바닥에 물을 뿌리고 뛴다', '친구를 밀치며 뛴다', '주변을 살피고 운동 규칙을 지킨다'], answer: 3, explain: '체육관에서는 미끄러지지 않는 신발을 신고, 주변을 살피며 규칙을 지켜야 안전해요.' },
  { id: 'g-15', zone: 'gym', level: 'e', q: '농구에서 공을 자기 팀 친구에게 넘겨주는 것을 무엇이라고 할까요?', options: ['슛', '리바운드', '패스', '블록'], answer: 2, explain: '패스는 공을 친구에게 정확하게 넘겨주는 기술이에요.' },

  // ============================== 📜 한국사·교양 존 (15) ==============================
  { id: 'h-01', zone: 'history', level: 'e', q: '고조선의 사회 질서를 지키기 위해 만든 법은 무엇일까요?', options: ['경국대전', '훈민정음', '8조법', '삼국사기'], answer: 2, explain: '고조선에는 “사람을 많이 죽인 자는 사형에 처한다” 같은 8조법이 있었어요.' },
  { id: 'h-02', zone: 'history', level: 'e', q: '우리글 한글을 창제한 조선의 왕은 누구일까요?', options: ['태조', '세종대왕', '정조', '영조'], answer: 1, explain: '세종대왕은 백성이 쉽게 읽고 쓸 수 있도록 한글(훈민정음)을 만들었어요.' },
  { id: 'h-03', zone: 'history', level: 'e', q: '임진왜란 때 거북선을 이끌고 왜군을 물리친 장군은?', options: ['이순신', '강감찬', '을지문덕', '김유신'], answer: 0, explain: '이순신 장군은 거북선과 판옥선을 이끌고 한산도 대첩 등에서 큰 승리를 거뒀어요.' },
  { id: 'h-04', zone: 'history', level: 'e', q: '신라의 수도였던 곳은 어디일까요?', options: ['평양', '개경', '한양', '금성(오늘날 경주)'], answer: 3, explain: '신라의 수도는 금성, 오늘날의 경주였어요.' },
  { id: 'h-05', zone: 'history', level: 'm', q: '백제를 세운 사람은 누구일까요?', options: ['박혁거세', '온조왕', '주몽', '왕건'], answer: 1, explain: '고구려의 주몽 계통인 온조왕이 백제를 세웠어요.' },
  { id: 'h-06', zone: 'history', level: 'm', q: '고려를 세운 사람은 누구일까요?', options: ['이성계', '박혁거세', '왕건', '주몽'], answer: 2, explain: '왕건은 후삼국을 통일하고 고려를 세웠어요.' },
  { id: 'h-07', zone: 'history', level: 'm', q: '조선을 세운 사람은 누구일까요?', options: ['이성계', '왕건', '온조', '단군'], answer: 0, explain: '이성계는 고려를 무너뜨리고 조선을 세웠어요.' },
  { id: 'h-08', zone: 'history', level: 'e', q: '신라 시대에 만든 천문 관측 시설인 첨성대가 있는 곳은?', options: ['서울', '경주', '부여', '개성'], answer: 1, explain: '첨성대는 신라의 수도였던 경주에 남아 있는 우리나라의 오래된 천문 관측 시설이에요.' },
  { id: 'h-09', zone: 'history', level: 'e', q: '세종 때 측우기를 만든 까닭은?', options: ['바람의 세기를 재려고', '별의 위치를 보려고', '땅의 넓이를 재려고', '비의 양을 재려고'], answer: 3, explain: '측우기는 비가 얼마나 내렸는지 재는 기구예요. 앙부일구는 해시계, 자격루는 물시계예요.' },
  { id: 'h-10', zone: 'history', level: 'e', q: '독도에 대한 설명으로 옳은 것은?', options: ['우리나라 동쪽 바다(동해)에 있는 섬이다', '우리나라 서쪽 바다에 있는 섬이다', '중국 대륙 안에 있는 섬이다', '제주도 바로 옆에 있는 섬이다'], answer: 0, explain: '독도는 우리나라 영토로, 동쪽 바다(동해)에 있는 섬이에요.' },
  { id: 'h-11', zone: 'history', level: 'm', q: '조선 시대 사람들의 신분에 대한 설명으로 알맞은 것은?', options: ['모든 사람의 신분이 똑같았다', '과거 시험은 고려에만 있었다', '양반·중인·상민·천민 같은 신분이 있었다', '조선에는 관리가 될 수 있는 사람이 아무도 없었다'], answer: 2, explain: '조선에는 양반·중인·상민·천민의 신분이 있었고, 과거 시험으로 관직에 나아가기도 했어요.' },
  { id: 'h-12', zone: 'history', level: 'm', q: '삼국을 통일한 나라는 어디일까요?', options: ['고구려', '백제', '신라', '가야'], answer: 2, explain: '신라는 백제와 고구려를 차례로 물리치고 삼국을 통일했어요.' },
  { id: 'h-13', zone: 'history', level: 'm', q: '고려 시대에 만든 대표적인 문화유산으로 알맞은 것은?', options: ['석굴암', '팔만대장경', '첨성대', '미륵사지 석탑'], answer: 1, explain: '팔만대장경은 고려 시대에 불교의 가르침을 새겨 만든 목판이에요. 석굴암·첨성대는 신라, 미륵사지 석탑은 백제의 문화유산이에요.' },
  { id: 'h-14', zone: 'history', level: 'e', q: '윗사람에게 공손하게 인사하는 방법으로 알맞은 것은?', options: ['한 손만 가볍게 흔든다', '큰 소리로 이름을 부른다', '등을 돌리고 서 있는다', '공손히 허리를 숙여 인사한다'], answer: 3, explain: '윗사람을 만나면 밝은 표정으로 공손히 허리를 숙여 인사해요.' },
  { id: 'h-15', zone: 'history', level: 'e', q: '우리나라 전통 명절인 설날에 먹는 음식은?', options: ['송편', '떡국', '팥죽', '삼계탕'], answer: 1, explain: '설날에는 떡국을 먹으며 한 살 더 먹는 것을 축하해요. 송편은 추석 음식이에요.' },

  // ============================== 🔬 실험과학·큐로봇 존 (15) ==============================
  { id: 's-01', zone: 'science', level: 'e', q: '물이 얼면 어떤 상태가 될까요?', options: ['기체', '액체', '고체', '플라스마'], answer: 2, explain: '물이 얼면 단단한 고체인 얼음이 돼요. 이처럼 상태가 바뀌는 것을 상태 변화라고 해요.' },
  { id: 's-02', zone: 'science', level: 'e', q: '식물이 빛을 이용해 스스로 양분을 만드는 과정은?', options: ['광합성', '소화', '호흡', '증발'], answer: 0, explain: '식물은 빛 에너지를 이용해 이산화 탄소와 물로 양분(포도당)을 만드는 광합성을 해요.' },
  { id: 's-03', zone: 'science', level: 'e', q: '로봇이 앞의 장애물을 알아채고 멈추려면 어떤 센서가 필요할까요?', options: ['온도 센서', '초음파(거리) 센서', '스피커', '배터리'], answer: 1, explain: '초음파 센서는 소리가 돌아오는 시간으로 앞 물체와의 거리를 재서 장애물을 감지해요.' },
  { id: 's-04', zone: 'science', level: 'e', q: '코딩에서 같은 명령을 여러 번 되풀이할 때 쓰는 것은?', options: ['조건문', '순서표', '변수', '반복문'], answer: 3, explain: '반복문은 정해진 횟수나 조건이 될 때까지 같은 명령을 되풀이하게 해요.' },
  { id: 's-05', zone: 'science', level: 'e', q: '지구가 물체를 지구 중심 쪽으로 끌어당기는 힘은?', options: ['자기력', '전기력', '중력', '마찰력'], answer: 2, explain: '중력은 지구가 물체를 지구 중심 방향으로 끌어당기는 힘이에요.' },
  { id: 's-06', zone: 'science', level: 'e', q: '빛이 거울에 부딪혀 진행 방향을 바꾸는 현상은?', options: ['반사', '굴절', '흡수', '용해'], answer: 0, explain: '거울에 부딪힌 빛이 튕겨 나가는 현상을 반사라고 해요.' },
  { id: 's-07', zone: 'science', level: 'e', q: '로봇이 움직이도록 순서대로 적어 둔 명령의 묶음을 무엇이라고 할까요?', options: ['연필', '프로그램', '스피커', '바퀴'], answer: 1, explain: '로봇에게 일을 시키기 위해 순서대로 적어 둔 명령의 묶음을 프로그램이라고 해요.' },
  { id: 's-08', zone: 'science', level: 'e', q: '자석의 같은 극끼리 가까이 가져가면 어떻게 될까요?', options: ['서로 붙는다', '녹아 버린다', '서로 밀어낸다', '사라진다'], answer: 2, explain: '자석은 같은 극(N과 N, S와 S)끼리 밀어내고, 다른 극끼리 끌어당겨요.' },
  { id: 's-09', zone: 'science', level: 'e', q: '플라스틱을 올바르게 분리배출하는 방법은?', options: ['음식물 쓰레기통에 버린다', '아무 곳에나 버린다', '종이 상자에 섞어 버린다', '내용물을 비우고 헹군 뒤 분리배출한다'], answer: 3, explain: '플라스틱은 내용물을 비우고 물로 헹궈 재활용품으로 분리배출해야 해요.' },
  { id: 's-10', zone: 'science', level: 'm', q: 'pH가 7보다 작은 용액의 성질은?', options: ['산성', '염기성', '중성', '투명'], answer: 0, explain: 'pH 7은 중성이고, 7보다 작으면 산성, 7보다 크면 염기성이에요.' },
  { id: 's-11', zone: 'science', level: 'm', q: '태양에서 가까운 순서대로 행성을 놓았을 때, 세 번째에 오는 행성은?', options: ['금성', '지구', '화성', '수성'], answer: 1, explain: '태양에서 가까운 순서는 수성 → 금성 → 지구 → 화성 … 이에요.' },
  { id: 's-12', zone: 'science', level: 'm', q: '전지와 전선, 전구로 전구를 켜려면 어떻게 연결해야 할까요?', options: ['전선을 중간에서 끊어 놓는다', '전지를 상자 속에 숨긴다', '전지·전선·전구를 끊김 없이 연결한다', '전구를 물에 담근다'], answer: 2, explain: '전류가 흐를 수 있도록 전지·전선·전구를 끊김 없는 하나의 회로로 연결해야 전구가 켜져요.' },
  { id: 's-13', zone: 'science', level: 'm', q: '“만약 비가 오면 우산을 쓴다”에서 ‘비가 오면’에 해당하는 것은?', options: ['반복', '조건', '변수', '출력'], answer: 1, explain: '조건문에서 ‘만약 ~이면’ 부분은 어떤 일이 일어날 때 실행할지를 정하는 조건이에요.' },
  { id: 's-14', zone: 'science', level: 'm', q: '로봇 청소기가 벽에 부딪히기 직전 방향을 바꾸는 까닭은?', options: ['센서로 장애물을 감지했기 때문', '배가 고파서', '시간이 너무 많아서', '음악이 나와서'], answer: 0, explain: '로봇 청소기는 거리·충돌 센서로 벽이나 장애물을 감지하면 프로그램에 따라 방향을 바꿔요.' },
  { id: 's-15', zone: 'science', level: 'm', q: '물을 끓일 때 물이 수증기로 바뀌는 현상은?', options: ['응고', '융해', '승화', '기화(증발·끓음)'], answer: 3, explain: '액체인 물이 기체인 수증기로 바뀌는 현상을 기화라고 해요. 물이 끓을 때 활발하게 일어나요.' },
];

export function bankCount() { return QUESTIONS.length; }

export function questionsByZone(zoneId) {
  return QUESTIONS.filter((q) => q.zone === zoneId);
}

// ---------- 자동 감사 (단일 정답 · 형식 · 오타) ----------
export function validateQuestion(q) {
  const problems = [];
  if (!q || typeof q !== 'object') return ['빈 문제'];
  if (!ZONE_IDS.includes(q.zone)) problems.push('알 수 없는 존');
  if (!['e', 'm'].includes(q.level)) problems.push('난이도(level) 오류');
  if (!q.q || !String(q.q).trim()) problems.push('문제 없음');
  if (!Array.isArray(q.options) || q.options.length !== 4) problems.push('보기 4개 아님');
  else {
    const opts = q.options.map((o) => String(o).trim());
    if (opts.some((o) => !o)) problems.push('빈 보기 있음');
    if (new Set(opts).size !== 4) problems.push('보기 중복');
  }
  if (!(Number.isInteger(q.answer) && q.answer >= 0 && q.answer <= 3)) problems.push('정답 번호 오류');
  if (!q.explain || !String(q.explain).trim()) problems.push('해설 없음');
  // 오타·표기 점검
  const allText = [q.q, ...(q.options || []), q.explain].map((s) => String(s || ''));
  allText.forEach((s) => {
    if (/\s{2,}/.test(s)) problems.push('공백 2칸 이상');
    if (/[??]{2,}|!!{2,}/.test(s)) problems.push('문장부호 반복');
    if (/[.]{2,}/.test(s)) problems.push('마침표 반복');
  });
  return problems;
}

export function auditBank(custom = []) {
  const all = QUESTIONS.concat(custom || []);
  const problems = [];
  const ids = new Set();
  const texts = new Set();
  all.forEach((q) => {
    if (ids.has(q.id)) problems.push(`${q.id}: ID 중복`);
    ids.add(q.id);
    const key = String(q.q || '').replace(/\s+/g, '').toLowerCase();
    if (texts.has(key)) problems.push(`${q.id}: 문제 문장 중복`);
    texts.add(key);
    validateQuestion(q).forEach((p) => problems.push(`${q.id || q.q}: ${p}`));
  });
  return { ok: problems.length === 0, total: all.length, problems };
}

function mulberry32(a) {
  return function () {
    let t = (a += 0x6d2b79f5);
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function shuffleWith(arr, rnd) {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// 보기 순서를 섞어 정답 번호가 한쪽에 몰리지 않게 한다 (같은 seed면 재현 가능)
export function shuffleQuestionOptions(q, rnd) {
  const order = shuffleWith([0, 1, 2, 3], rnd);
  const options = order.map((i) => q.options[i]);
  const answer = order.indexOf(q.answer);
  return { ...q, options, answer };
}

/**
 * 한 판 3D 체험용 문제 세트 만들기
 * · 존별로 서로 다른 문제 6개(스탬프 목표보다 넉넉히) · 한 판 전체 중복 0건
 * · 보기 순서도 섞어 정답 위치 편중을 없앤다
 */
export function buildRoundPlan(zones = ZONES, { seed = null, perZone = 6 } = {}) {
  const rnd = seed != null ? mulberry32(Number(seed) || 1) : Math.random;
  const used = new Set();
  const plan = {};
  zones.forEach((z) => {
    const id = typeof z === 'string' ? z : z.id;
    const count = Math.max(perZone, (zoneById(id) || {}).stamps || 0);
    const pool = shuffleWith(QUESTIONS.filter((q) => q.zone === id && !used.has(q.id)), rnd);
    const chosen = pool.slice(0, count).map((q) => {
      used.add(q.id);
      return shuffleQuestionOptions(q, rnd);
    });
    plan[id] = chosen;
  });
  return plan;
}

/** 📝 문제 풀이만 모드 세트: 전체(15문항 = 존별 4/4/4/3) 또는 특정 존(10문항) */
export function buildQuizOnlySet(zoneId = 'all', { seed = null } = {}) {
  const rnd = seed != null ? mulberry32(Number(seed) || 1) : Math.random;
  const out = [];
  const used = new Set();
  if (zoneId && zoneId !== 'all' && ZONE_IDS.includes(zoneId)) {
    const pool = shuffleWith(QUESTIONS.filter((q) => q.zone === zoneId), rnd).slice(0, 10);
    pool.forEach((q) => { used.add(q.id); out.push(shuffleQuestionOptions(q, rnd)); });
    return shuffleWith(out, rnd);
  }
  const counts = { barista: 4, gym: 4, history: 4, science: 3 };
  ZONE_IDS.forEach((zid) => {
    const pool = shuffleWith(QUESTIONS.filter((q) => q.zone === zid && !used.has(q.id)), rnd).slice(0, counts[zid] || 4);
    pool.forEach((q) => { used.add(q.id); out.push(shuffleQuestionOptions(q, rnd)); });
  });
  return shuffleWith(out, rnd);
}
