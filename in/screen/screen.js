(function () {
  var app = document.getElementById('app'), el = ATT.el, last = 0, timer = null;
  function register() {
    clearInterval(timer);
    app.className = 'phone';
    ATT.registerForm(app, { role: 'screen', title: '매장 큐알 화면 켜기', text: '사장님 화면의 큐알 메뉴에서 만든 번호 6자리를 넣어 주세요.', done: start });
  }
  function svg(text) { var q = qrcode(0, 'M'); q.addData(text); q.make(); return q.createSvgTag({ cellSize: 4, margin: 8, scalable: true }); }
  function draw(v) {
    app.className = 'screen'; app.textContent = '';
    app.appendChild(el('p', 'store', v.store));
    app.appendChild(el('h1', 'big', '출근·퇴근은 폰으로 여기를 비춰 주세요'));
    var q = el('div', 'qr'); q.innerHTML = svg(ATT.base + '?q=' + encodeURIComponent(v.qr)); app.appendChild(q);
    app.appendChild(el('p', 'say', '지금 ' + v.now));
  }
  function tick() {
    ATT.rpc('att_screen', { p_token: ATT.get('screen') }).then(function (v) {
      if (v.ok) { last = Date.now(); draw(v); return; }
      if (v.code === 'no_device') { register(); return; }
      if (Date.now() - last > 90000) { app.className = 'screen'; app.textContent = ''; app.appendChild(el('h1', 'big', '인터넷 연결을 확인해 주세요')); app.appendChild(el('p', 'say', '연결되면 큐알이 저절로 다시 나와요.')); }
    });
  }
  function start() { clearInterval(timer); tick(); timer = setInterval(tick, 20000); try { if (navigator.wakeLock) navigator.wakeLock.request('screen')['catch'](function () {}); } catch (e) {} }
  ATT.base = location.origin + location.pathname.replace(/screen\/(index\.html)?$/, '');
  document.addEventListener('visibilitychange', function () { if (document.visibilityState === 'visible' && ATT.get('screen')) start(); });
  if (ATT.get('screen')) start(); else register();
})();
