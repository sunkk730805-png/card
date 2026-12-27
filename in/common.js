/* 큐알 출근부 공통 도구. 여기 두 값은 공개되어도 되는 값이고, 실제 문단속은 저장 공간(데이터베이스) 창구가 합니다. */
var ATT = {
  url: 'https://xdzfizefwmpgyxkipamt.supabase.co',
  key: 'sb_publishable_0TEFWqD-_pWNu65crT04Gw_l01pILdy'
};
(function () {
  ATT.rpc = function (name, args) {
    var ctl = typeof AbortController === 'function' ? new AbortController() : null;
    var t = ctl ? setTimeout(function () { ctl.abort(); }, 12000) : null;
    return fetch(ATT.url + '/rest/v1/rpc/' + name, {
      method: 'POST',
      headers: { apikey: ATT.key, 'Content-Type': 'application/json' },
      body: JSON.stringify(args || {}),
      cache: 'no-store',
      signal: ctl ? ctl.signal : undefined
    }).then(function (r) {
      if (!r.ok) throw new Error('http ' + r.status);
      return r.json();
    }).then(function (v) { clearTimeout(t); return v; }, function () {
      clearTimeout(t);
      return { ok: false, code: 'net', msg: '인터넷 연결이 약해요. 잠시 뒤 다시 눌러 주세요.' };
    });
  };
  ATT.get = function (k) { try { return localStorage.getItem('att:' + k); } catch (e) { return null; } };
  ATT.set = function (k, v) {
    try { if (v === null) localStorage.removeItem('att:' + k); else localStorage.setItem('att:' + k, v); return ATT.get(k) === v; }
    catch (e) { return false; }
  };
  ATT.device = function () {
    var u = navigator.userAgent || '';
    if (/iPhone/.test(u)) return '아이폰';
    if (/iPad/.test(u)) return '아이패드';
    if (/Android/.test(u)) return '안드로이드';
    if (/Macintosh/.test(u)) return '맥';
    if (/Windows/.test(u)) return '윈도우';
    return '기기';
  };
  /* 화면 조각 만들기. 글자는 항상 textContent 로만 넣습니다. */
  ATT.el = function (tag, cls, text) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text !== undefined && text !== null) e.textContent = text;
    return e;
  };
  ATT.button = function (cls, text, fn) {
    var b = ATT.el('button', cls, text);
    b.type = 'button';
    b.addEventListener('click', function () { if (!b.disabled) fn(b); });
    return b;
  };
  var DOW = ['일', '월', '화', '수', '목', '금', '토'];
  ATT.day = function (iso) {
    var p = iso.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2]);
    return (+p[1]) + '/' + (+p[2]) + ' (' + DOW[d.getDay()] + ')';
  };
  ATT.add = function (iso, n) {
    var p = iso.split('-'), d = new Date(Date.UTC(+p[0], +p[1] - 1, +p[2] + n));
    return d.toISOString().slice(0, 10);
  };
  /* 등록번호 넣는 화면 (직원 폰, 매장 화면, 사장님 기기가 같이 씀) */
  ATT.registerForm = function (box, o) {
    box.textContent = '';
    box.appendChild(ATT.el('h1', 'big', o.title));
    box.appendChild(ATT.el('p', 'say', o.text));
    var i = ATT.el('input', 'code');
    i.type = 'text'; i.maxLength = o.long ? 16 : 7; i.autocomplete = 'one-time-code';
    if (!o.long) i.inputMode = 'numeric';
    i.setAttribute('aria-label', '등록번호');
    box.appendChild(i);
    var note = ATT.el('p', 'warn'); note.setAttribute('role', 'alert');
    var b = ATT.button('main', '등록하기', function () {
      if (!i.value.trim()) { note.textContent = '번호를 넣어 주세요.'; return; }
      if (!ATT.set('try', '1')) { note.textContent = '이 창에서는 등록이 남지 않아요. 사파리나 크롬 일반 창으로 열어 주세요.'; return; }
      ATT.set('try', null);
      b.disabled = true; note.textContent = '';
      ATT.rpc('att_register', { p_code: i.value, p_old: ATT.get('staff'), p_label: ATT.device() }).then(function (r) {
        b.disabled = false;
        if (!r.ok) { note.textContent = r.msg; return; }
        ATT.set(r.role, r.token);
        if (r.role !== o.role) { note.textContent = '다른 화면용 번호예요. 번호를 주신 분께 다시 확인해 주세요.'; return; }
        o.done(r);
      });
    });
    i.addEventListener('keydown', function (e) { if (e.key === 'Enter') b.click(); });
    box.appendChild(b); box.appendChild(note);
    if (o.help) box.appendChild(ATT.el('p', 'small', o.help));
  };
})();
