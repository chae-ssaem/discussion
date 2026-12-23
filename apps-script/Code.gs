/**
 * 토론 대법정: 이의 있음! — 선생님용 앱스크립트
 * CHAESSAEM
 *
 * 이 앱스크립트를 웹 앱으로 배포하면 나오는 주소가 곧 선생님의 '토론 대법정' 사이트예요.
 *   - 화면(디자인·게임 진행)은 채쌤 사이트에서 그때그때 불러와서, 업데이트가 저절로 반영돼요.
 *   - 재판 자료(입장한 학생, 질문, 판정 등)는 이 앱스크립트에 저장돼요.
 *     더 빠르게 쓰고 싶으면 아래 FIREBASE_CONFIG에 선생님 파이어베이스 설정을 넣으면 돼요.
 *
 * 배포: [배포 → 새 배포 → 웹 앱]
 *   - 실행 사용자: 나
 *   - 액세스 권한이 있는 사용자: 모든 사용자
 * 앱스크립트 저장으로 쓰면 선생님이 따로 고칠 곳은 없어요.
 */

/* 화면을 불러올 사이트 주소 (채쌤이 한 번만 적어 두는 곳) */
const SITE_URL = 'https://discussion-peach.vercel.app/';

/* ── 저장 방식 고르기 (선생님이 고르는 곳) ─────────────
 * ① 앱스크립트 저장: 아래를 null 그대로 두세요. 따로 할 일이 없어요.
 * ② 파이어베이스 저장(더 빠름): 개정 안내서 '선택 조항: 빠른 저장소 달기'대로 파이어베이스를 만든 뒤,
 *    설정의 { ... } 부분을 null 자리에 붙여 넣고 저장 → [배포 → 배포 관리 → 연필 → 버전: 새 버전 → 배포].
 *    예) const FIREBASE_CONFIG = { apiKey: "...", authDomain: "...", projectId: "...", storageBucket: "...", messagingSenderId: "...", appId: "..." };
 *    파이어베이스 화면의 'const firebaseConfig = { ... };' 덩어리를 통째로 이 줄 아래에 붙여 넣어도 돼요.
 *    (그 위의 import 줄은 붙여 넣지 마세요.)
 */
const FIREBASE_CONFIG = null;

/* ── 사이트 열기 ───────────────────────────────── */
function doGet(e) {
  const site = SITE_URL.trim().replace(/\/?$/, '/');
  if (!/^(https:\/\/[^\/]+\.[^\/]+|http:\/\/localhost(:\d+)?)\//.test(site) || site.indexOf('여기에') >= 0) {
    return page_('SITE_URL이 아직 비어 있어요', 'Code.gs 맨 위 <b>SITE_URL</b>에 토론 대법정 버셀 주소를 넣고 저장한 뒤,<br><b>[배포 → 배포 관리 → 연필 → 버전: 새 버전 → 배포]</b>로 다시 배포해 주세요.');
  }
  const fb = fbConfig_();
  if (fb === false) {
    return page_('파이어베이스 설정을 다시 확인해 주세요', 'Code.gs의 <b>FIREBASE_CONFIG</b>에 apiKey와 projectId가 들어 있어야 해요.<br>앱스크립트 저장으로 쓰려면 <b>null</b>로 되돌린 뒤 새 버전으로 배포해 주세요.');
  }
  const v = Utilities.formatDate(new Date(), 'GMT', 'yyyyMMddHH'); // 한 시간마다 새 화면 파일 확인
  const p = (e && e.parameter) || {};
  const boot = {
    COURT_STORE: fb ? 'fb' : 'gas',
    FIREBASE_CONFIG: fb || null,
    COURT_SITE: site,
    COURT_URL: ScriptApp.getService().getUrl(),
    COURT_PARAMS: { code: String(p.code || '').replace(/\D/g, '').slice(0, 4) }
  };
  const fail = '화면 파일을 불러오지 못했어요.<br>' +
    '① 아래 주소가 토론 대법정 버셀 주소가 맞는지 확인해 주세요. (주소를 열면 토론 대법정이 떠야 해요.)<br>' +
    '② 학교 인터넷에서 vercel.app 접속이 막혀 있지 않은지 확인해 주세요.<br>' +
    '③ Code.gs를 고쳤다면 [배포 → 배포 관리 → 연필 → 버전: 새 버전 → 배포]를 해야 반영돼요.<br>' +
    '<small>지금 불러오는 곳: ' + site + 'app.js</small>';
  const html =
    '<!DOCTYPE html><html lang="ko"><head><base target="_top"><meta charset="utf-8">' +
    '<link rel="stylesheet" href="' + site + 'style.css?v=' + v + '">' +
    '<script>' + Object.keys(boot).map(function (k) { return 'window.' + k + '=' + JSON.stringify(boot[k]) + ';'; }).join('') +
    'window.bootFail=function(){var m=document.getElementById("bootMsg");if(m)m.innerHTML=' + JSON.stringify(fail) + ';};' +
    'setTimeout(function(){if(!window.COURT_READY)window.bootFail();},15000);</scr' + 'ipt>' +
    '</head><body><div id="wrap"><div id="stage"></div></div><div id="toast" class="notch pf g11b"></div>' +
    '<div id="bootMsg" style="position:fixed;inset:0;z-index:99;display:flex;align-items:center;justify-content:center;padding:24px;text-align:center;font:16px/1.8 sans-serif;color:#3A2418;background:#F6EEDC">토론 대법정을 여는 중…</div>' +
    '<script src="' + site + 'app.js?v=' + v + '" onerror="bootFail()"></scr' + 'ipt></body></html>';
  return HtmlService.createHtmlOutput(html)
    .setTitle('토론 대법정: 이의 있음!')
    .setFaviconUrl(site + 'assets/judge.png')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* 파이어베이스 설정: 없으면 null(앱스크립트 저장), 이상하면 false */
function fbConfig_() {
  let c = FIREBASE_CONFIG;
  if (!c && typeof firebaseConfig !== 'undefined') c = firebaseConfig; // eslint-disable-line no-undef
  if (!c) return null;
  if (typeof c !== 'object' || !c.apiKey || !c.projectId) return false;
  return c;
}

function page_(title, body) {
  return HtmlService.createHtmlOutput(
    '<div style="font:16px/1.8 sans-serif;color:#3A2418;background:#F6EEDC;padding:32px;text-align:center">' +
    '<h2 style="margin:0 0 12px">' + title + '</h2>' + body + '</div>')
    .setTitle('토론 대법정: 이의 있음!');
}

/* ── 저장 방식 ──
 * 빠른 읽기는 스크립트 캐시(6시간 보관)로 하고,
 * 캐시가 중간에 비는 경우를 대비해 스크립트 속성에도 한 벌 더 적어 둡니다.
 * 팀 작전판 쪽지(memo), 학생 근거 자료(evid), 재판 기록(log)은 따로 보관해서 한 칸이 너무 커지지 않게 해요.
 * 하루가 지난 재판 기록은 새 재판을 열 때 자동으로 지웁니다.
 */
const TTL_ = 21600;                // 캐시 보관 6시간(최대값)
const KEEP_MS_ = 24 * 3600 * 1000; // 속성 보관 하루
const DATA_ = ['room', 'players', 'votes', 'obj', 'memo', 'evid', 'log'];
const PARTS_ = DATA_.concat(['ver']);
const EMPTY_ = { room: null, players: {}, votes: {}, obj: [], memo: {}, evid: {}, log: {} };

function key_(code, part) { return 'court_' + code + '_' + part; }

function parse_(text, part) { return text ? JSON.parse(text) : JSON.parse(JSON.stringify(EMPTY_[part])); }

function fromProps_(code) {
  const props = PropertiesService.getScriptProperties();
  if (!props.getProperty(key_(code, 'room'))) return null;
  const all = { ver: Number(props.getProperty(key_(code, 'ver')) || 1) };
  DATA_.forEach(function (p) { all[p] = parse_(props.getProperty(key_(code, p)), p); });
  toCache_(code, all);
  return all;
}

function readAll_(code) {
  const got = CacheService.getScriptCache().getAll(PARTS_.map(function (p) { return key_(code, p); }));
  if (!got[key_(code, 'room')] || !got[key_(code, 'ver')]) return fromProps_(code);
  const all = { ver: Number(got[key_(code, 'ver')] || 0) };
  DATA_.forEach(function (p) { all[p] = parse_(got[key_(code, p)], p); });
  return all;
}

function toCache_(code, all) {
  const obj = {};
  DATA_.forEach(function (p) { obj[key_(code, p)] = JSON.stringify(all[p]); });
  obj[key_(code, 'ver')] = String(all.ver);
  CacheService.getScriptCache().putAll(obj, TTL_);
}

/* 캐시는 전체를 다시 넣어 만료 시간을 늘리고, 속성에는 바뀐 칸만 하나씩 적어요. */
function save_(code, all, changed) {
  toCache_(code, all);
  const props = PropertiesService.getScriptProperties();
  changed.forEach(function (p) {
    try { props.setProperty(key_(code, p), JSON.stringify(all[p])); } catch (err) { /* 한 칸이 너무 크면 그 칸만 백업을 건너뜀 */ }
  });
  try { props.setProperty(key_(code, 'ver'), String(all.ver)); } catch (err) {}
}

function withLock_(fn) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try { return fn(); } finally { lock.releaseLock(); }
}

function setPath_(obj, path, value) {
  const keys = path.split('.');
  let cur = obj;
  for (let i = 0; i < keys.length - 1; i++) {
    if (cur[keys[i]] === undefined || cur[keys[i]] === null || typeof cur[keys[i]] !== 'object') cur[keys[i]] = {};
    cur = cur[keys[i]];
  }
  cur[keys[keys.length - 1]] = value;
}

function cleanup_() {
  const props = PropertiesService.getScriptProperties();
  const idx = JSON.parse(props.getProperty('court_index') || '{}');
  const t = Date.now();
  Object.keys(idx).forEach(function (code) {
    if (t - idx[code] > KEEP_MS_) {
      PARTS_.forEach(function (p) { props.deleteProperty(key_(code, p)); });
      delete idx[code];
    }
  });
  return idx;
}

/* ── 화면에서 부르는 함수들 (google.script.run) ── */
function api_exists(code) {
  if (CacheService.getScriptCache().get(key_(code, 'room'))) return true;
  return !!PropertiesService.getScriptProperties().getProperty(key_(code, 'room'));
}

function api_create(code, room) {
  return withLock_(function () {
    if (api_exists(code)) return false;
    const idx = cleanup_();
    idx[code] = Date.now();
    PropertiesService.getScriptProperties().setProperty('court_index', JSON.stringify(idx));
    const all = JSON.parse(JSON.stringify(EMPTY_)); all.room = room; all.ver = 1;
    save_(code, all, DATA_);
    return true;
  });
}

function api_poll(code, since) {
  const t = Date.now();
  const ver = Number(CacheService.getScriptCache().get(key_(code, 'ver')) || 0);
  if (ver && since && ver === since) return { same: true, ver: ver, now: t };
  const all = readAll_(code);
  if (!all) return { missing: true, now: t };
  all.room.memo = all.memo;   // 화면에서는 방 정보 안에서 읽어요
  all.room.evid = all.evid;
  all.room.log = all.log;
  return { room: all.room, players: all.players, votes: all.votes, objections: all.obj, ver: all.ver, now: t };
}

function mutate_(code, fn) {
  return withLock_(function () {
    const all = readAll_(code);
    if (!all) return false;
    const changed = fn(all);
    all.ver++;
    save_(code, all, changed);
    return true;
  });
}

/* 'memo.…'은 작전판 칸, 'evid.…'은 근거 자료 칸, 'log.…'은 기록 칸, 나머지는 방 칸에 적어요. */
function api_patch(code, patch) {
  return mutate_(code, function (all) {
    const changed = {};
    Object.keys(patch).forEach(function (k) {
      const head = k.split('.')[0];
      if ((head === 'memo' || head === 'evid' || head === 'log') && k.indexOf('.') > 0) { setPath_(all[head], k.slice(head.length + 1), patch[k]); changed[head] = 1; }
      else { setPath_(all.room, k, patch[k]); changed.room = 1; }
    });
    return Object.keys(changed);
  });
}

function api_setPlayer(code, pid, data) {
  return mutate_(code, function (all) {
    if (data === null) delete all.players[pid];
    else all.players[pid] = Object.assign({}, all.players[pid] || {}, data);
    return ['players'];
  });
}

/* 발언 칸은 바뀐 칸만 더하거나(시각) 지워요(null). 여러 학생이 동시에 골라도 서로 덮어쓰지 않아요. */
function api_setSlots(code, pid, changes) {
  return mutate_(code, function (all) {
    const p = all.players[pid];
    if (p) {
      p.slots = p.slots || {};
      Object.keys(changes).forEach(function (k) { if (changes[k] === null) delete p.slots[k]; else p.slots[k] = changes[k]; });
    }
    return ['players'];
  });
}

function api_setVote(code, pid, data) {
  return mutate_(code, function (all) {
    all.votes[pid] = Object.assign({}, all.votes[pid] || {}, data);
    return ['votes'];
  });
}

function api_addObjection(code, data) {
  return mutate_(code, function (all) {
    all.obj.unshift(data);
    all.obj = all.obj.slice(0, 20);
    return ['obj'];
  });
}
