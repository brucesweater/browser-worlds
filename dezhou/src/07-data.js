
// ================= landmark stories =================
reg('chahe', 330, 150, 200, 1300, 6);
VIEWS.chahe = [[760, 420, 1200], [320, 0, 150]];
VIEWS.overview = [[-2700, 5700, 5600], [950, 0, -300]];

const INFO = {
  overview: { zh: '德州', en: 'Dezhou, Shandong', zone: 'Northwest Shandong · prefecture-level city',
    stats: [['10,356 km²', 'whole prefecture'], ['≈5.43 M', 'residents, end 2025'], ['11', 'districts, cities & counties'], ['¥421.5 bn', 'GDP 2025']],
    facts: [
      'Known of old as 九达天衢，神京门户: "a thoroughfare reaching nine directions, the gateway to the capital". The Grand Canal made it the last great stop in Shandong on the way to Beijing.',
      'The name Dezhou dates from 583. The Ming set up the Dezhou Garrison in 1376 and walled it in brick in 1397.',
      'In the Tang, when the city was the seat of Pingyuan commandery, the calligrapher Yan Zhenqing governed it and held it against the An Lushan rebels in 755.',
      'Today it is China\'s "Solar City", home of Himin and the China Solar Valley, and of Dezhou braised chicken. On the Beijing–Shanghai high-speed line, both cities are a same-day return trip.',
      'This model runs west to east across the main urban area, Decheng District and the Tianqu New Area: from the Grand Canal on the Hebei border to Dezhou East Station. Press 巡游 to travel it.'],
    src: true },
  canal: { zh: '南运河', en: 'The Grand Canal (South Canal section)', zone: 'West edge · the Shandong–Hebei border',
    stats: [['2014', 'Grand Canal named World Heritage'], ['1,794 km', 'Beijing–Hangzhou'], ['2022', 'water flows end to end again']],
    facts: [
      'The canal made Dezhou. Grain fleets bound for Beijing stopped here, and the traffic brought Islamic, Jiangnan, Shanxi–Shaanxi and Chu cultures together in one port.',
      'Locals describe this reach as 九曲十八弯, "nine bends and eighteen turns". It winds between high earthen dikes, planted with willows.',
      'Here the canal is the provincial border: the far bank is Hebei.',
      'In 2022 water ran the full length of the Beijing–Hangzhou canal for the first time in about a century.',
      'Empress Xiaoxian, first empress of the Qianlong Emperor, died aboard her boat at Dezhou in 1748, during an imperial tour.'] },
  jiuda: { zh: '九达天衢坊', en: 'Jiuda Tianqu Archway', zone: 'Canal quarter · on the old post road',
    stats: [['1457–64', 'first built, Tianshun reign'], ['≈8 m', 'high'], ['≈10 m', 'wide']],
    facts: [
      'Its four characters, "thoroughfare reaching nine directions", became the city\'s motto.',
      'The original stood across the north–south post road between Mishi Street and Qiaokou Street, just south of the Guangning Bridge over the canal, due west of the old walled city.',
      'Four columns, three passages and three tiers of eaves under yellow and green glazed tiles. Yin Lun, a man of the east suburb known for his filial piety, paid for it.',
      'Today\'s archway is a reconstruction that keeps the historic form. The back of its plaque in the model reads 神京门户, "gateway to the capital".'] },
  street: { zh: '运河古街', en: 'Canal Ancient Street', zone: 'Canal quarter',
    stats: [['3A', 'national tourist rating'], ['Ming–Qing', 'building style'], ['24 h', 'open all day']],
    facts: [
      'Blue-grey brick, grey tiles and red lanterns recreate the look of the Ming and Qing canal port.',
      'Shops, food stalls and exhibitions fill the street. Remains of the old canal wharves lie along the bank.',
      'Dezhou braised chicken was born in this world of wharves and markets: by the end of the Yuan dynasty, vendors were selling roast chicken at the docks.'] },
  wharf: { zh: '古运河码头', en: 'Old canal wharf', zone: 'Canal quarter',
    stats: [['Ming–Qing', 'wharf remains'], ['Free', 'entry']],
    facts: ['A stone landing where barges once tied up below the canal dike.', 'The quay, stairs, boats and crest pavilion in the model are illustrative.'] },
  sulu: { zh: '苏禄王墓', en: 'Tomb of the East King of Sulu', zone: 'Beiying village, north of the city',
    stats: [['1417', 'the king died in Dezhou'], ['16 m', 'mound diameter'], ['4 m', 'mound height'], ['1988', 'national protected site']],
    facts: [
      'In 1417 the three kings of Sulu, in today\'s southern Philippines, came to the Ming court with a mission of about 340 people.',
      'On the way home the East King, Paduka Pahala, died of illness in Dezhou. The Yongle Emperor had him buried with royal rites and wrote the epitaph himself.',
      'His queen and two younger sons stayed to tend the grave and lie just east of him. Their descendants still live in Beiying village, with the surnames An and Wen.',
      'A pair of hexagonal columns and six pairs of stone figures line the spirit way: tigers, lions, horses, rams, grooms, and a civil and a military official. Then come the stele pavilion, the Hall of Imperial Favour and the mound on its stone terrace, 37.7 × 30 m.',
      'It is one of only two tombs of foreign monarchs in China.'] },
  station: { zh: '德州站', en: 'Dezhou Railway Station', zone: 'Yingbin Road · where two main lines meet',
    stats: [['2', 'lines: Beijing–Shanghai, Shijiazhuang–Dezhou'], ['1692', 'braised chicken first made']],
    facts: [
      'The station sits at the junction of the Beijing–Shanghai Railway and the Shijiazhuang–Dezhou Railway.',
      'For generations, passengers leaned out of carriage windows here to buy Dezhou braised chicken (德州扒鸡) from platform sellers. The red kiosks on the platforms stand in for them.',
      'The dish was created in 1692: boiled hard over a high flame, then simmered low until the meat slips from the bone. The Kangxi Emperor is said to have called it 神州一奇, a wonder of China. Its technique is on the national list of intangible cultural heritage.',
      'A dark-green CR200J train calls here in the model.'] },
  oldcity: { zh: '德州卫城', en: 'Ming garrison city (site)', zone: 'Decheng · the old core',
    stats: [['1397', 'brick walls built'], ['5.1 km', 'wall circuit'], ['12 m', 'wall height'], ['2.5 km²', 'inside the walls']],
    facts: [
      'The Dezhou Garrison was founded in 1376 and walled in brick in 1397. In 1411 the prefecture moved inside, and city and garrison shared one wall.',
      'The plan was shaped like a boot. The walls were 9 m thick, with a moat 15 m wide and 6 m deep.',
      'The walls are gone. The brown line on the ground traces their course only roughly; the low, dense blocks inside are today\'s neighbourhoods.'] },
  century: { zh: '世纪广场', en: 'Century Plaza', zone: 'No. 1028 Dongfanghong West Road',
    stats: [['24,000 m²', 'area'], ['21 m', 'sculpture 世纪风']],
    facts: [
      'Its centrepiece, 世纪风 (Wind of the Century), is 21 m tall and stands for the new Dezhou of the 21st century.',
      'With Xinhu lake, the Central Square and the Culture Centre, it makes up the Xinhu scenic area. The sculpture\'s form here is a stand-in.'] },
  xinhu: { zh: '新湖风景区', en: 'Xinhu Lake Scenic Area', zone: 'City centre · Decheng',
    stats: [['1,200 mu', '≈80 ha scenic area'], ['600 mu', '≈40 ha of water']],
    facts: [
      'The lake, Central Square, Century Plaza and the Culture Centre form one public park in the middle of the city, long treated as its symbol.',
      'People come to walk the shore and feed the pigeons.',
      'The island pavilions and zig-zag bridge in the model are illustrative.'] },
  square: { zh: '中心广场', en: 'Central Square', zone: 'Wenhua Road · Xinhu scenic area',
    stats: [['400 × 120 m', 'N–S by E–W'], ['48,000 m²', 'area'], ['1999', 'completed']],
    facts: ['Finished in 1999, it won Shandong\'s gold award for urban design.', 'Fountains, lawns and rows of trees fill its length in the model.'] },
  sunshine: { zh: '阳光新天地', en: 'Sunshine New World', zone: 'Hubin South Road',
    stats: [['93.2 m', 'tower height'], ['25', 'storeys each'], ['76,000 m²', 'floor area']],
    facts: ['Twin 25-storey towers over a 46,000 m² shopping podium.', 'Entertainment, leisure and education and training share the complex.'] },
  dongzi: { zh: '董子读书台', en: 'Dong Zhongshu\'s Reading Terrace', zone: 'Dongzi Garden · Shawang River',
    stats: [['743 mu', '≈50 ha garden'], ['13 years', 'Dong studied here'], ['2007', 'rebuilding began']],
    facts: [
      'Dong Zhongshu, the Western Han scholar whose advice made Confucianism the state doctrine, studied in Dezhou for 13 years as a young man.',
      'A reading terrace in his memory was first built in the Sui dynasty and destroyed in fighting in the Republican era.',
      'Rebuilding began in September 2007. The terrace, set beside the water, anchors a Confucian-themed garden laid out along the Shawang River; the whole scheme cost ¥500 million.',
      'In the model the hall and the paired gate towers (阙) take a Han-dynasty profile to match the style of the culture street outside.'] },
  dongzijie: { zh: '董子文化街', en: 'Dongzi Culture Street', zone: 'Beside Dongzi Garden',
    stats: [['Han', 'building style'], ['Free', 'entry']],
    facts: ['A shopping street built in Han-dynasty style next to the garden.', 'Red lanterns light it at night in the model.'] },
  xingkai: { zh: '星凯国际广场', en: 'Xingkai International Plaza', zone: 'Decheng',
    stats: [['≈190 m', 'listed height'], ['1.7 M m²', 'planned floor area']],
    facts: ['Listed among Dezhou\'s ten landmark buildings: a super-tall complex for furniture retail, shopping, offices, a hotel and housing.', 'Its position and massing here are schematic.'] },
  chahe: { zh: '岔河', en: 'Chahe River', zone: 'West edge of the Tianqu New Area',
    stats: [['418 km²', 'Tianqu New Area, planned'], ['2022', 'New Area inaugurated']],
    facts: [
      'One of the city\'s three main waterways with the Grand Canal and the Jianhe. Planners keep the canal ecological and give the Chahe and Jianhe landscaped urban banks.',
      'East of the Chahe the city has grown fastest in recent years. The Tianqu New Area, a provincial-level new area set up in 2021, begins at its east bank.'] },
  museum: { zh: '德州市博物馆', en: 'Dezhou Museum', zone: 'No. 566 Dongfanghong East Road',
    stats: [['21,000 m²', 'floor area'], ['72 mu', '≈4.8 ha site'], ['20,000+', 'objects'], ['Grade 1', 'national rank']],
    facts: [
      'A square building for the old idea of 天圆地方, round heaven over square earth; the model adds the round element as a skylight drum.',
      'A freehand character 德, the first syllable of the city\'s name and the word for virtue, is its signature ornament, meant to show Dezhou\'s tolerant and generous spirit.',
      'It cost nearly ¥200 million.'] },
  theater: { zh: '德州大剧院', en: 'Dezhou Grand Theatre', zone: 'Southeast corner of the Culture & Sports Centre',
    stats: [['38,100 m²', 'floor area'], ['1,500', 'opera-house seats'], ['40', 'sails'], ['39.1 m', 'tallest sail']],
    facts: [
      'The design brief: "flowing notes, an opening curtain, blossoming spray".',
      'An elliptical hall wraps the stage tower, and curved walls spin off it like musical notes.',
      'Forty perforated vertical panels of different heights, the tallest 39.1 m, rise like sails in the wind or a curtain drawn back. They glow at night in the model.',
      'Five storeys above ground and three below, main body 23.7 m high, with a 600-seat multi-purpose hall besides the opera house. It cost nearly ¥600 million.'] },
  sports: { zh: '德州市体育中心', en: 'Dezhou Sports Centre', zone: 'No. 888 Kangbo Avenue',
    stats: [['128,600 m²', 'site'], ['47,586 m²', 'floor area'], ['11,300 m²', 'gymnasium']],
    facts: ['A gymnasium and a national fitness centre for everyday exercise.', 'The outdoor track in the model is illustrative.'] },
  changhe: { zh: '长河公园', en: 'Changhe Park', zone: 'Tianqu New Area · core',
    stats: [['1,800 mu', '≈120 ha'], ['600 mu', '≈40 ha of water']],
    facts: [
      'Part of the city\'s east–west ecological axis; in the model its lake links the Chahe to the Jianhe.',
      'At Spring Festival its trees and paths are hung with lanterns, "like a river of stars". Switch to 夜 (night) to see them.'] },
  wheel: { zh: '摩天轮', en: 'Outlets Ferris Wheel', zone: 'Outlet shopping village',
    stats: [['120 m', 'height'], ['60', 'cabins'], ['400', 'riders at once'], ['¥60 M', 'cost']],
    facts: ['120 m to the top; counting its base, taller than the Tianjin Eye.', 'It turns in the model, and its rim changes colour after dark.'] },
  outlets: { zh: '奥特莱斯', en: 'Outlet village', zone: 'Shopping', stats: [], facts: ['A low street of outlet shops at the foot of the Ferris wheel. Buildings here are illustrative.'] },
  jianhe: { zh: '减河湿地公园', en: 'Jianhe Wetland Park', zone: 'Tianqu New Area · east',
    stats: [['4.5 km', 'long'], ['350 m', 'wide'], ['2,400 mu', '≈160 ha'], ['2009', 'work began']],
    facts: [
      'The Jianhe is one of Dezhou\'s three main waterways. The park runs from the National Highway 104 bridge south to 500 m short of the 314 road at Yuanqiao.',
      'It mixes pond, combined, subsurface-flow and landscape wetlands that clean the river water as it passes.',
      'Reed beds, boardwalks and a bird-watching tower; egrets circle overhead in the model.'] },
  sunmoon: { zh: '日月坛·微排大厦', en: 'Sun-Moon Mansion', zone: 'China Solar Valley · Himin headquarters',
    stats: [['75,000 m²', 'floor area'], ['≈5,000 m²', 'solar panels'], ['88%', 'energy saving'], ['2010', 'Solar Cities Congress']],
    facts: [
      'Called the world\'s largest solar-powered office building. It was the main venue of the 2010 International Solar Cities Congress.',
      'The fan-shaped roof evokes a sundial (日晷); the name and plan borrow the ancient pictographs for sun (日) and moon (月). White stands for clean energy.',
      'Solar-thermal, photovoltaic and efficiency systems save about 2,640 t of standard coal and 6.6 million kWh of electricity a year.',
      'Inside: exhibition halls, research labs, offices, meeting and training rooms, and a hotel.',
      'In this model the white gnomon fin rises north at 37.4°, Dezhou\'s latitude, as a working sundial\'s would. The real massing is simplified.'] },
  solaravenue: { zh: '中国太阳谷', en: 'China Solar Valley', zone: 'East of the Jianhe · solar boulevard',
    stats: [['AAAA', 'industrial tourism rating'], ['Free', 'entry to the valley']],
    facts: [
      'The world\'s only park that combines solar-thermal manufacturing and research with sightseeing and leisure, by its own description.',
      'Its sights include a large demonstration park of solar-integrated buildings, the Sun-Moon Mansion, and what is billed as the world\'s longest solar-lit boulevard, modelled here with a panel on every lamp.',
      'Himin, founded here, became the world\'s largest maker of solar water heaters. Look at the roofs: the rigs of dark tubes and silver tanks are its everyday product. Press 光热 to light them all up.'] },
  solarmuseum: { zh: '太阳能博物馆', en: 'World Solar Energy Museum', zone: 'China Solar Valley',
    stats: [['Ticketed', 'entry']], facts: ['The valley\'s solar energy museum. The building here, under one sloping photovoltaic roof, is illustrative.'] },
  eaststation: { zh: '德州东站', en: 'Dezhou East Station', zone: 'Beijing–Shanghai High-Speed Railway',
    stats: [['2011', 'opened 30 June'], ['29.7 m', 'building height'], ['19,810 m²', 'station building'], ['5 / 13', 'platforms / tracks']],
    facts: [
      'On the Beijing–Shanghai high-speed railway and the Shijiazhuang–Jinan passenger line, about 15 km east of the old station (the model compresses that distance).',
      '108 km to Cangzhou West toward Beijing, 92 km to Jinan West toward Shanghai.',
      'A lineside station: the building stands beside the elevated tracks. One Fuxing train in the model stops here; the other runs straight through at 300 km/h.'] },
};

// west → east, canal to high-speed rail
const TOUR = ['canal', 'jiuda', 'street', 'sulu', 'station', 'oldcity', 'century', 'xinhu', 'square', 'sunshine', 'dongzi', 'xingkai', 'chahe', 'museum', 'theater', 'sports', 'changhe', 'wheel', 'jianhe', 'sunmoon', 'solaravenue', 'eaststation'];
const MAJOR = new Set(TOUR);
const TOP_TIER = new Set(['canal', 'sulu', 'station', 'xinhu', 'dongzi', 'museum', 'theater', 'changhe', 'wheel', 'jianhe', 'sunmoon', 'eaststation', 'chahe', 'jiuda']);

const SOURCES = [
  ['Wikipedia: Dezhou', 'https://en.wikipedia.org/wiki/Dezhou'],
  ['维基百科：德城区', 'https://zh.wikipedia.org/zh-hans/%E5%BE%B7%E5%9F%8E%E5%8C%BA'],
  ['维基百科：德州东站', 'https://zh.wikipedia.org/zh-hans/%E5%BE%B7%E5%B7%9E%E4%B8%9C%E7%AB%99'],
  ['MAIGOO：德州十大地标建筑', 'https://www.maigoo.com/top/406874.html'],
  ['维基百科：苏禄王墓', 'https://zh.wikipedia.org/wiki/%E8%8B%8F%E7%A6%84%E7%8E%8B%E5%A2%93'],
  ['德州大剧院 (德州市文旅局)', 'http://whhlyj.dezhou.gov.cn/n3493486/c31970808/content.html'],
  ['德州扒鸡制作技艺 (中国非遗网)', 'https://www.ihchina.cn/project_details/14758.html'],
];

// ================= counties panel =================
const COUNTIES = [
  { id: 'ningjin', zh: '宁津县', en: 'Ningjin County', x: 2, y: 0, t: 'Crickets and acrobatics: the Debai Acrobatics & Cricket Valley keeps both folk traditions alive.' },
  { id: 'qingyun', zh: '庆云县', en: 'Qingyun County', x: 3.5, y: -0.1, t: 'Haidao Jinshan Temple, by legend the place where Xuanzang took his vows.' },
  { id: 'decheng', zh: '德城区', en: 'Decheng District', x: 1, y: 1, seat: true, t: 'Seat of the city government, and most of this model: the Grand Canal, the Sulu tomb, Xinhu and both stations.' },
  { id: 'lingcheng', zh: '陵城区', en: 'Lingcheng District', x: 2, y: 1, t: 'Its development zone is one of the Tianqu New Area\'s three clusters.' },
  { id: 'laoling', zh: '乐陵市', en: 'Laoling City', x: 3, y: 1, t: 'Golden-silk jujubes (金丝小枣), with a jujube museum set in a vast orchard; also home of China\'s largest seasoning maker.' },
  { id: 'wucheng', zh: '武城县', en: 'Wucheng County', x: 0.5, y: 2, t: 'Sinüsi (四女寺), an old canal town and water-control hub where flood channels leave the Grand Canal.' },
  { id: 'pingyuan', zh: '平原县', en: 'Pingyuan County', x: 1.5, y: 2, t: 'On the Beijing–Shanghai railway, south of Decheng.' },
  { id: 'linyi', zh: '临邑县', en: 'Linyi County', x: 2.5, y: 2, t: 'Home county of the late-Ming calligrapher Xing Tong (邢侗).' },
  { id: 'xiajin', zh: '夏津县', en: 'Xiajin County', x: 0, y: 3, t: 'Ancient mulberry groves on the old course of the Yellow River, thousands of mu of century-old trees; a globally recognised agricultural heritage system.' },
  { id: 'yucheng', zh: '禹城市', en: 'Yucheng City', x: 1.5, y: 3, t: 'Named for Yu the Great, who tamed the floods.' },
  { id: 'qihe', zh: '齐河县', en: 'Qihe County', x: 2.5, y: 3.2, t: 'On the north bank of the Yellow River facing Jinan, with the Quancheng Oule castle resort and its roller coasters.' },
];

function renderCounties() {
  const el = document.getElementById('counties');
  const S = 34, hex = (cx, cy) => { const p = []; for (let i = 0; i < 6; i++) { const a = Math.PI / 180 * (60 * i); p.push((cx + S * Math.cos(a)).toFixed(1) + ',' + (cy + S * Math.sin(a)).toFixed(1)); } return p.join(' '); };
  const X = c => 46 + c.x * 58, Y = c => 44 + c.y * 60 + (c.x % 1 ? 0 : 0);
  let svg = `<svg viewBox="0 0 300 290" role="img" aria-label="Schematic map of Dezhou's eleven county-level divisions">`;
  svg += `<path d="M8 6 C 18 60, 4 120, 16 180 S 8 250, 22 282" fill="none" stroke="#5bb0a2" stroke-width="2.5" stroke-dasharray="5 4"/>`;
  svg += `<text x="12" y="140" fill="#5bb0a2" font-size="9" font-family="Barlow Condensed, sans-serif" transform="rotate(-90 12 140)" text-anchor="middle" letter-spacing="1.5">GRAND CANAL · HEBEI →</text>`;
  svg += `<path d="M110 286 C 160 276, 210 290, 296 262" fill="none" stroke="#d9b14a" stroke-width="4" stroke-linecap="round"/>`;
  svg += `<text x="250" y="258" fill="#d9b14a" font-size="11" font-family="ZCOOL XiaoWei, serif" text-anchor="middle">黄河</text>`;
  for (const c of COUNTIES) {
    svg += `<g class="hex${c.seat ? ' seat' : ''}" data-c="${c.id}" tabindex="0" role="button" aria-label="${c.en}"><polygon points="${hex(X(c), Y(c))}"/><text x="${X(c)}" y="${Y(c) + 3}">${c.zh.slice(0, 2)}</text><text class="k" x="${X(c)}" y="${Y(c) + 16}">${c.en.split(' ')[0].toUpperCase()}</text></g>`;
  }
  svg += `<circle cx="${46 + 1.5 * 58}" cy="${44 + 1 * 60 - 26}" r="10" fill="#f1a33c"/><text x="${46 + 1.5 * 58}" y="${44 + 60 - 22.5}" font-size="9" fill="#241304" text-anchor="middle" font-family="ZCOOL XiaoWei, serif">天衢</text>`;
  svg += `</svg>`;
  el.innerHTML = `<button id="counties-close" type="button" aria-label="Close counties">✕</button>
    <p class="eyebrow">Prefecture · 2 districts, 2 cities, 7 counties</p>
    <h2>德州十一区县</h2>
    <p class="note">Schematic, not to scale. The 3D model shows only the main urban area inside Decheng; the amber disc marks the Tianqu New Area between Decheng and Lingcheng (418 km² planned).</p>
    ${svg}
    <dl>${COUNTIES.map(c => `<div data-c="${c.id}"><dt>${c.zh}<small>${c.en}</small></dt><dd>${c.t}</dd></div>`).join('')}</dl>`;
  const pick = id => {
    el.querySelectorAll('[data-c]').forEach(n => n.classList.toggle('on', n.dataset.c === id));
    const row = el.querySelector(`dl [data-c="${id}"]`); if (row) row.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  };
  el.querySelectorAll('.hex').forEach(h => { h.addEventListener('click', () => pick(h.dataset.c)); h.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); pick(h.dataset.c); } }); });
}
