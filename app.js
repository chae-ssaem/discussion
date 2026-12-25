/* ================================================================
   토론 대법정: 이의 있음! — 반대 신문식(CEDA) 토론 게임 · CHAESSAEM
   ================================================================ */
(function () {
'use strict';

/* ---------- 기본 도구 ---------- */
var $ = function (s, r) { return (r || document).querySelector(s); };
/* 화면 파일 위치: 버셀에서 바로 열면 '', 선생님 앱스크립트 주소로 열면 버셀 주소가 들어와요 */
var SITE = window.COURT_SITE || '';
var A = ['scene', 'judge', 'pro1', 'pro2', 'con1', 'con2', 'stamp', 'bubble', 'medal'].reduce(function (o, k) { o[k] = SITE + 'assets/' + k + '.png'; return o; }, {});
var QS = new URLSearchParams(location.search);
function param(k) { var p = window.COURT_PARAMS || {}; return p[k] || QS.get(k); }
function josa(w, a, b) {   // 받침이 있으면 a(이·은·을), 없으면 b(가·는·를)
  var t = String(w || '').replace(/[\s)\]'"」』.!?]+$/, ''), c = t.charAt(t.length - 1), k = c.charCodeAt(0);
  var has = k >= 0xAC00 && k <= 0xD7A3 ? (k - 0xAC00) % 28 !== 0 : /[013678]$/.test(c) ? true : /[lmnrLMNR]$/.test(c);
  return w + (has ? a : b);
}
function esc(s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); }
var OFFSET = 0; // 앱스크립트 서버 시계와의 차이(기기마다 시계가 조금씩 달라서 맞춥니다)
function now() { return Date.now() + OFFSET; }
function rid(n) { var s = ''; var c = 'abcdefghijkmnpqrstuvwxyz23456789'; for (var i = 0; i < (n || 10); i++) s += c[Math.floor(Math.random() * c.length)]; return s; }
function mmss(ms) { var t = Math.max(0, Math.ceil(ms / 1000)); var m = Math.floor(t / 60), s = t % 60; return (m < 10 ? '0' : '') + m + ':' + (s < 10 ? '0' : '') + s; }
/* 체험실: 이 기기 체험 모드에서 ?as= 로 열면 화면마다 다른 사람이 돼요. 재판 기록만 함께 써요. */
var DEMO = (!window.FIREBASE_CONFIG && window.COURT_STORE !== 'gas' && param('as')) || '';
function lsKey(k) { return DEMO && k.indexOf('court_room_') !== 0 ? 'demo_' + DEMO + '_' + k : k; }
function lsGet(k, d) { try { var v = localStorage.getItem(lsKey(k)); return v == null ? d : JSON.parse(v); } catch (e) { return d; } }
function lsSet(k, v) { try { localStorage.setItem(lsKey(k), JSON.stringify(v)); } catch (e) {} }
var toastT;
function toast(msg) { var t = $('#toast'); t.textContent = msg; t.style.display = 'block'; clearTimeout(toastT); toastT = setTimeout(function () { t.style.display = 'none'; }, 2600); }
var STAGE = { w: 1440, h: 810 };
function setStage(w, h) { STAGE = { w: w, h: h }; var st = $('#stage'); st.style.width = w + 'px'; st.style.height = h + 'px'; fit(); }
function fit() { var s = Math.min(window.innerWidth / STAGE.w, window.innerHeight / STAGE.h); $('#stage').style.transform = 'scale(' + s + ')'; }
window.addEventListener('resize', fit);

/* ---------- 토론 규칙 데이터: 반대 신문식(CEDA) · 고전적 토론(보관 중) ---------- */
var STEPS_CEDA = [
  { kind: '입론', side: 'pro', slot: 'ip1' },
  { kind: '반대 신문', side: 'con', slot: 'q1', aSide: 'pro', aSlot: 'ip1' },
  { kind: '입론', side: 'con', slot: 'ip1' },
  { kind: '반대 신문', side: 'pro', slot: 'q1', aSide: 'con', aSlot: 'ip1' },
  { kind: '입론', side: 'pro', slot: 'ip2' },
  { kind: '반대 신문', side: 'con', slot: 'q2', aSide: 'pro', aSlot: 'ip2' },
  { kind: '입론', side: 'con', slot: 'ip2' },
  { kind: '반대 신문', side: 'pro', slot: 'q2', aSide: 'con', aSlot: 'ip2' },
  { kind: '반박', side: 'con', slot: 'rb1' },
  { kind: '반박', side: 'pro', slot: 'rb1' },
  { kind: '반박', side: 'con', slot: 'rb2' },
  { kind: '반박', side: 'pro', slot: 'rb2' }
];
/* 고전적 토론: 교과서의 입론 1·2 → 반론 1·2 (반대 신문 없음) */
var STEPS_CLASSIC = [
  { kind: '입론', side: 'pro', slot: 'ip1' },
  { kind: '입론', side: 'con', slot: 'ip1' },
  { kind: '입론', side: 'pro', slot: 'ip2' },
  { kind: '입론', side: 'con', slot: 'ip2' },
  { kind: '반론', side: 'con', slot: 'rb1' },
  { kind: '반론', side: 'pro', slot: 'rb1' },
  { kind: '반론', side: 'con', slot: 'rb2' },
  { kind: '반론', side: 'pro', slot: 'rb2' }
];
var STEPS = STEPS_CEDA;
var NUMS = ['①', '②', '③', '④', '⑤', '⑥', '⑦', '⑧', '⑨', '⑩', '⑪', '⑫'];
/* 팀마다 발언 6칸: 인원이 몇 명이든 팀원끼리 나눠 맡습니다. */
var SLOTS = ['ip1', 'ip2', 'q1', 'q2', 'rb1', 'rb2'];
var SLOT_NAME = { ip1: '입론 1', ip2: '입론 2', q1: '반대 신문 1', q2: '반대 신문 2', rb1: '반박 1', rb2: '반박 2' };
var SIDE_NAME = { pro: '찬성', con: '반대', jury: '배심원', steno: '속기사' };
/* 자동 채우기 순서: 2명이면 교과서 CEDA(찬1·찬2·반1·반2)와 같은 배정이 됩니다. */
var FILL_ORDER = { pro: ['ip1', 'ip2', 'q1', 'q2', 'rb1', 'rb2'], con: ['ip1', 'ip2', 'q2', 'q1', 'rb1', 'rb2'] };
function stepSide(s) { return s.side; }
function slotSteps(side, slot) {
  var sp = -1, an = -1;
  STEPS.forEach(function (st, i) { if (st.side === side && st.slot === slot) sp = i; if (st.aSide === side && st.aSlot === slot) an = i; });
  return { speak: sp, answer: an };
}
function slotInfo(side, slot) {
  var t = slotSteps(side, slot);
  return NUMS[t.speak] + ' ' + (slot.charAt(0) === 'q' ? '질문' : STEPS[t.speak].kind) + (t.answer >= 0 ? ' · ' + NUMS[t.answer] + ' 답변' : '');
}
var DUR = { '15분': { '입론': 75, '반대 신문': 90, '반박': 60 }, '1차시': { '입론': 180, '반대 신문': 120, '반박': 120 }, '2차시': { '입론': 300, '반대 신문': 180, '반박': 180 } };
/* 고전적 토론은 발언이 8번이라 한 번을 더 길게: 반대 신문식과 총 시간이 같아요. */
var DUR_C = { '15분': { '입론': 120, '반론': 105 }, '1차시': { '입론': 240, '반론': 180 }, '2차시': { '입론': 360, '반론': 300 } };
/* 링컨 더글러스 토론: 개론서의 가치 논제 토론. 1:1이라 찬성 ① · ④ · ⑤ · ⑦, 반대 ② · ③ · ⑥을 토론자 한 사람이 맡아요. */
var STEPS_LD = [
  { kind: '입론', side: 'pro', slot: 'ip1' },
  { kind: '반대 신문', side: 'con', slot: 'q1', aSide: 'pro', aSlot: 'ip1' },
  { kind: '입론', side: 'con', slot: 'ip1' },
  { kind: '반대 신문', side: 'pro', slot: 'q1', aSide: 'con', aSlot: 'ip1' },
  { kind: '반박', side: 'pro', slot: 'rb1' },
  { kind: '반박', side: 'con', slot: 'rb1' },
  { kind: '반박', side: 'pro', slot: 'rb2' }
];
/* 단계마다 시간이 달라요. 1차시는 개론서의 6 · 3 · 7 · 3 · 4 · 5 · 3분 그대로예요. */
var DUR_LD = { '15분': [150, 90, 180, 90, 105, 120, 90], '1차시': [360, 180, 420, 180, 240, 300, 180], '2차시': [540, 270, 630, 270, 360, 450, 270] };
var BOARD_LD = ['가치 판정'];
var ISSUE_Q = {
  '가치 판정': '어느 쪽 토론자가 자기가 옹호하는 가치가 더 낫다는 것을 증명했나요?',
  '문제': "찬성 측이 '지금 해결해야 할 문제가 있다'를 증명했나요?", '해결 방안': '찬성 측 방안으로 문제가 해결되고 실행할 수 있나요?', '이익/비용': '얻는 이익이 드는 비용보다 크다는 것이 증명되었나요?',
  '용어 정의': '찬성 측의 용어 정의가 받아들여졌나요?', '판단 기준': '찬성 측이 내세운 판단 기준이 더 알맞았나요?', '사례 적용': '그 기준에 비추어 논제가 옳다는 것이 증명되었나요?',
  '개념 정의': '찬성 측의 개념 정의가 받아들여졌나요?', '근거의 신뢰성': '찬성 측 근거가 믿을 만하다는 것이 증명되었나요?', '반례 검토': '반대 측 반례를 찬성 측이 이겨냈나요?'
};
var BOARDS = { '정책': ['문제', '해결 방안', '이익/비용'], '가치': ['용어 정의', '판단 기준', '사례 적용'], '사실': ['개념 정의', '근거의 신뢰성', '반례 검토'] };
function modelOf(type, sub) {
  if (type === '가치') return '가치 기준 모형(제안)';
  if (type === '사실') return '근거 입증 모형(제안)';
  return (sub === '조정형' || sub === '대체형') ? '비교우위 모형' : '필요-방안 모형';
}
function modLine(i, board) {
  var s = STEPS[i], b = board.join('·'), o = nmOf(stepOwner(s)) + ' 토론자';
  if (isLD()) {
    if (s.kind === '반대 신문') return SIDE_NAME[s.side] + ' 측 ' + o + '는 ' + SIDE_NAME[s.aSide] + ' 측 ' + nmOf(stepAnswerer(s)) + ' 토론자에게 반대 신문을 시작하십시오. 확인 질문부터 차례로 묻습니다.';
    return {
      0: '찬성 측 입론입니다. ' + o + '는 핵심 용어를 정의하고, 옹호하는 가치가 더 낫다는 것을 증명하십시오.',
      2: '반대 측 입론입니다. ' + o + '는 용어 정의를 점검하고, 우리 측 가치가 더 낫다는 것을 증명하십시오.',
      4: '반박 단계입니다. 새로운 주장은 꺼낼 수 없습니다. 찬성 측 ' + o + '부터 상대 가치의 허점을 짚으십시오.',
      5: '반대 측 마지막 발언입니다. ' + o + '는 우리 가치가 더 나은 까닭을 정리하십시오.',
      6: '토론의 마지막 발언입니다. 찬성 측 ' + o + '는 옹호한 가치가 더 낫다는 것을 정리하십시오.'
    }[i];
  }
  if (isClassic()) return {
    0: '찬성 측 첫 입론입니다. ' + o + '는 핵심 용어를 정의하고, 필수 쟁점(' + b + ')을 모두 입증하십시오.',
    1: '반대 측 첫 입론입니다. ' + o + '는 찬성 측 쟁점 가운데 입증이 약한 곳을 짚어 반론을 세우십시오.',
    2: '찬성 측 두 번째 입론입니다. ' + o + '는 반박당한 쟁점을 다시 입증하십시오.',
    3: '반대 측 두 번째 입론입니다. ' + o + '는 남은 쟁점의 허점을 공격하십시오.',
    4: '반론 단계입니다. 반대 측 ' + o + '부터 상대 입론의 신뢰성 · 타당성 · 공정성을 따져 반박하십시오.',
    5: '찬성 측 반론입니다. ' + o + '는 상대 입론의 허점을 짚고, 반박당한 쟁점이 다시 입증되었음을 보이십시오.',
    6: '반대 측 마지막 발언입니다. ' + o + '는 입증되지 않은 쟁점을 정리하십시오.',
    7: '토론의 마지막 발언입니다. 찬성 측 ' + o + '는 필수 쟁점이 모두 입증되었음을 정리하십시오.'
  }[i];
  if (s.kind === '반대 신문') return SIDE_NAME[s.side] + ' 측 ' + o + '는 ' + SIDE_NAME[s.aSide] + ' 측 ' + nmOf(stepAnswerer(s)) + ' 토론자에게 반대 신문을 시작하십시오. 확인 질문부터 차례로 묻습니다.';
  return {
    0: '찬성 측 첫 입론입니다. ' + o + '는 핵심 용어를 정의하고, 필수 쟁점(' + b + ')을 모두 다루어 주장, 이유, 근거를 들어 입증하십시오.',
    2: '반대 측 첫 입론입니다. ' + o + '는 찬성 측 필수 쟁점 가운데 입증이 부족한 쟁점을 짚어, ' + (cfg().type === '정책' ? '변화가 필요하지 않다는' : '찬성 측 주장이 타당하지 않다는') + ' 주장, 이유, 근거를 제시하십시오.',
    4: '찬성 측 두 번째 입론입니다. ' + o + '는 반대 측이 문제 삼은 쟁점을 보완하여, 주장, 이유, 근거를 들어 다시 입증하십시오.',
    6: '반대 측 두 번째 입론입니다. ' + o + '는 찬성 측 필수 쟁점 가운데 아직 입증되지 않은 쟁점을 짚어, 주장, 이유, 근거를 제시하십시오.',
    8: '반박 단계입니다. 새로운 쟁점은 꺼낼 수 없습니다. 반대 측 ' + o + '부터 입론의 내용 가운데 유리한 쟁점을 골라, 상대 주장이 부당하고 우리 측 논리가 우위에 있음을 입증하십시오.',
    9: '찬성 측 반박입니다. ' + o + '는 반대 측이 문제 삼은 쟁점을 골라, 찬성 측 논리가 우위에 있음을 입증하십시오.',
    10: '반대 측 마지막 발언입니다. ' + o + '는 입증되지 않은 쟁점을 정리하십시오.',
    11: '토론의 마지막 발언입니다. 찬성 측 ' + o + '는 필수 쟁점이 모두 입증되었음을 정리하십시오.'
  }[i];
}
/* 고전적 토론 입론 점검표: 비상 교과서의 '토론에서 논증을 구성하는 방법' */
var IP_C = [['주장', '쟁점에 따른 우리 측 주장을 이야기했나요?'], ['이유', '주장을 뒷받침하는 이유를 이야기했나요?'], ['근거', '이유를 뒷받침하는 근거로 역사적·과학적 사실, 전문가의 견해, 통계 등 객관적인 자료를 들었나요?'], ['반론 고려', '상대측이 제기할 수 있는 반론을 예상하고, 이를 고려하여 이야기했나요?']];
/* 고전적 토론 판결문 평가 기준: 비상 교과서 187쪽 */
var EVAL_C = ['타당한 이유와 근거를 들어 주장을 뒷받침하였는가?', '상대측이 제기할 수 있는 반론을 고려하여 논증을 구성하였는가?', '상대측의 논증을 비판적으로 분석하여 논리적으로 반박하였는가?', '상대를 존중하는 태도로 토론에 참여하였는가?'];
/* 고전적 토론 반론 기준: 교과서의 상대측 입론 비판 기준 */
var CRIT_C = [['신뢰성', '믿을 만한 자료를 근거로 들어 주장을 뒷받침하고 있는가?'], ['타당성', '주장, 이유, 근거가 밀접하게 연관되어 있으며, 이유와 근거가 주장을 논리적으로 뒷받침하고 있는가?'], ['공정성', '이유나 근거가 개인이나 특정 집단의 이익에 치우치지 않으며, 공평한 주장을 펼치고 있는가?']];
var TIPS_CEDA = ['용어 정의부터!', '', '가장 약한 쟁점을 노려라!', '', '입증 책임을 다하라!', '', '남은 쟁점을 노려라!', '', '새로운 쟁점 제시 금지!', '새로운 쟁점 제시 금지!', '새로운 쟁점 제시 금지!', '새로운 쟁점 제시 금지!'];
var TIPS_CLASSIC = ['용어 정의부터!', '가장 약한 쟁점을 노려라!', '입증 책임을 다하라!', '남은 쟁점을 노려라!', '신뢰성 · 타당성 · 공정성을 따져라!', '신뢰성 · 타당성 · 공정성을 따져라!', '신뢰성 · 타당성 · 공정성을 따져라!', '신뢰성 · 타당성 · 공정성을 따져라!'];
var TIPS_LD = ['용어 정의부터!', '', '우리 가치가 더 낫다!', '', '새로운 주장 제시 금지!', '새로운 주장 제시 금지!', '새로운 주장 제시 금지!'];
var TIPS = TIPS_CEDA;
var FMT = {
  ceda: { name: '반대 신문식 토론', short: '반대 신문식', flow: '입론 · 반대 신문 · 반박', steps: STEPS_CEDA, tips: TIPS_CEDA, dur: DUR, kinds: ['입론', '반대 신문', '반박'],
    slots: ['ip1', 'ip2', 'q1', 'q2', 'rb1', 'rb2'], slotName: { ip1: '입론 1', ip2: '입론 2', q1: '반대 신문 1', q2: '반대 신문 2', rb1: '반박 1', rb2: '반박 2' },
    fill: { pro: ['ip1', 'ip2', 'q1', 'q2', 'rb1', 'rb2'], con: ['ip1', 'ip2', 'q2', 'q1', 'rb1', 'rb2'] } },
  classic: { name: '고전적 토론', short: '고전적', flow: '입론 1·2 · 반론 1·2', steps: STEPS_CLASSIC, tips: TIPS_CLASSIC, dur: DUR_C, kinds: ['입론', '반론'],
    slots: ['ip1', 'ip2', 'rb1', 'rb2'], slotName: { ip1: '입론 1', ip2: '입론 2', rb1: '반론 1', rb2: '반론 2' },
    fill: { pro: ['ip1', 'ip2', 'rb1', 'rb2'], con: ['ip1', 'ip2', 'rb1', 'rb2'] } },
  ld: { name: '링컨 더글러스 토론', short: '링컨 더글러스', flow: '입론 · 반대 신문 · 반박 (1:1)', steps: STEPS_LD, tips: TIPS_LD, dur: DUR, kinds: ['입론', '반대 신문', '반박'],
    slots: ['ip1', 'q1', 'rb1', 'rb2'], slotName: { ip1: '입론', q1: '반대 신문', rb1: '반박 1', rb2: '반박 2' },
    fill: { pro: ['ip1', 'q1', 'rb1', 'rb2'], con: ['ip1', 'q1', 'rb1'] } }
};
/* 고전적 토론은 보관 중이에요. 다시 열려면 CLASSIC_ON을 true로 바꾸고, 재판 열기 화면에 방식 고르기를 되살려요(고전적 토론 보관.md). */
var CLASSIC_ON = false;
function fmtKey() { var f = cfg().format; return f === 'ld' ? 'ld' : CLASSIC_ON && f === 'classic' ? 'classic' : 'ceda'; }
/* 가치 논제를 고르면 링컨 더글러스 토론으로 열려요. */
function isLD() { return fmtKey() === 'ld'; }
function stepDur(i) { var c = cfg(); return (c.durs && c.durs[i] != null) ? c.durs[i] : (durOf()[STEPS[i].kind] || 120); }
/* 쟁점 판정 글자: 링컨 더글러스 토론은 '입증 · 반박' 대신 어느 쪽 가치가 우세한지 적어요. */
function stLabel(st, short) { if (!isLD()) return st; return st === '입증' ? (short ? '찬성' : '찬성 우세') : st === '반박' ? (short ? '반대' : '반대 우세') : st; }
function sideSlots(side) { return SLOTS.filter(function (sl) { return STEPS.some(function (st) { return st.side === side && st.slot === sl; }); }); }
function isClassic() { return fmtKey() === 'classic'; }
function durOf() { return cfg().dur || FMT[fmtKey()].dur['1차시']; }
/* 방의 토론 방식에 맞춰 절차 · 발언 칸을 바꿔 끼워요. 자료가 들어올 때마다 불러요. */
function useFormat(k) {
  var f = FMT[k || fmtKey()];
  STEPS = f.steps; SLOTS = f.slots; SLOT_NAME = f.slotName; FILL_ORDER = f.fill; TIPS = f.tips;
  MEMO_KINDS[1][1] = f === FMT.classic ? '반론 아이디어' : '질문 아이디어';
}
var QSTAGES = ['확인 질문', '검증 질문', '인정 요구'];
var CRIT = [
  ['신뢰성', '출처가 믿을 만한가?', '자료나 정보의 출처가 분명하고 정확한지 따져요.'],
  ['타당성', '근거와 결론이 이어지나?', '주장·이유·근거가 논리적으로 연결되는지 따져요.'],
  ['공정성', '빠뜨리거나 부풀렸나?', '근거를 과장·누락·왜곡하지 않았는지 따져요.']
];
function frameFor(stage, crit) {
  if (stage === '확인 질문') return '방금 [근거]를 근거로 [주장]이라고 하셨는데, 맞습니까?';
  if (stage === '인정 요구') return '그렇다면 [이 근거]만으로는 [주장]을 입증하기 어렵다는 점을 인정하십니까?';
  if (crit === '타당성') return '[근거]가 맞더라도, 그것이 [주장]이라는 결론으로 바로 이어집니까?';
  if (crit === '공정성') return '[한쪽 내용]만 말씀하셨는데, [빠진 내용]은 왜 다루지 않으셨습니까?';
  return '방금 제시하신 [자료]는 누가, 언제 조사한 것입니까? 출처를 밝혀 주시겠습니까?';
}
var STAGE_HINT = {
  '확인 질문': '상대가 한 말을 "예/아니요"로 확인해요. 오류를 지적하기 전 준비 단계예요.',
  '검증 질문': '확인한 내용의 오류를 신뢰성·타당성·공정성 기준으로 따져요.',
  '인정 요구': '드러난 오류를 상대가 인정하게 만들어요. 인정하면 그 주장은 힘을 잃어요.'
};
var REASONS = [['개방형 질문', '질문 시간을 상대에게 넘김'], ['새로운 논증', '반대 신문 중 새 논증 제시'], ['인신공격', '인신공격의 오류'], ['답변 회피', '의도적인 회피·지연']];
function rankOf(score) {
  if (score >= 300) return 'LV.4 명변호사';
  if (score >= 200) return 'LV.3 베테랑 변호사';
  if (score >= 100) return 'LV.2 신입 변호사';
  return 'LV.1 수습 변호사';
}

/* ---------- 논제 진술 점검 ---------- */
function checkTopic(t, type) {
  t = (t || '').trim();
  var res = [];
  var endOk = /다\.?$/.test(t) && !/[?？]$/.test(t);
  var want = type === '정책' ? '\'~해야 한다\'' : (type === '사실' ? '\'~이다\'' : '\'~하다/~이다\'');
  res.push([t && endOk && (type !== '정책' || /해야\s*한다\.?$/.test(t)), want + ' 형태의 진술문인가?']);
  res.push([t && !/(그리고|및|뿐만 아니라|와 함께)/.test(t) && (t.match(/해야/g) || []).length <= 1, '쟁점이 하나만 들어 있나?']);
  res.push([t && !/(백해무익|반인륜|끔찍|최악|악랄|무책임|당연히|절대로|비윤리적|나쁜)/.test(t), '감정이 섞이지 않은 중립적 표현인가?']);
  res.push([t && !/(위하여|위해|위한)/.test(t), '\'~을 위하여\' 같은 목적 표현은 없나?']);
  if (type === '정책') res.push([t && !/(하지 말아야|하면 안 된다|유지해야)/.test(t), '찬성 측이 현재 상태의 변화를 주장하나?']);
  res.push([null, '찬성은 첫 입론에서 용어를 정의하고, 반대는 필요하면 대체 정의를 해요.']);
  return res;
}

/* ================================================================
   저장소 3종: 파이어베이스 · 앱스크립트 · 이 기기(체험용)
   모두 같은 모양의 데이터 {room, players, votes, objections} 를 돌려줍니다.
   ================================================================ */
function setPath(obj, path, val) {
  var ks = path.split('.'), cur = obj;
  for (var i = 0; i < ks.length - 1; i++) { if (cur[ks[i]] == null || typeof cur[ks[i]] !== 'object') cur[ks[i]] = {}; cur = cur[ks[i]]; }
  cur[ks[ks.length - 1]] = val;
}
function loadScript(src) { return new Promise(function (res, rej) { var s = document.createElement('script'); s.src = src; s.onload = res; s.onerror = rej; document.head.appendChild(s); }); }

function FirebaseStore(cfg) {
  var db, ready = (async function () {
    await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
    await loadScript('https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore-compat.js');
    if (!firebase.apps.length) firebase.initializeApp(cfg);
    db = firebase.firestore();
  })();
  function ref(code) { return db.collection('courtRooms').doc(String(code)); }
  return {
    kind: '파이어베이스',
    exists: async function (code) { await ready; return (await ref(code).get()).exists; },
    create: async function (code, room) { await ready; var r = ref(code); if ((await r.get()).exists) return false; await r.set(room); return true; },
    watch: function (code, cb, interval, opts) {
      var snap = { room: null, players: {}, votes: {}, objections: [] }, uns = [], alive = true;
      function emit() { if (alive && snap.room) cb(JSON.parse(JSON.stringify(snap))); }
      ready.then(function () {
        if (!alive) return;
        var r = ref(code);
        uns.push(r.onSnapshot(function (d) { snap.room = d.exists ? d.data() : null; if (!d.exists) cb(null); else emit(); }));
        uns.push(r.collection('players').onSnapshot(function (q) { var o = {}; q.forEach(function (d) { o[d.id] = d.data(); }); snap.players = o; emit(); }));
        if (opts && opts.pid) {
          // 학생 기기는 자기 판정만 받습니다(무료 요금제 읽기 횟수 절약).
          uns.push(r.collection('votes').doc(opts.pid).onSnapshot(function (d) { var o = {}; if (d.exists) o[opts.pid] = d.data(); snap.votes = o; emit(); }));
        } else {
          uns.push(r.collection('votes').onSnapshot(function (q) { var o = {}; q.forEach(function (d) { o[d.id] = d.data(); }); snap.votes = o; emit(); }));
          uns.push(r.collection('objections').orderBy('at', 'desc').limit(20).onSnapshot(function (q) { var a = []; q.forEach(function (d) { a.push(d.data()); }); snap.objections = a; emit(); }));
        }
      });
      return function () { alive = false; uns.forEach(function (u) { u(); }); };
    },
    patch: async function (code, p) { await ready; return ref(code).update(p); },
    setPlayer: async function (code, pid, data) { await ready; var d = ref(code).collection('players').doc(pid); return data === null ? d.delete() : d.set(data, { mergeFields: Object.keys(data) }); },
    setVote: async function (code, pid, data) { await ready; return ref(code).collection('votes').doc(pid).set(data, { mergeFields: Object.keys(data) }); },
    setSlots: async function (code, pid, ch) { await ready; var u = {}; Object.keys(ch).forEach(function (k) { u['slots.' + k] = ch[k] === null ? firebase.firestore.FieldValue.delete() : ch[k]; }); return ref(code).collection('players').doc(pid).update(u); },
    addObjection: async function (code, data) { await ready; return ref(code).collection('objections').add(data); }
  };
}

/* 다른 선생님: 앱스크립트 주소로 열면 그 선생님 앱스크립트에 자료를 저장해요 */
function GasStore() {
  function call(fn) {
    var args = Array.prototype.slice.call(arguments, 1);
    return new Promise(function (res, rej) { var r = google.script.run.withSuccessHandler(res).withFailureHandler(rej); r[fn].apply(r, args); });
  }
  return {
    kind: '앱스크립트', poll: { teacher: 1200, student: 2000 },
    exists: function (code) { return call('api_exists', String(code)); },
    create: function (code, room) { return call('api_create', String(code), room); },
    watch: function (code, cb, interval) {
      var alive = true, ver = 0, timer = null;
      function tick() {
        if (!alive) return;
        var sent = Date.now();
        call('api_poll', String(code), ver).then(function (r) {
          if (!alive) return;
          if (r && r.now) OFFSET = r.now - Math.round((sent + Date.now()) / 2);
          if (r && r.missing) cb(null);
          else if (r && !r.same) { ver = r.ver; cb({ room: r.room, players: r.players, votes: r.votes, objections: r.objections }); }
        }).catch(function () {}).then(function () { if (alive) timer = setTimeout(tick, interval || 1800); });
      }
      tick();
      return function () { alive = false; clearTimeout(timer); };
    },
    patch: function (code, p) { return call('api_patch', String(code), p); },
    setPlayer: function (code, pid, data) { return call('api_setPlayer', String(code), pid, data); },
    setSlots: function (code, pid, ch) { return call('api_setSlots', String(code), pid, ch); },
    setVote: function (code, pid, data) { return call('api_setVote', String(code), pid, data); },
    addObjection: function (code, data) { return call('api_addObjection', String(code), data); }
  };
}
function LocalStore() {
  function k(code) { return 'court_room_' + code; }
  function read(code) { return lsGet(k(code), null); }
  function write(code, all) { all.ver = (all.ver || 0) + 1; lsSet(k(code), all); }
  return {
    kind: '이 기기(체험용)',
    exists: async function (code) { return !!read(code); },
    create: async function (code, room) { if (read(code)) return false; write(code, { room: room, players: {}, votes: {}, objections: [] }); return true; },
    watch: function (code, cb, interval) {
      var alive = true, ver = -1;
      function tick() { if (!alive) return; var a = read(code); if (!a) { cb(null); return; } if (a.ver !== ver) { ver = a.ver; cb({ room: a.room, players: a.players, votes: a.votes, objections: a.objections }); } }
      var t = setInterval(tick, 300); tick();
      return function () { alive = false; clearInterval(t); };
    },
    patch: async function (code, p) { var a = read(code); if (!a) return; Object.keys(p).forEach(function (key) { setPath(a.room, key, p[key]); }); write(code, a); },
    setPlayer: async function (code, pid, data) { var a = read(code); if (!a) return; if (data === null) delete a.players[pid]; else a.players[pid] = Object.assign({}, a.players[pid] || {}, data); write(code, a); },
    setVote: async function (code, pid, data) { var a = read(code); if (!a) return; a.votes[pid] = Object.assign({}, a.votes[pid] || {}, data); write(code, a); },
    setSlots: async function (code, pid, ch) { var a = read(code); if (!a || !a.players[pid]) return; var sl = a.players[pid].slots = a.players[pid].slots || {}; Object.keys(ch).forEach(function (k) { if (ch[k] === null) delete sl[k]; else sl[k] = ch[k]; }); write(code, a); },
    addObjection: async function (code, data) { var a = read(code); if (!a) return; a.objections.unshift(data); a.objections = a.objections.slice(0, 20); write(code, a); }
  };
}

/* 앱스크립트 주소로 열었으면 앱스크립트, 버셀 주소(채쌤)면 파이어베이스, 둘 다 아니면 이 기기 체험 */
/* 다른 선생님 앱스크립트 주소: Code.gs에 파이어베이스 설정을 넣었으면 파이어베이스, 아니면 앱스크립트에 저장해요. */
var IS_GAS = window.COURT_STORE === 'gas' && window.google && google.script && google.script.run;
var SITE_FB = window.FIREBASE_CONFIG || null;
var store = IS_GAS ? GasStore() : SITE_FB ? FirebaseStore(SITE_FB) : LocalStore();

/* ================================================================
   앱 상태
   ================================================================ */
var S = {
  view: null, code: null, data: null, unwatch: null,
  pid: lsGet('court_pid', null) || (function () { var p = rid(12); lsSet('court_pid', p); return p; })(),
  setup: null, main: null, stu: null
};
function stopWatch() { if (S.unwatch) { S.unwatch(); S.unwatch = null; } }
function room() { return S.data && S.data.room; }
function live() { return (room() && room().live) || {}; }
function cfg() { return (room() && room().config) || {}; }
function curStepIdx() { return Math.max(0, (live().step || 1) - 1); }
function timerLeft(t) { if (!t) return 0; return t.endAt ? Math.max(0, t.endAt - now()) : (t.remain || 0); }
function plist() {
  var p = (S.data && S.data.players) || {}, U = S.view === 'student' && S.stu, t = now();
  return Object.keys(p).map(function (id) {
    var x = Object.assign({ id: id }, p[id]);
    if (U && id === S.pid && U.pend) {   // 방금 누른 칸은 저장소에 반영되기 전에도 바로 보여 줍니다
      var sl = Object.assign({}, x.slots || {});
      Object.keys(U.pend).forEach(function (k) { var c = U.pend[k]; if (t - c.at < 8000) { if (c.v === null) delete sl[k]; else sl[k] = c.v; } });
      x.slots = sl;
    }
    return x;
  });
}
function members(side) { return plist().filter(function (x) { return x.team === side; }).sort(function (a, b) { return (a.teamAt || 0) - (b.teamAt || 0); }); }
function jurors() { return members('jury'); }
function stenos() { return members('steno'); }
/* 팀 작전판 쪽지: 같은 팀에게만 보여요 */
function memoList(side) { var M = (room() && room().memo) || {}; return Object.keys(M).map(function (k) { return M[k] ? Object.assign({ id: k }, M[k]) : null; }).filter(function (x) { return x && x.side === side; }).sort(function (a, b) { return b.t - a.t; }); }
/* 근거 자료: 입론 담당 학생이 넣고, 그 입론이 시작되면 상대 팀 · 배심원 · 칠판에 공개돼요. */
var EV_TYPES = ['역사적 사실', '실험 결과', '통계 수치', '전문가의 의견', '일반적 여론이나 상식', '기타'];
function evidList() {
  var E = (room() && room().evid) || {}, out = Object.keys(E).map(function (k) { return E[k] && E[k].kind !== 'arg' ? Object.assign({ id: k }, E[k]) : null; }).filter(function (x) { return x; });
  /* 입론 정리의 근거도 근거 자료로 보여요. 그 입론이 시작되면 상대 팀 · 배심원 · 칠판에 공개돼요. */
  ['pro', 'con'].forEach(function (sd) { ['ip1', 'ip2'].forEach(function (sl) { var A = argOf(sd, sl); if (A) A.gs.forEach(function (g, k) { if (g && g.x) out.push({ id: 'arg_' + sd + '_' + sl + '_' + k, fromArg: true, side: sd, slot: sl, type: g.t || '기타', title: g.x, src: g.s || '', name: A.name, by: A.by, at: k }); }); }); });
  return out.sort(function (a, b) { return (ipStep(a.side, a.slot) - ipStep(b.side, b.slot)) || ((a.at || 0) - (b.at || 0)); });
}
function ipStep(side, slot) { for (var i = 0; i < STEPS.length; i++) if (STEPS[i].side === side && STEPS[i].slot === slot) return i; return -1; }
function evidOpen(e) { var L = live(); return L.phase === 'verdict' || (L.phase === 'debate' && ipStep(e.side, e.slot) <= curStepIdx()); }
function evidSeen(side) { return evidList().filter(function (e) { return (side && e.side === side) || evidOpen(e); }); }
function evidNo(e) { var n = 0, all = evidList(); for (var i = 0; i < all.length; i++) { if (all[i].side === e.side) n++; if (all[i].id === e.id) break; } return SIDE_NAME[e.side] + ' 자료 ' + n; }
function evidCanAdd(side) {
  var L = live(); if (L.phase === 'verdict') return [];
  return ['ip1', 'ip2'].filter(function (sl) { var o = slotOwner(side, sl); return o && o.id === S.pid && (L.phase !== 'debate' || curStepIdx() <= ipStep(side, sl)); });
}
/* 입론 정리: 입론 칸을 직접 고른 학생이 주장 · 이유 · 근거를 정리해요. 자동 배정된 칸은 지금처럼 속기사가 적어요.
   반대 신문식은 쟁점별로 한 줄씩, 고전적 토론은 입론 하나에 한 묶음이에요. 칸: i 쟁점 번호, c 주장, r 이유, g 근거. */
function argKey(side, slot) { return side + '_' + slot; }
function argRaw(side, slot) { return ((room() && room().evid) || {})['arg_' + argKey(side, slot)] || null; }
function argAll() { var E = (room() && room().evid) || {}; return Object.keys(E).filter(function (k) { return /^arg_/.test(k) && E[k]; }).map(function (k) { return [k, E[k]]; }); }
function selfChosen(side, slot, pid) { return (((room() && room().autoSlot) || {})[argKey(side, slot)]) !== pid; }
function argMine(side) { return ['ip1', 'ip2'].filter(function (sl) { var o = slotOwner(side, sl); return o && o.id === S.pid && selfChosen(side, sl, S.pid); }); }
function argEditable(side, slot) { var L = live(); return L.phase === 'lobby' || (L.phase === 'debate' && curStepIdx() < ipStep(side, slot)); }
/* 입론 정리 한 묶음: d 용어 정의(있으면), c 주장, rs 이유 여러 개, gs 근거 여러 개({t 종류, x 내용}). 예전 쟁점별 칸(rows)도 읽어요. */
function argNorm(A) {
  if (!A) return null;
  if (A.rows) {
    var R = A.rows.filter(function (r) { return r && (r.c || r.r || r.g); });
    return { d: null, c: R.map(function (r) { return r.c; }).filter(Boolean).join(' '), rs: R.map(function (r) { return r.r; }).filter(Boolean), gs: R.map(function (r) { return r.g; }).filter(Boolean).map(function (x) { return { t: '', x: x }; }), p: '', e: A.e || '' };
  }
  return { d: A.d || null, c: A.c || '', rs: (A.rs || []).filter(Boolean), gs: (A.gs || []).filter(function (g) { return g && g.x; }), p: A.p || '', e: A.e || '' };   // p: 반론에 대한 고려 (입론하는 학생만 봐요), e: 기타 (속기사가 적어요)
}
function argOf(side, slot) {
  var A = argRaw(side, slot), o = slotOwner(side, slot);
  if (!A || !o || A.by !== o.id) return null;
  var N = argNorm(A);
  return N.d || N.c || N.rs.length || N.gs.length ? Object.assign({}, A, N) : null;
}
function argNow() {
  var L = live(); if (L.phase !== 'debate') return null;
  var s = STEPS[curStepIdx()]; if (!s || s.kind !== '입론') return null;
  var A = argOf(s.side, s.slot); return A ? { side: s.side, slot: s.slot, s: s, A: A } : null;
}
/* 반대 측의 용어 정의는 개론서대로 '대체 정의'라고 해요. */
function defName(side) { return side === 'con' ? '대체 정의' : '용어 정의'; }
function argItems(N) {
  var out = [];
  if (N.d) out.push([defName(N.side), N.d]);
  if (N.c) out.push(['주장', N.c]);
  N.rs.forEach(function (r, k) { out.push(['이유' + (N.rs.length > 1 ? ' ' + NUMS[k] : ''), r]); });
  N.gs.forEach(function (g, k) { out.push(['근거' + (N.gs.length > 1 ? ' ' + NUMS[k] : ''), (g.t ? '[' + g.t + '] ' : '') + g.x + (g.s ? ' (출처: ' + g.s + ')' : '')]); });
  if (N.e) out.push(['기타', N.e]);
  return out;
}
function argHtml(N, fs) {
  return '<div style="display:flex;flex-direction:column;gap:3px">' + argItems(N).map(function (x) {
    return '<span style="font-size:' + fs + 'px;line-height:1.45"><b class="g11b" style="font-weight:400;color:#8A6418;margin-right:5px">' + x[0] + '</b>' + esc(x[1]) + '</span>';
  }).join('') + '</div>';
}
function evidItem(e, mySide, small) {
  var mine = !e.fromArg && e.by === S.pid && !evidOpen(e), col = e.side === 'pro' ? ['#E3E9EE', '#34495C'] : ['#F1E2DF', '#6A3434'];
  var state = e.side !== mySide ? '' : evidOpen(e) ? '<span class="small" style="color:#4E7A4A;font-size:12px">공개됨</span>' : '<span class="small muted" style="font-size:12px">우리 팀만</span>';
  return '<div class="notch box" style="padding:' + (small ? '7px 10px' : '9px 12px') + ';display:flex;flex-direction:column;gap:3px;flex-shrink:0">' +
    '<div style="display:flex;align-items:center;gap:6px"><span class="g11b" style="font-size:13px;padding:2px 6px;background:' + col[0] + ';color:' + col[1] + ';box-shadow:inset 0 0 0 2px ' + col[1] + '">' + evidNo(e) + '</span><span class="g11b" style="font-size:13px">[' + esc(e.type) + ']</span>' + state +
    '<span class="small muted" style="margin-left:auto;font-size:12px">' + SLOT_NAME[e.slot] + ' · ' + esc(e.name || '') + '</span>' + (mine ? '<button class="tog notch" data-act="evRm" data-id="' + e.id + '" aria-label="지우기" style="height:24px;padding:0 7px;font-size:12px">×</button>' : '') + '</div>' +
    '<div style="font-size:' + (small ? 15 : 16) + 'px;line-height:1.45">' + esc(e.title) + '</div>' +
    (e.src ? '<div class="small muted" style="font-size:13px">출처: ' + esc(e.src) + '</div>' : '') + '</div>';
}
/* 속기 기록: 이 단계의 질문 · 답변 · 발언 요지 */
function stepRecords(n) { var G = (room() && room().log) || {}; return Object.keys(G).map(function (k) { return G[k] ? Object.assign({ id: k }, G[k]) : null; }).filter(function (x) { return x && x.step === n && (x.type === 'q' || x.type === 'ans' || x.type === 'say'); }).sort(function (a, b) { return a.t - b.t; }); }
function slotOwner(side, slot) {
  var best = null;
  members(side).forEach(function (m) { var t = m.slots && m.slots[slot]; if (t && (!best || t < best.t)) best = { m: m, t: t }; });
  return best ? best.m : null;
}
function ownedSlots(pid, side) { return sideSlots(side).filter(function (sl) { var o = slotOwner(side, sl); return o && o.id === pid; }); }
function slotCap(side) { return Math.max(1, Math.ceil(sideSlots(side).length / Math.max(1, members(side).length))); }
function porOf(side, pid) {
  if (side !== 'pro' && side !== 'con') return A.judge;
  var i = members(side).findIndex(function (m) { return m.id === pid; });
  return A[side + (i % 2 === 1 ? '2' : '1')];
}
function nmOf(m) { return m ? m.name : '빈칸'; }
function stepOwner(s) { return slotOwner(s.side, s.slot); }
function stepAnswerer(s) { return s.aSide ? slotOwner(s.aSide, s.aSlot) : null; }
function shortNm(m, side) { return m ? m.name : (side === 'pro' ? '찬' : '반'); }
function stepWho(s) {
  if (s.kind === '반대 신문') return SIDE_NAME[s.side] + ' ' + nmOf(stepOwner(s)) + ' → ' + SIDE_NAME[s.aSide] + ' ' + nmOf(stepAnswerer(s));
  return SIDE_NAME[s.side] + ' ' + nmOf(stepOwner(s)) + ' 발언';
}
function teamLine(side) { var ms = members(side); if (!ms.length) return '팀원 없음'; return ms.length <= 2 ? ms.map(function (m) { return m.name; }).join(' · ') : ms[0].name + ' 외 ' + (ms.length - 1) + '명'; }
function issueStats() {
  var board = cfg().board || BOARDS['정책'];
  var votes = (S.data && S.data.votes) || {};
  return board.map(function (name, i) {
    var up = 0, down = 0;
    Object.keys(votes).forEach(function (id) { var sh = votes[id].shields || {}; if (sh[i] === 'up') up++; else if (sh[i] === 'down') down++; });
    var jd = (live().judge || {})[i];
    if (jd === 'up' || jd === 'down') return { name: name, up: up, down: down, pct: jd === 'up' ? 100 : 0, status: jd === 'up' ? '입증' : '반박', judge: true };
    var pct = up + down ? Math.round(up / (up + down) * 100) : null;
    return { name: name, up: up, down: down, pct: pct, status: pct === null ? '판정 전' : (pct > 50 ? '입증' : pct < 50 ? '반박' : '팽팽') };
  });
}
function opinionPct() {   // 쟁점마다 비율을 낸 뒤 평균을 내요. 재판장이 정한 쟁점은 입증 100, 반박 0으로 넣고, 판정 전인 쟁점은 빼요.
  var ps = issueStats().map(function (s) { return s.pct; }).filter(function (p) { return p !== null; });
  return ps.length ? Math.round(ps.reduce(function (a, b) { return a + b; }, 0) / ps.length) : 50;
}
function curQuestion() { var q = live().question; return q && q.step === live().step ? q : null; }
/* 속기사가 질문 종류를 여러 개 켜면 stages에 모두 담겨요. stage는 가장 나중 단계예요. */
function qStages(x) { return x && x.stages && x.stages.length ? x.stages : x ? [x.stage] : []; }
function qLabel(x) { var a = qStages(x); return a.length > 1 ? a.map(function (t) { return t.replace(' 질문', ''); }).join(' + ') : a[0] || ''; }
function ladderStages() { var out = []; ladderItems().forEach(function (x) { out = out.concat(qStages(x)); }); return out; }
function ladderItems() { var l = live().ladder; return l && l.step === live().step ? (l.items || []) : []; }
function ladderCombo() {
  var it = ladderStages();
  var a = it.indexOf('확인 질문'), b = it.indexOf('검증 질문', a < 0 ? 0 : a);
  return (a >= 0 && b > a) ? 2 : 1;
}

/* ================================================================
   화면 전환
   ================================================================ */
function go(view, arg) {
  S.view = view;
  if (S.main && S.main.tick) { clearInterval(S.main.tick); }
  if (S.stu && S.stu.tick) { clearInterval(S.stu.tick); }
  ({ home: viewHome, setup: viewSetup, main: viewMain, join: viewJoin, student: viewStudent })[view](arg);
}

/* ---------- 홈 ---------- */
function viewHome() {
  stopWatch();
  setStage(1440, 810);
  var resumeT = lsGet('court_teacher', null), resumeS = lsGet('court_student', null);
  $('#stage').innerHTML =
    '<img class="px abs" src="' + A.scene + '" alt="" style="left:0;top:0;width:1440px;height:1164px;object-fit:cover;opacity:.55">' +
    '<div class="abs notch pf" style="left:420px;top:118px;width:600px;padding:39px 48px;display:flex;flex-direction:column;align-items:center;gap:18px">' +
      '<img class="px" src="' + A.judge + '" alt="" style="width:96px;height:96px;box-shadow:0 0 0 3px #3A2418">' +
      '<div class="g11b" style="font-size:64px;line-height:1;letter-spacing:6px">토론 대법정</div>' +
      '<div style="transform:rotate(-4deg);margin-top:-3px"><div class="g11b fx-slam" style="color:#B8382E;font-size:32px;line-height:32px;height:56px;padding:0 18px;display:flex;align-items:center;justify-content:center;background:#FBF6EA;box-shadow:inset 0 0 0 3px #B8382E,inset 0 0 0 6px #FBF6EA,inset 0 0 0 8px #B8382E"><span id="stampTxt" style="display:block;position:relative;top:2px">이의 있음!</span></div></div>' +
      '<div class="t22 muted">반대 신문식(CEDA) 토론 게임</div>' +
      '<div style="display:flex;gap:15px;margin-top:12px;width:100%">' +
        '<button class="pb notch b-brass" data-act="teacher" style="flex:1;height:72px;font-size:22px">선생님 · 재판 열기</button>' +
        '<button class="pb notch b-slate" data-act="student" style="flex:1;height:72px;font-size:22px">학생 · 입장하기</button>' +
      '</div>' +
      (resumeT ? '<button class="pb notch b-paper" data-act="resumeT" style="width:100%">진행 중인 재판 이어 하기 (입장 번호 ' + esc(resumeT) + ')</button>' : '') +
      (resumeS ? '<button class="pb notch b-paper" data-act="resumeS" style="width:100%">' + esc(resumeS.name) + ' 학생으로 다시 입장 (' + esc(resumeS.code) + ')</button>' : '') +
      '<div class="small muted">' + (store.kind === '이 기기(체험용)' ? '체험 모드: 이 기기 안에서만 돼요. · ' : '') + 'CHAESSAEM</div>' +
    '</div>';
  $('#stage').onclick = function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.dataset.act;
    if (a === 'teacher') go('setup');
    if (a === 'student') go('join');
    if (a === 'resumeT') { S.code = resumeT; go('main'); }
    if (a === 'resumeS') { S.code = resumeS.code; go('student', resumeS); }
  };
  if (param('code') && !S.autoJoin) { S.autoJoin = true; go('join'); }
}
function copyText(t) {
  function ok() { toast('주소를 복사했어요.'); }
  if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, function () { prompt('이 주소를 복사하세요.', t); });
  else prompt('이 주소를 복사하세요.', t);
}

/* ---------- 토론 준비 (교사) ---------- */
function viewSetup() {
  stopWatch();
  setStage(1440, 900);
  var st = S.setup = S.setup || { topic: '', type: '정책', sub: '도입형', time: '1차시', format: 'ceda', vf: 'ceda' };
  if (!st.vf) st.vf = 'ceda';
  var useLD = function () { return st.type === '가치' && st.vf === 'ld'; };   // 가치 논제는 반대 신문식(기본)이나 링컨 더글러스 중에서 골라요
  if (!st.format) st.format = 'ceda';
  $('#stage').innerHTML =
    '<img class="px abs" src="' + A.scene + '" alt="" style="left:0;top:-60px;width:1440px;height:1164px;object-fit:cover;opacity:.22">' +
    '<header class="abs notch pf" style="left:12px;top:12px;width:1416px;height:84px;padding:12px 24px;display:flex;align-items:center;gap:18px">' +
      '<img class="px" src="' + A.judge + '" alt="" style="width:60px;height:60px;box-shadow:0 0 0 3px #3A2418">' +
      '<span class="g11b" style="font-size:28px;color:#8A6418">토론 대법정</span><span class="g11b" style="font-size:16px;line-height:16px;height:28px;padding:0 8px;display:inline-flex;align-items:center;color:#B8382E;box-shadow:inset 0 0 0 2px #B8382E;transform:rotate(-3deg)"><span id="stampTxt2" style="display:block;position:relative;top:1px">이의 있음!</span></span><span class="g11b t22" style="margin-left:6px">토론 준비</span>' +
      '<button class="pb notch b-paper" data-act="home" style="margin-left:auto">처음으로</button>' +
    '</header>' +
    '<section class="abs notch pp" style="left:12px;top:111px;width:700px;height:456px;padding:21px 24px;display:flex;flex-direction:column;gap:12px">' +
      '<label for="topic" class="g11b" style="font-size:28px">① 논제</label>' +
      '<input id="topic" class="field notch g11b" style="height:60px" placeholder="반려동물 보유세를 부과해야 한다." value="' + esc(st.topic) + '">' +
      '<div class="g11b t22" style="margin-top:3px">논제 진술 점검</div>' +
      '<div id="checks" style="display:flex;flex-direction:column;gap:9px"></div>' +
    '</section>' +
    '<section class="abs notch pp" style="left:12px;top:582px;width:700px;height:306px;padding:21px 24px;display:flex;flex-direction:column;gap:9px">' +
      '<span class="g11b" style="font-size:28px">② 근거 자료</span>' +
      '<div style="font-size:20px;line-height:1.5">근거 자료는 <b class="g11b">입론을 맡은 학생</b>이 자기 화면의 [입론 정리] 탭에서 근거와 함께 넣어요.</div>' +
      '<div style="display:flex;flex-direction:column;gap:6px;font-size:16px;line-height:1.5">' +
        '<div class="notch box" style="padding:7px 12px">근거마다 종류(역사적 사실 · 통계 수치 등)를 고르고, 내용과 출처를 적어요.</div>' +
        '<div class="notch box" style="padding:7px 12px">준비하는 동안은 우리 팀만 보고, 그 입론이 시작되면 상대 팀 · 배심원 · 칠판에 공개돼요.</div>' +
        '<div class="notch box" style="padding:7px 12px">공개된 자료는 반대 신문에서 신뢰성을 따질 수 있고, 판결문에도 남아요.</div>' +
      '</div>' +
    '</section>' +
    '<section class="abs notch pf" style="left:727px;top:111px;width:701px;height:288px;padding:21px 24px;display:flex;flex-direction:column;gap:12px" id="typeBox"></section>' +
    '<section class="abs notch pf" style="left:727px;top:414px;width:701px;height:246px;padding:21px 24px;display:flex;flex-direction:column;gap:12px" id="timeBox"></section>' +
    '<section class="abs notch pf" style="left:727px;top:675px;width:701px;height:213px;padding:21px 24px;display:flex;align-items:center;gap:24px">' +
      '<div class="notch box" style="padding:15px 21px;text-align:center;width:220px"><div class="small muted">학생 입장 번호</div><div class="g14" style="font-size:42px;line-height:1.2;color:#8A6418">----</div><div class="small muted">토론 시작을 누르면 생겨요.</div></div>' +
      '<button class="pb notch b-brass" data-act="start" style="flex:1;height:96px;font-size:42px">토론 시작 ▶</button>' +
    '</section>';
  function drawChecks() {
    $('#checks').innerHTML = checkTopic(st.topic, st.type).map(function (c) {
      var ok = c[0] === true, info = c[0] === null;
      var box = 'width:33px;height:33px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-family:G11B,monospace;font-size:22px;box-shadow:inset 0 0 0 3px #3A2418;' +
        (info ? 'background:#F0D58A;color:#5A3E0E' : ok ? 'background:#9DBE95;color:#2E4A2A' : 'background:#F1E2DF;color:#8A4B4B');
      return '<div style="display:flex;align-items:center;gap:12px;font-size:22px"><span style="' + box + '">' + (info ? '!' : ok ? '✓' : '✕') + '</span><span>' + esc(c[1]) + '</span></div>';
    }).join('');
  }
  function drawType() {
    var board = BOARDS[st.type];
    $('#typeBox').innerHTML = '<span class="g11b" style="font-size:28px;color:#8A6418">③ 논제 유형</span>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">' +
      [['정책', '~해야 한다'], ['가치', '옳다·바람직하다'], ['사실', '~이다']].map(function (t) {
        return '<button class="tog notch' + (st.type === t[0] ? ' on' : '') + '" data-act="type" data-v="' + t[0] + '" style="height:72px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px"><span class="g11b t22">' + t[0] + ' 논제</span><span class="small">' + t[1] + '</span></button>';
      }).join('') + '</div>' +
      (st.type === '정책' ? '<div style="display:flex;gap:9px">' + ['도입형', '폐지형', '조정형', '대체형'].map(function (s) { return '<button class="tog notch' + (st.sub === s ? ' on' : '') + '" data-act="sub" data-v="' + s + '" style="height:45px;padding:0 15px;font-size:22px">' + s + '</button>'; }).join('') + '</div>' : '<div style="height:45px;display:flex;align-items:center;font-size:18px;color:#6A5646">' + (st.type === '가치' ? (useLD() ? '가치 논제를 링컨 더글러스 토론(1:1)으로 진행해요.' : '가치 논제를 반대 신문식 토론으로 진행해요.') + ' 아래 ④에서 바꿀 수 있어요.' : '사실 논제는 입론 모형이 따로 없어요.') + '</div>') +
      '<div style="font-size:22px;color:#8A6418">▶ ' + (st.type === '정책' ? modelOf(st.type, st.sub) + ' · 필수 쟁점: ' + board.join('·') : useLD() ? '입증 책임 없음 · 배심원이 가치 판정' : '필수 쟁점(제안): ' + board.join('·')) + '</div>';
  }
  function drawTime() {
    var d = DUR[st.time], ld = useLD(), dl = DUR_LD[st.time], mm = function (x) { return mmss(x * 1000); };
    $('#timeBox').innerHTML = '<span class="g11b" style="font-size:28px;color:#8A6418">④ 토론 방식 · 시간</span>' +
      (st.type === '가치' ? '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">' + [['ceda', '반대 신문식 토론', '인원 자유 · 필수 쟁점'], ['ld', '링컨 더글러스 토론', '1:1 · 가치 판정']].map(function (f) { return '<button class="tog notch' + (st.vf === f[0] ? ' on' : '') + '" data-act="vf" data-v="' + f[0] + '" style="height:72px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:8px"><span class="g11b t22">' + f[1] + '</span><span class="small">' + f[2] + '</span></button>'; }).join('') + '</div>' : '<div class="notch" style="height:72px;background:#FBF1D6;box-shadow:inset 0 0 0 3px #3A2418,inset 0 0 0 6px #D9B45A;padding:0 21px;display:flex;align-items:center;gap:18px">' + (ld ? '<span class="g11b t22">링컨 더글러스 토론</span><span class="t22" style="color:#6A5646">가치 논제 · 1:1</span><span class="small muted" style="margin-left:auto;text-align:right;line-height:1.6">팀마다 토론자 1명<br>나머지는 작전 지원으로 함께해요.</span>' : '<span class="g11b t22">CEDA 토론</span><span class="t22" style="color:#6A5646">반대 신문식 · 인원 자유</span><span class="small muted" style="margin-left:auto;text-align:right;line-height:1.6">2:2도, 반 전체 반반도 OK<br>팀마다 발언 6칸을 나눠 맡아요.</span>') + '</div>') +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">' +
      ['15분', '1차시', '2차시'].map(function (t) { return '<button class="tog notch' + (st.time === t ? ' on' : '') + '" data-act="time" data-v="' + t + '" style="height:45px;font-size:22px">' + t + '</button>'; }).join('') +
      '</div>' +
      '<div class="small muted">' + (ld ? '찬성 입론 ' + mm(dl[0]) + ' · 반대 입론 ' + mm(dl[2]) + ' · 반대 신문 ' + mm(dl[1]) + ' · 반박 ' + mm(dl[4]) + ' · ' + mm(dl[5]) + ' · ' + mm(dl[6]) + ' (총 7단계)' : '입론 ' + mmss(d['입론'] * 1000) + ' · 반대 신문 ' + mmss(d['반대 신문'] * 1000) + ' · 반박 ' + mmss(d['반박'] * 1000) + ' (총 12단계)') + '</div>';
  }
  drawChecks(); drawType(); drawTime();
  $('#topic').addEventListener('input', function (e) { st.topic = e.target.value; drawChecks(); });
  $('#stage').onclick = async function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    var a = b.dataset.act;
    if (a === 'home') return go('home');
    if (a === 'type') { st.type = b.dataset.v; drawType(); drawChecks(); drawTime(); }
    if (a === 'sub') { st.sub = b.dataset.v; drawType(); }
    if (a === 'time') { st.time = b.dataset.v; drawTime(); }
    if (a === 'fmt') { st.format = b.dataset.v; drawTime(); }
    if (a === 'vf') { st.vf = b.dataset.v; drawType(); drawTime(); }
    if (a === 'start') {
      if (!st.topic.trim()) { toast('논제를 먼저 적어 주세요.'); $('#topic').focus(); return; }
      b.textContent = '여는 중…';
      var code, ok = false;
      for (var i = 0; i < 8 && !ok; i++) {
        code = String(1000 + Math.floor(Math.random() * 9000));
        try { ok = await store.create(code, newRoom(code, st)); } catch (err) { toast('저장소에 연결하지 못했어요. 설정을 확인해 주세요.'); b.textContent = '토론 시작 ▶'; return; }
      }
      S.code = code; lsSet('court_teacher', code);
      go('main');
    }
  };
}
function newRoom(code, st) {
  var y = new Date().getFullYear(), ld = st.type === '가치' && st.vf === 'ld';
  return {
    code: code, createdAt: now(),
    config: { topic: st.topic.trim(), type: st.type, sub: st.sub, model: st.type === '정책' ? modelOf(st.type, st.sub) : ld ? '링컨 더글러스 토론' : '', board: ld ? BOARD_LD : BOARDS[st.type], format: ld ? 'ld' : 'ceda', time: st.time, dur: DUR[st.time], durs: ld ? DUR_LD[st.time] : null, caseNo: y + '토론' + code },
    live: { phase: 'lobby', step: 1, timer: null, scores: { pro: 0, con: 0 }, admits: { pro: 0, con: 0 }, tokens: { pro: 2, con: 2 }, question: null, ladder: null, timeout: null, timeoutReq: null, badges: {}, stepAdmit: null, verdict: null }
  };
}

/* ================================================================
   메인 법정 화면 (교사 · 전자칠판)
   ================================================================ */
function viewMain() {
  stopWatch();
  setStage(1440, 810);
  var M = S.main = { prev: {}, typed: '', typeT: null, fx: null, fxT: null };
  var plate = 'background:#F2CB6A;color:#2A1600;font-family:G11B,monospace;font-size:22px;line-height:1;box-shadow:inset 0 0 0 3px #3A2200,inset -3px -3px 0 3px #B98A2E';
  $('#stage').innerHTML =
    '<img class="px abs" src="' + A.scene + '" alt="도트 그래픽 법정" style="left:0;top:0;width:1002px;height:810px">' +
    '<span class="abs notch" style="left:298px;top:336px;padding:4px 9px 5px;' + plate + '">심판석</span>' +
    '<span class="abs notch" id="plPro" style="left:52px;top:470px;padding:6px 12px 7px;' + plate + '">찬성 측</span>' +
    '<span class="abs notch" id="plCon" style="left:832px;top:470px;padding:6px 12px 7px;' + plate + '">반대 측</span>' +
    '<div id="names"></div><div id="arrow"></div><div id="hud"></div>' +
    '<section aria-label="대사창" class="abs notch pf" style="left:9px;top:612px;width:984px;height:189px;padding:12px 15px 12px 12px;display:flex;gap:15px">' +
      '<div style="width:150px;height:150px;flex-shrink:0;position:relative;align-self:center"><img id="dPor" class="px" src="' + A.judge + '" alt="" style="width:150px;height:150px;box-shadow:inset 0 0 0 3px #3A2418;border:3px solid #3A2418"><span id="dName" style="position:absolute;left:0;right:0;bottom:0;height:30px;display:flex;align-items:center;justify-content:center;font-family:G11B,monospace;font-size:22px;line-height:1;box-shadow:inset 0 0 0 3px #3A2418;background:#E6D3A8">사회자</span></div>' +
      '<div style="flex:1;min-width:0;display:flex;flex-direction:column;justify-content:space-between;padding-top:3px">' +
        '<p id="dText" style="margin:0;font-size:22px;line-height:33px;min-height:99px"></p>' +
        '<div style="display:flex;justify-content:space-between;align-items:center;gap:9px"><div id="dRow" style="display:flex;align-items:center;gap:6px;min-width:0"></div>' +
        '<div style="display:flex;gap:9px;flex-shrink:0"><button class="pb notch b-brass" data-act="judge" id="judgeBtn" title="반대 신문에서 답변자가 오류를 인정했을 때 눌러요.">오류 인정</button><button class="pb notch b-wood" data-act="next" id="nextBtn">다음 ▶</button></div></div>' +
      '</div>' +
    '</section>' +
    '<section aria-label="심리 기록" class="abs notch pp" style="left:1011px;top:9px;width:420px;height:792px;padding:21px 21px 18px;display:flex;flex-direction:column;gap:12px">' +
      '<div style="display:flex;justify-content:space-between" class="small muted"><span>토론 대법정</span><span id="rCase"></span></div>' +
      '<div class="g11b" style="text-align:center;font-size:28px;line-height:1;padding-bottom:9px;border-bottom:3px solid #3A2418">심리 기록</div>' +
      '<div id="rTopic" class="notch box g11b" style="padding:12px 12px 10px;font-size:22px;line-height:33px"></div>' +
      '<div><div style="display:flex;justify-content:space-between;align-items:baseline;margin-bottom:6px"><span id="rIssH" class="g11b t22">필수 쟁점 · 입증 현황</span><span class="small muted">칸을 누르면 재판장 판정</span></div><div id="rIssues" style="display:flex;flex-direction:column;gap:9px"></div></div>' +
      '<div><div class="g11b t22" style="margin-bottom:6px">토론 절차</div><div id="rSteps" style="display:grid;grid-template-columns:repeat(3,1fr);gap:6px"></div></div>' +
      '<div id="rBadgeRow" style="display:flex;align-items:center;gap:8px"><span class="g11b t22" style="flex-shrink:0">업적</span><div id="rBadges" style="flex:1;display:grid;grid-template-columns:repeat(3,1fr);gap:6px"></div></div>' +
      '<div style="min-height:0;flex:1;display:flex;flex-direction:column;gap:6px"><div class="g11b t22">제출된 근거 자료</div><div id="rEvid" style="flex:1;min-height:0;overflow:hidden;display:flex;flex-direction:column;gap:4px"></div></div>' +
      '<div class="small muted" style="margin-top:auto;display:flex;justify-content:space-between"><span>CHAESSAEM</span><span style="display:flex;gap:6px"><button class="tog notch" data-act="fs" title="전체 화면 (F11)" style="height:30px;padding:0 9px;font-size:11px">전체 화면</button><button class="tog notch" data-act="exit" style="height:30px;padding:0 9px;font-size:11px">처음으로</button></span></div>' +
    '</section>' +
    '<div id="fx"></div><div id="fx2"></div><div id="ovl"></div>';

  $('#stage').onclick = function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    mainAction(b.dataset.act, b.dataset);
  };
  S.unwatch = store.watch(S.code, function (d) {
    if (!d) { toast('재판을 찾을 수 없어요. 6시간이 지나 사라졌을 수 있어요.'); lsSet('court_teacher', null); go('home'); return; }
    S.data = d; useFormat(); mainUpdate();
  }, store.poll ? store.poll.teacher : 1000);
  M.tick = setInterval(mainTick, 250);
  document.addEventListener('pointerdown', sndUnlock, true); document.addEventListener('keydown', sndUnlock, true);
}

function patch(p) { return store.patch(S.code, p).catch(function () { toast('저장하지 못했어요. 연결을 확인해 주세요.'); }); }
/* 재판 기록: 판결문에 들어갈 사건들을 하나씩 남겨요 (덮어쓰지 않게 칸마다 따로) */
/* 선생님이 취소한 이의는 빼고 세요. */
/* 숙의 시간 남은 횟수: 저장된 토큰과 실제로 쓴 기록 중 더 적은 쪽을 믿어요. */
function tokensLeft(side) {
  var tk = Object.assign({ pro: 2, con: 2 }, live().tokens), G = (room() && room().log) || {};
  var used = Object.keys(G).filter(function (k) { return G[k] && G[k].type === 'timeout' && G[k].side === side; }).length;
  return Math.max(0, Math.min(tk[side], 2 - used));
}
function objList() { var off = (room() && room().objOff) || {}; return (S.data.objections || []).filter(function (o) { return !(o.id && off[o.id]); }); }
function objPanelHtml() {
  var off = (room() && room().objOff) || {}, all = (S.data.objections || []).slice(0, 12);
  var hm = function (t) { var d = new Date(t); return [d.getHours(), d.getMinutes(), d.getSeconds()].map(function (x) { return String(x).padStart(2, '0'); }).join(':'); };
  return '<div class="abs notch pf" role="dialog" aria-label="이의 기록" style="left:250px;top:110px;width:700px;max-height:520px;padding:18px 21px;display:flex;flex-direction:column;gap:10px;z-index:30">' +
    '<div style="display:flex;justify-content:space-between;align-items:center"><span class="g11b t22">이의 기록</span><button class="pb notch b-paper" data-act="objList" style="height:38px;padding:0 14px;font-size:16px">닫기</button></div>' +
    '<div class="small muted">잘못 누른 이의는 [취소]를 눌러요. 취소하면 점수판과 판결문에서 빠져요.</div>' +
    '<div style="overflow:auto;display:flex;flex-direction:column;gap:6px">' + (all.length ? all.map(function (o) {
      var gone = o.id && off[o.id], st = STEPS[(o.step || 1) - 1] || STEPS[0];
      return '<div class="notch box" style="padding:8px 12px;display:flex;align-items:center;gap:10px;' + (gone ? 'opacity:.5' : '') + '"><span class="small muted" style="width:70px">' + hm(o.at) + '</span>' +
        '<span style="flex:1;font-size:16px">' + NUMS[(o.step || 1) - 1] + ' ' + st.kind + ' · <b>배심원 ' + esc(o.name || '') + '</b> · ' + esc(o.reason || '') + ' → ' + (o.target === 'pro' ? '찬성 측' : '반대 측') + '</span>' +
        (gone ? '<span class="small muted">취소됨</span>' : o.id ? '<button class="pb notch b-paper" data-act="objOff" data-id="' + o.id + '" style="height:36px;padding:0 12px;font-size:15px">취소</button>' : '') + '</div>';
    }).join('') : '<div class="muted">아직 이의가 없어요.</div>') + '</div></div>';
}
function logPatch(ev, p) { p = p || {}; p['log.' + now().toString(36) + rid(4)] = Object.assign({ t: now() }, ev); return p; }
function startTimerFor(stepNo) { var sec = stepDur(stepNo - 1); return { id: now().toString(36), dur: sec * 1000, endAt: now() + sec * 1000, remain: sec * 1000 }; }

function mainAction(a, ds) {
  var L = live();
  if (a === 'exit') { if (S.main.exitArm && now() - S.main.exitArm < 3000) { go('home'); } else { S.main.exitArm = now(); toast('한 번 더 누르면 처음 화면으로 가요. 재판은 그대로 남아 있어요.'); } return; }
  if (a === 'open') {
    if (!members('pro').length || !members('con').length) { toast((members('pro').length ? '반대' : '찬성') + ' 팀에 학생이 없어요. 팀이 생기면 개정할 수 있어요.'); return; }
    var filled = autoFill();
    var op = logPatch({ type: 'open' }, { 'live.phase': 'debate', 'live.step': 1, 'live.timer': startTimerFor(1), 'live.ladder': { step: 1, items: [] } }); logPatch({ type: 'step', n: 1 }, op);
    patch(op);
    if (filled) toast('빈 발언 칸 ' + filled + '개를 팀원에게 자동으로 나눴어요.');
    setTimeout(function () { fxCutin(1); }, filled ? 600 : 0); return;
  }
  if (a === 'prepBlank') { var pc = cfg(); openPrep({ topic: pc.topic, caseNo: pc.caseNo }, prepName(pc)); return; }
  if (a === 'fill') { var n = autoFill(); toast(n ? '빈 발언 칸 ' + n + '개를 채웠어요.' : '빈 칸이 없어요.'); return; }
  if (a === 'fs') {   // 칠판 화면을 꽉 채워요. 16:9 화면이면 옆 빈 곳이 사라져요.
    var de = document.documentElement, fsOn = document.fullscreenElement || document.webkitFullscreenElement;
    var fsNo = function () { toast('이 화면에서는 전체 화면을 열 수 없어요. 키보드의 F11을 눌러 주세요.'); };
    try {
      if (fsOn) (document.exitFullscreen || document.webkitExitFullscreen).call(document);
      else { var rq = (de.requestFullscreen || de.webkitRequestFullscreen); if (!rq) fsNo(); else { var pr = rq.call(de); if (pr && pr.catch) pr.catch(fsNo); } }
    } catch (er) { fsNo(); }
    return;
  }
  if (a === 'clearSlot') { var ow = slotOwner(ds.side, ds.slot); if (ow) { var ch = {}; (isLD() ? sideSlots(ds.side) : [ds.slot]).forEach(function (k) { ch[k] = null; }); store.setSlots(S.code, ow.id, ch); } return; }
  if (a === 'issue') {
    var jg = Object.assign({}, L.judge || {}), cur = jg[ds.i];
    jg[ds.i] = cur === 'up' ? 'down' : cur === 'down' ? null : 'up';
    patch({ 'live.judge': jg }); return;
  }
  if (a === 'pause') {
    var t = L.timer; if (!t) return;
    if (t.endAt) patch({ 'live.timer': { id: t.id || null, dur: t.dur, endAt: null, remain: Math.max(0, t.endAt - now()) } });
    else patch({ 'live.timer': { id: t.id || null, dur: t.dur, endAt: now() + (t.remain || 0), remain: t.remain } });
    return;
  }
  if (a === 'jump') { if (L.phase !== 'debate') { toast('개정한 뒤에 절차를 옮길 수 있어요.'); return; } goStep(Number(ds.n)); return; }
  if (a === 'next') {
    if (L.phase === 'lobby') return mainAction('open', {});
    if (L.phase === 'verdict') return;
    if ((L.step || 1) >= STEPS.length) { finishTrial(); return; }
    goStep((L.step || 1) + 1);
    return;
  }
  if (a === 'objList') { S.main.objOpen = !S.main.objOpen; mainUpdate(); return; }
  if (a === 'objOff') { var op = {}; op['objOff.' + ds.id] = true; op['log.o' + ds.id] = null; store.patch(S.code, op); toast('이의를 취소했어요.'); return; }
  if (a === 'judge') {
    var s = STEPS[curStepIdx()];
    if (L.phase !== 'debate' || s.kind !== '반대 신문') { toast('오류 인정은 반대 신문 단계에서 써요.'); return; }
    var side = s.side, combo = ladderCombo(), gain = 20 * combo;
    var sc = Object.assign({ pro: 0, con: 0 }, L.scores), ad = Object.assign({ pro: 0, con: 0 }, L.admits), bd = Object.assign({}, L.badges);
    sc[side] += gain; ad[side] += 1;
    var newBadge = null;
    if (!bd.first) { bd.first = side; newBadge = '첫 인정 요구 성공'; sc[side] += 50; }
    if (combo === 2 && !bd.combo) { bd.combo = side; sc[side] += 50; newBadge = newBadge ? newBadge + ' · 연쇄 질문왕' : '연쇄 질문왕'; }
    var sa = L.stepAdmit && L.stepAdmit.step === L.step ? L.stepAdmit.count + 1 : 1;
    var jp = logPatch({ type: 'admit', step: L.step, side: side, gain: gain, combo: combo }, { 'live.scores': sc, 'live.admits': ad, 'live.badges': bd, 'live.stepAdmit': { step: L.step, count: sa } });
    if (newBadge) logPatch({ type: 'badge', name: newBadge, side: side }, jp);
    patch(jp);
    fxJudge(side, gain, combo, newBadge);
    return;
  }
  if (a === 'grant') {
    var rq = L.timeoutReq; if (!rq) return;
    /* 앱스크립트는 저장이 늦게 보여서 [허락]을 두 번 누르면 두 번 허락됐어요. 같은 요청은 한 번만 받아요. */
    var MM = S.main; MM.reqDone = MM.reqDone || {};
    if (MM.reqDone[rq.at]) return;
    MM.reqDone[rq.at] = true;
    var tk = Object.assign({ pro: 2, con: 2 }, L.tokens); tk[rq.side] = tokensLeft(rq.side);
    if (tk[rq.side] <= 0) { patch({ 'live.timeoutReq': null }); L.timeoutReq = null; mainUpdate(); toast('숙의 시간 토큰이 없어요.'); return; }
    tk[rq.side]--;
    var t2 = L.timer, paused = t2 ? { id: t2.id || null, dur: t2.dur, endAt: null, remain: t2.endAt ? Math.max(0, t2.endAt - now()) : t2.remain } : null;
    var tov = { side: rq.side, endAt: now() + 60000 };
    patch(logPatch({ type: 'timeout', step: L.step, side: rq.side }, { 'live.tokens': tk, 'live.timeoutReq': null, 'live.timeout': tov, 'live.timer': paused }));
    L.tokens = tk; L.timeoutReq = null; L.timeout = tov; L.timer = paused; mainUpdate();   // 저장을 기다리지 않고 화면부터 바꿔요
    return;
  }
  if (a === 'deny') { if (L.timeoutReq) { S.main.reqDone = S.main.reqDone || {}; S.main.reqDone[L.timeoutReq.at] = true; } patch({ 'live.timeoutReq': null }); L.timeoutReq = null; mainUpdate(); return; }
  if (a === 'endTimeout') { endTimeout(); return; }
  if (a === 'flip') { var v = Object.assign({}, L.verdict); v.winner = v.winner === 'pro' ? 'con' : 'pro'; v.flipped = true; patch({ 'live.verdict': v }); return; }
  if (a === 'report') { openReport(); return; }
  if (a === 'newTrial') { lsSet('court_teacher', null); S.setup = null; go('setup'); return; }
}
/* 빈 발언 칸을 가장 적게 맡은 팀원에게 차례로 나눠 줍니다. 채운 칸 수를 돌려줍니다. */
/* 링컨 더글러스 토론: 토론자가 없는 팀은 첫 팀원이 모든 칸을 맡아요. */
function autoFillLD() {
  var total = 0, ap = {};
  ['pro', 'con'].forEach(function (side) {
    var ms = members(side); if (!ms.length) return;
    var ow = slotOwner(side, 'ip1'), pick = ow || ms[0], ch = {};
    sideSlots(side).forEach(function (k, j) { if (slotOwner(side, k)) return; ch[k] = now() + j; total++; if (!ow) ap['autoSlot.' + argKey(side, k)] = pick.id; });
    if (Object.keys(ch).length) store.setSlots(S.code, pick.id, ch);
  });
  if (Object.keys(ap).length) patch(ap);
  return total;
}
function autoFill() {
  if (isLD()) return autoFillLD();
  var total = 0, ap = {};
  ['pro', 'con'].forEach(function (side) {
    var ms = members(side); if (!ms.length) return;
    var cnt = {}, add = {};
    ms.forEach(function (m) { cnt[m.id] = ownedSlots(m.id, side).length; });
    FILL_ORDER[side].forEach(function (sl) {
      if (slotOwner(side, sl)) return;
      var pick = ms.slice().sort(function (a, b) { return cnt[a.id] - cnt[b.id] || ms.indexOf(a) - ms.indexOf(b); })[0];
      cnt[pick.id]++; (add[pick.id] = add[pick.id] || []).push(sl); total++;
    });
    Object.keys(add).forEach(function (pid) {
      var ch = {}; add[pid].forEach(function (k, j) { ch[k] = now() + j; ap['autoSlot.' + argKey(side, k)] = pid; });
      store.setSlots(S.code, pid, ch);   // 새로 맡기는 칸만 더해서, 학생이 방금 고른 칸을 덮어쓰지 않아요
    });
  });
  if (Object.keys(ap).length) patch(ap);   // 자동으로 맡긴 칸은 표시해 둬요 (입론 정리 칸은 직접 고른 학생만)
  return total;
}
function goStep(n) {
  var L = live(), prevIdx = curStepIdx(), prev = STEPS[prevIdx], bd = Object.assign({}, L.badges), newBadge = null;
  if (prev.kind === '반대 신문' && !(L.stepAdmit && L.stepAdmit.step === L.step && L.stepAdmit.count > 0) && ladderItems().length > 0 && !bd.defense) {
    bd.defense = prev.aSide; newBadge = '철벽 답변';
  }
  var p = { 'live.step': n, 'live.timer': startTimerFor(n), 'live.ladder': { step: n, items: [] }, 'live.badges': bd, 'live.timeout': null };
  if (newBadge) { var sc = Object.assign({ pro: 0, con: 0 }, L.scores); sc[bd.defense] += 50; p['live.scores'] = sc; logPatch({ type: 'badge', name: newBadge, side: bd.defense }, p); }
  logPatch({ type: 'step', n: n }, p);
  patch(p);
  fxCutin(n);
  if (newBadge) setTimeout(function () { fxAchieve(newBadge, bd.defense); }, 1700);
}
function endTimeout() {
  var L = live(), t = L.timer;
  patch({ 'live.timeout': null, 'live.timer': t ? { id: t.id || null, dur: t.dur, endAt: now() + (t.remain || 0), remain: t.remain } : null });
}
function finishTrial() {
  var iss = issueStats(), L = live(), sc = Object.assign({ pro: 0, con: 0 }, L.scores);
  var voted = iss.some(function (x) { return x.pct !== null; });
  var winner;
  if (voted) winner = isLD() ? (iss[0].status === '입증' ? 'pro' : iss[0].status === '반박' ? 'con' : null) : iss.every(function (x) { return x.status === '입증'; }) ? 'pro' : 'con';
  if (!winner) { voted = false; winner = sc.pro === sc.con ? 'draw' : (sc.pro > sc.con ? 'pro' : 'con'); }   // 링컨 더글러스 토론에서 가치 판정이 팽팽하면 토론 점수로 정해요
  patch(logPatch({ type: 'verdict' }, { 'live.phase': 'verdict', 'live.timer': null, 'live.verdict': { winner: winner, issues: iss, opinion: opinionPct(), jurors: jurors().length, scores: sc, admits: L.admits || {}, byVotes: voted, at: now() } }));
}

/* 메인 화면 그리기 */
function mainUpdate() {
  var M = S.main, R = room(), L = live(), C = cfg(); if (!R) return;
  var idx = curStepIdx(), s = STEPS[idx], phase = L.phase;
  var activeSide = phase === 'debate' ? stepSide(s) : null;
  // 명패 아래 이름
  $('#names').innerHTML = '<span class="abs g11b" style="left:30px;top:512px;width:250px;text-align:center;font-size:16px;color:#FFF4EA;text-shadow:0 2px 0 #3A2418,2px 0 0 #3A2418,-2px 0 0 #3A2418,0 -2px 0 #3A2418">' + esc(teamLine('pro')) + '</span>' +
    '<span class="abs g11b" style="left:722px;top:512px;width:250px;text-align:center;font-size:16px;color:#FFF4EA;text-shadow:0 2px 0 #3A2418,2px 0 0 #3A2418,-2px 0 0 #3A2418,0 -2px 0 #3A2418">' + esc(teamLine('con')) + '</span>';
  $('#arrow').innerHTML = activeSide ? '<span class="abs bob g14" aria-hidden="true" style="left:' + (activeSide === 'pro' ? 114 : 858) + 'px;top:282px;color:#E8C877;font-size:28px;line-height:1;text-shadow:0 3px 0 #3A2418">▼</span>' : '';
  $('#plPro').style.outline = activeSide === 'pro' ? '3px solid #E8C877' : 'none';
  $('#plCon').style.outline = activeSide === 'con' ? '3px solid #E8C877' : 'none';
  // HUD
  var sc = Object.assign({ pro: 0, con: 0 }, L.scores), ad = Object.assign({ pro: 0, con: 0 }, L.admits), tk = { pro: tokensLeft('pro'), con: tokensLeft('con') };
  var objs = objList();
  var objCount = { pro: objs.filter(function (o) { return o.target === 'pro'; }).length, con: objs.filter(function (o) { return o.target === 'con'; }).length };
  var op = opinionPct(), cls = isClassic(), ist = cls ? issueStats() : [];
  var lead = { pro: ist.filter(function (x) { return x.status === '입증'; }).length, con: ist.filter(function (x) { return x.status === '반박'; }).length };
  function team(side) {
    var pro = side === 'pro', por = pro ? A.pro1 : A.con2, cnt = members(side).length;
    var col = pro ? '#4A6078' : '#8A4B4B', chipBg = pro ? '#E3E9EE' : '#F1E2DF', chipC = pro ? '#34495C' : '#6A3434';
    var img = '<img class="px" src="' + por + '" alt="" style="width:60px;height:60px;border:3px solid #3A2418;flex-shrink:0">';
    var body = '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:6px">' +
      '<div style="display:flex;justify-content:space-between;align-items:center;' + (pro ? '' : 'flex-direction:row-reverse') + '"><span class="g11b t22" style="color:' + col + '">' + (pro ? '찬성 측' : '반대 측') + ' <span class="small muted">' + cnt + '명</span></span>' + (cls ? '' : '<span class="small" style="color:' + chipC + ';background:' + chipBg + ';padding:3px 5px">' + rankOf(sc[side]) + '</span>') + '</div>' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;line-height:1;' + (pro ? '' : 'flex-direction:row-reverse') + '">' + (cls ? '<span class="g14" style="font-size:28px">' + lead[side] + '<span class="small muted"> / ' + ist.length + '</span></span><span class="small muted">' + (side === 'pro' ? '입증한 쟁점' : '반박한 쟁점') + '</span>'
        : '<span class="g14" style="font-size:28px">' + String(sc[side]).padStart(5, '0') + '</span><span class="small muted">인정 ' + ad[side] + ' · <button data-act="objList" title="이의 기록 보기 · 취소" style="border:0;background:none;padding:0;font:inherit;color:inherit;text-decoration:underline;cursor:pointer">이의 ' + objCount[side] + '</button></span>') + '</div></div>';
    return '<div class="abs notch pf" style="left:' + (pro ? 9 : 669) + 'px;top:9px;width:324px;height:90px;padding:12px 15px;display:flex;gap:12px;align-items:center">' + (pro ? img + body : body + img) + '</div>';
  }
  var stepLbl = phase === 'lobby' ? '입장 대기' : phase === 'verdict' ? '판결 선고' : NUMS[idx] + ' ' + s.kind;
  $('#hud').innerHTML = team('pro') + team('con') +
    '<div class="abs notch pf" style="left:345px;top:9px;width:312px;height:90px;padding:12px 15px;display:flex;flex-direction:column;justify-content:space-between">' +
      '<div style="display:flex;justify-content:space-between;align-items:center"><span class="g11b t22" style="color:#8A6418">' + stepLbl + '</span>' +
      '<button data-act="pause" title="일시정지/재개" style="border:0;background:none;padding:0;display:flex;align-items:center;gap:6px"><span id="clockIcon" class="small muted"></span><span id="clock" class="g14" style="font-size:28px;line-height:1">--:--</span></button></div>' +
      '<div><div class="small muted" style="display:flex;justify-content:space-between;margin-bottom:4px"><span>찬성 ' + op + '%</span><span>' + (isLD() ? '가치 판정' : '쟁점 판정') + '</span><span>' + (100 - op) + '% 반대</span></div>' +
      '<div style="height:21px;box-shadow:inset 0 0 0 3px #3A2418;background:repeating-linear-gradient(90deg,transparent 0 12px,#3A2418 12px 15px),linear-gradient(90deg,#7F95A8 0 ' + op + '%,#B07070 ' + op + '% 100%)"></div></div></div>';
  // 기록 패널
  $('#rCase').textContent = '사건 ' + (C.caseNo || '');
  $('#rTopic').textContent = C.topic || '';
  if ($('#rIssH')) $('#rIssH').textContent = isLD() ? '가치 판정 현황' : '필수 쟁점 · 입증 현황';
  $('#rIssues').innerHTML = issueStats().map(function (x, ii) {
    var pct = x.pct === null ? 50 : x.pct;
    var col = x.status === '입증' ? '#9DBE95' : x.status === '반박' ? '#B07070' : '#D9B45A';
    var sc2 = x.status === '입증' ? '#4E7A4A' : x.status === '반박' ? '#8A4B4B' : '#8A6418';
    return '<div style="display:flex;align-items:center;gap:9px"><span style="width:110px;flex-shrink:0;font-size:22px;white-space:nowrap;overflow:hidden">' + esc(x.name) + '</span>' +
      '<span style="flex:1;height:21px;box-shadow:inset 0 0 0 3px #3A2418;background:repeating-linear-gradient(90deg,transparent 0 21px,#3A2418 21px 24px),linear-gradient(90deg,' + col + ' 0 ' + pct + '%,#E2D6BE ' + pct + '% 100%)"></span>' +
      '<button class="g11b" data-act="issue" data-i="' + ii + '" title="' + (isLD() ? '눌러서 재판장 판정 (찬성 우세 → 반대 우세 → 배심원 판정)' : '눌러서 재판장 판정 (입증 → 반박 → 배심원 판정)') + '" style="width:66px;flex-shrink:0;height:33px;border:0;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;line-height:1;font-size:' + (x.pct === null ? 11 : 22) + 'px;color:' + sc2 + ';background:' + (x.judge ? '#FBF1D6' : 'transparent') + ';box-shadow:inset 0 0 0 3px ' + sc2 + (x.judge ? ',inset 0 0 0 5px #FBF1D6,inset 0 0 0 6px ' + sc2 : '') + '">' + (x.pct === null ? '판정 전' : stLabel(x.status, true)) + '</button></div>';
  }).join('');
  $('#rSteps').style.gridTemplateColumns = 'repeat(' + (isClassic() ? 4 : 3) + ',1fr)';
  if ($('#rBadgeRow')) $('#rBadgeRow').style.display = isClassic() ? 'none' : 'flex';
  $('#rSteps').innerHTML = STEPS.map(function (st, i) {
    var n = i + 1, on = phase === 'debate' && n === L.step, done = phase === 'verdict' || (phase === 'debate' && n < L.step);
    var bg = on ? '#F0D58A' : done ? '#E2D6BE' : (stepSide(st) === 'pro' ? '#E3E9EE' : '#F1E2DF');
    return '<button class="notch" data-act="jump" data-n="' + n + '" style="height:45px;border:0;padding:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:' + (done ? '#8A6A48' : '#2A1608') + ';background:' + bg + ';box-shadow:inset 0 0 0 3px ' + (on ? '#2A1608' : '#8A6A48') + (on ? ',inset 0 0 0 6px #FBF1D6' : '') + '"><span style="font-size:11px;max-width:112px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + NUMS[i] + ' ' + esc(st.kind === '반대 신문' ? shortNm(stepOwner(st), st.side) + '→' + shortNm(stepAnswerer(st), st.aSide) : shortNm(stepOwner(st), st.side)) + '</span><span class="g11b" style="font-size:22px;line-height:1">' + st.kind + '</span></button>';
  }).join('');
  var bd = L.badges || {};
  var pev = evidSeen(null).slice(-4).reverse();
  $('#rEvid').innerHTML = pev.length ? pev.map(function (e) { return '<div style="font-size:14px;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><b class="g11b" style="color:' + (e.side === 'pro' ? '#34495C' : '#6A3434') + '">' + evidNo(e) + '</b> [' + esc(e.type) + '] ' + esc(e.title) + '</div>'; }).join('') : '<div class="small muted">입론이 시작되면 그 입론의 근거 자료가 떠요.</div>';
  $('#rBadges').innerHTML = [['first', '첫 인정 요구'], ['combo', '연쇄 질문왕'], ['defense', '철벽 답변']].map(function (b) {
    var on = !!bd[b[0]];
    return '<div class="notch" style="height:40px;display:flex;align-items:center;justify-content:center;gap:4px;white-space:nowrap;background:' + (on ? '#F0D58A' : '#E2CFA6') + ';color:' + (on ? '#6A4A10' : '#8A6A48') + ';box-shadow:inset 0 0 0 3px ' + (on ? '#B08E3A' : '#B39A6E') + '"><img class="px" src="' + A.medal + '" alt="" style="width:20px;height:20px;flex-shrink:0;' + (on ? '' : 'filter:grayscale(1) opacity(.45)') + '"><span style="display:flex;flex-direction:column;line-height:1.2;font-size:11px"><span>' + b[1] + '</span><span>' + (on ? (bd[b[0]] === 'pro' ? '찬성 측' : '반대 측') : '-') + '</span></span></div>';
  }).join('');
  // 대사창
  var q = curQuestion(), speaker = '사회자', por = A.judge, text, tagBg = '#E6D3A8';
  if (phase === 'lobby') text = '곧 개정합니다. 학생들은 입장 번호 ' + R.code + '로 들어와 팀을 고르고, ' + (isLD() ? '팀마다 토론자 한 명을 정해 주세요.' : '팀마다 발언 칸을 나눠 맡아 주세요.');
  else if (phase === 'verdict') text = '모든 절차가 끝났습니다. 판결을 선고합니다.';
  else if (argNow()) { var an0 = argNow(), ao = stepOwner(an0.s); speaker = ao && (ao.name || '').length <= 5 ? ao.name : SIDE_NAME[an0.side] + ' 측'; por = porOf(an0.side, ao ? ao.id : ''); tagBg = an0.side === 'pro' ? '#E3E9EE' : '#F1E2DF'; text = null; M.argView = M.argView || {}; M.argView.A = an0.A; }
  else if (L.line && L.line.step === L.step) { var ln = L.line, lw = ln.kind === 'a' ? stepAnswerer(s) : stepOwner(s); speaker = (ln.name || '').length <= 5 && ln.name ? ln.name : SIDE_NAME[ln.side] + ' 측'; por = porOf(ln.side, lw ? lw.id : ''); text = ln.text; tagBg = ln.side === 'pro' ? '#E3E9EE' : '#F1E2DF'; }
  else if (s.kind === '반대 신문' && q) { speaker = (q.name || '').length <= 5 ? q.name : SIDE_NAME[q.side] + ' 측'; por = porOf(q.side, q.by); text = q.text; tagBg = q.side === 'pro' ? '#E3E9EE' : '#F1E2DF'; }
  else text = modLine(idx, C.board || BOARDS['정책']);
  $('#dPor').src = por; $('#dName').textContent = speaker; $('#dName').style.background = tagBg;
  if (text === null) { clearInterval(M.typeT); M.typedSrc = '#arg'; }
  else { if (M.argView) M.argView = null; if (text !== M.typedSrc) typeText(text); }
  var items = ladderStages();
  if (phase === 'debate' && s.kind === '반대 신문') {
    var qsn = L.qstage && L.qstage.step === L.step ? L.qstage : null, li = ladderItems().slice(-1)[0];
    var last = qsn && (!li || qsn.at > (li.at || 0)) ? qsn.stage : items[items.length - 1];
    $('#dRow').innerHTML = QSTAGES.map(function (stg, i) {
      var done = items.indexOf(stg) >= 0, cur = stg === last;
      return (i ? '<span style="color:#A8988A">▸</span>' : '') + '<span class="g11b t22" style="' + (cur ? 'background:#F0D58A;padding:3px 6px;' : '') + 'color:' + (cur ? '#3A2A0E' : done ? '#4E7A4A' : '#A8988A') + '">' + stg + (done && !cur ? '✓' : '') + '</span>';
    }).join('') + (ladderCombo() === 2 ? '<span class="g11b" style="margin-left:6px;font-size:16px;color:#8A4B4B">연쇄 ×2</span>' : '');
  } else {
    $('#dRow').innerHTML = '<span class="t22 muted">' + (phase === 'debate' ? '※ ' + TIPS[idx] : phase === 'lobby' ? '※ 빈 발언 칸은 개정할 때 자동으로 채워져요.' : '※ 판결문을 확인하세요.') + '</span>';
  }
  if (M.argView) { M.argView.key = null; argDraw(); }
  $('#nextBtn').textContent = phase === 'lobby' ? '개정 ▶' : (phase === 'debate' && L.step >= STEPS.length ? '판결 ▶' : '다음 ▶');
  $('#nextBtn').style.visibility = phase === 'verdict' ? 'hidden' : 'visible';
  var cxNow = phase === 'debate' && s && s.kind === '반대 신문', jb = $('#judgeBtn');
  if (jb) { jb.style.display = isClassic() ? 'none' : ''; jb.disabled = !cxNow; jb.style.opacity = cxNow ? '1' : '.4'; jb.style.cursor = cxNow ? 'pointer' : 'not-allowed'; jb.style.visibility = phase === 'verdict' ? 'hidden' : 'visible'; }
  $('[data-act=judge]').style.visibility = phase === 'debate' ? 'visible' : 'hidden';
  // 오버레이: 입장 대기 · 판결 · 숙의 시간
  var ov = '';
  if (phase === 'lobby') ov = lobbyHtml();
  if (phase === 'verdict') ov = verdictHtml();
  if (L.timeout) ov += '<div class="abs notch pf" style="left:300px;top:250px;width:400px;padding:21px;text-align:center"><div class="g11b t22">숙의 시간 · ' + (L.timeout.side === 'pro' ? '찬성 측' : '반대 측') + '</div><div id="toClock" class="g14" style="font-size:56px;line-height:1.3">01:00</div><button class="pb notch b-paper" data-act="endTimeout">숙의 끝내기</button></div>';
  if (L.timeoutReq && !L.timeout && !((M.reqDone || {})[L.timeoutReq.at])) ov += '<div class="abs notch pf fx-drop" style="left:1023px;top:21px;width:396px;padding:15px 18px;display:flex;flex-direction:column;gap:9px"><div class="g11b t22">' + (L.timeoutReq.side === 'pro' ? '찬성 측' : '반대 측') + ' 숙의 시간 요청</div><div class="small muted">1분 동안 같은 편끼리 작전을 짜요. 남은 토큰 ' + (tk[L.timeoutReq.side]) + '개</div><div style="display:flex;gap:9px"><button class="pb notch b-brass" data-act="grant">허락</button><button class="pb notch b-paper" data-act="deny">거절</button></div></div>';
  if (M.objOpen) ov += objPanelHtml();
  /* 내용이 같으면 다시 그리지 않아요. (새 자료가 올 때마다 다시 그리면 숙의 시간 요청 · 판결 창이 깜빡였어요) */
  if (ov !== M.ovHtml) { $('#ovl').innerHTML = ov; M.ovHtml = ov; }
  // 새 이벤트 감지 → 연출
  var P = M.prev;
  if (P.init) {
    if (objs[0] && objs[0].at > (P.objAt || 0)) {
      var same = objs.filter(function (o) { return o.reason === objs[0].reason && now() - o.at < 20000; }).length;
      fxObj(objs[0].reason, same, objs[0].name);
    }
    if (L.badges && P.badges) {
      if (L.badges.defense && !P.badges.defense) {} // goStep 에서 처리
    }
  }
  P.init = true; P.objAt = objs[0] ? objs[0].at : (P.objAt || 0); P.badges = L.badges || {};
}
function joinHint() {
  if (DEMO) return '체험실에서는 학생 여섯 명이 오른쪽 학생 화면에 저절로 들어와요.';
  return '학생은 [학생 · 입장하기]를 누르고 입장 번호를 넣어요.';
}
function lobbyHtml() {
  var R = room(), jr = jurors();
  function col(side) {
    var ms = members(side), pro = side === 'pro';
    return '<div class="notch" style="flex:1;min-width:0;padding:10px 15px;display:flex;flex-direction:column;gap:4px;background:' + (pro ? '#E3E9EE' : '#F1E2DF') + ';box-shadow:inset 0 0 0 3px #3A2418">' +
      '<div style="display:flex;align-items:center;gap:9px"><img class="px" src="' + A[side + '1'] + '" alt="" style="width:36px;height:36px;border:3px solid #3A2418"><span class="g11b t22" style="color:' + (pro ? '#34495C' : '#6A3434') + '">' + SIDE_NAME[side] + ' 팀</span><span class="small muted">' + ms.length + '명</span></div>' +
      (isLD() ? ['ip1'] : sideSlots(side)).map(function (sl) {
        var o = slotOwner(side, sl);
        return '<div style="display:flex;align-items:center;gap:6px;height:28px;font-size:16px;padding:0 6px;background:' + (o ? '#FBF6EA' : 'transparent') + ';box-shadow:inset 0 0 0 2px ' + (o ? '#B39A6E' : '#C9A24A') + '"><span class="small muted" style="width:96px;flex-shrink:0">' + (isLD() ? '토론자' : slotInfo(side, sl).split(' · ')[0]) + '</span><span class="g11b" style="flex:1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;color:' + (o ? '#3A2A1E' : '#B08E3A') + '">' + (o ? esc(o.name) : '비어 있음') + '</span>' + (o ? '<button class="tog notch" data-act="clearSlot" data-side="' + side + '" data-slot="' + sl + '" style="height:24px;padding:0 6px;font-size:11px">비우기</button>' : '') + '</div>';
      }).join('') +
      '<div class="small muted" style="line-height:1.5;max-height:34px;overflow:hidden">' + (ms.length ? ms.map(function (m) { return esc(m.name); }).join(', ') : '아직 아무도 없어요.') + '</div></div>';
  }
  return '<div class="abs notch pp" style="left:96px;top:102px;width:810px;height:504px;padding:18px 24px;display:flex;flex-direction:column;gap:10px">' +
    '<div style="display:flex;align-items:center;gap:21px"><div class="notch box" style="padding:9px 21px;text-align:center"><div class="small muted">입장 번호</div><div class="g14" style="font-size:48px;line-height:1.1;color:#8A6418;letter-spacing:6px">' + R.code + '</div></div>' +
    '<div style="flex:1;min-width:0"><div class="g11b" style="font-size:28px">입장 대기 중</div><div style="margin-top:6px;font-size:16px;line-height:1.6">' + joinHint() + '</div><div class="muted" style="font-size:13px;line-height:1.5">팀은 인원 제한 없이 자유롭게! 팀마다 발언 6칸을 나눠 맡고, 발언을 맡지 않은 팀원은 작전 지원을 해요.</div></div></div>' +
    '<div style="display:flex;gap:12px;flex:1;min-height:0">' + col('pro') + col('con') + '</div>' +
    '<div style="display:flex;align-items:center;gap:12px"><div class="notch box" style="padding:6px 15px;flex:1;min-width:0;font-size:15px;line-height:1.55">' +
      '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><span class="g11b">배심원 ' + jr.length + '명</span> <span class="muted">' + (jr.length ? jr.map(function (j) { return esc(j.name); }).join(', ') : '· 없으면 재판장이 판정해요.') + '</span></div>' +
      '<div style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis"><span class="g11b">속기사 ' + stenos().length + '명</span> <span class="muted">' + (stenos().length ? stenos().map(function (j) { return esc(j.name); }).join(', ') : '· 없으면 질문자가 직접 적어요.') + '</span></div></div><button class="pb notch b-paper" data-act="prepBlank" style="font-size:16px">입론 준비서 출력</button><button class="pb notch b-paper" data-act="fill" style="font-size:16px">빈칸 자동 채우기</button></div>' +
    '</div>';
}
/* 반대 신문 우수 팀: 토론 점수가 더 높은 팀. 승패는 필수 쟁점으로 정하고, 이건 따로 기록해요. */
function bestTeam(sc) {
  sc = sc || {}; var p = sc.pro || 0, c = sc.con || 0;
  if (!p && !c) return '';
  return p === c ? '찬성 측 · 반대 측 (동점)' : p > c ? '찬성 측' : '반대 측';
}
/* 링컨 더글러스 토론의 판결 이유 */
function ldReason(V, full) {
  if (!V.byVotes) return '가치 판정이 없거나 팽팽하여 토론 점수로 승패를 정하였다.';
  return (V.winner === 'pro' ? '찬성' : '반대') + ' 측 토론자가 옹호한 가치가 더 낫다고 판정되었다.' + (full ? ' 링컨 더글러스 토론은 두 가치를 동등하게 보아 입증 책임을 따지지 않는다.' : '');
}
function verdictHtml() {
  var V = live().verdict || {}, C = cfg();
  var win = V.winner === 'pro' ? '찬성 측 승' : V.winner === 'con' ? '반대 측 승' : '무승부';
  var reason = isLD() ? ldReason(V) : V.byVotes
    ? (V.winner === 'pro' ? '찬성 측은 입증 책임에 따라 필수 쟁점을 모두 입증하였다.' : '찬성 측은 입증 책임을 지는데, 입증하지 못한 필수 쟁점이 있어 반대 측의 반박이 받아들여졌다.')
    : isClassic() ? '필수 쟁점 판정이 없어 승패를 정하지 못하였다.' : '필수 쟁점 판정이 없어 토론 점수로 승패를 정하였다.';
  return '<div class="abs notch pp fx-drop" style="left:141px;top:78px;width:720px;height:528px;padding:24px 36px 21px;display:flex;flex-direction:column;gap:10px">' +
    '<div class="small muted" style="display:flex;justify-content:space-between"><span>토론 대법정</span><span>사건 ' + esc(C.caseNo || '') + '</span></div>' +
    '<div class="g11b" style="text-align:center;font-size:42px;line-height:1;letter-spacing:12px;padding-bottom:12px;border-bottom:3px double #3A2418">판 결</div>' +
    '<div style="font-size:16px"><span class="g11b">사건</span> ' + esc(C.topic || '') + '</div>' +
    '<div style="display:flex;align-items:center;gap:24px"><div class="g11b" style="font-size:16px">주문</div><div class="g11b" style="font-size:42px;color:' + (V.winner === 'pro' ? '#4A6078' : V.winner === 'con' ? '#8A4B4B' : '#8A6418') + '">' + win + '</div>' +
      '<div class="fx-slam" style="margin-left:auto;width:120px;height:120px;position:relative"><img class="px" src="' + A.stamp + '" alt="" style="width:120px;height:120px"><span class="g11b" style="position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#B8382E;font-size:22px">선고</span></div></div>' +
    '<div class="g11b" style="font-size:16px">이유</div>' +
    '<div style="font-size:16px;line-height:1.7;min-height:0;overflow:auto">1. ' + reason + '<br>' +
      '2. ' + (isLD() ? '' : '필수 쟁점 판정: ') + (V.issues || []).map(function (x) { return esc(x.name) + ' ' + (x.pct === null ? '판정 없음' : stLabel(x.status) + (x.judge ? '(재판장)' : '(' + x.pct + '%)')); }).join(' · ') + '<br>' +
      (isClassic() ? '3. 토론 방식: 고전적 토론 (입론 1·2 → 반론 1·2)<br>' : '3. ' + (bestTeam(V.scores) ? '반대 신문 우수 팀: <b class="g11b" style="font-weight:400;color:#8A6418">' + bestTeam(V.scores) + '</b> / ' : '') + '토론 점수: 찬성 ' + (V.scores ? V.scores.pro : 0) + '점 · 반대 ' + (V.scores ? V.scores.con : 0) + '점<br>') +
      '4. ' + (isLD() ? '가치' : '쟁점') + ' 판정 종합: 찬성 ' + (V.opinion == null ? 50 : V.opinion) + '% · 반대 ' + (100 - (V.opinion == null ? 50 : V.opinion)) + '% (' + (V.jurors ? '배심원 ' + V.jurors + '명' : '배심원 없이 재판장 판정') + ')' + (V.flipped ? '<br>※ 재판장이 판정을 바꾸었음' : '') + '</div>' +
    '<div style="margin-top:auto;display:flex;gap:9px;justify-content:flex-end"><button class="pb notch b-wood" data-act="report">판결문 PDF 저장</button><button class="pb notch b-paper" data-act="flip">판정 바꾸기</button><button class="pb notch b-brass" data-act="newTrial">새 재판 열기</button></div></div>';
}
/* ---------- 판결문 (인쇄해서 PDF로 저장) ---------- */
function fmtDate(t, withTime) {
  var d = new Date(t || now()), z = function (n) { return (n < 10 ? '0' : '') + n; };
  return d.getFullYear() + '. ' + (d.getMonth() + 1) + '. ' + d.getDate() + '.' + (withTime ? ' ' + z(d.getHours()) + ':' + z(d.getMinutes()) : '');
}
function reportHtml() {
  var R = room(), C = cfg(), L = live(), V = L.verdict || {};
  var LG = R.log || {}, logs = Object.keys(LG).map(function (k) { return LG[k]; }).filter(Boolean).sort(function (a, b) { return a.t - b.t; });
  var of = function (type) { return logs.filter(function (x) { return x.type === type; }); };
  var start = (of('open')[0] || {}).t, end = V.at || (of('verdict')[0] || {}).t;
  var visited = {}; of('step').forEach(function (x) { visited[x.n] = true; });
  var names = function (side) { var ms = members(side); return ms.length ? ms.map(function (m) { return esc(m.name); }).join(', ') : '없음'; };
  var jr = jurors();
  var win = V.winner === 'pro' ? '찬성 측 승' : V.winner === 'con' ? '반대 측 승' : '무승부';
  var reason = isLD() ? ldReason(V, true) : V.byVotes
    ? (V.winner === 'pro' ? '찬성 측은 입증 책임을 지며, 필수 쟁점을 모두 입증하였다. 따라서 찬성 측의 주장을 받아들인다.' : '찬성 측은 입증 책임을 지는데, 필수 쟁점 가운데 입증되지 않은 것이 있다. 따라서 반대 측의 반박을 받아들인다.')
    : isClassic() ? '필수 쟁점에 대한 판정이 없어, 승패를 정하지 못하였다.' : '필수 쟁점에 대한 판정이 없어, 토론 점수로 승패를 정하였다.';
  var sideNm = function (x) { return x === 'pro' ? '찬성 측' : x === 'con' ? '반대 측' : ''; };
  var issueRows = (V.issues || issueStats()).map(function (x) {
    var basis = x.pct === null ? '판정 없음' : x.judge ? '재판장 판정' : '배심원 ' + (x.up + x.down) + '명 중 ' + x.up + '명 ' + (isLD() ? '찬성 우세' : '입증') + ' (' + x.pct + '%)';
    return '<tr><td>' + esc(x.name) + '</td><td class="c"><b>' + (x.pct === null ? '-' : stLabel(x.status)) + '</b></td><td>' + basis + '</td></tr>';
  }).join('');
  var stepRows = STEPS.map(function (st, i) {
    var n = i + 1, rec = [], ag = st.kind === '입론' ? argOf(st.side, st.slot) : null;
    if (ag && visited[n]) rec.push('<span class="tag">입론 정리</span> ' + argItems(ag).map(function (x) { return x[0] + ': ' + esc(x[1]); }).join(' / ') + (ag.ed ? ' <span class="muted">(속기사 ' + esc(ag.ed) + ' 고침)</span>' : ''));
    logs.forEach(function (x) {
      if (x.step !== n) return;
      if (x.type === 'q') rec.push('<span class="tag">' + esc(qLabel(x)) + (x.crit ? '·' + esc(x.crit) : '') + '</span> ' + esc(x.text));
      if (x.type === 'ans') rec.push('<span class="tag">답변</span> ' + esc(x.text));
      if (x.type === 'say') rec.push('<span class="tag">발언 요지</span> ' + esc(x.text));
      if (x.type === 'admit') rec.push('<span class="tag red">오류 인정</span> 질문한 ' + sideNm(x.side) + ' +' + x.gain + '점' + (x.combo > 1 ? ' (연쇄 질문 ×' + x.combo + ')' : ''));
      if (x.type === 'obj') rec.push('<span class="tag">배심원 이의</span> ' + esc(x.reason) + ' (' + sideNm(x.target) + ')');
      if (x.type === 'timeout') rec.push('<span class="tag">숙의 시간</span> ' + sideNm(x.side) + ' 1분');
    });
    if (!visited[n]) rec.push('<span class="muted">진행하지 않음</span>');
    else if (!rec.length) rec.push(st.kind === '반대 신문' ? '<span class="muted">기록된 질문 없음</span>' : '<span class="muted">-</span>');
    var who = st.kind === '반대 신문' ? sideNm(st.side) + ' ' + esc(nmOf(stepOwner(st))) + ' → ' + sideNm(st.aSide) + ' ' + esc(nmOf(stepAnswerer(st))) : sideNm(st.side) + ' ' + esc(nmOf(stepOwner(st)));
    return '<tr><td class="c">' + NUMS[i] + '</td><td>' + st.kind + '</td><td>' + who + '</td><td>' + rec.join('<br>') + '</td></tr>';
  }).join('');
  var cnt = function (type, side, key) { return of(type).filter(function (x) { return x[key || 'side'] === side; }).length; };
  var bd = L.badges || {}, badgeOf = function (side) { var a = []; if (bd.first === side) a.push('첫 인정 요구'); if (bd.combo === side) a.push('연쇄 질문왕'); if (bd.defense === side) a.push('철벽 답변'); return a.join(', ') || '-'; };
  var sc = V.scores || L.scores || {}, ad = V.admits || L.admits || {};
  var ev = evidList();
  return '<article class="rp">' +
    '<div class="rp-court">토 론 대 법 정</div><h1>판&emsp;&emsp;결</h1>' +
    '<table class="rp-meta">' +
      '<tr><th>사&emsp;&emsp;건</th><td>' + esc(C.caseNo || '') + '&ensp;' + esc(C.topic || '') + '</td></tr>' +
      '<tr><th>논제 유형</th><td>' + esc(C.type || '') + ' 논제' + (C.type === '정책' ? '(' + esc(C.sub || '') + ')' : '') + (C.model ? ' · ' + esc(C.model) : '') + '</td></tr>' +
      '<tr><th>찬 성 측</th><td>' + names('pro') + '</td></tr>' +
      '<tr><th>반 대 측</th><td>' + names('con') + '</td></tr>' +
      '<tr><th>속 기 사</th><td>' + (stenos().length ? stenos().map(function (j) { return esc(j.name); }).join(', ') : '없음') + '</td></tr>' +
      '<tr><th>배 심 원</th><td>' + (jr.length ? jr.map(function (j) { return esc(j.name); }).join(', ') + ' (' + jr.length + '명)' : '없음 (재판장 판정)') + '</td></tr>' +
      '<tr><th>변론 일시</th><td>' + (start ? fmtDate(start, true) : '-') + (end ? ' ~ ' + fmtDate(end, true).slice(-5) : '') + '</td></tr>' +
    '</table>' +
    '<h2>주&emsp;&emsp;문</h2><p class="rp-order">' + win + '.' + (V.flipped ? '<br><small>(재판장이 배심원 판정과 달리 판정을 바꾸었음)</small>' : '') + '</p>' +
    '<h2>이&emsp;&emsp;유</h2>' +
    '<h3>1. ' + (isLD() ? '가치 판정' : '필수 쟁점 판정') + '</h3><table class="rp-t"><thead><tr><th>' + (isLD() ? '판정 항목' : '필수 쟁점') + '</th><th>판정</th><th>판정 근거</th></tr></thead><tbody>' + issueRows + '</tbody></table>' +
    '<p>' + reason + '</p>' +
    '<h3>2. 변론 경과</h3><table class="rp-t steps"><thead><tr><th>단계</th><th>절차</th><th>발언자</th><th>기록</th></tr></thead><tbody>' + stepRows + '</tbody></table>' +
    (isClassic() ? '<h3>3. 숙의 시간</h3><table class="rp-t"><thead><tr><th>구분</th><th>찬성 측</th><th>반대 측</th></tr></thead><tbody>' +
      '<tr><td>숙의 시간</td><td class="c">' + cnt('timeout', 'pro') + '회</td><td class="c">' + cnt('timeout', 'con') + '회</td></tr></tbody></table>' :
    '<h3>3. 토론 점수와 업적</h3><table class="rp-t"><thead><tr><th>구분</th><th>찬성 측</th><th>반대 측</th></tr></thead><tbody>' +
      '<tr><td>토론 점수</td><td class="c">' + (sc.pro || 0) + '점</td><td class="c">' + (sc.con || 0) + '점</td></tr>' +
      '<tr><td>받아 낸 인정</td><td class="c">' + (ad.pro || 0) + '회</td><td class="c">' + (ad.con || 0) + '회</td></tr>' +
      '<tr><td>받은 이의</td><td class="c">' + cnt('obj', 'pro', 'target') + '회</td><td class="c">' + cnt('obj', 'con', 'target') + '회</td></tr>' +
      '<tr><td>숙의 시간</td><td class="c">' + cnt('timeout', 'pro') + '회</td><td class="c">' + cnt('timeout', 'con') + '회</td></tr>' +
      '<tr><td>업적</td><td class="c">' + badgeOf('pro') + '</td><td class="c">' + badgeOf('con') + '</td></tr>' +
    '</tbody></table>' + (bestTeam(sc) ? '<p>반대 신문 우수 팀: <b>' + bestTeam(sc) + '</b>. 토론 점수가 ' + (sc.pro === sc.con ? '같아' : '더 높아') + ', 반대 신문에서 상대의 허점을 잘 짚어 낸 팀으로 기록한다. 승패는 필수 쟁점 판정으로 정하므로 이 기록과 따로 본다.</p>' : '')) +
    (isClassic() ? '<h3>4. 평가</h3><table class="rp-t"><thead><tr><th>평가 기준</th><th>찬성 측</th><th>반대 측</th></tr></thead><tbody>' +
      EVAL_C.map(function (q) { return '<tr><td>' + q + '</td><td class="c">상 · 중 · 하</td><td class="c">상 · 중 · 하</td></tr>'; }).join('') + '</tbody></table>' : '') +
    '<h3>' + (isClassic() ? '5' : '4') + '. 근거 자료</h3>' + (ev.length ? '<ol class="rp-ev">' + ev.map(function (e) { return '<li>' + evidNo(e) + ' [' + esc(e.type) + '] ' + esc(e.title) + (e.src ? ' — ' + esc(e.src) : '') + ' (' + SLOT_NAME[e.slot] + ', ' + esc(e.name || '') + ')</li>'; }).join('') + '</ol>' : '<p class="muted">제출된 자료 없음.</p>') +
    '<div class="rp-end"><div class="rp-date">' + fmtDate(end || now()) + '</div>' +
    '<div class="rp-sign">토론 대법정&ensp;재판장<span class="rp-seal"><img src="' + A.stamp + '" alt=""><b>재판장</b></span></div></div>' +
    '<div class="rp-foot">토론 대법정: 이의 있음! · CHAESSAEM</div>' +
  '</article>';
}
/* 판결문 PDF: 화면과 따로, 보이지 않는 틀에 판결문만 넣어 바로 인쇄 창을 열어요. */
var REPORT_CSS = "@page{size:A4;margin:16mm 15mm}html,body{margin:0;padding:0;background:#fff}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}.rp{max-width:none;margin:0;background:#fff;color:#111;padding:0;font:15px/1.8 'Batang','바탕','AppleMyungjo','Noto Serif KR','Noto Serif CJK KR',serif;word-break:keep-all}.rp *{font-family:inherit}.rp-court{text-align:center;font-size:17px;letter-spacing:2px}.rp h1{text-align:center;font-size:34px;margin:6px 0 28px;font-weight:700}.rp h2{text-align:center;font-size:20px;margin:30px 0 10px;font-weight:700}.rp h3{font-size:16px;margin:22px 0 8px;font-weight:700}.rp p{margin:8px 0}.rp-meta{border-collapse:collapse;width:100%}.rp-meta th{width:96px;text-align:left;font-weight:700;vertical-align:top;padding:3px 0}.rp-meta td{padding:3px 0}.rp-order{text-align:center;font-size:20px;font-weight:700}.rp-order small{font-size:13px;font-weight:400}.rp-t{border-collapse:collapse;width:100%;font-size:13.5px;line-height:1.6}.rp-t th,.rp-t td{border:1px solid #555;padding:5px 8px;vertical-align:top}.rp-t th{background:#F2EEE6;font-weight:700}.rp-t .c{text-align:center;white-space:nowrap}.rp-t.steps td:nth-child(3){width:28%}.rp .tag{display:inline-block;font-size:12px;border:1px solid #555;padding:0 4px;margin-right:2px;line-height:1.5}.rp .tag.red{color:#B8382E;border-color:#B8382E}.rp .muted{color:#777}.rp-ev{margin:6px 0;padding-left:22px}.rp-date{text-align:center;margin:40px 0 18px;font-size:16px}.rp-sign{display:flex;align-items:center;justify-content:center;gap:14px;font-size:18px;font-weight:700}.rp-seal{position:relative;width:72px;height:72px;display:inline-block}.rp-seal img{width:72px;height:72px;image-rendering:pixelated;display:block}.rp-seal b{position:absolute;inset:0;display:flex;align-items:center;justify-content:center;color:#B8382E;font-size:14px}.rp-foot{text-align:center;margin-top:36px;font-size:11px;color:#888}.rp-t.steps th:nth-child(1){width:46px}.rp-t.steps td:nth-child(2){white-space:nowrap}.rp-end{break-inside:avoid}.rp-t tr,.rp h3{break-inside:avoid}";
function reportDoc(title) {
  return '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><base href="' + esc(location.href) + '"><title>' + esc(title) + '</title><style>' + REPORT_CSS + '</style></head><body>' + reportHtml() + '</body></html>';
}
function reportWindow(doc, what) {
  what = what || '판결문';
  var w = null;
  try { w = window.open('', '_blank'); } catch (err) { w = null; }
  if (!w) { toast(josa(what, '을', '를') + ' 열지 못했어요. 브라우저의 팝업 차단을 풀어 주세요.'); return; }
  w.document.open(); w.document.write(doc); w.document.close();
  toast('새 창에서 Ctrl + P를 눌러 PDF로 저장해 주세요.');
}
function demoReport(doc, what) {
  what = what || '판결문';
  var o = document.getElementById('demoReport'); if (o) o.parentNode.removeChild(o);
  o = document.createElement('div'); o.id = 'demoReport';
  o.style.cssText = 'position:fixed;inset:0;z-index:90;background:rgba(58,36,24,.7);display:flex;flex-direction:column;align-items:center;gap:10px;padding:16px';
  o.innerHTML = '<div style="display:flex;gap:10px;align-items:center;background:#F6EEDC;padding:8px 12px;box-shadow:inset 0 0 0 3px #3A2418;font-size:15px"><span>체험실에서는 ' + josa(what, '을', '를') + ' 미리 보여 줘요. 실제 법정에서는 이 버튼을 누르면 바로 PDF로 저장돼요.</span><button class="pb notch b-paper" style="height:36px;padding:0 12px;font-size:15px">닫기</button></div>';
  var f = document.createElement('iframe'); f.title = what + ' 미리보기';
  f.style.cssText = 'flex:1;width:min(860px,100%);border:0;background:#fff;box-shadow:0 0 0 3px #3A2418';
  o.appendChild(f); document.body.appendChild(o);
  o.querySelector('button').onclick = function () { o.parentNode.removeChild(o); };
  var d = f.contentWindow.document; d.open(); d.write(doc.replace('<body>', '<body style="padding:40px 48px">')); d.close();
}
/* 판결문 PDF 파일 이름: 사건번호_논제 (파일 이름에 못 쓰는 글자는 빼요) */
function reportName(c) {
  var t = ((c.caseNo || '') + '_' + (c.topic || '').replace(/\s+/g, ' ').trim()).replace(/[\\/:*?"<>|.]/g, '').slice(0, 120);
  return t.replace(/^_|_$/g, '') || '판결문';
}
function openReport() {
  var c = cfg(), title = reportName(c);
  if (DEMO) { demoReport(reportDoc(title)); return; }
  printDoc(reportDoc(title), title, '판결문');
}
/* 숨은 틀에 문서를 넣고 인쇄 창을 열어요. 인쇄 창에서 'PDF로 저장'을 고르면 PDF가 돼요. */
function printDoc(doc, title, what) {
  var old = document.getElementById('printFrame');
  if (old) old.parentNode.removeChild(old);
  var f = document.createElement('iframe');
  f.id = 'printFrame'; f.title = what + ' 인쇄'; f.tabIndex = -1; f.setAttribute('aria-hidden', 'true');
  f.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0';
  document.body.appendChild(f);
  var w = f.contentWindow, d;
  try { d = w.document; d.open(); d.write(doc); d.close(); } catch (err) { f.parentNode.removeChild(f); reportWindow(doc, what); return; }
  var oldTitle = document.title, done = false;
  var go = function () {
    if (done) return; done = true;
    document.title = title;
    try { w.focus(); w.print(); } catch (err) { reportWindow(doc, what); }
    setTimeout(function () { document.title = oldTitle; }, 1500);
  };
  var ready = function () { var fr = d.fonts && d.fonts.ready; if (fr && fr.then) fr.then(function () { setTimeout(go, 60); }); else setTimeout(go, 60); };
  var imgs = [].slice.call(d.images), left = imgs.length;
  if (!left) ready();
  imgs.forEach(function (im) { if (im.complete) { left -= 1; if (!left) ready(); } else im.onload = im.onerror = function () { left -= 1; if (!left) ready(); }; });
  setTimeout(go, 2500);
  toast('인쇄 창의 대상에서 PDF로 저장을 고르세요.');
}
/* 입론 준비서: 선생님은 논제가 들어간 빈 양식을, 학생은 입론 정리에 쓴 내용이 채워진 양식을 출력해요. */
var PREP_CSS = "@page{size:A4;margin:0}html,body{margin:0;padding:0;background:#fff}body{-webkit-print-color-adjust:exact;print-color-adjust:exact}" +
  ".pp{--paper:#FFFDF8;--cream:#FBF4E4;--ink:#2C241D;--ink2:#5A4B3D;--wood:#7A5638;--wood-d:#5B3E27;--brass:#B08A4E;--brass-l:#E7D6AE;--line:#CDB98F;--rule:#D9CBAE;--pro:#50667A;--con:#7B3242;" +
  "--serif:'Noto Serif KR','Noto Serif CJK KR','Nanum Myeongjo','나눔명조','바탕',Batang,serif;--sans:'Pretendard','Noto Sans KR','Noto Sans CJK KR','Malgun Gothic','맑은 고딕','Apple SD Gothic Neo',sans-serif;" +
  "font-family:var(--sans);color:var(--ink);word-break:keep-all}.pp *{box-sizing:border-box;margin:0;padding:0}" +
  ".pp-page{width:210mm;min-height:297mm;position:relative;padding:11mm 13mm 9mm;display:flex;flex-direction:column;gap:3mm}.pp-page.blank{height:297mm;overflow:hidden}" +
  ".pp-page::before{content:'';position:absolute;inset:5mm 6mm;border:.3mm solid var(--line);pointer-events:none}.pp-page::after{content:'';position:absolute;inset:6.1mm 7.1mm;border:.3mm solid var(--brass-l);pointer-events:none}" +
  ".pp-hd{display:flex;align-items:center;gap:3mm;padding:0 1mm 2mm;border-bottom:.7mm double var(--brass)}" +
  ".pp-brand{font-family:var(--serif);font-weight:800;font-size:10pt;color:var(--wood-d);letter-spacing:.06em;padding:.6mm 2.2mm;border:.35mm solid var(--brass);background:var(--cream);flex:none}" +
  ".pp-ttl{font-family:var(--serif);font-weight:900;font-size:17pt;letter-spacing:.04em;flex:none}.pp-ttl small{font-family:var(--sans);font-weight:600;font-size:8.5pt;color:var(--ink2);letter-spacing:0;margin-left:1.8mm}" +
  ".pp-topic{margin-left:auto;font-family:var(--serif);font-size:10pt;line-height:1.45;color:var(--ink);background:var(--cream);border:.3mm solid var(--line);padding:1.2mm 2.8mm;max-width:100mm;text-align:right}" +
  ".pp-topic b{font-family:var(--sans);font-size:7.5pt;color:var(--wood);margin-right:1.8mm;letter-spacing:.1em}.pp-topic i{display:inline-block;width:62mm;border-bottom:.3mm solid var(--ink2);height:4.2mm;vertical-align:bottom}" +
  ".pp-info{display:flex;align-items:center;gap:4mm;font-size:9pt;color:var(--ink2);padding:0 1mm}.pp-f{display:flex;align-items:flex-end;gap:1.5mm}" +
  ".pp-f i{display:inline-block;border-bottom:.3mm solid var(--ink2);height:5.6mm;font-style:normal;font-weight:700;color:var(--ink);font-size:10pt;line-height:5.6mm;padding:0 1mm}" +
  ".pp-side{margin-left:auto;display:flex;align-items:center;gap:3mm}.pp-side em{font-style:normal;color:var(--rule)}" +
  ".pp-ck{display:inline-flex;align-items:center;gap:1.2mm;font-weight:700;white-space:nowrap}.pp-ck u{text-decoration:none;display:inline-grid;place-items:center;width:3.6mm;height:3.6mm;border:.4mm solid currentColor;border-radius:.6mm;background:#fff;font-size:7pt;line-height:1}" +
  ".pp-ck.pro{color:var(--pro)}.pp-ck.con{color:var(--con)}.pp-ck.slot{color:var(--wood-d)}" +
  ".pp-box{position:relative;border:.3mm solid var(--line);background:var(--paper);display:flex;break-inside:avoid}" +
  ".pp-lab{flex:none;width:19mm;background:var(--cream);border-right:.3mm solid var(--line);display:flex;flex-direction:column;align-items:center;justify-content:center;gap:.6mm;padding:1mm}" +
  ".pp-lab b{font-family:var(--serif);font-weight:900;font-size:11pt;color:var(--wood-d);letter-spacing:.06em;text-align:center;line-height:1.25}.pp-lab span{font-size:6.6pt;color:var(--ink2);text-align:center;line-height:1.3}" +
  ".pp-body{flex:1;min-width:0;display:flex;flex-direction:column}" +
  ".pp-lines{flex:1;margin:0 3mm 2.4mm;min-height:calc(var(--n,2) * 8.2mm);background:repeating-linear-gradient(to bottom,transparent 0,transparent calc(8.2mm - .25mm),var(--rule) calc(8.2mm - .25mm),var(--rule) 8.2mm);" +
  "font-size:10.5pt;line-height:8.2mm;white-space:pre-wrap;overflow-wrap:anywhere;color:#1E1712}" +
  ".pp-claim{border-color:var(--wood);border-width:.45mm}.pp-claim .pp-lab{background:var(--wood)}.pp-claim .pp-lab b{color:#fff}.pp-claim .pp-lab span{color:var(--brass-l)}" +
  ".pp-pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1.35fr);border:.3mm solid var(--line);break-inside:avoid}.pp-pair .pp-box{border:0}.pp-pair .pp-box+.pp-box{border-left:.3mm solid var(--line)}" +
  ".pp-types{display:flex;flex-wrap:wrap;gap:1mm 2.6mm;padding:1.8mm 3mm 1.6mm;border-bottom:.3mm dashed var(--line);font-size:7.4pt}.pp-types .pp-ck{color:var(--ink2);font-weight:600}.pp-types .pp-ck u{width:3.1mm;height:3.1mm;font-size:6.4pt}" +
  ".pp-src{display:flex;align-items:flex-end;gap:1.5mm;padding:1.4mm 3mm 1.8mm;border-top:.3mm dashed var(--line);font-size:8pt;color:var(--ink2);font-weight:700}.pp-src i{flex:1;border-bottom:.3mm solid var(--rule);height:4.6mm;font-style:normal;font-weight:400;color:var(--ink);font-size:9pt}" +
  ".pp-rebut .pp-lab b{font-size:10pt}" +
  ".pp-tip{font-size:7.6pt;color:var(--ink2);background:var(--cream);border:.3mm solid var(--line);padding:1.4mm 3mm;line-height:1.5}" +
  ".pp-foot{margin-top:auto;display:flex;justify-content:space-between;font-size:7pt;color:#9A8870;padding:0 1mm}";
function prepName(c, who) {
  var t = ('입론 준비서_' + (who ? who + '_' : '') + (c.topic || '').replace(/\s+/g, ' ').trim()).replace(/[\\/:*?"<>|.]/g, '').slice(0, 120);
  return t.replace(/_$/, '');
}
function prepHtml(P) {
  var ck = function (on, t, c) { return '<span class="pp-ck' + (c ? ' ' + c : '') + '"><u>' + (on ? '✓' : '') + '</u>' + t + '</span>'; };
  var lines = function (txt, n) { return '<div class="pp-lines" style="--n:' + n + '">' + esc(txt || '') + '</div>'; };
  var box = function (cls, b, sp, inner) { return '<div class="pp-box ' + cls + '"><div class="pp-lab"><b>' + b + '</b>' + (sp ? '<span>' + sp + '</span>' : '') + '</div><div class="pp-body">' + inner + '</div></div>'; };
  var F = !!P.filled, rs = (P.rs || []).filter(function (r) { return r; }), gs = (P.gs || []).filter(function (g) { return g && (g.x || g.t); });
  var rows = F ? Math.max(rs.length, gs.length, 1) : 2, nR = F ? 3 : 8, nG = F ? 3 : 7;
  var pair = function (k) {
    var g = gs[k] || { t: '', x: '' };
    return '<div class="pp-pair">' + box('', '이유 ' + (k + 1), '', lines(rs[k], nR)) +
      box('', '근거 ' + (k + 1), '', '<div class="pp-types">' + EV_TYPES.map(function (t) { return ck(g.t === t, t); }).join('') + '</div>' + lines(g.x, nG) + '<div class="pp-src">출처 <i>' + esc(g.s || '') + '</i></div>') + '</div>';
  };
  var pairs = ''; for (var k = 0; k < rows; k++) pairs += pair(k);
  return '<div class="pp"><div class="pp-page' + (F ? '' : ' blank') + '">' +
    '<div class="pp-hd"><span class="pp-brand">토론 대법정</span><span class="pp-ttl">입론 준비서</span>' +
    '<span class="pp-topic"><b>논제</b>' + (P.topic ? esc(P.topic) : '<i></i>') + '</span></div>' +
    '<div class="pp-info"><span class="pp-f">학번 <i style="width:20mm"></i></span><span class="pp-f">이름 <i style="min-width:32mm">' + esc(P.name || '') + '</i></span>' +
    '<span class="pp-side">입장 ' + ck(P.side === 'pro', '찬성 측', 'pro') + ck(P.side === 'con', '반대 측', 'con') + (isLD() ? '' : '<em>|</em>맡은 발언 ' + ck(P.slot === 'ip1', '입론 1', 'slot') + ck(P.slot === 'ip2', '입론 2', 'slot')) + '</span></div>' +
    (F && !P.d ? '' : box('', F ? defName(P.side) : '용어 정의', '', lines(P.d, 2))) +
    box('', '주장', '', lines(P.c, F ? 2 : 3)) +
    pairs +
    box('pp-rebut', '반론에 대한 고려', '', lines(F ? P.p : '', 3)) +
    '<div class="pp-foot"><span>토론 대법정 · 입론 준비서</span><span>' + (P.caseNo ? '사건 ' + esc(P.caseNo) : '반대 신문식 토론') + '</span></div></div></div>';
}
function prepDoc(P, title) {
  return '<!DOCTYPE html><html lang="ko"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>' + PREP_CSS + '</style></head><body>' + prepHtml(P) + '</body></html>';
}
function openPrep(P, title) {
  if (DEMO) { demoReport(prepDoc(P, title), '입론 준비서'); return; }
  printDoc(prepDoc(P, title), title, '입론 준비서');
}
/* 입론 정리를 칠판 대사창에: 쟁점이 여러 줄이면 8초마다 넘겨 보여 줘요. */
function argSlides(N) {
  var out = [], n = Math.max(N.rs.length, N.gs.length, 1), lab = function (w, k, len) { return w + (len > 1 ? ' ' + NUMS[k] : ''); };
  if (N.d) out.push({ tag: defName(N.side), lines: [[defName(N.side), N.d], ['주장', N.c]] });
  for (var k = 0; k < n; k++) {
    var ri = Math.min(k, N.rs.length - 1), gi = Math.min(k, N.gs.length - 1), g = N.gs[gi];
    out.push({ tag: n > 1 ? NUMS[k] : '주장 · 이유 · 근거', lines: [['주장', N.c], [ri >= 0 ? lab('이유', ri, N.rs.length) : '이유', ri >= 0 ? N.rs[ri] : ''], [g ? lab('근거', gi, N.gs.length) + (g.t ? ' · ' + g.t : '') : '근거', g ? g.x : '']] });
  }
  if (N.e) out.push({ tag: '기타', wrap: true, lines: [['기타', N.e]] });
  return out;
}
function argDraw() {
  var V = S.main.argView; if (!V || !V.A || !$('#dText')) return;
  var sl = argSlides(V.A), n = sl.length, idx = n > 1 ? Math.floor(now() / 8000) % n : 0, key = idx + '|' + JSON.stringify(sl);
  if (key === V.key) return; V.key = key;
  $('#dText').innerHTML = '<span style="display:flex;flex-direction:column;font-size:19px;line-height:33px">' + sl[idx].lines.map(function (x) {
    return '<span style="' + (sl[idx].wrap ? 'display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:3;overflow:hidden' : 'white-space:nowrap;overflow:hidden;text-overflow:ellipsis') + '"><b class="g11b" style="font-weight:400;color:#8A6418;margin-right:6px">' + x[0] + '</b>' + esc(x[1] || '-') + '</span>';
  }).join('') + '</span>';
  $('#dRow').innerHTML = '<span class="small muted" style="margin-right:3px">입론 정리</span>' + (n > 1 ? sl.map(function (v, k) {
    return '<span class="notch g11b" style="font-size:14px;padding:3px 8px;' + (k === idx ? 'background:#F0D58A;color:#3A2A0E;box-shadow:inset 0 0 0 2px #B08E3A' : 'background:#E2CFA6;color:#8A6A48') + '">' + esc(v.tag) + '</span>';
  }).join('') : '');
}
function typeText(text) {
  var M = S.main; M.typedSrc = text; clearInterval(M.typeT); var i = 0; var el = $('#dText');
  M.typeT = setInterval(function () { i += 1; el.innerHTML = esc(text.slice(0, i)) + '<span class="caret" style="color:#8A6418">▼</span>'; if (i >= text.length) clearInterval(M.typeT); }, 35);
}
function mainTick() {
  var L = live(); if (!room()) return;
  var t = L.timer, left = timerLeft(t), c = $('#clock'), ic = $('#clockIcon');
  if (S.main.argView) argDraw();
  if (c) {
    c.textContent = t ? mmss(left) : '--:--';
    c.className = 'g14' + (t && t.endAt && left <= 0 ? ' blink' : '');
    c.style.color = t && left <= 10000 && L.phase === 'debate' ? '#B8382E' : '#3A2A1E';
    if (ic) ic.textContent = t ? (t.endAt ? '❚❚' : '▶') : '';
  }
  if (t && L.phase === 'debate') {
    var tkey = L.step + '|' + (t.id || t.dur), cue = S.main.tcue;
    if (!cue || cue.k !== tkey) cue = S.main.tcue = { k: tkey };
    if (t.endAt && left > 0 && left <= 30000 && !cue.w) { cue.w = true; if (left > 25000) fxWarn(); }
    if (t.endAt && left <= 0 && !cue.e) { cue.e = cue.w = true; if (now() - t.endAt < 4000) fxTimeUp(); }
  }
  if (L.timeout) {
    var tl = L.timeout.endAt - now(), el = $('#toClock'); if (el) el.textContent = mmss(tl);
    if (tl <= 0 && !S.main.endingTimeout) { S.main.endingTimeout = true; endTimeout(); setTimeout(function () { S.main.endingTimeout = false; }, 3000); }
  }
}
/* 연출 */
function fxShow(html, ms) { var M = S.main; clearTimeout(M.fxT); $('#fx').innerHTML = html; M.fxT = setTimeout(function () { $('#fx').innerHTML = ''; }, ms); }
/* 시간 알림: 30초 전 배지, 시간 종료 띠와 망치 소리 */
var SND = { ctx: null };
function sndUnlock() {
  try { if (!SND.ctx) { var AC = window.AudioContext || window.webkitAudioContext; if (!AC) return; SND.ctx = new AC(); } if (SND.ctx.state === 'suspended') SND.ctx.resume(); } catch (e) {}
}
function sndGavel() {
  var c = SND.ctx; if (!c) return;
  try {
    if (c.state === 'suspended') c.resume();
    [0, 0.36].forEach(function (dt) {
      var t0 = c.currentTime + 0.03 + dt;
      var o = c.createOscillator(), g = c.createGain();
      o.type = 'sine'; o.frequency.setValueAtTime(200, t0); o.frequency.exponentialRampToValueAtTime(70, t0 + 0.16);
      g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(0.9, t0 + 0.006); g.gain.exponentialRampToValueAtTime(0.001, t0 + 0.24);
      o.connect(g); g.connect(c.destination); o.start(t0); o.stop(t0 + 0.26);
      var len = Math.floor(c.sampleRate * 0.07), buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
      for (var i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 3);
      var n = c.createBufferSource(), f = c.createBiquadFilter(), ng = c.createGain();
      n.buffer = buf; f.type = 'bandpass'; f.frequency.value = 1300; f.Q.value = 1.1; ng.gain.value = 0.9;
      n.connect(f); f.connect(ng); ng.connect(c.destination); n.start(t0);
    });
  } catch (e) {}
}
function fxShow2(html, ms) { var M = S.main, el = $('#fx2'); if (!el) return; clearTimeout(M.fx2T); el.innerHTML = html; M.fx2T = setTimeout(function () { if ($('#fx2')) $('#fx2').innerHTML = ''; }, ms); }
function fxWarn() {
  fxShow2('<div role="status" class="abs notch fx-drop g11b" style="left:381px;top:104px;width:240px;height:50px;background:#B8382E;color:#FFF4EA;box-shadow:inset 0 0 0 3px #3A2418,inset 0 -6px 0 #8E2A22;display:flex;align-items:center;justify-content:center;font-size:24px;pointer-events:none;z-index:25">30초 남았어요.</div>', 3200);
}
function fxTimeUp() {
  sndGavel();
  var bang = function (x, rot, delay) { return '<span class="g11b out fx-slam" style="position:absolute;left:' + x + 'px;top:40px;font-size:44px;line-height:1;color:#F0D58A;transform:rotate(' + rot + 'deg);animation-delay:' + delay + 's">땅!</span>'; };
  fxShow2('<div role="alert" class="abs" style="left:0;top:228px;width:1002px;height:180px;overflow:hidden;pointer-events:none;z-index:26"><div class="fx-slide" style="position:absolute;inset:0;background:repeating-linear-gradient(135deg,#7A2E24 0 24px,#6A261E 24px 48px);border-top:6px solid #3A2418;border-bottom:6px solid #3A2418;box-shadow:inset 0 6px 0 #C9A24A,inset 0 -6px 0 #C9A24A;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:14px">' +
    bang(150, -12, 0) + bang(790, 10, 0.36) +
    '<span class="g11b out fx-slam" style="font-size:68px;line-height:1;color:#FFFFFF">시간 종료!</span>' +
    '<span class="g11b" style="font-size:22px;color:#F6EEDC">발언을 마무리해 주세요. 재판장이 [다음 ▶]을 누르면 넘어가요.</span></div></div>', 3400);
}
function fxCutin(n) {
  var s = STEPS[n - 1], d = stepDur(n - 1);
  fxShow('<div class="abs" style="left:0;top:246px;width:1002px;height:144px;overflow:hidden;pointer-events:none"><div class="fx-slide" style="position:absolute;inset:0;background:repeating-linear-gradient(135deg,#F6EEDC 0 24px,#EFE3C8 24px 48px);border-top:6px solid #3A2418;border-bottom:6px solid #3A2418;box-shadow:inset 0 6px 0 #C9A24A,inset 0 -6px 0 #C9A24A;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px"><span class="g11b out" style="font-size:56px;line-height:1;color:#FFFFFF">▶▶ ' + (s.kind === '반대 신문' ? '반대 신문' : SIDE_NAME[s.side] + ' 측 ' + s.kind) + ' 개시!</span><span class="g11b t22">' + esc(stepWho(s)) + ' · 제한 시간 ' + mmss(d * 1000) + '</span></div></div>', 1800);
}
function fxJudge(side, gain, combo, badge) {
  var left = side === 'con' ? 600 : 42;
  fxShow('<div class="abs" style="left:' + left + 'px;top:120px;width:360px;height:330px;pointer-events:none"><div class="fx-slam" style="position:absolute;left:36px;top:0;width:288px;height:288px"><img class="px" src="' + A.stamp + '" alt="" style="position:absolute;inset:0;width:288px;height:288px"><div style="position:absolute;inset:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;color:#B8382E"><span class="g11b" style="font-size:44px;line-height:1">인정!</span><span class="g11b t22" style="line-height:1">요구 성공</span></div></div>' +
    '<div class="fx-pop" style="position:absolute;left:0;top:270px;width:360px;display:flex;justify-content:center;gap:9px;align-items:center"><span class="notch g11b" style="background:#D9B45A;color:#3A2A0E;font-size:28px;line-height:1;padding:6px 12px 8px;box-shadow:inset 0 0 0 3px #3A2418">+' + gain + '</span>' + (combo > 1 ? '<span class="notch g11b" style="background:#F1E2DF;color:#6A3434;font-size:22px;line-height:1;padding:9px 9px 10px;box-shadow:inset 0 0 0 3px #3A2418">연쇄 질문 ×' + combo + '</span>' : '') + '</div></div>', 1600);
  if (badge) setTimeout(function () { fxAchieve(badge, side); }, 1650);
}
function fxObj(reason, count, name) {
  fxShow('<div class="abs fx-pop" style="left:270px;top:132px;width:450px;height:210px;pointer-events:none"><img class="px" src="' + A.bubble + '" alt="" style="position:absolute;inset:0;width:450px;height:210px"><div style="position:absolute;left:0;top:36px;width:450px;display:flex;flex-direction:column;align-items:center;gap:9px"><span class="g11b" style="font-size:56px;line-height:1;color:#B8382E;text-shadow:3px 3px 0 #F1D7D2">이의 있음!</span><span class="g11b t22">배심원 ' + esc(name || '') + (count > 1 ? ' 외 ' + (count - 1) + '명' : '') + ' · ' + esc(reason) + '</span></div></div>', 2600);
}
function fxAchieve(name, side) {
  fxShow('<div role="status" class="abs notch pf fx-drop" style="left:1023px;top:21px;width:396px;padding:15px 18px;display:flex;align-items:center;gap:15px"><img class="px" src="' + A.medal + '" alt="" style="width:48px;height:48px"><div style="flex:1"><div class="small" style="color:#8A6418">업적 달성! · ' + (side === 'pro' ? '찬성 측' : '반대 측') + '</div><div class="g11b t22" style="line-height:1.4">' + name + '</div></div><span class="g11b out" style="font-size:28px;color:#FFFFFF">+' + (name.indexOf(' · ') > 0 ? 100 : 50) + '</span></div>', 2400);
}

/* ================================================================
   학생: 입장
   ================================================================ */
function viewJoin() {
  stopWatch();
  setStage(1280, 800);
  var saved = lsGet('court_student', null) || {};
  if (param('code')) saved = { code: param('code'), name: saved.name || '' };
  $('#stage').innerHTML =
    '<img class="px abs" src="' + A.scene + '" alt="" style="left:0;top:-40px;width:1280px;height:1035px;object-fit:cover;opacity:.3">' +
    '<div class="abs notch pf" style="left:340px;top:160px;width:600px;padding:36px 42px;display:flex;flex-direction:column;gap:15px">' +
      '<div class="g11b" style="font-size:42px;line-height:1;text-align:center">토론 대법정 입장</div>' +
      '<label class="g11b t22" for="jCode">입장 번호</label><input id="jCode" class="field notch g14" inputmode="numeric" maxlength="4" style="height:66px;font-size:42px;letter-spacing:12px;text-align:center" value="' + esc(saved.code || '') + '">' +
      '<label class="g11b t22" for="jName">이름</label><input id="jName" class="field notch" maxlength="10" style="height:60px" value="' + esc(saved.name || '') + '">' +
      '<div style="display:flex;gap:12px;margin-top:6px"><button class="pb notch b-paper" data-act="home">처음으로</button><button class="pb notch b-brass" data-act="enter" style="flex:1;height:60px">입장 ▶</button></div>' +
    '</div>';
  $('#stage').onclick = async function (e) {
    var b = e.target.closest('[data-act]'); if (!b) return;
    if (b.dataset.act === 'home') return go('home');
    var code = $('#jCode').value.trim(), name = $('#jName').value.trim();
    if (!/^\d{4}$/.test(code)) { toast('입장 번호 네 자리를 넣어 주세요.'); return; }
    if (!name) { toast('이름을 넣어 주세요.'); return; }
    b.textContent = '확인 중…';
    var ok = false; try { ok = await store.exists(code); } catch (err) {}
    if (!ok) { toast('그 번호의 재판이 없어요.'); b.textContent = '입장 ▶'; return; }
    S.code = code; lsSet('court_student', { code: code, name: name });
    go('student', { code: code, name: name });
  };
}

/* ================================================================
   학생: 자리 고르기 → 토론자 / 배심원 화면
   ================================================================ */
function viewStudent(info) {
  stopWatch();
  setStage(1280, 800);
  var U = S.stu = { name: info.name, mode: null, key: null, ask: { stage: null, crit: '신뢰성', text: null }, cool: 0, notes: lsGet('court_notes_' + info.code + '_' + S.pid, {}), plan: lsGet('court_plan_' + info.code + '_' + S.pid, {}) };
  $('#stage').innerHTML = '<img class="px abs" src="' + A.scene + '" alt="" style="left:0;top:-40px;width:1280px;height:1035px;object-fit:cover;opacity:.22"><div id="sv"></div><div id="sfx"></div>';
  $('#stage').onclick = function (e) { var b = e.target.closest('[data-act]'); if (b) stuAction(b.dataset.act, b.dataset, b); };
  $('#stage').addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' || e.shiftKey || e.isComposing || e.keyCode === 229) return;
    var map = { stText: 'stPost', memoText: 'memoAdd', evS: 'evPost', qText: 'ask' }, act = map[e.target.id];
    if (!act || !document.querySelector('[data-act="' + act + '"]')) return;
    e.preventDefault(); stuAction(act, {}, e.target);
  });
  $('#stage').addEventListener('scroll', askMore, true);
  $('#stage').addEventListener('compositionstart', function () { U.composing = true; });
  $('#stage').addEventListener('compositionend', function () { U.composing = false; U.typedAt = now(); });
  $('#stage').oninput = function (e) {
    U.typedAt = now();
    if (e.target.id === 'qText') U.ask.text = e.target.value;
    if (e.target.id === 'memoText') U.mt = e.target.value;
    if (e.target.id === 'evT') U.et = e.target.value;
    if (e.target.id === 'evS') U.es = e.target.value;
    if (e.target.id === 'stText') { U.st = e.target.value; if (U.qsNext && !U.st.trim() && !U.composing) { U.ss = null; U.qsNext = null; U.key = null; setTimeout(stuUpdate, 0); } }
    if (e.target.dataset && e.target.dataset.plan) { var pk = e.target.dataset.plan.split(':'), pl = U.plan[pk[0]] = U.plan[pk[0]] || {}; pl[pk[1]] = Object.assign({}, pl[pk[1]], { t: e.target.value }); savePlan(); }
    if (/^arg[DCRGSP]/.test(e.target.id || '') && S.stu.adKey && S.stu.adraft && S.stu.adraft[S.stu.adKey]) {
      var D0 = S.stu.adraft[S.stu.adKey], v0 = e.target.value, m0 = e.target.id.match(/^arg([RGS])_(\d+)$/);
      if (e.target.id === 'argD') D0.d = v0; else if (e.target.id === 'argC') D0.c = v0; else if (e.target.id === 'argP') D0.p = v0; else if (m0) { if (m0[1] === 'R') D0.rs[+m0[2]] = v0; else if (D0.gs[+m0[2]]) D0.gs[+m0[2]][m0[1] === 'S' ? 's' : 'x'] = v0; }
    }
    if (e.target.id && /^ae_/.test(e.target.id)) { (S.stu.aedit = S.stu.aedit || {})[e.target.id] = e.target.value; var af0 = argNow(); if (af0) S.stu.aeFor = [af0.side, af0.slot]; }
    if (e.target.dataset && e.target.dataset.note != null) { U.notes[e.target.dataset.note] = Object.assign({}, U.notes[e.target.dataset.note], { t: e.target.value }); lsSet('court_notes_' + info.code + '_' + S.pid, U.notes); }
  };
  S.unwatch = store.watch(S.code, function (d) {
    if (!d) { toast('재판이 끝났거나 번호가 바뀌었어요.'); lsSet('court_student', null); go('home'); return; }
    S.data = d; useFormat(); stuUpdate();
  }, store.poll ? store.poll.student : 1800, { pid: S.pid });
  U.tick = setInterval(stuTick, 300);
}
function me() { return (S.data && S.data.players && S.data.players[S.pid]) || null; }
function stuAction(a, ds, el) {
  var U = S.stu, L = live(), m = me();
  if (a === 'home') { go('home'); return; }
  if (a === 'team') {
    U.pend = null; store.setPlayer(S.code, S.pid, { name: U.name, team: ds.v, teamAt: now(), slots: {}, at: (m && m.at) || now() });
    U.key = null; return;
  }
  if (a === 'change') { U.pend = null; store.setPlayer(S.code, S.pid, { team: null, slots: {} }); U.key = null; return; }
  if (a === 'slotAll') {
    if (!m || (m.team !== 'pro' && m.team !== 'con')) return;
    if (L.phase !== 'lobby') { toast('발언 칸은 개정 전에만 바꿀 수 있어요.'); return; }
    var sdA = m.team, owA = slotOwner(sdA, 'ip1'), chA = {}, apA = {}, tA = now();
    if (owA && owA.id !== S.pid) { toast(owA.name + ' 학생이 이미 토론자예요.'); return; }
    U.pend = U.pend || {};
    sideSlots(sdA).forEach(function (k, j) { chA[k] = owA ? null : tA + j; apA['autoSlot.' + argKey(sdA, k)] = null; U.pend[k] = { v: chA[k], at: now() }; });
    store.setSlots(S.code, S.pid, chA); store.patch(S.code, apA); U.key = null; stuUpdate(); return;
  }
  if (a === 'slot') {
    if (!m || (m.team !== 'pro' && m.team !== 'con')) return;
    if (L.phase !== 'lobby') { toast('발언 칸은 개정 전에만 바꿀 수 있어요.'); return; }
    var side = m.team, sl = ds.s, owner = slotOwner(side, sl), ch = {};
    if (owner && owner.id === S.pid) ch[sl] = null;
    else if (owner) { toast(owner.name + ' 학생이 이미 맡았어요.'); return; }
    else if (ownedSlots(S.pid, side).length >= slotCap(side)) { toast('지금 팀 인원이면 한 사람이 ' + slotCap(side) + '칸까지 맡을 수 있어요.'); return; }
    else ch[sl] = now();
    U.pend = U.pend || {}; U.pend[sl] = { v: ch[sl], at: now() };
    store.setSlots(S.code, S.pid, ch); var ap2 = {}; ap2['autoSlot.' + argKey(side, sl)] = null; store.patch(S.code, ap2); U.key = null; stuUpdate(); return;
  }
  if (a === 'stage') { U.ask.stage = ds.v; U.ask.text = null; U.key = null; store.patch(S.code, { 'live.qstage': { step: L.step, stage: ds.v, crit: ds.v === '검증 질문' ? U.ask.crit : null, at: now() } }); stuUpdate(); return; }
  if (a === 'crit') { U.ask.crit = ds.v; U.ask.text = null; U.key = null; store.patch(S.code, { 'live.qstage': { step: L.step, stage: '검증 질문', crit: ds.v, at: now() } }); stuUpdate(); return; }
  if (a === 'ask') {
    var text = ($('#qText') && $('#qText').value.trim()) || ''; if (!text) { toast('질문을 적어 주세요.'); return; }
    if (/\[[^\]]*\]/.test(text)) { toast('[ ] 안을 상대 발언 내용으로 바꿔 주세요.'); return; }
    var stage = U.ask.stage, items = ladderItems().concat([{ stage: stage, text: text, at: now() }]);
    var q = { qid: rid(8), step: L.step, by: S.pid, side: m.team, name: U.name, stage: stage, crit: stage === '검증 질문' ? U.ask.crit : null, text: text, at: now() };
    store.patch(S.code, logPatch({ type: 'q', step: L.step, side: m.team, name: U.name, stage: stage, crit: q.crit, text: text }, { 'live.question': q, 'live.ladder': { step: L.step, items: items }, 'live.line': { step: L.step, kind: 'q', side: m.team, name: U.name, text: text, at: now() } }));
    U.ask.stage = null; U.ask.text = null; U.key = null; toast('질문이 법정 화면에 올라갔어요.');
    return;
  }
  if (a === 'lt') { U.lt = ds.v; U.key = null; stuUpdate(); return; }
  if (a === 'jt') { U.jt = ds.v; U.key = null; stuUpdate(); return; }
  if (a === 'as') { U.as = ds.v; U.key = null; stuUpdate(); return; }
  if (/^arg(DefAdd|DefDel|RAdd|RDel|GAdd|GDel|GT|Save)$/.test(a)) {
    var aside = m && m.team, mine2 = argMine(aside), asl = mine2.indexOf(U.as) >= 0 ? U.as : mine2[0];
    if (!asl || !argEditable(aside, asl)) { toast('입론이 시작되어 고칠 수 없어요.'); return; }
    var D = argDraftOf(aside, asl), nn = +ds.n;
    if (a === 'argDefAdd') { D.d = ''; U.refocus = 'argD'; }
    if (a === 'argDefDel') D.d = null;
    if (a === 'argRAdd') { if (D.rs.length >= 4) { toast('이유는 4개까지 쓸 수 있어요.'); return; } D.rs.push(''); U.refocus = 'argR_' + (D.rs.length - 1); }
    if (a === 'argRDel') D.rs.splice(nn, 1);
    if (a === 'argGAdd') { if (D.gs.length >= 5) { toast('근거는 5개까지 쓸 수 있어요.'); return; } D.gs.push({ t: '통계 수치', x: '', s: '' }); U.refocus = 'argG_' + (D.gs.length - 1); }
    if (a === 'argGDel') D.gs.splice(nn, 1);
    if (a === 'argGT' && D.gs[nn]) D.gs[nn].t = ds.v;
    if (a === 'argSave') {
      var cut = function (x) { return (x || '').trim().slice(0, 150); };
      var rec2 = { kind: 'arg', side: aside, slot: asl, by: S.pid, name: U.name, rows: null, d: D.d != null && cut(D.d) ? cut(D.d) : null, c: cut(D.c),
        rs: D.rs.map(cut).filter(Boolean), gs: D.gs.map(function (g) { var o = { t: g.t || '', x: cut(g.x) }, sr = (g.s || '').trim().slice(0, 80); if (sr) o.s = sr; return o; }).filter(function (g) { return g.x; }), p: (D.p || '').trim().slice(0, 300), at: now() };
      if (!rec2.c && !rec2.rs.length && !rec2.gs.length) { toast('주장 · 이유 · 근거를 써 주세요.'); return; }
      var apt = {}; apt['evid.arg_' + argKey(aside, asl)] = rec2; store.patch(S.code, apt); U.typedAt = 0; toast('저장했어요.');
    }
    U.key = null; stuUpdate(); return;
  }
  if (a === 'argPrep') {
    var ps = m && m.team, pm = argMine(ps), psl = pm.indexOf(U.as) >= 0 ? U.as : pm[0]; if (!psl) return;
    var PD = argEditable(ps, psl) ? argDraftOf(ps, psl) : (argOf(ps, psl) || { d: null, c: '', rs: [], gs: [] }), pcf = cfg();
    openPrep({ filled: true, topic: pcf.topic, caseNo: pcf.caseNo, name: U.name, side: ps, slot: psl, d: PD.d, c: PD.c,
      rs: (PD.rs || []).filter(Boolean), gs: (PD.gs || []).filter(function (g) { return g && g.x; }), p: PD.p || '' }, prepName(pcf, U.name));
    return;
  }
  if (a === 'argFix') {
    var an2 = argNow(); if (!an2) return;
    if (!argFixSave(an2.side, an2.slot, U.aedit || {})) { toast('고치거나 새로 적은 내용이 없어요.'); return; }
    U.aedit = null; U.typedAt = 0; U.key = null; toast('법정 화면에 올렸어요.'); stuUpdate(); return;
  }
  if (a === 'ety') { U.ety = ds.v; U.key = null; stuUpdate(); return; }
  if (a === 'evs') { U.evs = ds.v; U.key = null; stuUpdate(); return; }
  if (a === 'evPost') {
    var cn = evidCanAdd(me().team), sl = cn.indexOf(U.evs) >= 0 ? U.evs : cn[0];
    if (!sl) { toast('근거 자료는 입론을 맡은 학생이 넣어요.'); return; }
    var et = ($('#evT') && $('#evT').value.trim()) || ''; if (!et) { toast('자료 이름을 적어 주세요.'); return; }
    var ep = {}; ep['evid.' + now().toString(36) + rid(4)] = { side: me().team, slot: sl, by: S.pid, name: me().name, type: U.ety || '통계 수치', title: et.slice(0, 120), src: (($('#evS') && $('#evS').value.trim()) || '').slice(0, 80), at: now() };
    store.patch(S.code, ep); U.et = ''; U.es = ''; U.typedAt = 0; U.refocus = 'evT'; toast('근거 자료를 등록했어요. ' + josa(SLOT_NAME[sl], '이', '가') + ' 시작되면 상대에게도 공개돼요.'); return;
  }
  if (a === 'evRm') { var er = {}; er['evid.' + ds.id] = null; store.patch(S.code, er); return; }
  if (a === 'mf') { U.mf = ds.v; U.key = null; stuUpdate(); return; }
  if (a === 'mk') { U.mk = ds.v; U.key = null; stuUpdate(); return; }
  if (a === 'mi') { U.mi = Number(ds.v); U.key = null; stuUpdate(); return; }
  if (a === 'memoAdd') {
    var mt = ($('#memoText') && $('#memoText').value.trim()) || ''; if (!mt) { toast('쪽지 내용을 적어 주세요.'); return; }
    var mp = {}; mp['memo.' + now().toString(36) + rid(4)] = { t: now(), side: m.team, by: S.pid, name: U.name, kind: U.mk || '허점', issue: U.mi == null ? -1 : U.mi, text: mt.slice(0, 300) };
    store.patch(S.code, mp); U.mt = ''; U.typedAt = 0; $('#memoText').value = ''; U.refocus = 'memoText'; toast('팀 작전판에 올렸어요.'); return;
  }
  if (a === 'memoDel') { var dp = {}; dp['memo.' + ds.id] = null; store.patch(S.code, dp); return; }
  if (a === 'askMore') { var as0 = $('#askScr'); if (as0) as0.scrollTo({ top: as0.scrollHeight, behavior: 'smooth' }); return; }
  if (a === 'sk') { U.sk = ds.v; U.key = null; stuUpdate(); return; }
  if (a === 'ss') {
    var cur0 = stenoState().stages.slice(), at0 = cur0.indexOf(ds.v);
    if (at0 >= 0) { if (cur0.length === 1) return; cur0.splice(at0, 1); } else cur0.push(ds.v);
    U.ss = QSTAGES.filter(function (t) { return cur0.indexOf(t) >= 0; }); U.key = null; stuUpdate(); return;
  }
  if (a === 'stDel') { var sp = {}; sp['log.' + ds.id] = null; store.patch(S.code, sp); return; }
  if (a === 'stPost') {
    var tx = ($('#stText') && $('#stText').value.trim()) || ''; if (!tx) { toast('받아 적은 내용을 넣어 주세요.'); return; }
    if (L.phase !== 'debate') { toast('토론 중에만 기록할 수 있어요.'); return; }
    var cs = STEPS[curStepIdx()], st = stenoState(), pp;
    if (st.kind === 'q') {
      var sts = st.stages, last = sts[sts.length - 1], multi = sts.length > 1 ? sts : null;
      var qo = stepOwner(cs) || { id: '', name: '' }, it2 = ladderItems().concat([{ stage: last, stages: multi, text: tx, at: now() }]);
      var qq = { qid: rid(8), step: L.step, by: qo.id, side: cs.side, name: qo.name, stage: last, stages: multi, crit: null, text: tx, at: now() };
      pp = logPatch({ type: 'q', step: L.step, side: cs.side, name: qo.name, stage: last, stages: multi, crit: null, text: tx, rec: U.name }, { 'live.question': qq, 'live.ladder': { step: L.step, items: it2 }, 'live.line': { step: L.step, kind: 'q', side: cs.side, name: qo.name, text: tx, at: now() } });
      U.sk = 'a';
    } else if (st.kind === 'a') {
      var an = stepAnswerer(cs) || { name: '' };
      pp = logPatch({ type: 'ans', step: L.step, side: cs.aSide, name: an.name, text: tx, rec: U.name }, { 'live.line': { step: L.step, kind: 'a', side: cs.aSide, name: an.name, text: tx, at: now() } });
      U.sk = 'q';
    } else {
      var so = stepOwner(cs) || { name: '' };
      pp = logPatch({ type: 'say', step: L.step, side: cs.side, name: so.name, text: tx, rec: U.name }, { 'live.line': { step: L.step, kind: 'say', side: cs.side, name: so.name, text: tx, at: now() } });
    }
    store.patch(S.code, pp); U.st = ''; U.ss = null; U.qsNext = null; U.key = null; U.typedAt = 0; U.refocus = 'stText'; if ($('#stText')) $('#stText').value = ''; toast('법정 화면에 올렸어요.'); stuUpdate(); return;
  }
  if (a === 'planChk') {
    var pp = U.plan[ds.s] = U.plan[ds.s] || {}, it = pp[ds.i] = Object.assign({}, pp[ds.i]); it.c = !it.c; pp[ds.i] = it; savePlan();
    var ck = el.querySelector('.chk'); ck.style.background = it.c ? '#9DBE95' : '#FFFFFF'; ck.textContent = it.c ? '✓' : ''; el.setAttribute('aria-pressed', String(!!it.c)); return;
  }
  if (a === 'weak') { var i = ds.i; U.notes[i] = Object.assign({}, U.notes[i], { w: !(U.notes[i] && U.notes[i].w) }); lsSet('court_notes_' + S.code + '_' + S.pid, U.notes); el.classList.toggle('on'); el.textContent = U.notes[i].w ? '허점!' : '허점 표시'; return; }
  if (a === 'timeout') {
    var tside = m.team;
    if (tokensLeft(tside) <= 0) { toast('숙의 시간 토큰을 다 썼어요.'); return; }
    if (L.timeoutReq || L.timeout || now() - (U.reqAt || 0) < 8000) { toast('이미 숙의 시간 요청이 있어요.'); return; }
    U.reqAt = now();
    store.patch(S.code, { 'live.timeoutReq': { side: tside, by: S.pid, at: now() } }); toast('사회자에게 숙의 시간을 요청했어요.'); return;
  }
  if (a === 'reason') { U.reason = ds.v; U.key = null; stuUpdate(); return; }
  if (a === 'object') {
    if (now() < U.cool) { toast(Math.ceil((U.cool - now()) / 1000) + '초 뒤에 다시 이의할 수 있어요.'); return; }
    if (L.phase !== 'debate' || STEPS[curStepIdx()].kind !== '반대 신문') { toast('이의는 반대 신문 단계에서만 할 수 있어요.'); return; }
    if (!U.reason) { toast('이의 사유를 먼저 골라 주세요.'); return; }
    U.cool = now() + 10000;
    var cs = STEPS[curStepIdx()], tgt = cs.kind === '반대 신문' && U.reason === '답변 회피' ? cs.aSide : cs.side;
    var oid = now().toString(36) + rid(4), lp = {};
    store.addObjection(S.code, { id: oid, by: S.pid, name: U.name, reason: U.reason, target: tgt, step: L.step, at: now() });
    lp['log.o' + oid] = { t: now(), type: 'obj', step: L.step, reason: U.reason, target: tgt, name: U.name };
    store.patch(S.code, lp);
    U.fired = now(); U.key = null; stuUpdate(); setTimeout(function () { U.key = null; stuUpdate(); }, 1900); return;
  }
  if (a === 'shield') {
    var vv = (S.data.votes || {})[S.pid] || {}, sh = Object.assign({}, vv.shields || {}); sh[ds.i] = ds.v;
    store.setVote(S.code, S.pid, { shields: sh }); U.key = null; return;
  }
}
function stuWarn() {
  var el = $('#sfx'); if (!el) return;
  el.innerHTML = '<div role="status" class="abs notch fx-drop g11b" style="left:340px;top:16px;width:600px;height:64px;background:#B8382E;color:#FFF4EA;box-shadow:inset 0 0 0 3px #3A2418,inset 0 -6px 0 #8E2A22;display:flex;align-items:center;justify-content:center;font-size:24px;z-index:40;pointer-events:none">30초 남았어요. 말을 마무리할 준비를 해요.</div>';
  clearTimeout(S.stu.warnT); S.stu.warnT = setTimeout(function () { if ($('#sfx')) $('#sfx').innerHTML = ''; }, 3500);
}
function stuTick() {
  var L0 = live(), t0 = L0.timer, s0 = STEPS[curStepIdx()], U0 = S.stu;
  if (t0 && t0.endAt && L0.phase === 'debate' && s0) {
    var lf = timerLeft(t0), wk = L0.step + '|' + (t0.id || t0.dur);
    if (U0.wk !== wk) { U0.wk = wk; U0.warned = false; }
    if (!U0.warned && lf > 0 && lf <= 30000) {
      U0.warned = true; var ow = stepOwner(s0), an = stepAnswerer(s0);
      if (lf > 25000 && ((ow && ow.id === S.pid) || (an && an.id === S.pid))) stuWarn();
    }
  }
  var t = live().timer, el = $('#sClock'); if (el) { el.textContent = t ? mmss(timerLeft(t)) : '--:--'; el.style.color = t && timerLeft(t) <= 10000 ? '#B8382E' : '#3A2A1E'; }
  var to = live().timeout, te = $('#sTimeout'); if (te) te.textContent = to ? '숙의 시간 ' + mmss(to.endAt - now()) : '';
}
function stuUpdate() {
  var U = S.stu, L = live(), C = cfg(), m = me(); if (!room()) return;
  var team = m && m.team;
  var idx = curStepIdx(), s = STEPS[idx];
  var mode;
  if (!team) mode = 'seat';
  else if (L.phase === 'lobby') mode = 'lobby';
  else if (L.phase === 'verdict') mode = 'verdict';
  else if (team === 'jury') mode = 'jury';
  else if (team === 'steno') mode = 'steno';
  else {
    var o = stepOwner(s), an = stepAnswerer(s);
    if (s.kind === '반대 신문') mode = o && o.id === S.pid ? 'ask' : an && an.id === S.pid ? 'answer' : 'wait';
    else mode = o && o.id === S.pid ? 'speak' : 'wait';
  }
  var q = curQuestion(), votes = (S.data.votes || {})[S.pid] || {};
  var pl = plist().map(function (x) { return [x.id, x.name, x.team, x.teamAt, x.slots]; });
  var extra = JSON.stringify([tokensLeft('pro'), tokensLeft('con'), argAll(), room().autoSlot || null, U.as, L.qstage, L.line, team === 'pro' || team === 'con' ? [memoList(team), evidSeen(team), evidCanAdd(team), U.lt, U.ety, U.evs] : evidSeen(null), team === 'steno' ? stepRecords(L.step) : team === 'jury' ? [U.jt, juryLogCount(), L.step] : 0, U.sk, U.ss, U.mf, U.mk, U.mi]);
  var key = [extra, mode, team, L.step, L.phase, q ? q.qid : '', ladderItems().length, U.ask.stage, U.ask.crit, JSON.stringify(votes), U.reason, U.fired, JSON.stringify(pl), mode === 'verdict' ? JSON.stringify(L.verdict) : ''].join('|');
  if (key === U.key) { stuTick(); return; }
  /* 글자를 치는 중(한글 조합 중이거나 방금 친 경우)에는 단계가 바뀐 게 아니면 잠깐 기다렸다가 그려요. */
  var major = [mode, team, L.step, L.phase].join('|'), ae0 = document.activeElement;
  var typing = ae0 && /^(TEXTAREA|INPUT)$/.test(ae0.tagName) && $('#sv') && $('#sv').contains(ae0) && (U.composing || now() - (U.typedAt || 0) < 1500);
  if (typing && major === U.major && U.key !== null) { clearTimeout(U.waitT); U.waitT = setTimeout(stuUpdate, 700); stuTick(); return; }
  U.key = key; U.major = major;
  var html = mode === 'seat' ? seatHtml() : team === 'jury' ? juryHtml(mode) : team === 'steno' ? stenoHtml(mode) : debaterHtml(mode);
  // 다시 그려도 입력 중이던 칸의 커서를 그대로 둡니다.
  var ae = document.activeElement, keep = null;
  if (ae && /^(TEXTAREA|INPUT)$/.test(ae.tagName) && (ae.id || (ae.dataset && (ae.dataset.note != null || ae.dataset.plan)))) keep = { id: ae.id, note: ae.dataset.note, plan: ae.dataset.plan, a: ae.selectionStart, b: ae.selectionEnd, top: ae.scrollTop };
  if (!keep && U.refocus) keep = { id: U.refocus, a: 0, b: 0, top: 0, re: true };
  U.refocus = null;
  /* 다시 그려도 목록 · 입력 칸이 내려가 있던 자리를 그대로 둬요. (버튼을 누르거나 쪽지를 올려도 맨 위로 튀지 않게) */
  var layout = [mode, team, L.step, L.phase, U.lt, U.as, U.jt].join('|'), SCR = '[style*="overflow:auto"]';
  var jl0 = $('#juryLog'), jlBottom = !jl0 || jl0.scrollTop + jl0.clientHeight >= jl0.scrollHeight - 30;
  var saved = U.scrLayout === layout ? [].map.call($('#sv').querySelectorAll(SCR), function (x) { return x.scrollTop; }) : null;
  $('#sv').innerHTML = html;
  U.scrLayout = layout;
  if (saved) [].forEach.call($('#sv').querySelectorAll(SCR), function (x, i) { if (saved[i]) x.scrollTop = saved[i]; });
  var al = $('#askLog'); if (al && U.alK !== al.dataset.k) { al.scrollTop = al.scrollHeight; U.alK = al.dataset.k; }   // 새 질문이 올라오면 가장 최근 질문이 보여요
  askMore();
  var jl = $('#juryLog'); if (jl) { if (U.jlK !== jl.dataset.k || (U.jlN !== jl.dataset.n && jlBottom)) jl.scrollTop = jl.scrollHeight; U.jlK = jl.dataset.k; U.jlN = jl.dataset.n; }
  if (keep) { var el = keep.id ? $('#' + keep.id) : keep.plan ? $('[data-plan="' + keep.plan + '"]') : $('[data-note="' + keep.note + '"]'); if (el) { el.focus({ preventScroll: true }); try { var ln = el.value.length; el.setSelectionRange(Math.min(keep.a, ln), Math.min(keep.b, ln)); el.scrollTop = keep.top; } catch (e) {} if (keep.re && el.scrollIntoView) el.scrollIntoView({ block: 'nearest' }); } }
  stuTick();
}
function seatHtml() {
  var U = S.stu;
  function card(side) {
    var ms = members(side), pro = side === 'pro';
    return '<button class="notch" data-act="team" data-v="' + side + '" style="flex:1;border:0;padding:21px;display:flex;flex-direction:column;align-items:center;gap:12px;background:' + (pro ? '#E3E9EE' : '#F1E2DF') + ';box-shadow:inset 0 0 0 3px #3A2418,inset -3px -6px 0 3px ' + (pro ? '#C6D2DC' : '#DFC6C2') + '">' +
      '<span style="display:flex;gap:9px"><img class="px" src="' + A[side + '1'] + '" alt="" style="width:72px;height:72px;border:3px solid #3A2418"><img class="px" src="' + A[side + '2'] + '" alt="" style="width:72px;height:72px;border:3px solid #3A2418"></span>' +
      '<span class="g11b" style="font-size:36px;line-height:1;color:' + (pro ? '#34495C' : '#6A3434') + '">' + SIDE_NAME[side] + ' 팀</span>' +
      '<span class="t22">' + ms.length + '명</span>' +
      '<span style="font-size:16px;color:#6A5646;max-width:400px;height:24px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis">' + (ms.length ? ms.map(function (x) { return esc(x.name); }).join(', ') : '첫 번째 팀원이 되어 주세요.') + '</span></button>';
  }
  return '<div class="abs notch pf" style="left:140px;top:70px;width:1000px;height:660px;padding:30px 36px;display:flex;flex-direction:column;gap:18px">' +
    '<div style="display:flex;justify-content:space-between;align-items:baseline"><span class="g11b" style="font-size:42px">팀 고르기</span><span class="t22 muted">' + esc(U.name) + ' 학생 · 입장 번호 ' + S.code + '</span></div>' +
    '<div class="muted" style="font-size:16px">논제: ' + esc(cfg().topic || '') + '</div>' +
    '<div style="display:flex;gap:15px;flex:1">' + card('pro') + card('con') + '</div>' +
    '<div style="display:flex;gap:15px">' +
      '<button class="notch" data-act="team" data-v="jury" style="flex:1;border:0;height:84px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:#F0D58A;box-shadow:inset 0 0 0 3px #3A2418,inset -3px -6px 0 3px #D9B45A"><span class="g11b t22">배심원 (' + jurors().length + '명)</span><span style="font-size:15px">규칙 위반 이의 · 질문 판정 · 필수 쟁점 판정</span></button>' +
      '<button class="notch" data-act="team" data-v="steno" style="flex:1;border:0;height:84px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px;background:#E6EEDF;box-shadow:inset 0 0 0 3px #3A2418,inset -3px -6px 0 3px #B9CFB3"><span class="g11b t22">속기사 (' + stenos().length + '명)</span><span style="font-size:15px">질문 · 답변 · 발언 요지를 받아 적어요.</span></button>' +
    '</div>' +
    '<button class="pb notch b-paper" data-act="home" style="align-self:flex-start">처음으로</button></div>';
}
function headerHtml(team, sub, chip) {
  var L = live(), s = STEPS[curStepIdx()];
  var stepTxt = L.phase === 'lobby' ? '입장 대기' : L.phase === 'verdict' ? '판결 선고' : NUMS[curStepIdx()] + ' ' + s.kind + ' · ' + stepWho(s);
  var mine = team === 'pro' || team === 'con' ? ownedSlots(S.pid, team) : [];
  var sub2 = team === 'jury' || team === 'steno' ? stepTxt : (mine.length ? '맡은 발언: ' + (isLD() ? '토론자' : mine.map(function (k) { return SLOT_NAME[k]; }).join(' · ')) : '작전 지원') + ' │ ' + stepTxt;
  return '<header class="abs notch pf" style="left:12px;top:12px;width:1256px;height:96px;padding:12px 18px;display:flex;align-items:center;gap:15px">' +
    (team === 'jury' || team === 'steno' ? '<div class="notch g11b" style="width:66px;height:66px;background:' + (team === 'steno' ? '#E6EEDF' : '#E6D3A8') + ';box-shadow:inset 0 0 0 3px #3A2418;display:flex;align-items:center;justify-content:center;font-size:22px">' + (team === 'steno' ? '속기' : '배심') + '</div>' : '<img class="px" src="' + porOf(team, S.pid) + '" alt="" style="width:66px;height:66px;border:3px solid #3A2418">') +
    '<div style="display:flex;flex-direction:column;gap:6px;min-width:0"><span class="g11b t22" style="color:' + (team === 'pro' ? '#4A6078' : team === 'con' ? '#8A4B4B' : '#3A2418') + '">' + (team === 'jury' ? '배심원' : team === 'steno' ? '속기사' : SIDE_NAME[team] + ' 팀') + ' · ' + esc(S.stu.name) + '</span><span class="small muted" style="white-space:nowrap;overflow:hidden;text-overflow:ellipsis;max-width:560px">' + esc(sub2) + '</span></div>' +
    (chip || '') +
    '<div style="margin-left:auto;display:flex;align-items:center;gap:12px;flex-shrink:0">' + (sub || '') + '<span id="sTimeout" class="g11b" style="font-size:16px;color:#8A4B4B"></span><div class="notch box" style="padding:6px 15px"><span id="sClock" class="g14" style="font-size:42px;line-height:1">--:--</span></div></div></header>';
}
var MEMO_KINDS = [['허점', '상대 허점', '#F1E2DF', '#6A3434'], ['질문', '질문 아이디어', '#F0D58A', '#5A3E0E'], ['근거', '우리 근거', '#E3E9EE', '#34495C']];
function leftTabs(side, cur) {
  var t = function (v, label) { return '<button class="tog notch' + (cur === v ? ' on' : '') + '" data-act="lt" data-v="' + v + '" style="height:38px;padding:0 12px;font-size:18px;font-family:G11B,monospace">' + label + '</button>'; };
  return '<div style="display:flex;gap:6px;align-items:center;padding-bottom:8px;border-bottom:3px solid #3A2418">' + (argMine(side).length ? t('arg', '입론 정리') : '') + t('board', '팀 작전판') + '</div>';
}
function evidPanelHtml(side) {
  var U = S.stu, list = evidSeen(side), can = evidCanAdd(side), ety = U.ety || '통계 수치', evs = can.indexOf(U.evs) >= 0 ? U.evs : can[0];
  var chip = function (on, act, v, label) { return '<button class="tog notch' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + v + '" style="height:33px;padding:0 9px;font-size:14px;flex-shrink:0">' + label + '</button>'; };
  var form = can.length ? '<div style="display:flex;flex-direction:column;gap:6px;border-top:3px dashed #3A2418;padding-top:10px">' +
      (can.length > 1 ? '<div style="display:flex;gap:6px;align-items:center"><span class="small muted">어느 입론?</span>' + can.map(function (sl) { return chip(evs === sl, 'evs', sl, SLOT_NAME[sl]); }).join('') + '</div>' : '') +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' + EV_TYPES.map(function (t) { return chip(ety === t, 'ety', t, t); }).join('') + '</div>' +
      '<input id="evT" class="field" style="height:42px;font-size:16px;padding:0 9px" placeholder="자료 이름 (예: 농림축산식품부 통계)" value="' + esc(U.et || '') + '">' +
      '<div style="display:flex;gap:6px"><input id="evS" class="field" style="height:42px;flex:1;min-width:0;font-size:16px;padding:0 9px" placeholder="출처 (기관, 연도)" value="' + esc(U.es || '') + '"><button class="pb notch b-brass" data-act="evPost" style="height:42px;padding:0 12px;font-size:16px">등록</button></div>' +
    '</div>'
    : '<div class="notch box muted" style="padding:10px 12px;font-size:14px;line-height:1.6">' + (live().phase === 'lobby' ? '입론 칸을 맡으면 여기에서 근거 자료를 넣을 수 있어요.' : '근거 자료는 입론을 맡은 학생이 넣어요.') + '</div>';
  return '<section class="abs notch pp" style="left:12px;top:123px;width:432px;height:665px;padding:18px 18px 16px;display:flex;flex-direction:column;gap:10px">' + leftTabs(side, 'ev') +
    '<div class="small muted" style="font-size:13px;line-height:1.5">준비하는 동안은 우리 팀만 보고, 그 입론이 시작되면 상대 팀 · 배심원 · 칠판에 공개돼요.</div>' +
    '<div style="flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:8px">' + (list.length ? list.map(function (e) { return evidItem(e, side); }).join('') : '<div class="muted" style="font-size:15px;line-height:1.7">아직 근거 자료가 없어요.</div>') + '</div>' +
    form + '</section>';
}
function argDraftOf(side, sl) {
  var U = S.stu, k = argKey(side, sl); U.adraft = U.adraft || {};
  if (!U.adraft[k]) {
    var A = argRaw(side, sl), N = A && A.by === S.pid ? argNorm(A) : { d: null, c: '', rs: [], gs: [], p: '' };
    U.adraft[k] = { d: N.d, c: N.c, p: N.p || '', rs: N.rs.length ? N.rs.slice() : [''], gs: N.gs.length ? N.gs.map(function (g) { return { t: g.t || '통계 수치', x: g.x, s: g.s || '' }; }) : [{ t: '통계 수치', x: '', s: '' }] };
  }
  return U.adraft[k];
}
function argPanelHtml(side) {
  var U = S.stu, mine = argMine(side), sl = mine.indexOf(U.as) >= 0 ? U.as : mine[0], can = argEditable(side, sl);
  var chip = function (on, act, v, label) { return '<button class="tog notch' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + v + '" style="height:33px;padding:0 9px;font-size:14px;flex-shrink:0">' + label + '</button>'; };
  var head = '<section class="abs notch pp" style="left:12px;top:123px;width:432px;height:665px;padding:18px 18px 16px;display:flex;flex-direction:column;gap:10px">' + leftTabs(side, 'arg') +
    '<div class="small muted" style="font-size:13px;line-height:1.5">' + (can ? '준비하는 동안 근거는 우리 팀만 볼 수 있어요. 그 입론이 시작되면 칠판 대사창과 배심원 화면에 뜨고, 판결문에 남아요.' : '입론이 시작되어 고칠 수 없어요. 다르게 말한 부분은 속기사가 고쳐요.') + '</div>' +
    (mine.length > 1 ? '<div style="display:flex;gap:6px;align-items:center"><span class="small muted">어느 입론?</span>' + mine.map(function (k) { return chip(sl === k, 'as', k, SLOT_NAME[k]); }).join('') + '</div>' : '');
  if (!can) { var N0 = argOf(side, sl); U.adKey = null; return head + '<div style="flex:1;min-height:0;overflow:auto">' + (N0 ? argHtml(N0, 15) : '<div class="muted" style="font-size:15px">정리한 내용이 없어요.</div>') + (N0 && N0.p ? '<div class="notch box" style="margin-top:8px;padding:8px 10px;font-size:15px;line-height:1.55"><b class="g11b">반론에 대한 고려</b> <span class="small muted">나만 봐요</span><br>' + esc(N0.p) + '</div>' : '') + '</div>' + (N0 ? '<button class="pb notch b-paper" data-act="argPrep" style="height:44px;font-size:16px;flex-shrink:0">입론 준비서로 저장 (PDF)</button>' : '') + '</section>'; }
  var D = argDraftOf(side, sl); U.adKey = argKey(side, sl);
  var ta = function (id, ph, val) { return '<textarea id="' + id + '" class="field" maxlength="150" style="font-size:16px;line-height:22px;padding:6px 9px;height:52px;resize:none;flex-shrink:0" placeholder="' + ph + '">' + esc(val || '') + '</textarea>'; };
  var del = function (act, n) { return '<button data-act="' + act + '" data-n="' + n + '" aria-label="지우기" style="border:0;background:none;font-size:18px;line-height:1;cursor:pointer;padding:0 4px">×</button>'; };
  var lab = function (t, extra) { return '<div style="display:flex;align-items:center;justify-content:space-between;flex-shrink:0;margin-top:4px"><span class="g11b" style="font-size:16px">' + t + '</span>' + (extra || '') + '</div>'; };
  var plus = function (act, t) { return '<button class="tog notch" data-act="' + act + '" style="height:32px;padding:0 10px;font-size:14px;align-self:flex-start;flex-shrink:0">+ ' + t + '</button>'; };
  var body = (D.d != null ? lab(defName(side), del('argDefDel', 0)) + ta('argD', side === 'con' ? '찬성 측의 정의를 점검하고, 필요하면 우리에게 유리한 대체 정의를 내려요.' : '논제의 주요 용어나 개념을 정의하고, 논의의 범위를 정해요.', D.d) : plus('argDefAdd', defName(side))) +
    lab('주장') + ta('argC', '논제에 대한 우리 측 주장을 써요.', D.c) +
    D.rs.map(function (r, k) { return lab('이유' + (D.rs.length > 1 ? ' ' + NUMS[k] : ''), D.rs.length > 1 ? del('argRDel', k) : '') + ta('argR_' + k, '주장을 뒷받침하는 이유를 써요.', r); }).join('') + plus('argRAdd', '이유') +
    D.gs.map(function (g, k) {
      return lab('근거' + (D.gs.length > 1 ? ' ' + NUMS[k] : ''), D.gs.length > 1 ? del('argGDel', k) : '') +
        '<div style="display:flex;gap:4px;flex-wrap:wrap;flex-shrink:0">' + EV_TYPES.map(function (t) { return '<button class="tog notch' + (g.t === t ? ' on' : '') + '" data-act="argGT" data-n="' + k + '" data-v="' + t + '" aria-pressed="' + (g.t === t) + '" style="height:28px;padding:0 7px;font-size:12px">' + t + '</button>'; }).join('') + '</div>' +
        ta('argG_' + k, '이유를 뒷받침하는 근거를 써요.', g.x) +
        '<input id="argS_' + k + '" class="field" maxlength="80" style="height:38px;font-size:15px;padding:0 9px;flex-shrink:0" placeholder="출처 (기관, 연도)" value="' + esc(g.s || '') + '">';
    }).join('') + plus('argGAdd', '근거') +
    lab('반론에 대한 고려', '<span class="small muted" style="font-size:12px">나만 봐요 · 칠판에 안 떠요</span>') +
    '<textarea id="argP" class="field" maxlength="300" style="font-size:16px;line-height:22px;padding:6px 9px;height:96px;resize:none;flex-shrink:0" placeholder="예상 반론과 그에 대한 반박을 써요.">' + esc(D.p || '') + '</textarea>';
  return head + '<div style="flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:6px;padding-right:4px">' + body + '</div>' +
    '<div style="display:flex;gap:8px;flex-shrink:0"><button class="pb notch b-brass" data-act="argSave" style="height:48px;font-size:18px;flex:1">저장</button><button class="pb notch b-paper" data-act="argPrep" style="height:48px;font-size:15px;padding:0 12px">준비서 PDF</button></div></section>';
}
function boardHtml(side) {
  var lt = S.stu.lt || (argMine(side).length && live().phase === 'lobby' ? 'arg' : 'board');  // 준비하는 동안 입론 칸을 맡은 학생은 입론 정리 탭이 먼저 열려요.
  if (lt === 'arg' && argMine(side).length) return argPanelHtml(side);
  var U = S.stu, board = cfg().board || BOARDS['정책'], all = memoList(side), f = U.mf || '전체';
  var mk = U.mk || '허점', mi = U.mi == null ? -1 : U.mi;
  var list = all.filter(function (m) { return f === '전체' || m.kind === f; });
  var kindOf = function (k) { return MEMO_KINDS.filter(function (x) { return x[0] === k; })[0] || MEMO_KINDS[0]; };
  var chip = function (on, act, v, label, bg) { return '<button class="tog notch' + (on ? ' on' : '') + '" data-act="' + act + '" data-v="' + v + '" style="height:33px;padding:0 9px;font-size:14px;flex-shrink:0' + (on && bg ? ';background:' + bg : '') + '">' + label + '</button>'; };
  return '<section class="abs notch pp" style="left:12px;top:123px;width:432px;height:665px;padding:18px 18px 16px;display:flex;flex-direction:column;gap:10px">' +
    leftTabs(side, 'board') + '<div class="small muted" style="font-size:13px;margin-top:-4px">쪽지는 우리 팀에게만 보여요.</div>' +
    '<div style="display:flex;gap:6px;flex-wrap:wrap">' + ['전체'].concat(MEMO_KINDS.map(function (k) { return k[0]; })).map(function (k) { var n = k === '전체' ? all.length : all.filter(function (m) { return m.kind === k; }).length; return chip(f === k, 'mf', k, (k === '질문' && isClassic() ? '반론' : k) + ' ' + n); }).join('') + '</div>' +
    '<div style="flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:8px">' + (list.length ? list.map(function (m) {
      var k = kindOf(m.kind);
      return '<div class="notch box" style="padding:9px 12px;display:flex;flex-direction:column;gap:4px;flex-shrink:0"><div style="display:flex;align-items:center;gap:6px"><span class="g11b" style="font-size:13px;padding:2px 6px;background:' + k[2] + ';color:' + k[3] + ';box-shadow:inset 0 0 0 2px ' + k[3] + '">' + k[1] + '</span><span class="small muted" style="font-size:12px">' + (m.issue >= 0 ? esc(board[m.issue] || '') : '전체') + '</span><span class="small muted" style="margin-left:auto;font-size:12px">' + esc(m.name) + '</span>' + (m.by === S.pid ? '<button class="tog notch" data-act="memoDel" data-id="' + m.id + '" aria-label="지우기" style="height:24px;padding:0 7px;font-size:12px">×</button>' : '') + '</div><div style="font-size:16px;line-height:24px">' + esc(m.text) + '</div></div>';
    }).join('') : '<div class="muted" style="font-size:15px;line-height:1.7">아직 쪽지가 없어요.<br>' + (isClassic() ? '상대 허점, 반론 아이디어, 우리 근거를 올리면 발언자가 보고 써요.' : '상대 허점, 질문 아이디어, 우리 근거를 올리면 발언자와 질문자가 보고 써요.') + '</div>') + '</div>' +
    '<div style="display:flex;flex-direction:column;gap:6px;border-top:3px dashed #3A2418;padding-top:10px">' +
      '<div style="display:flex;gap:6px">' + MEMO_KINDS.map(function (k) { return chip(mk === k[0], 'mk', k[0], k[1]); }).join('') + '</div>' +
      '<div style="display:flex;gap:6px;flex-wrap:wrap">' + chip(mi === -1, 'mi', -1, '전체') + board.map(function (b, i) { return chip(mi === i, 'mi', i, esc(b)); }).join('') + '</div>' +
      '<div style="display:flex;gap:6px;align-items:stretch"><textarea id="memoText" class="field" rows="2" style="flex:1;font-size:16px;line-height:24px;padding:6px 9px;height:58px" placeholder="팀에게 알릴 내용을 적어요.">' + esc(U.mt || '') + '</textarea><button class="pb notch b-brass" data-act="memoAdd" style="height:58px;padding:0 12px;font-size:16px">올리기</button></div>' +
    '</div></section>';
}
/* 발언 준비 칸: 입론은 용어 정의 · 쟁점별 근거 · 예상 반론, 반박은 유리한 쟁점 · 드러난 오류 · 마무리 */
/* 입론 점검표: 개론서의 정책 토론 필수 쟁점(문제 · 해결 방안 · 이익/비용)에서 찬성 · 반대가 보여야 할 것.
   가치 · 사실 논제는 개론서에 필수 쟁점이 없어 같은 틀로 만든 제안이에요. */
var IP_CHECK = {
  '정책': {
    pro: [['문제', '피해가 심각하고, 그냥 두면 계속되어 시급히 바꿔야 한다고 이야기했나요?'], ['해결 방안', '우리 방안으로 문제가 해결되고, 실제로 실행할 수 있다고 이야기했나요?'], ['이익/비용', '드는 비용보다 얻는 이익이 더 크다고 이야기했나요?']],
    con: [['문제', '문제가 심각하지 않거나, 시급히 조치하지 않아도 해결된다고 이야기했나요?'], ['해결 방안', '그 방안으로 문제가 해결된다는 보장이 없거나, 실행하기 어렵다고 이야기했나요?'], ['이익/비용', '얻는 이익보다 드는 비용이나 부작용이 더 크다고 이야기했나요?']]
  },
  '가치': {
    pro: [['용어 정의', '우리에게 유리한 방향으로 가치 용어의 뜻을 정의했나요?'], ['판단 기준', '무엇을 기준으로 판단해야 하는지 이야기했나요?'], ['사례 적용', '그 기준에 비추어 논제가 옳다는 것을 사례를 들어 이야기했나요?']],
    con: [['대체 정의', '찬성 측 가치 용어 정의를 점검하고, 필요하면 대체 정의를 이야기했나요?'], ['판단 기준', '더 알맞은 판단 기준을 이야기했나요?'], ['사례 적용', '그 기준에 비추어 논제가 옳지 않다는 것을 사례를 들어 이야기했나요?']]
  },
  '사실': {
    pro: [['개념 정의', '우리에게 유리한 방향으로 핵심 개념의 뜻과 범위를 정의했나요?'], ['근거의 신뢰성', '믿을 만한 자료와 출처를 들어 사실이라고 이야기했나요?'], ['반례 검토', '예상되는 반례가 약하거나 예외라고 이야기했나요?']],
    con: [['대체 정의', '찬성 측 개념 정의를 점검하고, 필요하면 대체 정의를 이야기했나요?'], ['근거의 신뢰성', '상대 자료를 믿기 어렵거나 반대되는 자료가 있다고 이야기했나요?'], ['반례 검토', '주장을 뒤집는 반례를 들어 이야기했나요?']]
  }
};
/* 링컨 더글러스 토론 점검표: 개론서 - 가치 논제는 용어 정의가 매우 중요하고, 옹호하는 가치가 다른 가치보다 우월함을 증명해야 해요. */
var IP_LD = {
  pro: [['가치', '우리 측이 옹호하는 가치가 무엇인지 분명하게 밝혔나요?'], ['가치의 우월함', '그 가치가 상대 측 가치보다 더 낫다는 까닭을 이야기했나요?']],
  con: [['가치', '우리 측이 옹호하는 가치가 무엇인지 분명하게 밝혔나요?'], ['가치의 우월함', '우리 가치가 찬성 측 가치보다 더 낫다는 까닭을 이야기했나요?']]
};
var RB_LD = [['상대 가치 반박', '상대 가치의 허점과 반대 신문에서 드러난 오류를 짚었나요?'], ['우리 가치 정리', '우리 가치가 더 나은 까닭을 다시 정리했나요?'], ['새 주장 금지', '새로운 주장은 꺼내지 않았나요?', true]];
function planItems(slot, side) {
  if (isLD()) return slot.charAt(0) === 'i' ? IP_LD[side === 'con' ? 'con' : 'pro'] : RB_LD;
  if (slot.charAt(0) === 'i' && isClassic()) return IP_C;
  if (slot.charAt(0) === 'i') {
    var c = cfg(), type = IP_CHECK[c.type] ? c.type : '정책', rows = IP_CHECK[type][side === 'con' ? 'con' : 'pro'].slice(), out = [];
    if (type === '정책' && (c.sub === '조정형' || c.sub === '대체형')) rows[1] = side === 'con' ? ['해결 방안', '새 방안이 지금 정책보다 낫다는 보장이 없거나, 실행하기 어렵다고 이야기했나요?'] : ['해결 방안', '새 방안이 실행 가능하고, 지금 정책보다 문제를 더 잘 해결한다고 이야기했나요?'];
    if (type !== '정책' && slot !== 'ip1') rows.shift();
    out = out.concat(rows);
    return out;
  }
  if (isClassic()) return CRIT_C;
  return [['유리한 쟁점', '우리가 앞선 쟁점을 골라 왜 앞서는지 이야기했나요?'], ['드러난 오류', '상대 입론·신문에서 드러난 허점을 정리했나요?'],
    ['마무리', side === 'pro' ? '필수 쟁점이 모두 입증되었음을 정리했나요?' : '입증되지 않은 쟁점이 있음을 정리했나요?'], ['새 쟁점 금지', '새로운 쟁점은 꺼내지 않았나요?', true]];
}
/* 링컨 더글러스 토론의 발언 칸: 토론자 카드 하나로 모든 칸을 맡아요. */
function ldSlotCard(side) {
  var o = slotOwner(side, 'ip1'), mine = o && o.id === S.pid, jobs = [];
  STEPS.forEach(function (st, i) { if (st.side === side) jobs.push(NUMS[i] + ' ' + st.kind); else if (st.aSide === side) jobs.push(NUMS[i] + ' 답변'); });
  return '<button class="notch" data-act="slotAll" style="border:0;min-height:132px;padding:15px 18px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:9px;text-align:left;background:' + (mine ? '#F0D58A' : o ? '#E2D6BE' : '#FBF6EA') + ';box-shadow:inset 0 0 0 3px #3A2418,inset -3px -6px 0 3px ' + (mine ? '#D9B45A' : '#E6D9C0') + ';opacity:' + (o && !mine ? '.7' : '1') + '">' +
    '<span class="g11b" style="font-size:28px">토론자</span><span class="muted" style="font-size:16px;line-height:1.5">' + jobs.join(' · ') + '</span>' +
    '<span class="g11b t22" style="color:' + (mine ? '#5A3E0E' : '#8A6A48') + '">' + (mine ? '★ 내가 맡음' : o ? esc(o.name) : '비어 있음') + '</span></button>';
}
function savePlan() { lsSet('court_plan_' + S.code + '_' + S.pid, S.stu.plan); }
function planHtml(slot, side) {
  var p = S.stu.plan[slot] || {};
  return '<div style="display:flex;flex-direction:column;gap:10px;overflow:auto;flex:1;min-height:0">' + planItems(slot, side).map(function (it, i) {
    var v = p[i] || {};
    return '<button class="notch" data-act="planChk" data-s="' + slot + '" data-i="' + i + '" aria-pressed="' + !!v.c + '" style="flex-shrink:0;border:0;padding:12px 15px;display:flex;align-items:center;gap:15px;text-align:left;background:#FBF6EA;box-shadow:inset 0 0 0 3px #3A2418">' +
      '<span class="chk" style="width:36px;height:36px;flex-shrink:0;display:flex;align-items:center;justify-content:center;font-family:G11B,monospace;font-size:24px;line-height:1;background:' + (v.c ? '#9DBE95' : '#FFFFFF') + ';color:#2E4A2A;box-shadow:inset 0 0 0 3px #3A2418">' + (v.c ? '✓' : '') + '</span>' +
      '<span style="display:flex;flex-direction:column;gap:2px"><span class="g11b" style="font-size:20px">' + esc(it[0]) + '</span><span style="font-size:16px;color:#6E5A4A">' + esc(it[1]) + '</span></span></button>';
  }).join('') + '</div>';
}
function evidenceMini() {
  var side = me() && me().team, ev = evidList().filter(function (e) { return e.side === side; });
  if (!ev.length) return '<div class="small muted" style="flex-shrink:0">근거 자료는 [입론 정리] 탭에서 근거와 함께 넣어요.</div>';
  return '<div style="flex-shrink:0;max-height:110px;overflow:auto;display:flex;flex-direction:column;gap:4px"><span class="g11b" style="font-size:16px">우리 근거 자료</span>' +
    ev.map(function (e) { return '<span style="font-size:14px">' + evidNo(e) + ' [' + esc(e.type) + '] ' + esc(e.title) + ' <span class="muted">· ' + esc(e.src || '출처 없음') + '</span></span>'; }).join('') + '</div>';
}
/* 질문자 화면: 상대 입론의 공개된 근거 자료를 보며 신뢰성을 따져요. */
/* 질문자 화면: 아래에 더 있으면 [상대 근거 자료 보기]를 띄워요. */
function askMore() { var e = $('#askScr'), b = $('#askMore'); if (e && b) b.style.visibility = e.scrollHeight - e.clientHeight - e.scrollTop > 12 ? 'visible' : 'hidden'; }
function evidenceOpp() {
  var side = me() && me().team, ev = evidSeen(side).filter(function (e) { return e.side !== side; });
  return '<div style="display:flex;flex-direction:column;gap:6px"><div class="g11b" style="font-size:18px">상대 근거 자료' + (ev.length ? ' ' + ev.length + '개' : '') + '</div>' +
    '<div style="display:flex;flex-direction:column;gap:6px">' + (ev.length ? ev.map(function (e) { return evidItem(e, side, true); }).join('') : '<div class="muted" style="font-size:15px">상대 입론이 시작되면 그 근거 자료가 여기에 떠요.</div>') + '</div></div>';
}
function evidenceHtml() {
  var side = me() && me().team, ev = evidSeen(side);
  return ev.length ? ev.map(function (e) { return evidItem(e, side, true); }).join('') : '<div class="muted" style="font-size:16px">아직 공개된 근거 자료가 없어요.</div>';
}
function debaterHtml(mode) {
  var U = S.stu, L = live(), C = cfg(), m = me(), side = m.team, s = STEPS[curStepIdx()];
  var tk = { pro: tokensLeft('pro'), con: tokensLeft('con') };
  var chip = mode === 'ask' ? '<span class="notch g11b" style="background:#F1E2DF;color:#6A3434;padding:9px 12px;box-shadow:inset 0 0 0 3px #3A2418;font-size:22px">질문자</span>'
    : mode === 'answer' ? '<span class="notch g11b" style="background:#E3E9EE;color:#34495C;padding:9px 12px;box-shadow:inset 0 0 0 3px #3A2418;font-size:22px">답변자</span>'
    : mode === 'speak' ? '<span class="notch g11b" style="background:#F0D58A;color:#5A3E0E;padding:9px 12px;box-shadow:inset 0 0 0 3px #3A2418;font-size:22px">발언 차례</span>' : '';
  var sub = L.phase === 'debate' ? '<button class="pb notch b-paper" data-act="timeout" style="font-size:16px">숙의 시간 요청 (' + tk[side] + ')</button>' : '';
  var board = C.board || BOARDS['정책'];
  var notes = boardHtml(side);
  var right = '';
  var P = 'class="abs notch pf" style="left:459px;top:123px;width:809px;height:665px;padding:21px 24px;display:flex;flex-direction:column;gap:15px"';
  if (mode === 'lobby') {
    var cap = slotCap(side), ms = members(side);
    right = '<section ' + P + '><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="g11b" style="font-size:28px;color:#8A6418">발언 칸 고르기</span><span class="small muted">' + SIDE_NAME[side] + ' 팀 ' + ms.length + '명 · ' + (isLD() ? '토론자 1명' : '한 사람 최대 ' + cap + '칸') + '</span></div>' +
      '<div class="muted" style="font-size:16px">' + (isLD() ? '링컨 더글러스 토론은 1:1이에요. 토론자 한 명이 입론 · 반대 신문 · 답변 · 반박을 모두 맡고, 나머지는 작전 지원으로 함께해요. 다시 누르면 취소돼요.' : '맡고 싶은 칸을 누르세요. 다시 누르면 취소돼요. 발언을 맡지 않아도 작전 지원으로 함께해요.' + (isClassic() ? '' : ' 입론을 맡으면 그 입론에 대한 반대 신문에 답변도 해요.')) + '</div>' +
      (isLD() ? ldSlotCard(side) : '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">' + sideSlots(side).map(function (sl) {
        var o = slotOwner(side, sl), mine = o && o.id === S.pid;
        return '<button class="notch" data-act="slot" data-s="' + sl + '" style="border:0;height:84px;padding:9px 15px;display:flex;flex-direction:column;align-items:flex-start;justify-content:center;gap:6px;text-align:left;background:' + (mine ? '#F0D58A' : o ? '#E2D6BE' : '#FBF6EA') + ';box-shadow:inset 0 0 0 3px #3A2418,inset -3px -6px 0 3px ' + (mine ? '#D9B45A' : '#E6D9C0') + ';opacity:' + (o && !mine ? '.7' : '1') + '"><span style="display:flex;justify-content:space-between;width:100%"><span class="g11b t22">' + SLOT_NAME[sl] + '</span><span class="small muted">' + slotInfo(side, sl) + '</span></span><span style="font-size:16px;color:' + (mine ? '#5A3E0E' : o ? '#6A5646' : '#B08E3A') + '">' + (mine ? '★ 내가 맡음' : o ? esc(o.name) : '비어 있음 · 눌러서 맡기') + '</span></button>';
      }).join('') + '</div>') +
      '<div class="notch box g11b" style="padding:12px 15px;font-size:16px;line-height:24px">논제: ' + esc(C.topic) + '</div>' +
      '<button class="pb notch b-paper" data-act="change" style="align-self:flex-start;margin-top:auto">팀 바꾸기</button></section>';
  }
  else if (mode === 'verdict') right = '<section ' + P + '>' + stuVerdict() + '</section>';
  else if (mode === 'ask') {
    var items = ladderItems(), done = ladderStages();
    var rec = done.indexOf('검증 질문') >= 0 ? '인정 요구' : done.indexOf('확인 질문') >= 0 ? '검증 질문' : '확인 질문';
    var qs = L.qstage && L.qstage.step === L.step ? L.qstage : null;
    var stage = U.ask.stage || (qs && qs.stage) || rec; U.ask.stage = stage;
    var stn = stenos(), text = U.ask.text != null ? U.ask.text : frameFor(stage, U.ask.crit);
    right = '<section ' + P + '>' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px"><span class="g11b" style="font-size:28px;color:#8A6418">질문 연쇄</span><span class="muted" style="font-size:13px">확인 → 검증 → 인정 요구 순서로 이으면 점수가 두 배예요.</span></div>' +
      '<div id="askScr" style="flex:1;min-height:0;overflow:auto"><div style="display:flex;flex-direction:column;gap:15px">' +   // 내용이 길어지면 이 안에서 스크롤해요
      '<div class="muted" style="font-size:15px">' + (stn.length ? '질문은 말로 해요. 지금 하는 질문의 종류를 누르면 속기사 ' + josa(esc(stn[0].name) + (stn.length > 1 ? ' 외 ' + (stn.length - 1) + '명' : ''), '이', '가') + ' 받아 적어요.' : '속기사가 없어서 질문을 직접 적어 올려요.') + '</div>' +
      (items.length ? '<div id="askLog" data-k="' + L.step + '-' + items.length + '" style="display:flex;flex-direction:column;gap:6px;max-height:132px;overflow:auto">' + items.map(function (x) { return '<div class="notch" style="background:#E6EEDF;box-shadow:inset 0 0 0 3px #3A2418,inset 0 0 0 6px #9DBE95;padding:9px 15px;font-size:16px"><span class="g11b" style="color:#4E7A4A">' + qLabel(x) + ' ✓</span> ' + esc(x.text) + '</div>'; }).join('') + '</div>' : '') +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">' + QSTAGES.map(function (stg, i) { return '<button class="tog notch' + (stg === stage ? ' on' : '') + '" data-act="stage" data-v="' + stg + '" style="height:54px;font-size:22px">' + (i + 1) + '. ' + stg + (stg === rec && stg !== stage ? ' ◀' : '') + '</button>'; }).join('') + '</div>' +
      '<div class="muted" style="font-size:15px">' + STAGE_HINT[stage] + '</div>' +
      (stage === '검증 질문' ? '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:12px">' + CRIT.map(function (c) { return '<button class="tog notch' + (U.ask.crit === c[0] ? ' on' : '') + '" data-act="crit" data-v="' + c[0] + '" style="height:66px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:6px"><span class="g11b t22">' + c[0] + '</span><span class="small">' + (C.kor ? c[2] : c[1]) + '</span></button>'; }).join('') + '</div>' : '') +
      (stn.length
        ? '<div class="notch box" style="padding:15px 18px;display:flex;flex-direction:column;gap:6px"><span class="g11b" style="font-size:16px;color:#8A6418">이렇게 물어보세요</span><span class="t22" style="line-height:34px">' + esc(frameFor(stage, U.ask.crit)) + '</span><span class="muted" style="font-size:13px">[ ] 안은 상대가 한 말로 바꿔서 말해요. 예/아니요로 답할 수 있게 짧게 물어요.</span></div>'
        : '<textarea id="qText" class="field notch" rows="3" style="height:120px">' + esc(text) + '</textarea>') +
      evidenceOpp() + '</div></div>' +
      '<div style="flex-shrink:0;display:flex;justify-content:space-between;align-items:center;gap:12px"><div style="display:flex;gap:9px;flex-wrap:wrap">' + ['✕ 개방형 질문', '✕ 새로운 논증', '✕ 인신공격의 오류'].map(function (x) { return '<span class="small" style="color:#8A4B4B;box-shadow:inset 0 0 0 3px #B07070;padding:6px 9px">' + x + '</span>'; }).join('') + '</div>' +
      '<div style="display:flex;align-items:center;gap:12px"><button id="askMore" class="tog notch" data-act="askMore" style="visibility:hidden;height:36px;padding:0 12px;font-size:15px;white-space:nowrap">상대 근거 자료 보기 ▼</button>' + (stn.length ? '' : '<button class="pb notch b-brass" data-act="ask" style="height:60px;padding:0 30px">질문하기 ▶</button>') + '</div></div></section>';
  } else if (mode === 'answer') {
    var q = curQuestion();
    right = '<section ' + P + '><span class="g11b" style="font-size:28px;color:#8A6418">답변 준비</span>' +
      '<div class="notch box" style="padding:18px;min-height:150px"><div class="small muted">' + (q ? SIDE_NAME[q.side] + ' 측 ' + esc(q.name) + '의 ' + qLabel(q) : '질문을 기다리는 중') + '</div><div class="t22" style="line-height:33px;margin-top:6px">' + (q ? esc(q.text) : '반대 신문 질문이 올라오면 여기에 보여요.') + '</div></div>' +
      '<div class="g11b t22">답변 전략</div><div style="font-size:16px;line-height:1.8">· 질문자가 준비한 함정(의도)을 먼저 파악해요.<br>· 모르는 것은 "그 부분은 더 고려해야 합니다"처럼 솔직하게 답해요.<br>· 일부러 시간을 끌거나 회피하면 감점이에요.<br>· 역질문은 조심! "지금은 제가 질문하는 시간입니다"로 막힐 수 있어요.<br>· 감정적으로 대응하지 말고, 합리적인 지적은 의연하게 인정해요.</div>' +
      '<div class="g11b t22">근거 자료</div><div style="display:flex;flex-direction:column;gap:6px;overflow:auto">' + evidenceHtml() + '</div></section>';
  } else if (mode === 'speak') {
    right = '<section ' + P + '><div style="display:flex;justify-content:space-between;align-items:baseline;gap:12px"><span class="g11b" style="font-size:28px;color:#8A6418">' + SLOT_NAME[s.slot] + ' 차례!</span><span class="muted" style="font-size:13px">법정 화면을 보며 말하고, 말한 항목은 스스로 체크해요.</span></div>' +
      planHtml(s.slot, side) + evidenceMini() + '</section>';
  } else {
    var q2 = curQuestion();
    var nextMine = -1; ownedSlots(S.pid, side).forEach(function (k) { var t = slotSteps(side, k); [t.speak, t.answer].forEach(function (x) { if (x > curStepIdx() && (nextMine < 0 || x < nextMine)) nextMine = x; }); });
    right = '<section ' + P + '><span class="g11b" style="font-size:28px;color:#8A6418">지금은 ' + esc(stepWho(s)) + '</span><div class="small muted" style="font-size:16px">' + (s.side === side ? '우리 팀 차례예요. 메모로 작전을 돕고, 필요하면 숙의 시간을 요청하세요.' : '상대 팀 차례예요. 상대 주장을 듣고 왼쪽에 허점을 적어 두세요.') + (nextMine >= 0 ? ' 다음 내 차례: ' + NUMS[nextMine] + ' ' + STEPS[nextMine].kind + (STEPS[nextMine].aSide === side ? ' 답변' : '') : '') + '</div>' +
      (q2 ? '<div class="notch box" style="padding:15px"><div class="small muted">' + SIDE_NAME[q2.side] + ' 측 ' + esc(q2.name) + '의 ' + q2.stage + '</div><div class="t22" style="line-height:33px">' + esc(q2.text) + '</div></div>' : '') +
      '<div class="g11b t22">논제</div><div class="notch box g11b" style="padding:12px;font-size:16px">' + esc(C.topic) + '</div><div class="g11b t22">근거 자료</div><div style="display:flex;flex-direction:column;gap:6px;overflow:auto">' + evidenceHtml() + '</div></section>';
  }
  return headerHtml(side, sub, chip) + notes + right;
}
function stuVerdict() {
  var V = live().verdict || {};
  var win = V.winner === 'pro' ? '찬성 측 승' : V.winner === 'con' ? '반대 측 승' : '무승부';
  return '<div class="g11b" style="font-size:28px;color:#8A6418">판결 선고</div><div class="g11b" style="font-size:56px;color:' + (V.winner === 'pro' ? '#4A6078' : V.winner === 'con' ? '#8A4B4B' : '#8A6418') + '">' + win + '</div>' +
    '<div style="font-size:16px;line-height:1.8">' + (isLD() ? '' : '필수 쟁점: ') + (V.issues || []).map(function (x) { return esc(x.name) + ' ' + (x.pct === null ? '판정 없음' : stLabel(x.status)); }).join(' · ') + '<br>토론 점수: 찬성 ' + (V.scores ? V.scores.pro : 0) + ' · 반대 ' + (V.scores ? V.scores.con : 0) + (bestTeam(V.scores) ? '<br>반대 신문 우수 팀: <b class="g11b" style="font-weight:400;color:#8A6418">' + bestTeam(V.scores) + '</b>' : '') + '<br>쟁점 판정 종합: 찬성 ' + (V.opinion == null ? 50 : V.opinion) + '%</div>' +
    '<div class="small muted" style="font-size:16px">수고했어요! 상대 측에서 가장 설득력 있었던 논거를 떠올려 보세요.</div>';
}
/* 속기사가 고친 입론 정리와 기타 내용을 저장해요. 바뀐 것이 없으면 false */
function argFixSave(side, slot, E) {
  var N = argOf(side, slot); if (!N) return false;
  var v = function (id, old) { return E[id] != null ? E[id].trim().slice(0, 150) : old; };
  var fix = { rows: null, d: N.d ? v('ae_d', N.d) || null : null, c: v('ae_c', N.c), rs: N.rs.map(function (r, k) { return v('ae_r_' + k, r); }).filter(Boolean),
    gs: N.gs.map(function (g, k) { var o = { t: g.t, x: v('ae_g_' + k, g.x) }; if (g.s) o.s = g.s; return o; }).filter(function (g) { return g.x; }), e: v('ae_e', N.e) };
  var sig = function (o) { return JSON.stringify([o.d || null, o.c, o.rs, o.gs.map(function (g) { return g.x; })]); };
  var changed = sig(fix) !== sig(N);
  if (!changed && fix.e === N.e) return false;
  if (changed) fix.ed = S.stu.name;   // 기타만 적었으면 '고침' 표시는 붙이지 않아요
  fix.at = now();
  var p = {}; p['evid.arg_' + argKey(side, slot)] = Object.assign({}, argRaw(side, slot) || {}, fix);
  store.patch(S.code, p); return true;
}
function stenoState() {
  var U = S.stu, L = live(), s = STEPS[curStepIdx()], cross = s.kind === '반대 신문';
  if (U.skStep !== L.step) {
    U.skStep = L.step; U.sk = 'q'; U.ss = null; U.qsNext = null; U.lastSt = null;   // 새 반대 신문 단계는 질문부터 받아 적어요
    if (U.aedit && U.aeFor) { var pf = U.aeFor, pe = U.aedit; setTimeout(function () { argFixSave(pf[0], pf[1], pe); }, 0); }   // 올리지 않고 단계가 넘어가면 그 입론에 저장해요
    U.aedit = null; U.aeFor = null;
  }
  var qs = L.qstage && L.qstage.step === L.step ? L.qstage : null;
  if (qs && qs.at !== U.qsAt) {
    U.qsAt = qs.at;
    /* 질문을 적는 중에 질문자가 다음 종류로 넘어가면, 적던 질문은 원래 종류로 두고 다음 질문부터 바꿔요. */
    if (cross && (U.sk || 'q') === 'q' && (U.st || '').trim() && U.lastSt && U.lastSt.length) { U.ss = U.lastSt; U.qsNext = U.lastSt.length === 1 && U.lastSt[0] === qs.stage ? null : qs.stage; }
    else { U.ss = null; U.qsNext = null; }
  }
  var done = ladderStages();
  var rec = done.indexOf('검증 질문') >= 0 ? '인정 요구' : done.indexOf('확인 질문') >= 0 ? '검증 질문' : '확인 질문';
  var stages = U.ss && U.ss.length ? U.ss : [(qs && qs.stage) || rec];
  U.lastSt = stages;
  return { cross: cross, kind: cross ? (U.sk || 'q') : 'say', stages: stages, announced: qs, next: U.qsNext };
}
function stenoHtml(mode) {
  var U = S.stu, L = live(), C = cfg(), s = STEPS[curStepIdx()];
  var head = headerHtml('steno', '', '');
  var P = 'class="abs notch pf" style="left:12px;top:123px;width:1256px;height:665px;padding:24px 30px;display:flex;gap:24px"';
  if (mode === 'lobby') return head + '<section ' + P + '><div style="flex:1;display:flex;flex-direction:column;gap:15px"><div class="g11b" style="font-size:42px;color:#8A6418">속기사석 · 개정을 기다리는 중</div>' +
    '<div class="t22" style="line-height:1.8">속기사는 법정에서 오가는 말을 받아 적어요.<br>' + (isClassic() ? '입론 · 반론: 발언의 요지를 한두 문장으로 적어요.' : '① 반대 신문: 질문자의 질문과 답변자의 답을 적어요.<br>② 입론 · 반박: 발언의 요지를 한두 문장으로 적어요.') + '<br>입론 칸을 직접 고른 학생이 주장 · 이유 · 근거를 정리해 두면, 그 입론은 다르게 말한 부분만 고치고, 그 밖의 말은 기타에 적어요.<br>적은 내용은 법정 화면 대사창에 뜨고, 판결문의 변론 경과에 남아요.</div>' +
    '<div class="notch box g11b t22" style="padding:15px">논제: ' + esc(C.topic) + '</div><button class="pb notch b-paper" data-act="change" style="align-self:flex-start;margin-top:auto">팀 바꾸기</button></div></section>';
  if (mode === 'verdict') return head + '<section ' + P + '><div style="flex:1;display:flex;flex-direction:column;gap:15px">' + stuVerdict() + '</div></section>';
  var st = stenoState(), owner = stepOwner(s), ans = stepAnswerer(s), an = argNow();
  var who = st.kind === 'a' ? ans : owner, whoSide = st.kind === 'a' ? s.aSide : s.side;
  var recs = stepRecords(L.step);
  var tag = function (x) { return x.type === 'q' ? qLabel(x) + (x.crit ? '·' + x.crit : '') : x.type === 'ans' ? '답변' : '발언 요지'; };
  var ph = st.kind === 'q' ? '질문자가 한 질문을 그대로 적어요.' : st.kind === 'a' ? '답변자의 답을 짧게 적어요.' : '발언의 핵심을 한두 문장으로 적어요.';
  return head + '<section ' + P + '>' +
    '<div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:14px">' +
      '<div class="notch box" style="padding:12px 16px"><span class="g11b" style="font-size:22px">' + NUMS[curStepIdx()] + ' ' + s.kind + '</span> <span style="font-size:16px">· ' + esc(stepWho(s)) + '</span></div>' +
      (st.cross ? '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">' +
        '<button class="tog notch' + (st.kind === 'q' ? ' on' : '') + '" data-act="sk" data-v="q" style="height:54px;font-size:20px">질문 · ' + esc(nmOf(owner)) + '</button>' +
        '<button class="tog notch' + (st.kind === 'a' ? ' on' : '') + '" data-act="sk" data-v="a" style="height:54px;font-size:20px">답변 · ' + esc(nmOf(ans)) + '</button></div>' : '') +
      (st.kind === 'q' ? '<div style="display:flex;flex-direction:column;gap:8px"><span class="muted" style="font-size:14px">' + (st.next ? '질문자가 <b class="g11b">' + esc(josa(st.next, '으로', '로')) + '</b> 넘어갔어요. 적던 질문은 그대로 두고, 다음 질문부터 바뀌어요.' : st.announced ? '질문자가 고른 종류는 <b class="g11b">' + st.announced.stage + '</b>예요. 다르면 바꿔 주세요. 이어서 물었으면 여러 개를 눌러요.' : '질문의 종류를 골라요. 이어서 물었으면 여러 개를 눌러요.') + '</span>' +
        '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:10px">' + QSTAGES.map(function (q) { var on = st.stages.indexOf(q) >= 0; return '<button class="tog notch' + (on ? ' on' : '') + '" data-act="ss" data-v="' + q + '" aria-pressed="' + on + '" style="height:48px;font-size:19px">' + q + '</button>'; }).join('') + '</div></div>' : '') +
      '<div class="g11b" style="font-size:18px;color:' + (whoSide === 'pro' ? '#4A6078' : '#8A4B4B') + '">' + SIDE_NAME[whoSide] + ' 측 ' + esc(nmOf(who)) + ' · ' + (st.kind === 'q' ? '질문' : st.kind === 'a' ? '답변' : '발언 요지') + '</div>' +
      (an ? '<div class="muted" style="font-size:15px;line-height:1.5">' + esc(nmOf(owner)) + ' 토론자가 정리해 둔 입론이 법정 화면에 떠 있어요. 적지 않아도 돼요. 다르게 말하면 고치고, 그 밖의 말은 기타에 적어 올려 주세요.</div>' +
        '<div style="flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:8px">' + (function () {
          var N = an.A, f = function (id, label, val) { var v = (U.aedit || {})[id]; return '<div style="display:flex;gap:8px;align-items:flex-start;flex-shrink:0"><span class="g11b" style="width:74px;flex-shrink:0;font-size:15px;padding-top:8px;line-height:1.3">' + label + '</span><textarea id="' + id + '" class="field" maxlength="150" style="flex:1;min-width:0;height:48px;font-size:16px;line-height:22px;padding:6px 9px;resize:none">' + esc(v != null ? v : (val || '')) + '</textarea></div>'; };
          return (N.d ? f('ae_d', defName(an.side), N.d) : '') + f('ae_c', '주장', N.c) +
            N.rs.map(function (r, k) { return f('ae_r_' + k, '이유' + (N.rs.length > 1 ? ' ' + NUMS[k] : ''), r); }).join('') +
            N.gs.map(function (g, k) { return f('ae_g_' + k, '근거' + (N.gs.length > 1 ? ' ' + NUMS[k] : '') + (g.t ? '<br><span class="small muted" style="font-size:12px">' + esc(g.t) + '</span>' : ''), g.x); }).join('');
        })() +
        '<div style="display:flex;gap:8px;align-items:flex-start;flex-shrink:0"><span class="g11b" style="width:74px;flex-shrink:0;font-size:15px;padding-top:8px;line-height:1.3">기타</span><textarea id="ae_e" class="field" maxlength="150" style="flex:1;min-width:0;height:78px;font-size:16px;line-height:22px;padding:6px 9px;resize:none" placeholder="주장 · 이유 · 근거 외에 한 말을 적어요.">' + esc((U.aedit || {}).ae_e != null ? U.aedit.ae_e : (an.A.e || '')) + '</textarea></div>' +
        '</div>' +
        '<button class="pb notch b-brass" data-act="argFix" style="height:60px;font-size:22px">법정 화면에 올리기 ▶</button>'
      : '<textarea id="stText" class="field notch" style="flex:1;min-height:120px" placeholder="' + ph + '">' + esc(U.st || '') + '</textarea>' +
      '<div style="display:flex;align-items:center;gap:12px"><button class="pb notch b-brass" data-act="stPost" style="height:60px;font-size:22px;flex:1">법정 화면에 올리기 ▶</button><span class="small muted" style="width:190px;line-height:1.5;white-space:nowrap">Enter로 바로 올려요.<br>줄을 바꾸려면 Shift + Enter.</span></div>') +
    '</div>' +
    '<div style="width:460px;flex-shrink:0;display:flex;flex-direction:column;gap:10px">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline"><span class="g11b" style="font-size:22px">이 단계 기록</span><span class="muted" style="font-size:13px">판결문에 남아요.</span></div>' +
      '<div style="flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:8px">' + (recs.length ? recs.map(function (x) {
        return '<div class="notch box" style="padding:9px 12px;display:flex;flex-direction:column;gap:4px;flex-shrink:0"><div style="display:flex;align-items:center;gap:6px"><span class="g11b" style="font-size:13px;padding:2px 6px;box-shadow:inset 0 0 0 2px #3A2418;background:' + (x.type === 'ans' ? '#E3E9EE' : x.type === 'q' ? '#F0D58A' : '#E6EEDF') + '">' + tag(x) + '</span><span class="small muted" style="font-size:12px">' + esc(x.name || '') + '</span><button class="tog notch" data-act="stDel" data-id="' + x.id + '" aria-label="지우기" style="margin-left:auto;height:24px;padding:0 7px;font-size:12px">×</button></div><div style="font-size:16px;line-height:24px">' + esc(x.text) + '</div></div>';
      }).join('') : '<div class="muted" style="font-size:15px">아직 기록이 없어요.</div>') + '</div>' +
    '</div></section>';
}
/* 배심원 심리 기록: 질문 · 답변 · 발언 요지와 입론 정리를 대화처럼 쌓아 보여 줘요. */
function juryRecHtml(x) {
  var lab = x.type === 'q' ? '질문 · ' + qLabel(x) : x.type === 'ans' ? '답변' : '발언 요지', pro = x.side === 'pro';
  return '<div class="notch" style="flex-shrink:0;background:' + (pro ? '#E3E9EE' : '#F1E2DF') + ';box-shadow:inset 0 0 0 3px #3A2418;padding:8px 12px;display:flex;flex-direction:column;gap:2px">' +
    '<span class="g11b" style="font-size:14px;color:' + (pro ? '#34495C' : '#6A3434') + '">' + SIDE_NAME[x.side] + ' 측 ' + esc(x.name || '') + ' · ' + esc(lab) + '</span><span style="font-size:17px;line-height:26px">' + esc(x.text) + '</span></div>';
}
function juryStepBlock(n, withHead) {
  var st = STEPS[n - 1]; if (!st) return '';
  var A = st.kind === '입론' ? argOf(st.side, st.slot) : null, recs = stepRecords(n), out = '';
  if (withHead) out += '<div class="g11b" style="flex-shrink:0;font-size:15px;color:#8A6418;padding-top:4px;border-top:2px dashed #C9B48A">' + NUMS[n - 1] + ' ' + st.kind + ' · ' + esc(stepWho(st)) + '</div>';
  if (A) out += '<div class="notch" style="flex-shrink:0;background:#FFFFFF;box-shadow:inset 0 0 0 3px #3A2418;padding:9px 12px"><span class="g11b" style="font-size:14px;color:#8A6418">입론 정리 · ' + esc(A.name || '') + '</span>' + argHtml(A, 15) + '</div>';
  out += recs.map(juryRecHtml).join('');
  if (withHead && !A && !recs.length) out += '<div class="muted" style="flex-shrink:0;font-size:14px">기록 없음</div>';
  return out;
}
function juryLogCount() { var L = live(), n = L.phase === 'debate' ? L.step : 0, c = 0; for (var k = 1; k <= n; k++) c += stepRecords(k).length; return c; }
function juryLogHtml() {
  var U = S.stu, L = live(), jt = U.jt || 'now', cur = L.phase === 'debate' ? L.step : 0, st = STEPS[curStepIdx()];
  var tab = function (v, t) { return '<button class="tog notch' + (jt === v ? ' on' : '') + '" data-act="jt" data-v="' + v + '" aria-pressed="' + (jt === v) + '" style="height:34px;padding:0 12px;font-size:15px">' + t + '</button>'; };
  var body = '';
  if (jt === 'all') { for (var n = 1; n <= cur; n++) body += juryStepBlock(n, true); }
  else if (cur) body = juryStepBlock(cur, false);
  if (!body) body = '<div class="muted" style="font-size:17px;line-height:1.6">' + (jt === 'all' ? '토론이 시작되면 단계별 기록이 여기에 쌓여요.' : st && st.kind === '반대 신문' ? '질문과 답변이 올라오면 여기에 차례로 쌓여요.' : '발언 요지가 올라오면 여기에 떠요.') + '</div>';
  return '<div style="display:flex;justify-content:space-between;align-items:center;flex-shrink:0"><span class="g11b" style="font-size:28px">심리 기록</span><span style="display:flex;gap:6px">' + tab('now', '지금 단계') + tab('all', '전체 기록') + '</span></div>' +
    '<div id="juryLog" data-k="' + jt + '|' + cur + '" data-n="' + juryLogCount() + '" style="flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:8px;padding-right:4px">' + body + '</div>';
}
function juryHtml(mode) {
  var U = S.stu, L = live(), C = cfg(), m = me(), q = curQuestion(), v = (S.data.votes || {})[S.pid] || {};
  var jr = jurors(), num = jr.findIndex(function (j) { return j.id === S.pid; }) + 1;
  var bdn = (C.board || BOARDS['정책']), shN = Object.keys(v.shields || {}).filter(function (k) { return v.shields[k] === 'up' || v.shields[k] === 'down'; }).length;
  var sub = '<span class="small muted">' + (isLD() ? '가치 판정' : '쟁점 판정') + '</span><span class="g14" style="font-size:42px;line-height:1">' + shN + ' / ' + bdn.length + '</span>';
  var head = headerHtml('jury', sub, '<span class="notch g11b" style="background:#E6D3A8;padding:6px 12px;box-shadow:inset 0 0 0 3px #3A2418;font-size:28px">#' + (num || '-') + '</span>');
  if (mode === 'lobby') return head + '<section class="abs notch pf" style="left:12px;top:123px;width:1256px;height:665px;padding:30px;display:flex;flex-direction:column;gap:15px"><div class="g11b" style="font-size:42px;color:#8A6418">배심원석 · 개정을 기다리는 중</div><div class="t22" style="line-height:1.8">' + (isClassic() ? '배심원은 토론을 듣고<br>필수 쟁점(' + (C.board || []).join('·') + ')이 입증되었는지 판정해요. 판정은 언제든 바꿀 수 있어요.<br>입론이 시작되면 공개된 근거 자료도 함께 볼 수 있어요.' : '배심원은 토론을 듣고<br>① 반대 신문에서 규칙을 어기면 [이의 있음!]<br>② 토론을 들으며 필수 쟁점(' + (C.board || []).join('·') + ')이 입증되었는지 판정해요. 판정은 언제든 바꿀 수 있어요.') + '</div><div class="notch box g11b t22" style="padding:15px">논제: ' + esc(C.topic) + '</div><button class="pb notch b-paper" data-act="change" style="align-self:flex-start;margin-top:auto">팀 바꾸기</button></section>';
  if (mode === 'verdict') return head + '<section class="abs notch pf" style="left:12px;top:123px;width:1256px;height:665px;padding:30px;display:flex;flex-direction:column;gap:15px">' + stuVerdict() + '</section>';
  var fired = U.fired && now() - U.fired < 1800;
  var cx = L.phase === 'debate' && STEPS[curStepIdx()].kind === '반대 신문', lock = 'opacity:.45;cursor:not-allowed;';
  if (isClassic()) {
    var cs = STEPS[curStepIdx()], spk = stepOwner(cs), says = stepRecords(L.step).filter(function (x) { return x.type === 'say'; }), last = says[says.length - 1];
    var top = '<section class="abs notch pf" style="left:12px;top:123px;width:500px;height:665px;padding:21px 24px;display:flex;flex-direction:column;gap:12px">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline"><span class="g11b" style="font-size:28px;color:#8A6418">공개된 근거 자료</span><span class="small muted">입론이 시작되면 공개돼요.</span></div>' +
      '<div style="flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:6px">' + (evidSeen(null).length ? evidSeen(null).map(function (e) { return evidItem(e, null, true); }).join('') : '<div class="muted" style="font-size:15px">입론이 시작되면 그 입론의 근거 자료가 여기에 떠요.</div>') + '</div>' +
      '<span class="small muted">반론은 사람이 아니라 상대의 논증을 향해요.</span></section>' +
      '<section class="abs notch pp" style="left:527px;top:123px;width:741px;height:270px;padding:21px 24px;display:flex;flex-direction:column;gap:10px">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline"><span class="g11b" style="font-size:28px">지금 발언</span><span class="small muted">' + NUMS[curStepIdx()] + ' ' + SIDE_NAME[cs.side] + ' 측 ' + cs.kind + '</span></div>' +
      '<div style="display:flex;gap:12px;align-items:flex-start"><img class="px" src="' + porOf(cs.side, spk && spk.id) + '" alt="" style="width:60px;height:60px;border:3px solid #3A2418;flex-shrink:0"><div class="notch" style="flex:1;background:#FFFFFF;box-shadow:inset 0 0 0 3px #3A2418;padding:9px 12px;font-size:16px;line-height:24px;height:78px;overflow:' + (argNow() ? 'auto' : 'hidden') + '">' + (argNow() ? argHtml(argNow().A, 14) : last ? '"' + esc(last.text) + '"' : '<span class="muted">' + esc(nmOf(spk)) + ' 토론자의 발언을 잘 들어 봐요. 속기사가 적은 요지가 여기에 떠요.</span>') + '</div></div>' +
      '<div style="display:grid;grid-template-columns:repeat(3,1fr);gap:9px">' + CRIT_C.map(function (c) { return '<div class="notch box" style="padding:6px 10px;display:flex;flex-direction:column;gap:2px"><span class="g11b" style="font-size:16px">' + c[0] + '</span><span class="muted" style="font-size:13px;line-height:1.35">' + c[1] + '</span></div>'; }).join('') + '</div></section>';
  }
  return head + (isClassic() ? top : (
    '<section class="abs notch pf" style="left:12px;top:123px;width:500px;height:665px;padding:21px 24px;display:flex;flex-direction:column;gap:15px">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline"><span class="g11b" style="font-size:28px;color:#8A6418">규칙 위반 사유</span><span class="small muted">' + (cx ? '지금 쓸 수 있어요.' : '반대 신문 때만 쓸 수 있어요.') + '</span></div>' +
      '<div style="display:grid;grid-template-columns:1fr 1fr;gap:12px">' + REASONS.map(function (r) { return '<button class="tog notch' + (U.reason === r[0] ? ' on' : '') + '" data-act="reason" data-v="' + r[0] + '"' + (cx ? '' : ' disabled') + ' style="' + (cx ? '' : lock) + 'height:78px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:9px"><span class="g11b t22">' + r[0] + '</span><span class="small">' + r[1] + '</span></button>'; }).join('') + '</div>' +
      (cx ? '<button class="notch" data-act="object"' + '' + ' style="' + '' + 'flex:1;border:0;background:#8A4B4B;box-shadow:inset 0 0 0 4px #3A2418,inset -6px -12px 0 4px #6A3434,inset 6px 6px 0 4px #A86A6A;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:15px;color:#FFF4EA"><span class="g11b out" style="font-size:66px;line-height:1;color:#FFFFFF">이의 있음!</span><span class="g11b t22">사유: ' + esc(U.reason || '먼저 골라 주세요.') + '</span></button>' : '<div style="flex:1;min-height:0;display:flex;flex-direction:column;gap:8px"><div style="display:flex;justify-content:space-between;align-items:baseline"><span class="g11b t22">공개된 근거 자료</span><span class="small muted">이의 있음!은 반대 신문 때 열려요.</span></div><div style="flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:6px">' + (evidSeen(null).length ? evidSeen(null).map(function (e) { return evidItem(e, null, true); }).join('') : '<div class="muted" style="font-size:15px">입론이 시작되면 그 입론의 근거 자료가 여기에 떠요.</div>') + '</div></div>') +
      '<span class="small muted">반박과 이의는 사람이 아니라 논증과 절차를 향해요. 사유 없는 이의는 무효!</span>' +
    '</section>' +
    '<section class="abs notch pp" style="left:527px;top:123px;width:741px;height:344px;padding:18px 24px 16px;display:flex;flex-direction:column;gap:10px">' + juryLogHtml() +
    '</section>')) +
    '<section class="abs notch pp" style="left:527px;top:482px;width:741px;height:306px;padding:21px 24px;display:flex;flex-direction:column;gap:12px">' +
      '<div style="display:flex;justify-content:space-between;align-items:baseline"><span class="g11b" style="font-size:28px">' + (isLD() ? '가치 판정' : '필수 쟁점 판정') + '</span><span class="small muted">언제든 바꿀 수 있어요.</span></div><span class="small muted" style="margin-top:-6px">' + (isLD() ? '두 토론자의 입론 · 반대 신문 · 반박을 모두 듣고, 어느 쪽 가치가 더 나은지 골라요.' : '쟁점마다 찬성 팀 전체를 봐요. 누가 입론했든 팀 전체로 판단해요.') + '</span>' +
      (C.board || BOARDS['정책']).map(function (b, i) { var sv = (v.shields || {})[i];
        var btn = function (val, main, sub, onBg, onC) { return '<button class="pb notch" data-act="shield" data-i="' + i + '" data-v="' + val + '" aria-pressed="' + (sv === val) + '" style="width:150px;height:56px;flex-shrink:0;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;line-height:1.1;' + (sv === val ? 'background:' + onBg + ';color:' + onC : 'background:#FBF6EA;color:#8A6A48') + '"><span style="font-size:19px">' + main + '</span><span style="font-size:12px;font-family:inherit">' + sub + '</span></button>'; };
        return '<div style="display:flex;align-items:center;gap:10px"><div style="flex:1;min-width:0;display:flex;flex-direction:column;gap:2px"><span class="g11b" style="font-size:20px">' + esc(b) + '</span><span class="small muted" style="font-size:13px;line-height:1.4">' + esc(ISSUE_Q[b] || '찬성 측이 이 쟁점을 증명했나요?') + '</span></div>' +
          (isLD() ? btn('up', '찬성 우세', '찬성 측 가치', '#9DBE95', '#2E4A2A') + btn('down', '반대 우세', '반대 측 가치', '#B07070', '#FFF4EA') : btn('up', '입증됨', '찬성 우세', '#9DBE95', '#2E4A2A') + btn('down', '반박됨', '반대 우세', '#B07070', '#FFF4EA')) + '</div>'; }).join('') +
      (isLD() ? '<div class="notch box" style="padding:9px 12px;font-size:14px;line-height:1.7;color:#5A4A3A">· 용어, 특히 가치 용어를 분명하게 정의했나요?<br>· 옹호하는 가치가 상대 가치보다 우월하다는 것을 증명했나요?<br>· 반대 신문과 반박에서 상대 가치의 허점을 짚었나요?</div>' : '') +
    '</section>' +
    (fired ? '<div role="status" class="abs fx-pop" style="left:415px;top:280px;width:450px;height:210px;pointer-events:none"><img class="px" src="' + A.bubble + '" alt="" style="position:absolute;inset:0;width:450px;height:210px"><div style="position:absolute;left:0;top:40px;width:450px;display:flex;flex-direction:column;align-items:center;gap:9px"><span class="g11b" style="font-size:56px;line-height:1;color:#B8382E;text-shadow:3px 3px 0 #F1D7D2">접수 완료!</span><span class="g11b t22">법정 화면에 떴어요.</span></div></div>' : '');
}

/* ---------- 시작 ---------- */
window.COURT_READY = true;
(function () { var m = document.getElementById('bootMsg'); if (m) m.parentNode.removeChild(m); })();
(function () {
  if (DEMO === 'teacher') {
    var c = lsGet('court_teacher', null);
    if (c && lsGet('court_room_' + c, null)) { S.code = c; go('main'); return; }
    S.setup = { topic: '반려동물 보유세를 부과해야 한다.', type: '정책', sub: '도입형', time: '1차시' };
    go('setup'); return;
  }
  var code = param('code'), name = param('name'), team = param('team');
  if (DEMO && code && name && lsGet('court_room_' + code, null)) {
    S.code = code; go('student', { code: code, name: name });
    if (/^(pro|con|jury|steno)$/.test(team || '') && !me()) store.setPlayer(code, S.pid, { name: name, team: team, teamAt: now(), slots: {}, at: now() });
    return;
  }
  go('home');
})();
})();
