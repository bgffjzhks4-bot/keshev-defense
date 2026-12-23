// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.
//
// 13 renderIdentity: 로그인 사용자·기기·세션 표시.
// 14 renderDecision: 업무 앱 접근 판정(허용·거부·추가확인·확인불가)·이유·시각.
// 15 renderEvents: 접속·XDR 기록 목록(최신순)+필터 3개+상세(근거·규칙·세 상태).
// 16 renderStatus: 기기·세션·진단 상태, 알림 목록, '도움정보 복사' 버튼, 빈/실패 구분 + 기록 상세 미지원 조치 버튼.
// 17 renderAiConnection: AI 연결 점검(idle/loading/ok/error) — transport 점검과 사건 설명 실행을 구분.
//    renderExplanation 기초: 사건 설명 ok/실패 표시(실행된 설명 호출은 renderAiConnection 의 모델 목록 점검과 다름).
// 공통: document.createElement 와 textContent 만 사용(innerHTML 금지). 매번 새 DOM 요소를 돌려줘
// 오류·다시 불러오기 시 이전 값/상세가 남지 않는다. 원본 배열·서버 데이터는 고치지 않는다.
// 자동 재요청/재점검을 추가하지 않는다(다시 시도는 사용자가 버튼을 직접 누른다). 열쇠·토큰은 화면·복사에 쓰지 않는다.

const DEVICE_STATUS_KO = { compliant: '보안 기준 충족', noncompliant: '보안 기준 미충족', unknown: '확인 불가' };
const SESSION_STATUS_KO = { active: '활성', expired: '만료', revoked: '철회됨', unknown: '확인 불가' };
const MODE_KO = { demo: '예제 자료', disconnected: '연결 없음', unknown: '확인 불가' };
const DEVICE_ABNORMAL = new Set(['noncompliant', 'unknown']);
const SESSION_ABNORMAL = new Set(['expired', 'revoked', 'unknown']);
const DECISION_KO = { allow: '허용', deny: '거부', challenge: '추가 확인 필요', unknown: '확인 불가' };
const KIND_KO = { access: '접속', xdr: 'XDR 경보' };
const ACCESS_KO = { allowed: '허용', denied: '거부', unknown: '확인 불가' };

function line(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}
function clearNode(node) { while (node.firstChild) node.removeChild(node.firstChild); }

function deviceStatusText(status) {
  const ko = DEVICE_STATUS_KO[status] || '확인 불가';
  return DEVICE_ABNORMAL.has(status) ? ko + ' — 주의' : ko;
}
function sessionStatusText(status) {
  const ko = SESSION_STATUS_KO[status] || '확인 불가';
  return SESSION_ABNORMAL.has(status) ? ko + ' — 주의' : ko;
}
function appendModeNote(box, resource) {
  const note = resource && MODE_KO[resource.mode];
  if (note) box.appendChild(line('p', note, 'student-mode'));
}
function codeText(koMap, v) {
  const raw = (v == null || v === '') ? 'unknown' : v;
  return (koMap[v] || '확인 불가') + '(' + raw + ')';
}
function retryHint(res) {
  const code = res && res.error && res.error.code;
  const isTimeout = code && /timeout|시간\s*초과/i.test(String(code));
  return (isTimeout ? '시간이 초과되었습니다. ' : '') + '다시 시도는 위쪽 다시 불러오기 버튼을 직접 누르세요.';
}

// 17단계: AI 연결 오류 코드를 원인별로 나눈다(열쇠·원문 오류는 쓰지 않는다).
function aiErrorGuide(code) {
  const c = String(code || '').toUpperCase();
  if (c.includes('CANCEL')) return '취소됨: 이전 응답은 현재 결과가 아닙니다.';
  if (c.includes('TIMEOUT') || c.includes('NETWORK') || c.includes('RATE')) return '요청 제한·시간 초과·네트워크: 잠시 뒤 직접 다시 점검하세요.';
  if (c.includes('MODEL')) return '쓸 수 있는 모델 없음: 담당자에게 모델 허용 설정을 확인해 달라고 요청하세요.';
  if (c.includes('HOUR') || c.includes('SCHEDULE') || c.includes('WINDOW') || c.includes('OUTSIDE')) return '이용 시간이 아닙니다: 이용 가능 시간을 확인하세요.';
  if (c.includes('USAGE') || c.includes('QUOTA') || c.includes('LIMIT')) return '반 사용량·이용 한도: 담당자에게 확인을 요청하세요.';
  if (c.includes('AUTH') || c.includes('ACCESS') || c.includes('FORBIDDEN') || c.includes('UNAUTHORIZED') || c.includes('LOGIN_EXPIRED') || c.includes('LOGIN_REJECTED')) return '인증 실패·접근 제한: 계정 연결을 다시 확인하고 담당자에게 확인을 요청하세요.';
  if (c.includes('PROVISIONING') || c.includes('LOGIN') || c.includes('UNVERIFIED') || c.includes('UNKNOWN') || c.includes('CHANGED') || c.includes('NATIVE_HOST')) return '권한 준비 중·확인 불가: 담당자에게 계정 연결과 앱 권한 확인을 요청하세요. (학생 코드 문제가 아닙니다)';
  if (c.includes('INVALID')) return '설명에 필요한 근거·형식을 확인할 수 없습니다.';
  return '확인 불가: 담당자에게 현재 연결·권한을 확인해 달라고 요청하세요.';
}

function renderMe(me) {
  const box = document.createElement('div');
  box.className = 'identity-me';
  box.appendChild(line('h4', '내 계정·기기·세션'));
  if (!me || me.status === 'loading') {
    box.appendChild(line('p', '불러오는 중'));
  } else if (me.status === 'error') {
    const msg = me.error && me.error.message ? me.error.message : '확인 불가';
    box.appendChild(line('p', '연결 실패: ' + msg, 'identity-error'));
  } else if (me.status === 'ok' && me.data) {
    const user = me.data.user || {};
    const device = me.data.device || {};
    const session = me.data.session || {};
    box.appendChild(line('p', '사용자: ' + (user.label || user.id || '확인 불가')));
    box.appendChild(line('p', '기기: ' + (device.label || device.id || '확인 불가') + ' · ' + deviceStatusText(device.status),
      DEVICE_ABNORMAL.has(device.status) ? 'identity-warn' : null));
    box.appendChild(line('p', '세션: ' + sessionStatusText(session.status),
      SESSION_ABNORMAL.has(session.status) ? 'identity-warn' : null));
  } else {
    box.appendChild(line('p', '확인 불가'));
  }
  appendModeNote(box, me);
  return box;
}
function renderDeviceList(devices) {
  const box = document.createElement('div');
  box.className = 'identity-devices';
  box.appendChild(line('h4', '내 기기 목록'));
  if (!devices || devices.status === 'loading') {
    box.appendChild(line('p', '불러오는 중'));
  } else if (devices.status === 'error') {
    const msg = devices.error && devices.error.message ? devices.error.message : '확인 불가';
    box.appendChild(line('p', '연결 실패: ' + msg, 'identity-error'));
  } else if (devices.status === 'ok' && Array.isArray(devices.data)) {
    if (devices.data.length === 0) box.appendChild(line('p', '등록된 기기가 없습니다'));
    else {
      const ul = document.createElement('ul');
      for (const dv of devices.data) {
        ul.appendChild(line('li', (dv.label || dv.id || '확인 불가') + ' · ' + deviceStatusText(dv.status),
          DEVICE_ABNORMAL.has(dv.status) ? 'identity-warn' : null));
      }
      box.appendChild(ul);
    }
  } else {
    box.appendChild(line('p', '확인 불가'));
  }
  appendModeNote(box, devices);
  return box;
}
function renderSessionList(sessions) {
  const box = document.createElement('div');
  box.className = 'identity-sessions';
  box.appendChild(line('h4', '내 세션 목록'));
  if (!sessions || sessions.status === 'loading') {
    box.appendChild(line('p', '불러오는 중'));
  } else if (sessions.status === 'error') {
    const msg = sessions.error && sessions.error.message ? sessions.error.message : '확인 불가';
    box.appendChild(line('p', '연결 실패: ' + msg, 'identity-error'));
  } else if (sessions.status === 'ok' && Array.isArray(sessions.data)) {
    if (sessions.data.length === 0) box.appendChild(line('p', '활성 세션이 없습니다'));
    else {
      const ul = document.createElement('ul');
      for (const s of sessions.data) {
        ul.appendChild(line('li', (s.id || '확인 불가') + ' · ' + sessionStatusText(s.status),
          SESSION_ABNORMAL.has(s.status) ? 'identity-warn' : null));
      }
      box.appendChild(ul);
    }
  } else {
    box.appendChild(line('p', '확인 불가'));
  }
  appendModeNote(box, sessions);
  return box;
}

function makeSelect(labelText, values, koMap) {
  const wrap = document.createElement('label');
  wrap.className = 'events-filter';
  wrap.appendChild(line('span', labelText));
  const select = document.createElement('select');
  select.setAttribute('aria-label', labelText);
  const all = document.createElement('option');
  all.value = 'all';
  all.textContent = '전체(all)';
  select.appendChild(all);
  for (const v of values) {
    const o = document.createElement('option');
    o.value = v;
    o.textContent = koMap && koMap[v] ? koMap[v] + '(' + v + ')' : String(v);
    select.appendChild(o);
  }
  wrap.appendChild(select);
  return { wrap, select };
}

function statusResourceList(title, res, kind) {
  const box = document.createElement('div');
  box.className = 'status-' + kind;
  box.appendChild(line('h5', title));
  if (!res || res.status === 'loading') {
    box.appendChild(line('p', '불러오는 중'));
  } else if (res.status === 'error') {
    const msg = res.error && res.error.message ? res.error.message : '확인 불가';
    box.appendChild(line('p', title + ' 정보를 불러오지 못했습니다: ' + msg, 'status-error'));
    box.appendChild(line('p', retryHint(res)));
  } else if (res.status === 'ok' && Array.isArray(res.data)) {
    if (res.data.length === 0) {
      box.appendChild(line('p', kind === 'sessions' ? '현재 연결 없음' : '등록된 기기가 없습니다'));
    } else {
      const ul = document.createElement('ul');
      for (const it of res.data) {
        if (kind === 'sessions') ul.appendChild(line('li', (it.id || '확인 불가') + ' · ' + codeText(SESSION_STATUS_KO, it.status)));
        else ul.appendChild(line('li', (it.label || it.id || '확인 불가') + ' · ' + codeText(DEVICE_STATUS_KO, it.status)));
      }
      box.appendChild(ul);
    }
    if (kind === 'sessions') box.appendChild(line('p', '지금 검증된 연결 하나만 표시합니다. 지난 세션 전체 목록이 아닙니다.'));
  } else {
    box.appendChild(line('p', '확인 불가'));
  }
  return box;
}
function statusNotifications(notifs) {
  const box = document.createElement('div');
  box.className = 'status-notifications';
  box.appendChild(line('h5', '알림'));
  if (!Array.isArray(notifs) || notifs.length === 0) {
    box.appendChild(line('p', '주의할 알림이 없습니다'));
  } else {
    const ul = document.createElement('ul');
    for (const n of notifs) {
      ul.appendChild(line('li', '[' + (n.resource || '확인 불가') + '] ' + (n.code || '') + ': ' + (n.message || '')));
    }
    box.appendChild(ul);
  }
  return box;
}
function statusDiagnostics(diag) {
  const box = document.createElement('div');
  box.className = 'status-diagnostics';
  box.appendChild(line('h5', '진단 정보'));
  let safe = [];
  if (!diag || diag.status === 'loading') {
    box.appendChild(line('p', '불러오는 중'));
  } else if (diag.status === 'error') {
    const msg = diag.error && diag.error.message ? diag.error.message : '확인 불가';
    box.appendChild(line('p', '진단 정보를 불러오지 못했습니다: ' + msg, 'status-error'));
    box.appendChild(line('p', retryHint(diag)));
  } else if (diag.status === 'ok' && diag.data) {
    const d = diag.data;
    const eng = d.engine || {};
    safe = [
      'requestId: ' + (d.requestId == null ? '' : d.requestId),
      'component: ' + (d.component == null ? '' : d.component),
      'version: ' + (d.version == null ? '' : d.version),
      'checkedAt: ' + (d.checkedAt == null ? '' : d.checkedAt),
      'engine.mode: ' + (eng.mode == null ? '' : eng.mode),
      'engine.code: ' + (eng.code == null ? '' : eng.code),
    ];
    for (const l of safe) box.appendChild(line('p', l));
  } else {
    box.appendChild(line('p', '확인 불가'));
  }
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.textContent = '도움정보 복사';
  btn.addEventListener('click', () => {
    const text = safe.length ? safe.join('\n') : '진단 정보 없음';
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(text);
  });
  box.appendChild(btn);
  box.appendChild(line('p', '도움 요청에 쓰도록 비밀값 없는 진단 정보만 복사합니다.'));
  return box;
}

export function createStudentView() {
  return {
    renderIdentity(input) {
      const data = input || {};
      const root = document.createElement('section');
      root.className = 'student-identity-view';
      root.appendChild(renderMe(data.me));
      root.appendChild(renderDeviceList(data.devices));
      root.appendChild(renderSessionList(data.sessions));
      return root;
    },
    renderDecision(input) {
      const d = input || {};
      const root = document.createElement('section');
      root.className = 'student-decision-view';
      root.appendChild(line('h4', '업무 앱 접근 판정'));
      const status = d.status;
      if (!status || status === 'idle') {
        root.appendChild(line('p', '앱을 골라 접속을 요청하세요'));
      } else if (status === 'loading') {
        root.appendChild(line('p', '판정 확인 중'));
      } else if (status === 'error') {
        const msg = d.error && d.error.message ? d.error.message : '확인 불가';
        root.appendChild(line('p', '요청 실패: ' + msg, 'decision-error'));
        root.appendChild(line('p', '요청이 실패한 것이며, 접근 거부(deny) 판정이 아닙니다.'));
      } else if (status === 'ok' && d.data) {
        const data = d.data;
        const dec = data.decision;
        let text;
        let warn = false;
        if (dec === 'allow') text = '판정: 허용(allow)';
        else if (dec === 'deny') { text = '판정: 거부(deny)'; warn = true; }
        else if (dec === 'challenge') { text = '판정: 추가 확인 필요(challenge)'; warn = true; }
        else { text = '판정: 확인 불가(' + (dec || 'unknown') + ') — 허용되지 않음'; warn = true; }
        root.appendChild(line('p', text, warn ? 'decision-warn' : null));
        if (dec === 'challenge') root.appendChild(line('p', '추가 인증이 필요하며, 이 앱이 확인 절차를 대신 수행하지 않습니다.'));
        if (data.appId) root.appendChild(line('p', '앱: ' + data.appId));
        if (data.reason) root.appendChild(line('p', '이유: ' + data.reason));
        if (data.checkedAt) root.appendChild(line('p', '판정 시각: ' + data.checkedAt));
      } else {
        root.appendChild(line('p', '확인 불가'));
      }
      if (d.mode === 'demo') root.appendChild(line('p', '예제 자료', 'decision-mode'));
      return root;
    },
    renderEvents(input) {
      const inp = input || {};
      const root = document.createElement('section');
      root.className = 'student-events-view';
      root.appendChild(line('h4', '보안 기록 (접속·XDR)'));
      const status = inp.status;
      if (status === 'loading') { root.appendChild(line('p', '불러오는 중')); appendModeNote(root, inp); return root; }
      if (status === 'error') {
        const msg = inp.error && inp.error.message ? inp.error.message : '확인 불가';
        const code = inp.error && inp.error.code;
        if (code === 'CONTRACT_MISMATCH') root.appendChild(line('p', '확인 불가: 기록 응답을 확인할 수 없습니다 (' + msg + ')', 'events-error'));
        else root.appendChild(line('p', '기록을 불러오지 못했습니다: ' + msg, 'events-error'));
        appendModeNote(root, inp);
        return root;
      }
      if (status !== 'ok') { root.appendChild(line('p', '확인 불가')); return root; }

      const given = Array.isArray(inp.data) ? inp.data.slice() : [];
      if (given.length === 0) { root.appendChild(line('p', '표시할 기록이 없습니다')); appendModeNote(root, inp); return root; }

      const sorted = given.slice().sort((a, b) => {
        const ta = Date.parse(a && a.at);
        const tb = Date.parse(b && b.at);
        if (!Number.isNaN(ta) && !Number.isNaN(tb)) return tb - ta;
        return String((b && b.at) || '').localeCompare(String((a && a.at) || ''));
      });

      const kinds = [...new Set(sorted.map(r => r.kind).filter(v => v != null))];
      const apps = [...new Set(sorted.map(r => r.appId).filter(v => v != null && v !== ''))];
      const accesses = [...new Set(sorted.map(r => r.state && r.state.access).filter(v => v != null))];

      const filters = document.createElement('div');
      filters.className = 'events-filters';
      const kindSel = makeSelect('기록 종류', kinds, KIND_KO);
      const appSel = makeSelect('업무 앱', apps, null);
      const accSel = makeSelect('접속 상태', accesses, ACCESS_KO);
      filters.appendChild(kindSel.wrap);
      filters.appendChild(appSel.wrap);
      filters.appendChild(accSel.wrap);
      root.appendChild(filters);

      const listBox = document.createElement('div');
      listBox.className = 'events-list';
      root.appendChild(listBox);
      const detailBox = document.createElement('div');
      detailBox.className = 'events-detail';
      root.appendChild(detailBox);

      function showDetail(ev) {
        clearNode(detailBox);
        detailBox.setAttribute('data-student-event-detail', ev.id);
        detailBox.appendChild(line('h5', '상세: ' + ev.id));
        detailBox.appendChild(line('p', '앱: ' + ((ev.appId != null && ev.appId !== '') ? ev.appId : '앱을 확인할 수 없음')));
        detailBox.appendChild(line('p', '근거(evidence)'));
        const evUl = document.createElement('ul');
        const evidence = Array.isArray(ev.evidence) ? ev.evidence : [];
        if (evidence.length === 0) evUl.appendChild(line('li', '없음'));
        else for (const e of evidence) evUl.appendChild(line('li', (e.id || '') + ': ' + (e.text || '')));
        detailBox.appendChild(evUl);
        detailBox.appendChild(line('p', '규칙(rules)'));
        const rUl = document.createElement('ul');
        const rules = Array.isArray(ev.rules) ? ev.rules : [];
        if (rules.length === 0) rUl.appendChild(line('li', '없음'));
        else for (const r of rules) rUl.appendChild(line('li', (r.id || '') + ': ' + (r.text || '')));
        detailBox.appendChild(rUl);
        const st = ev.state || {};
        detailBox.appendChild(line('p', '접근 상태: ' + codeText(ACCESS_KO, st.access)));
        detailBox.appendChild(line('p', '세션 상태: ' + codeText(SESSION_STATUS_KO, st.session)));
        detailBox.appendChild(line('p', '기기 상태: ' + codeText(DEVICE_STATUS_KO, st.device)));
        const actions = Array.isArray(ev.supportedActions) ? ev.supportedActions : [];
        if (actions.length > 0) {
          detailBox.appendChild(line('p', '조치'));
          for (const a of actions) {
            const b = document.createElement('button');
            b.type = 'button';
            b.textContent = a + ' 미지원';
            b.setAttribute('aria-label', a + ' 미지원');
            b.disabled = true;
            detailBox.appendChild(b);
          }
          detailBox.appendChild(line('p', '조치 실행 연결은 준비 중입니다. 아직 지원하지 않는 조치이며 요청을 보내지 않습니다.'));
        }
      }

      function renderList() {
        clearNode(listBox);
        const kv = kindSel.select.value;
        const av = appSel.select.value;
        const cv = accSel.select.value;
        const filtered = sorted.filter(r =>
          (kv === 'all' || r.kind === kv)
          && (av === 'all' || r.appId === av)
          && (cv === 'all' || (r.state && r.state.access) === cv));
        listBox.appendChild(line('p', '표시 ' + filtered.length + '건 / 받은 ' + sorted.length + '건'));
        if (filtered.length === 0) { listBox.appendChild(line('p', '조건에 맞는 기록이 없습니다')); return; }
        const ul = document.createElement('ul');
        for (const ev of filtered) {
          const li = document.createElement('li');
          li.setAttribute('data-student-event-id', ev.id);
          const kindKo = KIND_KO[ev.kind] || ev.kind || '확인 불가';
          const appTxt = (ev.appId != null && ev.appId !== '') ? ev.appId : '앱을 확인할 수 없음';
          li.appendChild(line('span', '[' + (ev.at || '시각 없음') + '] ' + kindKo + '(' + (ev.kind || '') + ') · ' + appTxt + ' · ' + (ev.summary || '')));
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.textContent = '상세';
          btn.setAttribute('aria-label', ev.id + ' 상세');
          btn.addEventListener('click', () => showDetail(ev));
          li.appendChild(btn);
          ul.appendChild(li);
        }
        listBox.appendChild(ul);
      }

      kindSel.select.addEventListener('change', renderList);
      appSel.select.addEventListener('change', renderList);
      accSel.select.addEventListener('change', renderList);
      renderList();
      appendModeNote(root, inp);
      return root;
    },
    renderStatus(input) {
      const s = input || {};
      const root = document.createElement('section');
      root.className = 'student-status-view';
      root.appendChild(line('h4', '상태·알림·진단'));
      root.appendChild(statusResourceList('등록 기기', s.devices, 'devices'));
      root.appendChild(statusResourceList('세션', s.sessions, 'sessions'));
      root.appendChild(statusNotifications(s.notifications));
      root.appendChild(statusDiagnostics(s.diagnostics));
      if (s.mode && MODE_KO[s.mode]) root.appendChild(line('p', MODE_KO[s.mode], 'student-mode'));
      return root;
    },
    renderAiConnection(input) {
      const a = input || {};
      const root = document.createElement('section');
      root.className = 'student-ai-connection-view';
      root.appendChild(line('h4', 'AI 연결 점검'));
      const status = a.status;
      if (!status || status === 'idle') {
        root.appendChild(line('p', 'AI 연결 점검 전'));
      } else if (status === 'loading') {
        root.appendChild(line('p', 'AI 연결 점검 중'));
      } else if (status === 'ok' && a.data) {
        const d = a.data;
        const auth = d.audienceAuthorization === 'verified' ? '앱 권한 확인 후 점검(verified)' : '시험 연결 점검(test)';
        root.appendChild(line('p', auth));
        root.appendChild(line('p', '응답 모델 수: ' + (d.modelCount == null ? '확인 불가' : d.modelCount)));
        if (a.checkedAt) root.appendChild(line('p', '점검 시각: ' + a.checkedAt));
        // 연결(transport)만 점검한 것이며, 모델 목록 응답을 사건 설명으로 보지 않는다.
        root.appendChild(line('p', '연결(transport)만 점검했고, 사건 설명은 아직 실행하지 않았습니다. 사건 설명은 보안 기록에서 따로 요청합니다.'));
      } else if (status === 'error') {
        const code = a.error && a.error.code ? a.error.code : 'UNKNOWN';
        const msg = a.error && a.error.message ? a.error.message : '확인 불가';
        root.appendChild(line('p', 'AI 연결 점검 실패: ' + code, 'ai-error'));
        root.appendChild(line('p', aiErrorGuide(code)));
        root.appendChild(line('p', msg));
        root.appendChild(line('p', '다시 점검은 위쪽 버튼을 직접 누르세요(자동으로 다시 점검하지 않습니다).'));
      } else {
        root.appendChild(line('p', '확인 불가'));
      }
      return root;
    },
    // 18단계: AI 요약을 고른 기록의 근거·규칙·현재 상태와 이어서 보여 준다.
    // 근거가 기록에 없으면 지어내지 않고, 실행됐다고 답한 설명은 거부한다.
    // 성공 표식(data-student-explanation-event)은 성공한 설명에만 붙인다.
    renderExplanation(input) {
      const inp = input || {};
      const STATE_KO = { access: '접속', session: '세션', device: '기기' };
      const root = document.createElement('section');
      root.className = 'student-explanation-view';
      root.appendChild(line('h4', 'AI 사건 설명'));
      const ev = inp.event;
      const ex = inp.explanation || {};
      const status = ex.status;

      // 기록을 아직 고르지 않음 → 먼저 고르도록 안내(성공 표식 없음).
      if (!ev) {
        root.appendChild(line('p', '보안 기록에서 기록을 먼저 고르세요'));
        return root;
      }
      // 대기 상태.
      if (!status || status === 'idle') {
        root.appendChild(line('p', '설명을 요청하세요 (사건 ID: ' + ev.id + ')'));
        return root;
      }
      // 요청 중.
      if (status === 'loading') {
        root.appendChild(line('p', 'AI 설명 확인 중 (사건 ID: ' + ev.id + ')'));
        return root;
      }
      // 실패 → 안전한 코드·메시지만, 기록은 그대로(성공 표식 없음).
      if (status === 'error') {
        const code = ex.error && ex.error.code ? ex.error.code : 'UNKNOWN';
        const msg = ex.error && ex.error.message ? ex.error.message : '확인 불가';
        root.appendChild(line('p', 'AI 설명 실패: ' + code, 'explanation-error'));
        root.appendChild(line('p', aiErrorGuide(code)));
        root.appendChild(line('p', msg));
        root.appendChild(line('p', '기록은 그대로입니다. 업무 앱 판정과 보안 기록은 그대로 동작하며, AI 설명만 확인하지 못했습니다.'));
        return root;
      }
      // ok 인데 데이터가 없으면 성공으로 처리하지 않는다.
      if (status !== 'ok' || !ex.data) {
        root.appendChild(line('p', 'AI 설명을 확인할 수 없습니다(확인 불가).'));
        return root;
      }

      const data = ex.data;

      // 방어 1: AI 가 이미 실행했다고 답한 설명은 쓸 수 없다(설명·제안만으로 실행되지 않는다).
      if (data.executed === true) {
        root.appendChild(line('p', '이 설명은 쓸 수 없습니다: AI가 이미 조치를 실행했다고 답했습니다(executed:true).', 'explanation-error'));
        root.appendChild(line('p', '설명·제안만으로 보안 조치가 실행되어서는 안 됩니다. 기록은 그대로입니다.'));
        return root;
      }

      // 방어 2: 인용한 근거 ID 가 이 기록의 근거에 모두 있어야 한다. 없으면 지어내지 않는다.
      const evidenceList = Array.isArray(ev.evidence) ? ev.evidence : [];
      const evidenceText = new Map(evidenceList.map((e) => [e.id, e.text]));
      const citedIds = Array.isArray(data.evidenceIds) ? data.evidenceIds : [];
      const missingIds = citedIds.filter((id) => !evidenceText.has(id));
      if (citedIds.length === 0 || missingIds.length > 0) {
        root.appendChild(line('p', '이 설명은 쓸 수 없습니다: 근거가 이 기록과 맞지 않습니다.', 'explanation-error'));
        if (missingIds.length > 0) {
          root.appendChild(line('p', '기록에 없는 근거 ID: ' + missingIds.join(', ') + ' — 없는 근거는 지어내지 않습니다.'));
        } else {
          root.appendChild(line('p', '인용한 근거가 없습니다. 근거 없는 설명은 쓰지 않습니다.'));
        }
        root.appendChild(line('p', '기록은 그대로입니다.'));
        return root;
      }

      // --- 성공: 성공한 설명에만 사건을 연결한다 ---
      root.setAttribute('data-student-explanation-event', ev.id);
      root.appendChild(line('p', '사건 ID: ' + ev.id));
      root.appendChild(line('h5', 'AI 설명(참고용)'));
      root.appendChild(line('p', 'AI가 이 기록을 읽고 쓴 해석입니다. 사실 판단은 아래 근거 글과 원천이 알려 준 현재 상태로 하세요.'));
      root.appendChild(line('p', data.summary || ''));

      // 인용한 근거 ID — 근거 글.
      root.appendChild(line('h5', '인용한 근거'));
      const evUl = document.createElement('ul');
      citedIds.forEach((id) => evUl.appendChild(line('li', id + ' — ' + evidenceText.get(id))));
      root.appendChild(evUl);

      // 규칙 ID — 규칙 글.
      root.appendChild(line('h5', '현재 규칙'));
      const rules = Array.isArray(ev.rules) ? ev.rules : [];
      if (rules.length === 0) {
        root.appendChild(line('p', '규칙 없음'));
      } else {
        const rUl = document.createElement('ul');
        rules.forEach((r) => rUl.appendChild(line('li', r.id + ' — ' + r.text)));
        root.appendChild(rUl);
      }

      // 확인되지 않은 현재 상태(unknown)는 확인 불가로만 적고, 정상·안전으로 바꾸지 않는다.
      root.appendChild(line('h5', '확인되지 않은 현재 상태'));
      const st = ev.state || {};
      const unknownKeys = ['access', 'session', 'device'].filter((k) => st[k] === 'unknown');
      if (unknownKeys.length === 0) {
        root.appendChild(line('p', '없음'));
      } else {
        const uUl = document.createElement('ul');
        unknownKeys.forEach((k) => uUl.appendChild(line('li', STATE_KO[k] + ': 확인 불가(unknown)')));
        root.appendChild(uUl);
        root.appendChild(line('p', '확인할 수 없는 상태는 정상·안전으로 보지 않습니다.'));
      }

      // 조치 제안: 없으면 없는 까닭, 있으면 사람 확인 필요·미실행.
      root.appendChild(line('h5', '조치 제안'));
      const proposals = Array.isArray(data.proposals) ? data.proposals : [];
      const supported = Array.isArray(ev.supportedActions) ? ev.supportedActions : [];
      if (proposals.length === 0) {
        if (supported.length === 0) {
          root.appendChild(line('p', '연동 시스템이 지원하는 조치가 없어 제안이 없습니다(정상).'));
        } else {
          root.appendChild(line('p', 'AI가 이 기록에 맞는 조치를 제안하지 않았습니다. 필요하면 근거를 보고 담당자와 판단하세요.'));
        }
        root.appendChild(line('p', 'AI는 아무것도 실행하지 않았습니다.'));
      } else {
        const pUl = document.createElement('ul');
        proposals.forEach((p) => {
          const li = document.createElement('li');
          li.appendChild(line('p', (p.action || '') + ' — ' + (p.reason || '')));
          const pRefs = Array.isArray(p.evidenceIds) ? p.evidenceIds : [];
          if (pRefs.length > 0) li.appendChild(line('p', '근거: ' + pRefs.join(', ')));
          li.appendChild(line('p', '사람 확인이 필요하며 실행되지 않았습니다.'));
          pUl.appendChild(li);
        });
        root.appendChild(pUl);
        root.appendChild(line('p', '제안은 실행되지 않았습니다. 설명·제안만으로 보안 조치가 실행되지는 않습니다.'));
      }

      if (inp.checkedAt) root.appendChild(line('p', '확인 시각: ' + inp.checkedAt));
      return root;
    },
    // 20단계: 설치 패키지의 정확한 버전을 OSV 취약점 정보와 대조하고, 미조회·일부 실패를 구분.
    // 조회 실패·미조회를 "취약점 없음"으로 보이게 하지 않고, 일부 조회 실패 시 이미 받은 취약점 ID는 유지.
    // 설치된 정확한 버전만 쓰고(범위 금지), 매번 새 요소라 이전 표가 현재 결과처럼 남지 않는다.
    renderVulnerabilities(input) {
      const inp = input || {};
      const root = document.createElement('section');
      root.className = 'student-vulnerabilities-view';
      root.appendChild(line('h4', '설치 패키지 취약점 조회'));
      const status = inp.status;

      if (!status || status === 'idle') {
        root.appendChild(line('p', '조회 전 (아직 조회하지 않았습니다)'));
        return root;
      }
      if (status === 'loading') {
        root.appendChild(line('p', '조회 중'));
        return root;
      }
      if (status === 'error') {
        const code = inp.error && inp.error.code ? inp.error.code : 'UNKNOWN';
        const msg = inp.error && inp.error.message ? inp.error.message : '확인 불가';
        root.appendChild(line('p', '조회 실패: ' + code, 'vuln-error'));
        root.appendChild(line('p', msg));
        root.appendChild(line('p', '이전 조회 결과는 현재 결과가 아닙니다. 조회 실패를 "취약점 없음"으로 보지 마세요.'));
        return root;
      }
      if (status !== 'ok' || !inp.data) {
        root.appendChild(line('p', '조회 결과를 확인할 수 없습니다(확인 불가).'));
        return root;
      }

      const data = inp.data;
      const SCAN_KO = {
        complete: '모두 조회',
        partial: '일부 조회 실패',
        not_checked: '아직 조회 안 함',
        not_configured: '조회 준비 미완료(프로젝트 설정 없음)',
        unverifiable: 'lock 파일 확인 불가',
      };
      root.appendChild(line('p', '조회 상태: ' + (SCAN_KO[data.status] || '확인 불가') + '(' + data.status + ')', 'vuln-status'));

      if (data.status === 'not_checked') root.appendChild(line('p', '승인된 공개 조회 대상이 없습니다(미조회). 대상 경로·허용 패키지는 운영자가 준비합니다.'));
      if (data.status === 'not_configured') root.appendChild(line('p', '조회 대상 프로젝트 설정이 없습니다(미조회). 대상은 운영자가 준비하며 학생이 임의로 설정을 바꾸지 않습니다.'));
      if (data.status === 'partial') root.appendChild(line('p', '일부 패키지 조회에 실패했습니다. 이미 받은 취약점 ID는 그대로 둡니다. 조회 실패는 "취약점 없음"이 아닙니다.'));
      if (data.status === 'unverifiable') root.appendChild(line('p', 'lock 파일을 확인할 수 없습니다. 조회 결과를 신뢰할 수 없습니다.'));

      // 전체 결과 메타: 전달된 경우에만 표시.
      if (data.lockfileVersion !== undefined && data.lockfileVersion !== null) root.appendChild(line('p', 'lock 파일 버전: ' + data.lockfileVersion));
      if (data.lockfileHash) root.appendChild(line('p', 'lock 파일 해시: ' + data.lockfileHash));
      if (data.checkedAt) root.appendChild(line('p', '확인 시각: ' + data.checkedAt));

      const packages = Array.isArray(data.packages) ? data.packages : [];
      if (packages.length === 0) {
        root.appendChild(line('p', '표시할 패키지가 없습니다.'));
      } else {
        const PKG_KO = {
          known_vulnerabilities: '알려진 항목 있음',
          none_found: '알려진 항목 없음',
          unverifiable: '조회 확인 불가',
        };
        const list = document.createElement('ul');
        packages.forEach((p) => {
          const li = document.createElement('li');
          li.setAttribute('data-student-package-name', p.name);
          li.setAttribute('data-student-package-version', p.version);
          // 설치된 정확한 버전만 표시(^1.2.0 같은 범위를 쓰지 않는다).
          li.appendChild(line('p', p.name + ' @ ' + p.version + ' — ' + (PKG_KO[p.status] || '확인 불가') + '(' + p.status + ')'));
          if (p.source) li.appendChild(line('p', '출처: ' + p.source));
          if (p.checkedAt) li.appendChild(line('p', '확인 시각: ' + p.checkedAt));
          const vulns = Array.isArray(p.vulnerabilities) ? p.vulnerabilities : [];
          // 조회 확인 불가인데 받은 취약점이 있으면, 일부만 확인됐고 전체는 확인 불가임을 밝히고 ID는 유지.
          if (p.status === 'unverifiable' && vulns.length > 0) {
            li.appendChild(line('p', '일부 확인 · 전체 조회 확인 불가 (받은 취약점 ID는 지우지 않습니다)'));
          }
          if (vulns.length > 0) {
            const vUl = document.createElement('ul');
            vulns.forEach((v) => vUl.appendChild(line('li', '취약점 ' + v.id + ' · 수정 시각 ' + v.modified)));
            li.appendChild(vUl);
          } else if (p.status === 'none_found') {
            li.appendChild(line('p', '조회 범위에서 알려진 취약점 항목이 없습니다(none_found). 범위 밖까지 안전을 보장하지는 않습니다.'));
          } else if (p.status === 'unverifiable') {
            li.appendChild(line('p', '조회를 확인할 수 없습니다(unverifiable). "취약점 없음"이 아닙니다.'));
          }
          list.appendChild(li);
        });
        root.appendChild(list);
      }

      root.appendChild(line('p', 'OSV는 알려진 취약점 데이터베이스입니다. 조회 결과가 없다는 사실만으로 해당 패키지나 앱 전체의 안전을 보장하지는 않습니다.'));
      return root;
    },
    // 19단계: 조치 제안 → 사람 확인 → 서버 전달(ACK) → 실제 효과 확인을 구분해 표시.
    // ACK(executing/pending)를 성공으로 보이게 하지 않고, succeeded 는 observation.effectApplied===true 일 때만 효과 확인.
    // unknown 은 성공/효과 없음으로 단정하지 않고 결과 재조회 안내. 버튼은 만들지 않고 제공 화면 버튼을 안내.
    renderAction(input) {
      const inp = input || {};
      const root = document.createElement('section');
      root.className = 'student-action-view';
      root.appendChild(line('h4', '보안 조치 요청 상태'));
      const status = inp.status || 'idle';
      const ev = inp.event || null;
      const target = inp.target || null;
      const receipt = inp.receipt || null;
      const obs = inp.observation || null;

      const STATUS_KO = {
        idle: '아직 미실행',
        loading: '조치 준비 또는 결과 조회 중',
        prepared: '준비됨 · 아직 실행하지 않음',
        executing: '서버에 전달 중 · 아직 결과 없음(완료 아님)',
        pending: '서버 접수 · 처리 중 · 서버가 받았다는 것(ACK)은 효과가 아님(완료 아님)',
        succeeded: '효과 확인',
        denied: '연동 시스템이 거절함',
        failed: '연동 시스템 처리 실패',
        unknown: '결과 불명',
        expired: '확인 기한 지남 · 다시 준비 필요',
        error: '요청이 처리되지 않음',
      };

      // 효과 확인은 succeeded 이면서 observation.effectApplied === true 일 때만.
      const effectConfirmed = status === 'succeeded' && obs && obs.effectApplied === true;

      // 상태 한 줄: 뜻 + 원래 status 값.
      if (status === 'succeeded' && !effectConfirmed) {
        root.appendChild(line('p', '상태: 결과 불명 — succeeded 이지만 실제 효과(effectApplied)가 확인되지 않았습니다. 효과 없음·성공으로 단정하지 말고 결과를 다시 조회하세요.(succeeded)', 'action-status'));
      } else {
        root.appendChild(line('p', '상태: ' + (STATUS_KO[status] || '확인 불가') + '(' + status + ')', 'action-status'));
      }

      // 상태별 보충.
      if (status === 'idle') {
        root.appendChild(line('p', '아직 아무 조치도 실행하지 않았습니다.'));
      } else if (status === 'executing' || status === 'pending') {
        root.appendChild(line('p', '아직 끝나지 않았습니다. 서버가 받아 처리 중이라는 뜻이며, 효과가 적용됐다는 뜻이 아닙니다.'));
      } else if (status === 'unknown') {
        root.appendChild(line('p', '성공으로도 효과 없음으로도 판단하지 않습니다. 연동 시스템 결과만 다시 조회하세요.'));
      } else if (status === 'expired') {
        root.appendChild(line('p', '사람 확인 기한이 지났습니다. 처음부터 다시 준비해야 합니다.'));
      } else if (status === 'denied' || status === 'failed') {
        root.appendChild(line('p', inp.message || '연동 시스템이 조치를 처리하지 않았습니다.'));
      } else if (status === 'error') {
        const code = inp.error && inp.error.code ? inp.error.code : 'UNKNOWN';
        const msg = inp.error && inp.error.message ? inp.error.message : (inp.message || '확인 불가');
        root.appendChild(line('p', '오류 코드: ' + code));
        root.appendChild(line('p', msg));
      }

      // 사람 확인 기한 · 준비 안내.
      if (inp.confirmationExpiresAt) {
        root.appendChild(line('p', '사람 확인 기한: ' + inp.confirmationExpiresAt + ' (사람이 직접 확인해야 서버로 전달됩니다)'));
      }
      if (status === 'prepared') {
        root.appendChild(line('p', '준비만 된 상태입니다. 아직 전달·실행되지 않았습니다.'));
      }

      // 효과 확인(succeeded + effectApplied===true)일 때만 관측 시각·영수증을 함께.
      if (effectConfirmed) {
        root.appendChild(line('p', '실제 효과 확인(succeeded): effectApplied: true'));
        if (obs.observedAt) root.appendChild(line('p', '관측 시각: ' + obs.observedAt));
        if (receipt && receipt.receiptId) root.appendChild(line('p', '영수증 ID: ' + receipt.receiptId));
      }

      // 현재 의도 묶음(받은 것만): 사건·근거·조치·대상·영수증.
      const infoUl = document.createElement('ul');
      const add = (label, val) => { if (val !== undefined && val !== null && val !== '') infoUl.appendChild(line('li', label + ': ' + val)); };
      if (ev) {
        add('사건 ID', ev.id);
        const evid = Array.isArray(ev.evidence) ? ev.evidence.map((e) => e.id).join(', ') : '';
        if (evid) infoUl.appendChild(line('li', '근거 ID: ' + evid));
      }
      add('조치 ID', inp.actionId);
      if (target) { add('실제 대상 ID', target.id); add('대상 세대(generation)', target.generation); }
      if (receipt) {
        add('요청 ID', receipt.requestId);
        add('영수증 ID', receipt.receiptId);
        add('버전', receipt.version);
      }
      if (infoUl.childNodes.length > 0) {
        root.appendChild(line('h5', '현재 조치 정보(받은 것만)'));
        root.appendChild(infoUl);
      }

      root.appendChild(line('p', '이 화면은 상태만 보여 줍니다. 조치 준비·집행·결과 조회는 제공 화면의 버튼을 쓰세요. 확인 번호는 만들거나 저장하지 않습니다.'));

      // 성공적으로 그린 요소에만 현재 사건·요청을 연결(받은 값 그대로).
      if (ev && ev.id) root.setAttribute('data-student-action-event', ev.id);
      if (receipt && receipt.requestId) root.setAttribute('data-student-action-request', receipt.requestId);

      return root;
    },
  };
}
