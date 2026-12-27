(function () {
  var app = document.getElementById('app'), el = ATT.el, qr = null;

  /* 큐알에 실려 온 글자는 읽고 나서 주소에서 지웁니다. 즐겨찾기로 집에서 찍는 일을 줄이려는 것입니다. */
  var m = /[?&]q=([^&#]+)/.exec(location.search);
  try {
    if (m) {
      qr = decodeURIComponent(m[1]);
      sessionStorage.setItem('att:q', JSON.stringify({ q: qr, at: Date.now() }));
      history.replaceState(null, '', location.pathname);
    } else {
      var s = JSON.parse(sessionStorage.getItem('att:q') || 'null');
      if (s && Date.now() - s.at < 180000) qr = s.q;
    }
  } catch (e) {}

  function clear() { app.textContent = ''; }
  function head(v) { app.appendChild(el('p', 'store', v.store)); app.appendChild(el('h1', 'big', v.name + '님')); }

  function register() {
    ATT.registerForm(app, {
      role: 'staff', title: '이 폰을 한 번만 등록해요',
      text: '사장님께 받은 번호 6자리를 넣어 주세요. 다음부터는 큐알만 비추면 돼요.',
      help: '전에 등록하셨다면, 그때 쓰신 카메라로 큐알을 다시 비춰 보세요.',
      done: function (r) { app.textContent = ''; app.appendChild(el('p', 'say', r.name + '님 폰으로 등록했어요.')); load(); }
    });
  }

  function recent(v) {
    var list = v.recent || [];
    if (!list.length) return;
    app.appendChild(el('h2', 'small', '내 기록 (최근 7일)'));
    var t = el('table', 'rows'), h = el('tr'); ['날짜', '출근', '퇴근'].forEach(function (x) { h.appendChild(el('th', '', x)); }); t.appendChild(h);
    list.forEach(function (x) {
      var r = el('tr'); r.appendChild(el('td', '', ATT.day(x.date)));
      r.appendChild(el('td', x['in'] ? '' : 'need', x['in'] || '안 찍힘'));
      r.appendChild(el('td', x.out || x.open ? '' : 'need', x.out || (x.open ? '근무 중' : '안 찍힘')));
      t.appendChild(r);
    });
    app.appendChild(t);
    if (list.some(function (x) { return !x['in'] || (!x.out && !x.open); })) app.appendChild(el('p', 'small', '안 찍힌 시각은 사장님께 말씀해 주시면 채워 드려요.'));
  }

  function load() {
    ATT.rpc('att_me', { p_token: ATT.get('staff'), p_qr: qr }).then(function (v) {
      if (!v.ok) {
        if (v.code === 'no_device') { register(); return; }
        clear(); app.appendChild(el('p', 'warn', v.msg)); app.appendChild(ATT.button('main', '다시 열기', load)); return;
      }
      clear(); head(v);
      if (v.qr === 'other_store') app.appendChild(el('p', 'warn', v.name + '님은 ' + v.store + ' 직원으로 등록돼 있어요. 이 큐알은 다른 매장 것이에요.'));
      else if (v.qr === 'none') app.appendChild(el('p', 'say', '출근·퇴근을 찍으려면 가게에 있는 큐알을 비춰 주세요.'));
      else buttons(v);
      recent(v);
      app.appendChild(el('p', 'small', '이름과 누른 시각만 남아요. 위치는 보지 않아요.'));
    });
  }

  function buttons(v) {
    var note = el('p', 'warn'); note.setAttribute('role', 'alert');
    if (v.open) {
      app.appendChild(el('p', 'say', v.open['in'] + '에 출근하셨어요.'));
      app.appendChild(ATT.button('main huge out', '퇴근', function (b) { punch('out', false, b, note); }));
      app.appendChild(note);
    } else {
      app.appendChild(ATT.button('main huge', '출근', function (b) { punch('in', false, b, note); }));
      app.appendChild(note);
      app.appendChild(ATT.button('link', '출근을 못 찍었는데 지금 퇴근해요', function (b) { punch('out', false, b, note); }));
    }
  }

  function punch(action, sure, b, note) {
    b.disabled = true; note.textContent = '';
    ATT.rpc('att_punch', { p_token: ATT.get('staff'), p_qr: qr, p_action: action, p_sure: sure }).then(function (r) {
      b.disabled = false;
      if (r.ok) { done(r); return; }
      if (r.code === 'sure') { ask(action, r.msg); return; }
      if (r.code === 'no_device') { register(); return; }
      if (r.code === 'old_qr') { qr = null; clear(); app.appendChild(el('h1', 'big', '큐알을 다시 비춰 주세요')); app.appendChild(el('p', 'say', '큐알을 비추고 3분 안에 눌러 주셔야 해요.')); return; }
      note.textContent = r.msg;
    });
  }

  function ask(action, msg) {
    clear();
    app.appendChild(el('h1', 'big', msg));
    var note = el('p', 'warn'); note.setAttribute('role', 'alert');
    app.appendChild(ATT.button('second', '아니에요, 돌아갈게요', load));
    app.appendChild(ATT.button('main' + (action === 'out' ? ' out' : ''), '맞아요, ' + (action === 'in' ? '출근' : '퇴근') + '할게요', function (b) { punch(action, true, b, note); }));
    app.appendChild(note);
  }

  /* 찍은 뒤에는 버튼을 없앱니다. 두 번 눌러 출근 직후 퇴근이 찍히는 일을 막습니다. */
  function done(r) {
    clear();
    var d = el('div', 'done'), isIn = r.action === 'in';
    d.appendChild(el('p', 'big', r.name + (isIn ? '님, 안녕하세요' : '님, 오늘도 애쓰셨습니다')));
    d.appendChild(el('p', 'time', r.time));
    d.appendChild(el('p', 'say', (isIn ? '출근' : '퇴근') + (r.again ? '은 이미 찍혀 있어요' : '을 남겼어요')));
    app.appendChild(d);
    app.appendChild(el('p', 'say', '이 창은 닫으셔도 돼요.'));
  }

  /* 열어 둔 채 가게를 떠난 화면으로는 찍히지 않게, 비춘 지 3분이 지나면 다시 비추게 합니다. */
  var seenAt = Date.now();
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState === 'visible' && Date.now() - seenAt > 180000 && ATT.get('staff')) { qr = null; load(); }
  });

  load();
})();
