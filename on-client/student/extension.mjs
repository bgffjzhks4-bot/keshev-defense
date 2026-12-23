// 이 파일은 학생이 같은 프로젝트에서 이어서 구현합니다.
// 제공 UI를 받은 것만으로 단계 완료를 인정하지 않습니다.

// 13단계: renderIdentity — 지금 로그인한 사용자·기기·세션을 상태에 맞게 보여 주고,
// 다시 불러오면 새 값으로 바꿉니다.
// 입력: { me, devices, sessions }. 셋 다 { status, mode, data?, error? }
//  - me.data: { user:{id,label}, device:{id,label,status}, session:{id,status} }
//  - devices.data: [{ id, label, status }], sessions.data: [{ id, status }]
//  - 기기 status: compliant / noncompliant / unknown
//  - 세션 status: active / expired / revoked / unknown
// 14단계: renderDecision — 선택한 업무 앱 한 개의 접근 판정과 이유를 보여 줍니다.
//  - 입력: { status, mode, data?, error?, appId }. status: idle/loading/ok/error
//  - data: { appId, decision, reason, checkedAt }. decision: allow/deny/challenge/unknown
// document.createElement 와 textContent 만 사용하고 DOM 요소 하나를 돌려줍니다(innerHTML 금지).
// 상태를 색이 아니라 글자로 구분하고, 오류/재요청 시 이전 값이 남지 않게 매번 새 요소를 만듭니다.

const DEVICE_STATUS_KO = { compliant: '보안 기준 충족', noncompliant: '보안 기준 미충족', unknown: '확인 불가' };
const SESSION_STATUS_KO = { active: '활성', expired: '만료', revoked: '철회됨', unknown: '확인 불가' };
const MODE_KO = { demo: '예제 자료', disconnected: '연결 없음', unknown: '확인 불가' };
const DEVICE_ABNORMAL = new Set(['noncompliant', 'unknown']);
const SESSION_ABNORMAL = new Set(['expired', 'revoked', 'unknown']);
const DECISION_KO = { allow: '허용', deny: '거부', challenge: '추가 확인 필요', unknown: '확인 불가' };

function line(tag, text, className) {
  const node = document.createElement(tag);
  node.textContent = text;
  if (className) node.className = className;
  return node;
}

// 비정상 상태는 글자로도 정상과 다르게 보이도록 ' — 주의'를 덧붙인다.
function deviceStatusText(status) {
  const ko = DEVICE_STATUS_KO[status] || '확인 불가';
  return DEVICE_ABNORMAL.has(status) ? ko + ' — 주의' : ko;
}
function sessionStatusText(status) {
  const ko = SESSION_STATUS_KO[status] || '확인 불가';
  return SESSION_ABNORMAL.has(status) ? ko + ' — 주의' : ko;
}

// loading·error 상태에서도 전달받은 mode(예제 자료·연결 없음·확인 불가) 안내를 함께 보여 준다.
function appendModeNote(box, resource) {
  const note = resource && MODE_KO[resource.mode];
  if (note) box.appendChild(line('p', note, 'identity-mode'));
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
    if (devices.data.length === 0) {
      box.appendChild(line('p', '등록된 기기가 없습니다'));
    } else {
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
    if (sessions.data.length === 0) {
      box.appendChild(line('p', '활성 세션이 없습니다'));
    } else {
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

export function createStudentView() {
  return {
    renderIdentity(input) {
      const data = input || {};
      const root = document.createElement('section');
      root.className = 'student-identity-view';
      // 매번 새 요소를 만들어 돌려주므로, 오류·다시 불러오기 시 이전 사용자·기기·세션 값이 남지 않는다.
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
        if (dec === 'allow') {
          text = '판정: 허용(allow)';
        } else if (dec === 'deny') {
          text = '판정: 거부(deny)'; warn = true;
        } else if (dec === 'challenge') {
          text = '판정: 추가 확인 필요(challenge)'; warn = true;
        } else {
          // unknown 이거나 네 값이 아니면 확인 불가로 처리하고, 허용처럼 보이지 않게 한다.
          text = '판정: 확인 불가(' + (dec || 'unknown') + ') — 허용되지 않음'; warn = true;
        }
        root.appendChild(line('p', text, warn ? 'decision-warn' : null));
        if (dec === 'challenge') {
          root.appendChild(line('p', '추가 인증이 필요하며, 이 앱이 확인 절차를 대신 수행하지 않습니다.'));
        }
        if (data.appId) root.appendChild(line('p', '앱: ' + data.appId));
        if (data.reason) root.appendChild(line('p', '이유: ' + data.reason));
        if (data.checkedAt) root.appendChild(line('p', '판정 시각: ' + data.checkedAt));
      } else {
        root.appendChild(line('p', '확인 불가'));
      }
      if (d.mode === 'demo') root.appendChild(line('p', '예제 자료', 'decision-mode'));
      return root;
    },
    renderEvents() { return '학생 구현 대기: 본인 접속·XDR 기록을 연결하세요.'; },
    renderStatus() { return '학생 구현 대기: 기기·세션·알림과 연결 점검 상태를 구분하세요.'; },
    renderVulnerabilities() { return '학생 구현 대기: 정확한 설치 버전·OSV 출처·조회 시각·부분 결과·조회 실패를 구분하세요.'; },
    renderAiConnection() { return '학생 구현 대기: 모델 응답 점검과 실제 사건 설명을 구분하고 AI 오류·취소·수동 복구를 안내하세요.'; },
    renderExplanation() { return '학생 구현 대기: 선택한 사건의 근거·규칙·현재 상태와 AI 설명을 연결하세요. 제안은 자동 실행하지 않습니다.'; },
    renderAction() { return '학생 구현 대기: 현재 사건·조치·실제 대상·사람 확인·ACK와 원천 효과·unknown을 구분하세요.'; },
  };
}
