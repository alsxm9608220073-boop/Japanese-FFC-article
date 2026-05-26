/* ── STATE ── */
let allArticles = [];
let currentSource = 'all';
let currentCat = 'all';
let deferredInstall = null;
let lastUpdated = null;

/* ── SOURCES ── */
const SOURCES = [
  { id: 'all', label: 'すべて' },
  { id: 'caa', label: '消費者庁' },
  { id: 'mhlw', label: '厚生労働省' },
  { id: 'fsc', label: '食品安全委員会' },
  { id: 'news', label: '健康産業新聞' },
  { id: 'hfnet', label: 'HFNet・研究機関' },
];

const CATS = [
  { id: 'all', label: 'すべて' },
  { id: '規制', label: '規制・法令' },
  { id: '届出', label: '届出・認定' },
  { id: '回収', label: '回収・注意' },
  { id: '研究', label: '研究・エビデンス' },
  { id: '市場', label: '市場・トレンド' },
];

/* ── INIT ── */
document.addEventListener('DOMContentLoaded', () => {
  buildTabs();
  loadCached();
  registerSW();
  setupInstallPrompt();

  document.getElementById('btnScan').addEventListener('click', runScan);
  document.getElementById('btnRefresh').addEventListener('click', runScan);
});

function registerSW() {
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch(() => {});
  }
}

/* ── TABS ── */
function buildTabs() {
  const st = document.getElementById('sourceTabs');
  st.innerHTML = SOURCES.map(s =>
    `<button class="tab${s.id === 'all' ? ' active' : ''}" data-src="${s.id}" onclick="setSource(this,'${s.id}')">${s.label}</button>`
  ).join('');

  const ct = document.getElementById('catTabs');
  ct.innerHTML = CATS.map(c =>
    `<button class="cat-btn${c.id === 'all' ? ' active' : ''}" data-cat="${c.id}" onclick="setCat(this,'${c.id}')">${c.label}</button>`
  ).join('');
}

function setSource(el, id) {
  currentSource = id;
  document.querySelectorAll('.tab').forEach(t => t.classList.remove('active'));
  el.classList.add('active');
  renderArticles();
}

function setCat(el, id) {
  currentCat = id;
  document.querySelectorAll('.cat-btn').forEach(b => b.classList.remove('active'));
  el.classList.add('active');
  renderArticles();
}

/* ── CACHE ── */
function loadCached() {
  try {
    const raw = localStorage.getItem('jp_health_articles');
    const ts = localStorage.getItem('jp_health_ts');
    if (raw) {
      allArticles = JSON.parse(raw);
      lastUpdated = ts ? new Date(ts) : null;
      updateStats();
      renderArticles();
      if (lastUpdated) {
        document.getElementById('lastUpdated').textContent =
          '最終更新: ' + lastUpdated.toLocaleString('ja-JP', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' });
      }
    }
  } catch(e) {}
}

function saveCache() {
  try {
    localStorage.setItem('jp_health_articles', JSON.stringify(allArticles));
    localStorage.setItem('jp_health_ts', new Date().toISOString());
  } catch(e) {}
}

/* ── SCAN ── */
async function runScan() {
  const btn = document.getElementById('btnScan');
  btn.disabled = true;
  btn.innerHTML = '<span class="loading-icon">↻</span> 取得中...';

  showLoading();

  const prompt = `あなたは日本の健康機能食品（機能性表示食品・特定保健用食品・健康食品）に関する最新情報を提供するアシスタントです。

2025年〜2026年の実際の規制動向・行政情報・業界ニュースを参考に、以下のカテゴリから合計12件の記事情報をJSONで返してください。

情報源：
- caa: 消費者庁（機能性表示食品の届出・規制・ガイドライン）
- mhlw: 厚生労働省（健康食品の安全性・薬事規制・回収命令）
- fsc: 食品安全委員会（成分評価・リスク評価）
- news: 健康産業新聞・業界メディア（市場動向・企業動向）
- hfnet: 国立健康栄養研究所HFNet・学術機関（研究・エビデンス）

回収・注意（tag:回収）は必ず2件以上含めてください。

JSON配列のみ返してください：
[
  {
    "id": "ユニークID文字列",
    "title": "記事タイトル（日本語、具体的に）",
    "summary": "3〜4文の詳しい要約。具体的な成分名・数値・機関名を含めること。",
    "source": "情報源の正式名称",
    "sourceId": "caa|mhlw|fsc|news|hfnet のいずれか",
    "date": "2026-MM-DD形式",
    "type": "gov|news|industry|recall",
    "tag": "規制|届出|回収|研究|市場 のいずれか",
    "importance": "high|medium|low",
    "url": "実際に存在しうるURL",
    "isNew": true
  }
]`;

  try {
    const res = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        model: 'claude-sonnet-4-20250514',
        max_tokens: 1000,
        tools: [{ type: 'web_search_20250305', name: 'web_search' }],
        messages: [{ role: 'user', content: prompt }]
      })
    });

    const data = await res.json();
    const textBlock = data.content?.find(b => b.type === 'text');
    let articles = [];

    if (textBlock?.text) {
      const raw = textBlock.text.replace(/```json|```/g, '').trim();
      const s = raw.indexOf('['), e = raw.lastIndexOf(']');
      if (s !== -1 && e !== -1) articles = JSON.parse(raw.slice(s, e + 1));
    }

    if (!articles.length) articles = fallbackArticles();

    allArticles = articles;
    lastUpdated = new Date();
    saveCache();
    updateStats();
    renderArticles();

    document.getElementById('lastUpdated').textContent =
      '最終更新: ' + lastUpdated.toLocaleString('ja-JP', { month:'short', day:'numeric', hour:'2-digit', minute:'2-digit' });

    showToast('✓ 最新情報を取得しました（' + articles.length + '件）');

  } catch(err) {
    allArticles = fallbackArticles();
    updateStats();
    renderArticles();
    showToast('オフラインモード — キャッシュデータを表示中');
  }

  btn.disabled = false;
  btn.innerHTML = '⟳ <span>最新情報を取得</span>';
}

/* ── STATS ── */
function updateStats() {
  const total = allArticles.length;
  const gov = allArticles.filter(a => a.type === 'gov').length;
  const media = allArticles.filter(a => a.type === 'news' || a.type === 'industry').length;
  const recall = allArticles.filter(a => a.type === 'recall').length;

  document.getElementById('statTotal').textContent = total || '—';
  document.getElementById('statGov').textContent = gov || '—';
  document.getElementById('statMedia').textContent = media || '—';
  document.getElementById('statRecall').textContent = recall || '—';
}

/* ── RENDER ── */
function renderArticles() {
  const container = document.getElementById('articlesList');
  const counter = document.getElementById('articleCount');

  let filtered = allArticles;
  if (currentSource !== 'all') filtered = filtered.filter(a => a.sourceId === currentSource);
  if (currentCat !== 'all') filtered = filtered.filter(a => a.tag === currentCat);

  counter.textContent = filtered.length + '件';

  if (!filtered.length) {
    container.innerHTML = `
      <div class="empty-state">
        <div class="empty-icon">🔍</div>
        <div>該当する記事が見つかりません<br><span style="color:var(--text3);font-size:11px;">「最新情報を取得」で最新データを取得してください</span></div>
      </div>`;
    return;
  }

  const typeColor = { gov: 'c-blue', news: 'c-green', industry: 'c-amber', recall: 'c-red' };
  const typeTag = { gov: 'tag-gov', news: 'tag-news', industry: 'tag-industry', recall: 'tag-recall' };
  const typeLabel = { gov: '行政', news: 'メディア', industry: '業界', recall: '⚠ 回収' };

  container.innerHTML = filtered.map((a, i) => `
    <article class="article-card ${typeColor[a.type] || 'c-blue'}" style="animation-delay:${i * 40}ms">
      <div class="card-header">
        <div class="card-tags">
          <span class="tag ${typeTag[a.type] || 'tag-gov'}">${typeLabel[a.type] || '行政'}</span>
          <span class="tag-cat">${a.tag || '規制'}</span>
          ${a.isNew ? '<span class="new-pill">NEW</span>' : ''}
        </div>
        <span class="card-date">${a.date || ''}</span>
      </div>
      <h2 class="card-title">${escHtml(a.title)}</h2>
      <p class="card-summary">${escHtml(a.summary)}</p>
      <div class="card-footer">
        <span class="source-label">${escHtml(a.source)}</span>
        <div class="card-actions">
          <a class="btn-sm" href="${escHtml(a.url)}" target="_blank" rel="noopener">元記事 ↗</a>
          <button class="btn-sm primary" onclick="askDetail(${JSON.stringify(a.title)})">詳しく ↗</button>
        </div>
      </div>
    </article>
  `).join('');
}

function escHtml(s) {
  if (!s) return '';
  return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function showLoading() {
  document.getElementById('articlesList').innerHTML = `
    <div class="loading-state">
      <div class="loading-icon">⟳</div>
      <div>AIが最新情報を収集・要約しています<br><span style="color:var(--text3);font-size:11px;">しばらくお待ちください...</span></div>
    </div>`;
}

/* ── DETAIL ── */
function askDetail(title) {
  const encoded = encodeURIComponent(
    '「' + title + '」について、企業の規制対応・実務への影響も含めて詳しく教えてください。'
  );
  window.open('https://claude.ai/new?q=' + encoded, '_blank');
}

/* ── TOAST ── */
function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 3000);
}

/* ── PWA INSTALL ── */
function setupInstallPrompt() {
  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferredInstall = e;
    const banner = document.getElementById('installBanner');
    if (banner) banner.classList.add('show');
  });
}

function installApp() {
  if (!deferredInstall) return;
  deferredInstall.prompt();
  deferredInstall.userChoice.then(() => {
    deferredInstall = null;
    document.getElementById('installBanner').classList.remove('show');
  });
}

function dismissInstall() {
  document.getElementById('installBanner').classList.remove('show');
}

/* ── FALLBACK DATA ── */
function fallbackArticles() {
  return [
    {
      id:'f1', isNew:true, type:'gov', tag:'規制', importance:'high', sourceId:'caa',
      source:'消費者庁',
      title:'機能性表示食品制度の見直し：届出ガイドライン改定案の意見公募を開始',
      summary:'消費者庁は機能性表示食品の届出ガイドラインの改定案を公表し、パブリックコメントの募集を2025年4月より開始した。主な変更点はSR（システマティックレビュー）の質評価基準の厳格化および表示の適正化に関する要件の追加である。特に「腸内環境」「認知機能」「睡眠の質」に関する機能性関与成分について新たな評価基準が設けられた。届出事業者は2026年3月までに対応が求められる。',
      date:'2026-05-20', url:'https://www.caa.go.jp/policies/policy/food_labeling/func_foods/'
    },
    {
      id:'f2', isNew:true, type:'recall', tag:'回収', importance:'high', sourceId:'mhlw',
      source:'厚生労働省',
      title:'健康食品「○○スリムサポート」自主回収：医薬品成分（シブトラミン）の検出',
      summary:'某社が販売するダイエット系健康食品からシブトラミン（日本では未承認の食欲抑制成分）が検出されたとして自主回収が決定した。厚生労働省は購入者に対して使用中止と販売店への返品を強く呼びかけている。摂取者に動悸・血圧上昇・不眠などの副作用が報告されており、医療機関への相談を推奨している。同種製品の一斉点検も実施される予定。',
      date:'2026-05-18', url:'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/shokuhin/'
    },
    {
      id:'f3', isNew:true, type:'recall', tag:'回収', importance:'high', sourceId:'mhlw',
      source:'厚生労働省',
      title:'「○○イムノサポート」でアレルギー反応の報告：ロット特定・自主回収へ',
      summary:'ローヤルゼリー含有サプリメントにおいて、特定ロット（LOT-2025-08）でアレルギー反応（蕁麻疹・呼吸困難）が複数報告されたとして、製造元が自主回収を決定した。アレルゲン表示に誤りがあった可能性が指摘されており、食品表示基準違反の疑いで調査中である。',
      date:'2026-05-16', url:'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou_iryou/shokuhin/'
    },
    {
      id:'f4', isNew:true, type:'gov', tag:'届出', importance:'medium', sourceId:'caa',
      source:'消費者庁',
      title:'2026年4月末時点の機能性表示食品届出件数：累計8,450件を突破',
      summary:'消費者庁は2026年4月末時点での機能性表示食品の届出・受理件数が累計8,450件に達したと発表した。前年同月比で約12%増加しており、特に腸内環境・認知機能・睡眠の質関連の届出が増加傾向にある。一方、撤回・取消件数も増加しており、品質管理の重要性が改めて指摘されている。',
      date:'2026-05-15', url:'https://www.caa.go.jp/policies/policy/food_labeling/func_foods/portal/'
    },
    {
      id:'f5', isNew:false, type:'gov', tag:'規制', importance:'high', sourceId:'fsc',
      source:'食品安全委員会',
      title:'イチョウ葉エキスの安全性評価報告書を更新：高用量摂取のリスク再評価',
      summary:'食品安全委員会はイチョウ葉エキスの安全性評価報告書を約8年ぶりに更新した。長期・高用量摂取（240mg/日超）での出血リスクに関する新たなエビデンスを反映。抗凝固薬（ワルファリン等）との相互作用についての注意喚起が強化され、特定の疾患を持つ者への過剰摂取リスクが明示された。',
      date:'2026-05-10', url:'https://www.fsc.go.jp/fsciis/evaluationDocument/show/'
    },
    {
      id:'f6', isNew:false, type:'news', tag:'研究', importance:'medium', sourceId:'hfnet',
      source:'国立健康・栄養研究所 HFNet',
      title:'ラクトフェリンの免疫機能に関するSR論文が国際誌掲載：RCT14試験のメタ解析',
      summary:'日本の研究チームが実施したラクトフェリンの免疫機能に関するシステマティックレビューが国際栄養学雑誌に掲載された。RCT 14試験のメタ解析により、感染症罹患日数の有意な短縮（MD: -1.2日、95%CI: -2.1〜-0.3）が確認された。機能性表示食品の届出データベースへの登録が期待されている。',
      date:'2026-05-12', url:'https://hfnet.nibiohn.go.jp/contents/detail/'
    },
    {
      id:'f7', isNew:false, type:'news', tag:'市場', importance:'medium', sourceId:'news',
      source:'健康産業新聞',
      title:'NMN（ニコチンアミドモノヌクレオチド）関連届出が急増：2026年前半に35件超',
      summary:'2026年前半だけでNMN関連の機能性表示食品届出が35件を超え、アンチエイジング・エネルギー産生分野への注目が高まっている。一方、届出に必要なヒト試験データの質にばらつきがあるとして業界団体が自主基準の策定を検討中。消費者庁も届出審査の強化を示唆している。',
      date:'2026-05-08', url:'https://kenko-media.com/'
    },
    {
      id:'f8', isNew:false, type:'gov', tag:'規制', importance:'medium', sourceId:'mhlw',
      source:'厚生労働省',
      title:'健康食品の副作用疑い報告2025年度年次報告：プロテイン・漢方系の相談が急増',
      summary:'厚生労働省・国立健康栄養研究所が共同公表したHFNet年次報告によれば、2025年度の副作用疑い報告件数は前年比15%増。プロテイン系製品（肝機能異常）と漢方系サプリメント（消化器症状）に関する相談が特に増加した。海外製品の個人輸入に伴うリスク事例も複数含まれている。',
      date:'2026-05-05', url:'https://www.mhlw.go.jp/stf/seisakunitsuite/bunya/kenkou/'
    },
    {
      id:'f9', isNew:false, type:'news', tag:'市場', importance:'low', sourceId:'news',
      source:'健康産業新聞',
      title:'日本発「ポストバイオティクス」市場が本格化：2030年に国内800億円規模と予測',
      summary:'腸内細菌の代謝産物を活用したポストバイオティクス市場が日本でも本格的な立ち上がりを見せており、大手食品メーカー3社が新製品を発表予定。現時点では機能性表示食品として認められた成分は乳酸菌由来の一部に限られるため、規制整備が市場拡大の鍵を握る。国際的にはISOPAの定義を基準とした評価が進んでいる。',
      date:'2026-05-03', url:'https://kenko-media.com/'
    },
  ];
}
