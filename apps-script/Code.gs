/**
 * 토론 대법정: 이의 있음! — 선생님용 앱스크립트
 * CHAESSAEM
 *
 * 이 앱스크립트를 웹 앱으로 배포하면 나오는 주소가 곧 선생님의 '토론 대법정' 사이트예요.
 *   - 화면(디자인·게임 진행)은 채쌤 사이트에서 그때그때 불러와서, 업데이트가 저절로 반영돼요.
 *   - 재판 자료(입장한 학생, 질문, 판정 등)는 이 앱스크립트에만 저장돼요.
 *
 * 배포: [배포 → 새 배포 → 웹 앱]
 *   - 실행 사용자: 나
 *   - 액세스 권한이 있는 사용자: 모든 사용자
 * 선생님이 따로 고칠 곳은 없어요.
 */

/* 화면을 불러올 사이트 주소 (채쌤이 한 번만 적어 두는 곳) */
const SITE_URL = 'https://여기에-버셀-주소.vercel.app/';

/* ── 사이트 열기 ───────────────────────────────── */
function doGet(e) {
  const site = SITE_URL.replace(/\/?$/, '/');
  const v = Utilities.formatDate(new Date(), 'GMT', 'yyyyMMddHH'); // 한 시간마다 새 화면 파일 확인
  const p = (e && e.parameter) || {};
  const boot = {
    COURT_STORE: 'gas',
    COURT_SITE: site,
    COURT_URL: ScriptApp.getService().getUrl(),
    COURT_PARAMS: { code: String(p.code || '').replace(/\D/g, '').slice(0, 4) }
  };
  const html =
    '<!DOCTYPE html><html lang="ko"><head><base target="_top"><meta charset="utf-8">' +
    '<link rel="stylesheet" href="' + site + 'style.css?v=' + v + '">' +
    '<script>' + Object.keys(boot).map(function (k) { return 'window.' + k + '=' + JSON.stringify(boot[k]) + ';'; }).join('') + '</scr' + 'ipt>' +
    '</head><body><div id="wrap"><div id="stage"></div></div><div id="toast" class="notch pf g11b"></div>' +
    '<script src="' + site + 'app.js?v=' + v + '"></scr' + 'ipt></body></html>';
  return HtmlService.createHtmlOutput(html)
    .setTitle('토론 대법정: 이의 있음!')
    .setFaviconUrl(site + 'assets/judge.png')
    .addMetaTag('viewport', 'width=device-width, initial-scale=1');
}

/* ── 저장 방식 ──
 * 빠른 읽기는 스크립트 캐시(6시간 보관)로 하고,
 * 캐시가 중간에 비는 경우를 대비해 스크립트 속성에도 한 벌 더 적어 둡니다.
 * 하루가 지난 재판 기록은 새 재판을 열 때 자동으로 지웁니다.
 */
const TTL_ = 21600;              // 캐시 보관 6시간(최대값)
const KEEP_MS_ = 24 * 3600 * 1000; // 속성 보관 하루
const PARTS_ = ['room', 'players', 'votes', 'obj', 'ver'];

function key_(code, part) { return 'court_' + code + '_' + part; }

function fromProps_(code) {
  const props = PropertiesService.getScriptProperties();
  const room = props.getProperty(key_(code, 'room'));
  if (!room) return null;
  const all = {
    room: JSON.parse(room),
    players: JSON.parse(props.getProperty(key_(code, 'players')) || '{}'),
    votes: JSON.parse(props.getProperty(key_(code, 'votes')) || '{}'),
    objections: JSON.parse(props.getProperty(key_(code, 'obj')) || '[]'),
    ver: Number(props.getProperty(key_(code, 'ver')) || 1)
  };
  // 캐시를 다시 채워 둡니다.
  toCache_(code, { room: all.room, players: all.players, votes: all.votes, obj: all.objections }, all.ver);
  return all;
}

function readAll_(code) {
  const cache = CacheService.getScriptCache();
  const got = cache.getAll(PARTS_.map(function (p) { return key_(code, p); }));
  const room = got[key_(code, 'room')];
  if (!room || !got[key_(code, 'ver')]) return fromProps_(code);
  return {
    room: JSON.parse(room),
    players: JSON.parse(got[key_(code, 'players')] || '{}'),
    votes: JSON.parse(got[key_(code, 'votes')] || '{}'),
    objections: JSON.parse(got[key_(code, 'obj')] || '[]'),
    ver: Number(got[key_(code, 'ver')] || 0)
  };
}

function toCache_(code, parts, ver) {
  const obj = {};
  Object.keys(parts).forEach(function (p) { obj[key_(code, p)] = JSON.stringify(parts[p]); });
  obj[key_(code, 'ver')] = String(ver);
  CacheService.getScriptCache().putAll(obj, TTL_);
}

/* 바뀐 부분만 속성에 적고, 캐시는 전체를 다시 넣어 만료 시간을 늘립니다. */
function save_(code, all, changed) {
  toCache_(code, { room: all.room, players: all.players, votes: all.votes, obj: all.objections }, all.ver);
  const map = { room: all.room, players: all.players, votes: all.votes, obj: all.objections };
  const out = {};
  changed.forEach(function (p) { out[key_(code, p)] = JSON.stringify(map[p]); });
  out[key_(code, 'ver')] = String(all.ver);
  try { PropertiesService.getScriptProperties().setProperties(out); } catch (err) { /* 백업이 너무 크면 건너뜀 */ }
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
    save_(code, { room: room, players: {}, votes: {}, objections: [], ver: 1 }, ['room', 'players', 'votes', 'obj']);
    return true;
  });
}

function api_poll(code, since) {
  const t = Date.now();
  const ver = Number(CacheService.getScriptCache().get(key_(code, 'ver')) || 0);
  if (ver && since && ver === since) return { same: true, ver: ver, now: t };
  const all = readAll_(code);
  if (!all) return { missing: true, now: t };
  all.now = t;
  return all;
}

function mutate_(code, part, fn) {
  return withLock_(function () {
    const all = readAll_(code);
    if (!all) return false;
    fn(all);
    all.ver++;
    save_(code, all, [part]);
    return true;
  });
}

function api_patch(code, patch) {
  return mutate_(code, 'room', function (all) {
    Object.keys(patch).forEach(function (k) { setPath_(all.room, k, patch[k]); });
  });
}

function api_setPlayer(code, pid, data) {
  return mutate_(code, 'players', function (all) {
    if (data === null) delete all.players[pid];
    else all.players[pid] = Object.assign({}, all.players[pid] || {}, data);
  });
}

/* 발언 칸은 바뀐 칸만 더하거나(시각) 지워요(null). 여러 학생이 동시에 골라도 서로 덮어쓰지 않아요. */
function api_setSlots(code, pid, changes) {
  return mutate_(code, 'players', function (all) {
    const p = all.players[pid];
    if (!p) return;
    p.slots = p.slots || {};
    Object.keys(changes).forEach(function (k) { if (changes[k] === null) delete p.slots[k]; else p.slots[k] = changes[k]; });
  });
}

function api_setVote(code, pid, data) {
  return mutate_(code, 'votes', function (all) {
    all.votes[pid] = Object.assign({}, all.votes[pid] || {}, data);
  });
}

function api_addObjection(code, data) {
  return mutate_(code, 'obj', function (all) {
    all.objections.unshift(data);
    all.objections = all.objections.slice(0, 20);
  });
}
