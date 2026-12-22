"use strict";
// Every combination of the game: 120 pairs, 192 awakenings and 40 secret recipes.
// Names are written by hand in Korean and English. Other languages join the names of the parts.
// What a combination does is told in two translated parts, "trigger: effect".
const WEAPONS = 16,
  CHARMS = 12;

// [weapon that sets it off, weapon whose magic answers, Korean, English]
const pairTable = [
  [1, 0, "적풍", "Red Wind"],
  [0, 2, "눈바람", "Snow Gust"],
  [3, 0, "여우바람", "Fox Breeze"],
  [0, 4, "천학륜", "Crane Dance"],
  [0, 5, "풍뢰", "Storm Wind"],
  [6, 0, "달바람", "Moon Breeze"],
  [0, 7, "단풍놀이", "Maple Breeze"],
  [8, 0, "묵풍", "Ink Wind"],
  [9, 0, "풍경 소리", "Wind Chime"],
  [10, 0, "바람부적", "Gale Ward"],
  [0, 11, "나비바람", "Butterfly Wind"],
  [12, 0, "바람그림자", "Wind Shade"],
  [13, 0, "태풍의 눈", "Eye of the Storm"],
  [0, 14, "빛부채", "Fan of Light"],
  [15, 0, "등불바람", "Lantern Breeze"],

  [1, 2, "얼불검", "Frostfire Edge"],
  [3, 1, "여우검무", "Fox Blade"],
  [4, 1, "불사조", "Phoenix"],
  [1, 5, "뇌화참", "Thunder Slash"],
  [6, 1, "월화검", "Moonfire Blade"],
  [1, 7, "화룡개화", "Dragon Bloom"],
  [1, 8, "묵검", "Ink Blade"],
  [9, 1, "검명", "Singing Sword"],
  [10, 1, "참요부", "Slaying Seal"],
  [1, 11, "나비베기", "Butterfly Cut"],
  [12, 1, "쌍검무", "Twin Blades"],
  [13, 1, "선풍검", "Cyclone Blade"],
  [1, 14, "검광", "Sword Gleam"],
  [15, 1, "불씨검", "Ember Blade"],

  [3, 2, "눈여우", "Snow Fox"],
  [4, 2, "설학", "Snow Crane"],
  [5, 2, "얼음벼락", "Ice Bolt"],
  [2, 6, "빙월", "Ice Moon"],
  [2, 7, "눈보라", "Blizzard"],
  [8, 2, "서리먹", "Frozen Ink"],
  [9, 2, "눈꽃종", "Snow Bell"],
  [2, 10, "얼음부적", "Ice Seal"],
  [11, 2, "겨울나비", "Winter Moth"],
  [12, 2, "서리그림자", "Frost Shade"],
  [13, 2, "눈회오리", "Snow Spiral"],
  [14, 2, "얼음거울", "Ice Mirror"],
  [15, 2, "눈밭의 등불", "Winter Lantern"],

  [4, 3, "여우학", "Fox Crane"],
  [3, 5, "뇌광호", "Thunder Fox"],
  [6, 3, "구미월", "Fox Moon"],
  [3, 7, "여우불", "Foxfire"],
  [8, 3, "먹여우", "Ink Fox"],
  [9, 3, "여우방울", "Fox Bell"],
  [3, 10, "둔갑부", "Trickster Seal"],
  [3, 11, "호접몽", "Butterfly Dream"],
  [12, 3, "여우그림자", "Fox Shade"],
  [13, 3, "여우돌개", "Fox Twister"],
  [14, 3, "요경", "Bewitched Mirror"],
  [15, 3, "도깨비불", "Will-o'-Wisp"],

  [4, 5, "뇌학", "Thunder Crane"],
  [4, 6, "월학", "Moon Crane"],
  [4, 7, "단풍학", "Maple Crane"],
  [8, 4, "묵학", "Ink Crane"],
  [9, 4, "학춤", "Crane Chorus"],
  [4, 10, "전령부", "Courier Seal"],
  [11, 4, "학과 나비", "Crane and Moth"],
  [12, 4, "그림자학", "Shadow Crane"],
  [13, 4, "학의 승천", "Crane Ascent"],
  [4, 14, "은빛학", "Silver Crane"],
  [15, 4, "소원등", "Wish Lantern"],

  [6, 5, "뇌월", "Thunder Moon"],
  [5, 7, "낙뢰화", "Lightning Fire"],
  [8, 5, "먹구름", "Storm Ink"],
  [9, 5, "천둥방울", "Thunder Bell"],
  [10, 5, "뇌부", "Thunder Seal"],
  [5, 11, "번개나비", "Volt Moth"],
  [12, 5, "뇌영", "Thunder Shade"],
  [13, 5, "벼락돌풍", "Thunder Gyre"],
  [14, 5, "번개거울", "Volt Mirror"],
  [15, 5, "번갯불등", "Storm Lantern"],

  [7, 6, "달맞이꽃", "Evening Primrose"],
  [8, 6, "먹달", "Ink Moon"],
  [9, 6, "달방울", "Moon Bell"],
  [10, 6, "월부", "Moon Seal"],
  [6, 11, "달나방", "Luna Moth"],
  [12, 6, "월영", "Moon Shade"],
  [13, 6, "달무리", "Moon Halo"],
  [6, 14, "경화수월", "Moon in the Mirror"],
  [15, 6, "달등", "Moon Lantern"],

  [8, 7, "불먹", "Burning Ink"],
  [9, 7, "단풍방울", "Maple Bell"],
  [10, 7, "화부", "Fire Seal"],
  [7, 11, "불나방", "Fire Moth"],
  [12, 7, "잿빛그림자", "Ash Shade"],
  [13, 7, "불회오리", "Fire Whirl"],
  [14, 7, "화경", "Burning Mirror"],
  [15, 7, "모닥불", "Campfire"],

  [9, 8, "먹울림", "Ink Echo"],
  [8, 10, "주문 글씨", "Spellwriting"],
  [8, 11, "묵접", "Ink Butterfly"],
  [12, 8, "먹그림자", "Ink Shade"],
  [13, 8, "먹소용돌이", "Ink Whirlpool"],
  [8, 14, "먹빛거울", "Obsidian Mirror"],
  [15, 8, "글방 등불", "Scholar's Lamp"],

  [9, 10, "초혼", "Soul Call"],
  [9, 11, "나비춤", "Moth Dance"],
  [12, 9, "그림자방울", "Shadow Bell"],
  [13, 9, "산울림", "Mountain Echo"],
  [14, 9, "공명", "Resonance"],
  [15, 9, "산사의 밤", "Temple Night"],

  [11, 10, "독부", "Venom Seal"],
  [12, 10, "암부", "Dark Seal"],
  [13, 10, "부적바람", "Seal Storm"],
  [14, 10, "조요경", "Revealing Mirror"],
  [15, 10, "수호등", "Guardian Lantern"],

  [12, 11, "그림자나비", "Shadow Moth"],
  [13, 11, "나비구름", "Moth Cloud"],
  [11, 14, "유리나비", "Glass Moth"],
  [15, 11, "유등", "Drifting Lantern"],

  [13, 12, "그림자폭풍", "Shadow Storm"],
  [14, 12, "거울 속의 나", "The Other Me"],
  [15, 12, "등잔 밑", "Under the Lantern"],

  [14, 13, "신기루", "Mirage"],
  [13, 15, "불티바람", "Spark Whirl"],
  [15, 14, "등대", "Lighthouse"],
];

// One row a weapon, one name a charm:
// ruby, gale, volley, lotus, jade, sunlight, ice crystal, thunder drum, spirit tablet, turtle shell, hourglass, lucky pouch
const wakeNames = {
  ko: [
    "폭염선|쌍풍선|천엽선|연화선|인풍선|일륜선|빙설선|뇌풍선|초혼선|현무선|세월선|태산선",
    "폭룡검|연격검|난화검|홍련검|흡인검|태양검|빙화검|뇌화검|진혼검|현무검|찰나검|거룡검",
    "폭설우산|겹눈우산|잔설우산|설련우산|회설우산|여우볕우산|빙하우산|눈벼락우산|설녀우산|설갑우산|겨울잠우산|만년설우산",
    "폭염구슬|쌍구슬|조각구슬|꽃구슬|홀림구슬|해구슬|얼음구슬|번개구슬|혼구슬|수호구슬|꿈구슬|여의주",
    "불꽃학|쌍학|조각학|연꽃학|길잡이학|금학|빙학|우레학|영혼학|호위학|천년학|대붕",
    "폭뢰|쌍뢰|산뢰|연화뢰|자력뢰|백일뢰|빙뢰|만뢰|혼뢰|뇌갑|정뢰|천둥왕",
    "폭월|쾌월|조각달|연꽃달|밀물달|해달|서리달|천둥달|저승달|방패달|멈춘 달|만월",
    "화산단풍|겹단풍|흩단풍|꽃단풍|낙엽몰이|노을단풍|서리단풍|번개단풍|넋단풍|담장단풍|늦단풍|온산단풍",
    "화약먹|겹획|갈필|연꽃 그림|소용돌이획|금빛먹|빙묵|뇌문|초상화|성벽도|세한도|큰붓",
    "폭음방울|메아리방울|방울비|꽃방울|부름방울|새벽종|고드름방울|우레방울|영매방울|파수방울|자장가방울|범종",
    "폭염부|연발부|분신부|연꽃부|인력부|태양부|빙결부|벽력부|강신부|호신부|정지부|천지부",
    "폭죽나비|쌍나비|나비 떼|꽃나비|꿀나비|햇살나비|눈꽃나비|전기나비|넋나비|호위나비|꿈나비|나비여왕",
    "폭영|이중영|분영|연꽃그림자|흡영|낮그림자|빙영|전광영|망령영|호영|잔영|거영",
    "화룡돌개|쌍용오름|새끼용|꽃돌개|용의 목구멍|해돌개|얼음돌개|번개돌개|넋돌개|방패돌개|느린돌개|용왕",
    "폭광경|이중경|파경|연화경|흡광경|태양경|빙경|뇌전경|업경|호심경|시간의 거울|천경",
    "폭죽등|겹등|씨앗등|연꽃등|길손등|해등|얼음등|번개등|저승등|파수등|밤샘등|왕호박등",
  ],
  en: [
    "Blast Fan|Twin Gale Fan|Thousand-Leaf Fan|Lotus Fan|Beckoning Fan|Sunwheel Fan|Icefall Fan|Thunder Fan|Soul Fan|Tortoise Fan|Fan of Ages|Mountain Fan",
    "Dragonburst Sword|Echo Sword|Scattering Sword|Red Lotus Sword|Drawing Sword|Solar Sword|Iceflame Sword|Levin Sword|Requiem Sword|Tortoise Sword|Moment Sword|Great Dragon Sword",
    "Avalanche Parasol|Double Snow Parasol|Splinter Parasol|Snow Lotus Parasol|Drifting Parasol|Sunshower Parasol|Glacier Parasol|Thundersnow Parasol|Snow Maiden Parasol|Snowguard Parasol|Hibernation Parasol|Everfrost Parasol",
    "Burst Orb|Twin Orb|Shatter Orb|Blossom Orb|Charming Orb|Sun Orb|Frozen Orb|Volt Orb|Soul Orb|Guardian Orb|Dream Orb|Dragon Pearl",
    "Firework Crane|Paired Cranes|Scrap Crane|Lotus Crane|Guiding Crane|Golden Crane|Ice Crane|Storm Crane|Spirit Crane|Escort Crane|Thousand-Year Crane|Great Roc",
    "Blast Bolt|Twin Bolt|Forked Bolt|Lotus Bolt|Magnet Bolt|Noonday Bolt|Frozen Bolt|Endless Bolt|Ghost Bolt|Thunder Shell|Still Bolt|Thunder King",
    "Bursting Moon|Swift Moon|Broken Moon|Lotus Moon|Tidal Moon|Sun and Moon|Frost Moon|Storm Moon|Afterlife Moon|Shield Moon|Halted Moon|Great Moon",
    "Volcano Maple|Double Maple|Scattered Maple|Blossom Maple|Leaf Gathering|Sunset Maple|Frosted Maple|Lightning Maple|Soul Maple|Maple Wall|Late Maple|Mountain Maple",
    "Powder Ink|Double Stroke|Split Brush|Lotus Painting|Swirling Stroke|Gold Ink|Ice Ink|Thunder Script|Soul Portrait|Fortress Painting|Winter Scroll|Grand Brush",
    "Booming Bell|Echo Bell|Bell Shower|Blossom Bell|Calling Bell|Dawn Bell|Icicle Bell|Rolling Bell|Medium's Bell|Sentinel Bell|Lullaby Bell|Great Temple Bell",
    "Inferno Seal|Double Seal|Splitting Seal|Lotus Seal|Drawing Seal|Solar Seal|Freezing Seal|Thunderclap Seal|Spirit Seal|Protection Seal|Stasis Seal|Heaven-Earth Seal",
    "Firecracker Moth|Twin Moths|Moth Swarm|Flower Moth|Honey Moth|Sunlit Moth|Snowflake Moth|Spark Moth|Soul Moth|Guard Moth|Dream Moth|Moth Queen",
    "Shadowburst|Double Shade|Split Shade|Lotus Shade|Devouring Shade|Noon Shade|Ice Shade|Flash Shade|Wraith Shade|Guardian Shade|Afterimage|Giant Shade",
    "Fire Dragon Gyre|Twin Dragons|Dragonlings|Petal Gyre|Dragon's Maw|Sun Gyre|Ice Gyre|Storm Gyre|Soul Gyre|Shield Gyre|Slow Gyre|Dragon King",
    "Flare Mirror|Double Mirror|Broken Mirror|Lotus Mirror|Gathering Mirror|Sun Mirror|Ice Glass|Storm Mirror|Mirror of Karma|Heart Guard|Mirror of Time|Sky Mirror",
    "Firework Lantern|Double Lantern|Seed Lantern|Lotus Lantern|Wayfarer's Lantern|Sun Lantern|Ice Lantern|Lightning Lantern|Ghost Lantern|Watch Lantern|Sleepless Lantern|Great Pumpkin",
  ],
};

// Triggers of the secret recipes
const EVERY = 0, // n seconds
  FELLED = 1, // n spirits
  ULTED = 2,
  STRUCK = 3,
  STILL = 4,
  RUNNING = 5; // n seconds without a stop
// Grand effects, in the order of the texts g0 to g19
const [DRAGON, MOONFALL, STOP, FLOCK, STORM, LEGION, INKSEA, DANCE, WHEEL, MAELSTROM, LOTUS, RINGSEAL, WINTER, FIREBIRD, FOXRAIN, VIGIL, GREATBELL, MIASMA, HALO, GOLDRAIN] =
  Array.from({ length: 20 }, (_, i) => i);
// [three weapons], trigger, n, effect, Korean, English
const secretTable = [
  [[1, 7, 5], EVERY, 9, DRAGON, "화룡승천", "Rising Fire Dragon"],
  [[1, 4, 7], EVERY, 9, FIREBIRD, "봉황의 날개", "Wings of the Phoenix"],
  [[0, 4, 5], EVERY, 9, FLOCK, "학의 우레", "Thunder of Cranes"],
  [[0, 8, 13], RUNNING, 4, DRAGON, "묵룡", "Ink Dragon"],
  [[2, 6, 14], EVERY, 10, MOONFALL, "달이 지는 밤", "Moonfall"],
  [[3, 6, 15], FELLED, 90, MOONFALL, "달토끼 놀이", "Moon Rabbit's Game"],
  [[2, 9, 14], EVERY, 14, STOP, "멈춘 밤", "Still Night"],
  [[6, 9, 12], ULTED, 0, STOP, "삼경", "Third Watch"],
  [[0, 4, 10], EVERY, 8, FLOCK, "천 마리의 소원", "A Thousand Wishes"],
  [[4, 9, 15], FELLED, 100, FLOCK, "학의 귀향", "Cranes Homeward"],
  [[0, 5, 13], EVERY, 9, STORM, "하늘의 울음", "Weeping Sky"],
  [[5, 9, 10], STRUCK, 0, STORM, "천벌", "Heaven's Verdict"],
  [[10, 11, 12], FELLED, 65, LEGION, "백귀야행", "Night Parade"],
  [[3, 9, 11], ULTED, 0, LEGION, "여우 신부", "Fox Bride"],
  [[8, 11, 12], EVERY, 11, INKSEA, "묵해", "Sea of Ink"],
  [[2, 8, 14], STILL, 0, INKSEA, "수묵산수", "Ink Landscape"],
  [[1, 6, 12], EVERY, 8, DANCE, "월영검무", "Moonlit Sword Dance"],
  [[0, 3, 12], FELLED, 75, DANCE, "구영난무", "Nine Shades"],
  [[6, 14, 15], EVERY, 12, WHEEL, "만화경", "Kaleidoscope"],
  [[3, 5, 14], STILL, 0, WHEEL, "뇌경", "Mirror of Storms"],
  [[2, 7, 13], EVERY, 12, MAELSTROM, "사계절", "Four Seasons"],
  [[8, 11, 13], RUNNING, 4, MAELSTROM, "심연", "The Abyss"],
  [[2, 4, 6], EVERY, 15, LOTUS, "연못의 꿈", "Dream of the Pond"],
  [[2, 9, 10], STRUCK, 0, LOTUS, "고요한 암자", "Quiet Hermitage"],
  [[7, 9, 10], EVERY, 9, RINGSEAL, "금줄", "Sacred Rope"],
  [[1, 8, 10], FELLED, 90, RINGSEAL, "봉인검", "Sealing Blade"],
  [[0, 2, 13], EVERY, 13, WINTER, "한설", "Bitter Snow"],
  [[2, 5, 12], STRUCK, 0, WINTER, "서릿발", "Frost Omen"],
  [[4, 7, 15], RUNNING, 5, FIREBIRD, "불새의 길", "Firebird Road"],
  [[3, 5, 6], EVERY, 8, FOXRAIN, "여우비", "Fox Rain"],
  [[1, 3, 10], FELLED, 75, FOXRAIN, "구슬치기", "Marble Game"],
  [[7, 10, 15], EVERY, 14, VIGIL, "등불 행렬", "Lantern Procession"],
  [[8, 12, 15], STILL, 0, VIGIL, "야경꾼", "Night Watch"],
  [[1, 5, 9], EVERY, 10, GREATBELL, "종루", "Bell Tower"],
  [[3, 9, 13], STRUCK, 0, GREATBELL, "산사의 종", "Mountain Bell"],
  [[7, 11, 13], EVERY, 11, MIASMA, "독안개", "Miasma"],
  [[2, 11, 15], STILL, 0, MIASMA, "반딧불이 밤", "Firefly Night"],
  [[0, 4, 6], EVERY, 10, HALO, "강강술래", "Ring Dance"],
  [[1, 6, 13], RUNNING, 4, HALO, "월륜", "Moon Wheel"],
  [[1, 10, 14], EVERY, 16, GOLDRAIN, "금빛 새벽", "Golden Dawn"],
];

const pairs = pairTable.map(([from, to, ko, en]) => ({ from, to, a: Math.min(from, to), b: Math.max(from, to), ko, en })),
  secrets = secretTable.map(([of, when, n, act, ko, en]) => ({ of, when, n, act, ko, en })),
  PAIRS = pairs.length,
  FIRST_WAKE = PAIRS,
  WAKES = WEAPONS * CHARMS,
  FIRST_SECRET = PAIRS + WAKES,
  RECIPES = FIRST_SECRET + secrets.length;
const pairAt = Array.from({ length: WEAPONS }, () => Array(WEAPONS).fill(-1));
pairs.forEach((q, i) => (pairAt[q.a][q.b] = pairAt[q.b][q.a] = i));
// A recipe's number in the field guide and in the save: pairs first, then awakenings, then secrets.
const wakeId = (weapon, charm) => FIRST_WAKE + weapon * CHARMS + charm,
  secretId = (i) => FIRST_SECRET + i;
// { kind, parts: skill numbers, ... } of a recipe
function recipe(id) {
  if (id < FIRST_WAKE) return { kind: "pair", parts: [pairs[id].from, pairs[id].to], ...pairs[id] };
  if (id < FIRST_SECRET) {
    const w = Math.floor((id - FIRST_WAKE) / CHARMS),
      c = (id - FIRST_WAKE) % CHARMS;
    return { kind: "wake", weapon: w, charm: c, parts: [w, WEAPONS + c], ko: wakeNames.ko[w].split("|")[c], en: wakeNames.en[w].split("|")[c] };
  }
  const s = secrets[id - FIRST_SECRET];
  return { kind: "secret", parts: s.of, ...s };
}
