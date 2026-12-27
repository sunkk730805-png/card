(function () {
  var app = document.getElementById('app'), poster = document.getElementById('poster'), el = ATT.el;
  var tab = 'today', data = null, range = null, kind = 'week', only = '';
  var BASE = location.origin + location.pathname.replace(/owner\/(index\.html)?$/, '');

  function call(name, args) { args = args || {}; args.p_token = ATT.get('owner'); return ATT.rpc(name, args); }
  function monday(iso) { var d = new Date(iso + 'T00:00:00Z'); return ATT.add(iso, -((d.getUTCDay() + 6) % 7)); }
  function seoulToday() { return new Date(Date.now() + 5 * 3600000).toISOString().slice(0, 10); }   // 한국 시각에서 4시간 뺀 날짜
  function setRange(k) {
    var t = seoulToday(), a = monday(t); kind = k;
    if (k === 'last') range = [ATT.add(a, -7), ATT.add(a, -1)];
    else if (k === 'month') range = [t.slice(0, 8) + '01', t];
    else if (k === 'lastmonth') { var e = ATT.add(t.slice(0, 8) + '01', -1); range = [e.slice(0, 8) + '01', e]; }
    else range = [a, t];
  }
  setRange('week');

  function register() {
    app.className = 'phone';
    ATT.registerForm(app, { role: 'owner', long: true, title: '사장님 기기 등록', text: '클로드가 드린 번호를 넣어 주세요. 이 기기에서는 다음부터 바로 열려요.', done: function () { load(); } });
  }
  function load() {
    return call('att_owner', { p_from: range[0], p_to: range[1] }).then(function (v) {
      if (!v.ok) {
        if (v.code === 'no_device') { register(); return; }
        app.className = 'wide'; app.textContent = ''; app.appendChild(el('p', 'warn', v.msg)); app.appendChild(ATT.button('main', '다시 열기', load)); return;
      }
      data = v; draw();
    });
  }
  function who(id) { for (var i = 0; i < data.staff.length; i++) if (data.staff[i].id === id) return data.staff[i]; return { name: '' }; }
  function store(id) { for (var i = 0; i < data.stores.length; i++) if (data.stores[i].id === id) return data.stores[i]; return { name: '' }; }

  function draw() {
    app.className = 'wide'; app.textContent = '';
    app.appendChild(el('h1', '', '큐알 출근부'));
    var tabs = el('div', 'tabs');
    [['today', '오늘'], ['list', '기록'], ['staff', '직원'], ['qr', '큐알']].forEach(function (t) {
      var b = ATT.button('', t[1], function () { tab = t[0]; if (tab === 'today') setRange('week'); load(); });
      b.setAttribute('aria-pressed', tab === t[0] ? 'true' : 'false'); tabs.appendChild(b);
    });
    app.appendChild(tabs);
    ({ today: drawToday, list: drawList, staff: drawStaff, qr: drawQr })[tab]();
  }

  function row(x, withDate, withStore) {
    var r = el('tr');
    if (withDate) r.appendChild(el('td', '', ATT.day(x.date)));
    var n = el('td', '', who(x.staff_id).name); if (withStore) n.appendChild(el('div', 'small', store(x.store).name)); r.appendChild(n);
    r.appendChild(el('td', x['in'] ? '' : 'need', x['in'] || '빠짐'));
    r.appendChild(el('td', x.out || x.open ? '' : 'need', x.out || (x.open ? '근무 중' : '빠짐')));
    var c = el('td'); c.appendChild(ATT.button('plain', '고치기', function () { edit(x); }));
    if (x.edited) {
      var f = x.first || {}, was = (f['in'] || f.out) ? '처음 ' + (f['in'] || '없음') + '~' + (f.out || '없음') : '직접 넣음';
      c.appendChild(el('div', 'small', '고침 · ' + was));
    }
    var far = []; if (x.in_m !== null && x.in_m !== undefined) far.push('출근 ' + x.in_m + 'm'); if (x.out_m !== null && x.out_m !== undefined) far.push('퇴근 ' + x.out_m + 'm');
    if (far.length) c.appendChild(el('div', 'small', '매장까지 ' + far.join(', ')));
    if (x.note) c.appendChild(el('div', 'small', x.note));
    r.appendChild(c); return r;
  }
  function table(list, withDate, withStore) {
    var t = el('table', 'rows'), h = el('tr');
    (withDate ? ['날짜'] : []).concat(['이름', '출근', '퇴근', '']).forEach(function (x) { h.appendChild(el('th', '', x)); });
    t.appendChild(h); list.forEach(function (x) { t.appendChild(row(x, withDate, withStore)); }); return t;
  }

  function drawToday() {
    if (data.missing.length) {
      app.appendChild(el('h2', '', '시각이 빠진 기록 ' + data.missing.length + '건'));
      app.appendChild(el('p', 'small', '직원에게 확인하시고 고치기를 눌러 채워 주세요.'));
      app.appendChild(table(data.missing, true, true));
    }
    data.stores.forEach(function (s) {
      app.appendChild(el('h2', '', s.name));
      var list = data.shifts.filter(function (x) { return x.store === s.id && x.date === data.today; });
      if (list.length) app.appendChild(table(list)); else app.appendChild(el('p', 'small', '오늘 찍은 사람이 아직 없어요.'));
    });
    app.appendChild(ATT.button('second', '빠진 출퇴근 직접 넣기', function () { edit(null); }));
  }

  function text() {
    var out = ['[큐알출근부] ' + range[0] + '~' + range[1]];
    data.shifts.filter(function (x) { return !only || x.store === only; }).slice().reverse().forEach(function (x) {
      out.push([store(x.store).name, x.date, who(x.staff_id).name, x['in'] || '-', x.out || '-'].join(' | '));
    });
    return out.join('\n');
  }
  function drawList() {
    var bar = el('div', 'bar');
    [['week', '이번 주'], ['last', '지난주'], ['month', '이번 달'], ['lastmonth', '지난달']].forEach(function (k) {
      bar.appendChild(ATT.button('plain' + (kind === k[0] ? ' on' : ''), k[1], function () { setRange(k[0]); load(); }));
    });
    app.appendChild(bar);
    var bar2 = el('div', 'bar');
    [{ id: '', name: '두 매장' }].concat(data.stores).forEach(function (s) {
      bar2.appendChild(ATT.button('plain' + (only === s.id ? ' on' : ''), s.name, function () { only = s.id; draw(); }));
    });
    app.appendChild(bar2);
    var list = data.shifts.filter(function (x) { return !only || x.store === only; });
    if (!list.length) { app.appendChild(el('p', 'say', '이 기간에는 기록이 없어요.')); return; }
    var note = el('p', 'small', '오늘근무의 "큐알 기록 가져오기"에 그대로 붙여넣는 글이에요.');
    app.appendChild(ATT.button('main', '오늘근무에 붙일 글 복사', function () {
      var t = text(), ok = function () { note.textContent = list.length + '줄을 복사했어요. 오늘근무에 붙여넣어 주세요.'; };
      function byHand() { var a = document.createElement('textarea'); a.value = t; document.body.appendChild(a); a.select(); var g = false; try { g = document.execCommand('copy'); } catch (e) {} document.body.removeChild(a); if (g) ok(); else note.textContent = '복사하지 못했어요. 다시 눌러 주세요.'; }
      if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(t).then(ok, byHand); else byHand();
    }));
    app.appendChild(note);
    var paper = list.filter(function (x) { return x.in_via === 'paper' || x.out_via === 'paper'; }).length;
    if (paper) app.appendChild(el('p', 'small', '종이 큐알로 찍은 기록이 ' + paper + '건 있어요. 매장 근처에서만 찍힌 기록이에요.'));
    app.appendChild(table(list, true, !only));
  }

  function drawStaff() {
    data.stores.forEach(function (s) {
      app.appendChild(el('h2', '', s.name));
      var list = data.staff.filter(function (p) { return p.store === s.id && p.active; });
      if (!list.length) app.appendChild(el('p', 'small', '아직 넣은 직원이 없어요.'));
      var t = el('table', 'rows');
      list.forEach(function (p) {
        var r = el('tr'), n = el('td', '', p.name);
        n.appendChild(el('div', p.phone ? 'small' : 'small need', p.phone ? '폰 등록됨 (' + ATT.day(p.phone.since) + ')' : '폰 등록 전'));
        r.appendChild(n);
        var c = el('td'), bar = el('div', 'bar');
        bar.appendChild(ATT.button('plain', p.phone ? '새 폰 번호 주기' : '등록번호 주기', function () { code('staff', p.id, null, p.name + '님 폰 등록번호', '가게 큐알을 비춘 다음 이 번호를 넣으시면 돼요. 3시간 동안 한 번만 쓸 수 있어요.' + (p.phone ? ' 새 폰을 등록하면 예전 폰은 저절로 끊겨요.' : '')); }));
        bar.appendChild(ATT.button('plain', '그만둠', function () { sure(p.name + '님을 명단에서 뺄까요?', '이 폰으로는 더 못 찍어요. 지난 기록은 그대로 남아요.', '명단에서 빼기', function () { return call('att_owner_staff', { p_id: p.id, p_store: s.id, p_name: p.name, p_active: false }); }); }));
        c.appendChild(bar); r.appendChild(c); t.appendChild(r);
      });
      app.appendChild(t);
      app.appendChild(ATT.button('plain', s.name + ' 직원 넣기', function () {
        var i = document.createElement('input'); i.maxLength = 20;
        sheet(s.name + ' 직원 넣기', '오늘근무에 적힌 이름과 똑같이 넣어 주세요. 그래야 급여 계산으로 이어져요.', [['이름', i]], '넣기', function () { return call('att_owner_staff', { p_id: null, p_store: s.id, p_name: i.value, p_active: true }); });
      }));
    });
  }

  function drawQr() {
    data.stores.forEach(function (s) {
      var b = el('div', 'box'); b.appendChild(el('h2', '', s.name)); b.lastChild.style.marginTop = '0';
      b.appendChild(el('p', 'small', s.allow_paper ? '종이 큐알을 쓰고 있어요.' : '종이 큐알은 꺼져 있어요. 매장 화면 큐알로만 찍혀요.'));
      var bar = el('div', 'bar');
      if (s.allow_paper) {
        b.appendChild(el('p', s.placed ? 'small' : 'warn', s.placed ? '매장에서 ' + s.radius + 'm 안에서만 찍혀요.' : '매장 위치를 아직 안 정했어요. 매장 안에서 아래 단추를 눌러 주셔야 직원이 찍을 수 있어요.'));
        var pb = el('div', 'bar');
        pb.appendChild(ATT.button('plain' + (s.placed ? '' : ' on'), s.placed ? '매장 위치 다시 정하기' : '지금 여기를 매장 위치로 정하기', function (x) { setPlace(s, x); }));
        if (s.placed) [30, 50, 100].forEach(function (n) { pb.appendChild(ATT.button('plain' + (s.radius === n ? ' on' : ''), n + 'm', function () { call('att_owner_place', { p_store: s.id, p_lat: null, p_lng: null, p_radius: n }).then(load); })); });
        b.appendChild(pb);
        bar.appendChild(ATT.button('plain on', '종이 큐알 인쇄', function () { print(s); }));
        bar.appendChild(ATT.button('plain', '새 종이로 바꾸기', function () { sure('새 종이 큐알로 바꿀까요?', '지금 붙어 있는 종이는 바로 안 통해요. 새로 인쇄해서 붙여 주세요.', '새 종이로 바꾸기', function () { return call('att_owner_paper', { p_store: s.id, p_allow: true, p_renew: true }); }); }));
        bar.appendChild(ATT.button('plain', '종이 큐알 끄기', function () { sure('종이 큐알을 끌까요?', '매장 화면 큐알이 켜져 있어야 직원이 찍을 수 있어요.', '종이 큐알 끄기', function () { return call('att_owner_paper', { p_store: s.id, p_allow: false, p_renew: false }); }); }));
      } else bar.appendChild(ATT.button('plain', '종이 큐알 다시 쓰기', function () { call('att_owner_paper', { p_store: s.id, p_allow: true, p_renew: true }).then(load); }));
      bar.appendChild(ATT.button('plain', '매장 화면 켜기', function () { code('screen', null, s.id, s.name + ' 화면 등록번호', '매장 기기에서 ' + BASE.replace(/^https?:\/\//, '') + 'screen/ 을 열고 이 번호를 넣어 주세요. 3시간 동안 한 번만 쓸 수 있어요.'); }));
      b.appendChild(bar); app.appendChild(b);
    });
    app.appendChild(el('h2', '', '켜져 있는 기기'));
    var t = el('table', 'rows');
    data.devices.forEach(function (d) {
      var r = el('tr'); r.appendChild(el('td', '', d.role === 'owner' ? '사장님 기기' + (d.me ? ' (지금 이 기기)' : '') : store(d.store).name + ' 큐알 화면'));
      r.appendChild(el('td', 'small', (d.label || '') + ' · ' + ATT.day(d.since)));
      var c = el('td'); if (!d.me) c.appendChild(ATT.button('plain', '끊기', function () { sure('이 기기를 끊을까요?', '다시 쓰려면 새 번호가 있어야 해요.', '끊기', function () { return call('att_owner_end', { p_device: d.id, p_staff: null }); }); }));
      r.appendChild(c); t.appendChild(r);
    });
    app.appendChild(t);
    app.appendChild(ATT.button('plain', '사장님 기기 하나 더 등록', function () { code('owner', null, null, '사장님 기기 등록번호', '새 기기에서 ' + BASE.replace(/^https?:\/\//, '') + 'owner/ 를 열고 넣어 주세요. 30분 동안 한 번만 쓸 수 있어요. 직원에게는 주지 마세요.'); }));
  }

  function setPlace(s, b) {
    var old = b.textContent; b.disabled = true; b.textContent = '위치 확인 중';
    ATT.locate().then(function (g) {
      b.disabled = false; b.textContent = old;
      if (g.err) { sheet('위치를 못 잡았어요', g.err === 'deny' ? '폰 설정에서 이 브라우저의 위치를 허용으로 바꾸고 다시 눌러 주세요.' : '창가나 문 쪽에서 다시 눌러 주세요.', [], null); return; }
      if (g.acc > 60) { sheet('위치가 대강만 잡혔어요', '오차가 ' + g.acc + 'm쯤 돼요. 창가나 문 쪽에서 다시 눌러 주세요.', [], null); return; }
      sure('지금 이 자리를 ' + s.name + ' 위치로 정할까요?', '꼭 매장 안에서 눌러 주세요. 지금 잡힌 위치의 오차는 ' + g.acc + 'm쯤이에요.', '여기로 정하기', function () { return call('att_owner_place', { p_store: s.id, p_lat: g.lat, p_lng: g.lng, p_radius: null }); });
    });
  }

  function print(s) {
    poster.textContent = '';
    poster.appendChild(el('p', 'pstore', s.name)); poster.appendChild(el('h1', '', '출근 · 퇴근'));
    var q = el('div', 'qr'), c = qrcode(0, 'M'); c.addData(BASE + '?q=' + encodeURIComponent(s.paper)); c.make(); q.innerHTML = c.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); poster.appendChild(q);
    var o = el('ol'); ['폰 카메라로 큐알을 비춰요', '출근이나 퇴근을 눌러요', '위치를 물으면 허용을 눌러요', '시각이 뜨면 다 된 거예요'].forEach(function (x) { o.appendChild(el('li', '', x)); }); poster.appendChild(o);
    poster.appendChild(el('p', 'foot', '매장 안에서, 본인 폰으로 본인 것만 찍어 주세요. 깜빡하셨으면 사장님께 말씀해 주세요.'));
    document.body.classList.add('printing'); window.print(); document.body.classList.remove('printing');
  }

  function sheet(title, say, fields, label, run, extra) {
    var sc = el('div', 'scrim'), sh = el('div', 'sheet'), note = el('p', 'warn'); note.setAttribute('role', 'alert');
    sh.setAttribute('role', 'dialog'); sh.setAttribute('aria-label', title);
    sh.appendChild(el('h2', '', title)); if (say) sh.appendChild(el('p', 'small', say));
    fields.forEach(function (f) { var l = el('label', 'fld', f[0]); l.appendChild(f[1]); sh.appendChild(l); });
    sh.appendChild(note);
    function close() { document.body.removeChild(sc); }
    if (label) sh.appendChild(ATT.button('main', label, function (b) {
      b.disabled = true; run().then(function (r) { b.disabled = false; if (!r.ok) { note.textContent = r.msg; return; } close(); load(); });
    }));
    if (extra) sh.appendChild(ATT.button('link', extra[0], function () { close(); extra[1](); }));
    sh.appendChild(ATT.button('link', label ? '그만두기' : '닫기', close)); sh.lastChild.style.marginLeft = extra ? '16px' : '0';
    sc.appendChild(sh); document.body.appendChild(sc); return sh;
  }
  function sure(title, say, label, run) { sheet(title, say, [], label, run); }
  function code(role, staff, st, title, say) {
    call('att_owner_code', { p_role: role, p_staff: staff, p_store: st }).then(function (r) {
      var sh = sheet(title, r.ok ? say : r.msg, [], null);
      if (r.ok) sh.insertBefore(el('p', 'num', role === 'owner' ? r.number.replace(/(.{4})(?=.)/g, '$1 ') : r.number.replace(/(...)(...)/, '$1 $2')), sh.children[1]);
    });
  }
  function input(type, v) { var i = document.createElement('input'); i.type = type; i.value = v || ''; return i; }
  function edit(x) {
    var a = input('time', x && x['in']), b = input('time', x && x.out), n = input('text', x && x.note), f = [], p, d; n.maxLength = 60;
    if (!x) {
      p = document.createElement('select');
      data.staff.filter(function (s) { return s.active; }).forEach(function (s) { var o = el('option', '', store(s.store).name + ' · ' + s.name); o.value = s.id; p.appendChild(o); });
      d = input('date', data.today); f = [['직원', p], ['날짜', d]];
    }
    f = f.concat([['출근', a], ['퇴근', b], ['메모', n]]);
    sheet(x ? who(x.staff_id).name + '님 ' + ATT.day(x.date) : '빠진 출퇴근 넣기', '처음 찍힌 시각은 지워지지 않고 따로 남아요.', f, '저장', function () {
      return call('att_owner_shift', { p_id: x ? x.id : null, p_staff: x ? null : p.value, p_date: x ? null : d.value, p_in: a.value, p_out: b.value, p_note: n.value });
    }, x ? ['이 기록 빼기', function () { sure('이 기록을 뺄까요?', '목록과 급여용 글에서 빠져요.', '기록 빼기', function () { return call('att_owner_shift_hide', { p_id: x.id }); }); }] : null);
  }

  if (ATT.get('owner')) load(); else register();
})();
