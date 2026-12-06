/* =========================================================
   Guía interactiva de autorregulación académica
   Interacciones: navegación, progreso, guardado y tema
   ========================================================= */
(function () {
  'use strict';

  var STORAGE_KEY = 'guiaAutorregulacion';
  var ORDER = ['inicio', 'fase1', 'fase2', 'fase3', 'ia'];
  var TITLES = { fase1: 'Fase 1', fase2: 'Fase 2', fase3: 'Fase 3', ia: 'Uso de la IA' };
  var CONTENT = ORDER.slice(1); // secciones que cuentan para el progreso

  // ---------- 1. Estado guardado (localStorage) ----------
  var state = load();

  function load() {
    var base = { theme: null, done: [], checks: {}, texts: {} };
    try {
      var saved = JSON.parse(localStorage.getItem(STORAGE_KEY));
      return saved ? Object.assign(base, saved) : base;
    } catch (e) { return base; } // localStorage bloqueado o dato dañado
  }
  function save() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state)); } catch (e) { /* sin almacenamiento */ }
  }

  // ---------- 2. Tema claro / oscuro ----------
  var themeBtn = document.getElementById('themeBtn');
  function applyTheme(theme) {
    document.documentElement.setAttribute('data-theme', theme);
    themeBtn.textContent = theme === 'dark' ? '☀️' : '🌙';
  }
  var prefersDark = window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches;
  applyTheme(state.theme || (prefersDark ? 'dark' : 'light'));
  themeBtn.addEventListener('click', function () {
    state.theme = document.documentElement.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
    applyTheme(state.theme);
    save();
  });

  // ---------- 3. Navegación entre secciones ----------
  function show(id) {
    if (ORDER.indexOf(id) < 0) id = 'inicio';
    ORDER.forEach(function (s) { document.getElementById(s).hidden = (s !== id); });
    document.querySelectorAll('.tab').forEach(function (t) {
      t.classList.toggle('is-active', t.dataset.go === id);
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
    if (location.hash !== '#' + id) history.replaceState(null, '', '#' + id);
    if (id === 'fase1') animateBars();
  }
  // Cualquier elemento con data-go lleva a esa sección
  document.addEventListener('click', function (e) {
    var el = e.target.closest('[data-go]');
    if (el) show(el.dataset.go);
  });
  window.addEventListener('hashchange', function () { show(location.hash.slice(1)); });

  // Botones "Anterior / Siguiente / Marcar completada" al final de cada fase
  CONTENT.forEach(function (id, i) {
    var pager = document.createElement('div');
    pager.className = 'pager';
    var prev = ORDER[ORDER.indexOf(id) - 1];
    var next = ORDER[ORDER.indexOf(id) + 1];
    pager.innerHTML =
      '<button class="btn btn--ghost" data-go="' + prev + '">← Anterior</button>' +
      '<button class="btn btn--ghost" data-done="' + id + '"></button>' +
      (next ? '<button class="btn" data-go="' + next + '">Siguiente: ' + TITLES[next] + '</button>' : '');
    document.getElementById(id).appendChild(pager);
  });

  // ---------- 4. Progreso general ----------
  function isDone(id) { return state.done.indexOf(id) > -1; }

  function renderProgress() {
    var n = CONTENT.filter(isDone).length;
    var pct = Math.round((n / CONTENT.length) * 100);
    document.querySelectorAll('.topbar .progress').forEach(function (p) { p.setAttribute('aria-valuenow', pct); });
    document.querySelectorAll('.progress__bar:not(#checkBar)').forEach(function (b) { b.style.width = pct + '%'; });
    document.getElementById('progressText').textContent =
      n + ' de ' + CONTENT.length + ' secciones completadas (' + pct + '%)';

    // Lista de pasos en la página de inicio
    document.getElementById('stepList').innerHTML = CONTENT.map(function (id) {
      return '<li class="' + (isDone(id) ? 'is-done' : '') + '">' + (isDone(id) ? '✓ ' : '') + TITLES[id] + '</li>';
    }).join('');

    // Botones "marcar completada" y marcas en las pestañas
    document.querySelectorAll('[data-done]').forEach(function (b) {
      var d = isDone(b.dataset.done);
      b.textContent = d ? '✓ Sección completada' : 'Marcar como completada';
      b.classList.toggle('is-done', d);
    });
    document.querySelectorAll('.tab').forEach(function (t) {
      t.classList.toggle('is-done', isDone(t.dataset.go));
    });
  }
  document.addEventListener('click', function (e) {
    var b = e.target.closest('[data-done]');
    if (!b) return;
    var id = b.dataset.done, i = state.done.indexOf(id);
    if (i > -1) state.done.splice(i, 1); else state.done.push(id);
    save(); renderProgress();
  });

  // ---------- 5. Barras de tiempo (Fase 1) ----------
  function animateBars() {
    document.querySelectorAll('.bar i').forEach(function (b) {
      b.style.width = '0';
      setTimeout(function () { b.style.width = (b.dataset.min / 60 * 100) + '%'; }, 60);
    });
  }

  // ---------- 6. Lista de comprobación (Fase 2.6) ----------
  var checks = document.querySelectorAll('[data-check]');
  function renderChecks() {
    var n = 0;
    checks.forEach(function (c) { if (c.checked) n++; });
    document.getElementById('checkBar').style.width = (n / checks.length * 100) + '%';
    document.getElementById('checkText').textContent = n + ' de ' + checks.length + ' pasos comprobados';
  }
  checks.forEach(function (c) {
    c.checked = !!state.checks[c.dataset.check];
    c.addEventListener('change', function () {
      state.checks[c.dataset.check] = c.checked;
      save(); renderChecks();
    });
  });

  // ---------- 7. Campos de escritura con guardado automático ----------
  var fields = document.querySelectorAll('[data-key]');
  var defaults = {};      // texto original del documento
  var savedMsg = document.getElementById('savedMsg');
  var timer;

  fields.forEach(function (f) {
    defaults[f.dataset.key] = f.value;
    if (state.texts[f.dataset.key] !== undefined) f.value = state.texts[f.dataset.key];
    f.addEventListener('input', function () {
      state.texts[f.dataset.key] = f.value;
      clearTimeout(timer);
      timer = setTimeout(function () { // espera 400 ms tras dejar de escribir
        save();
        savedMsg.textContent = '✓ Guardado automáticamente';
        savedMsg.classList.add('is-on');
        setTimeout(function () { savedMsg.classList.remove('is-on'); }, 1800);
      }, 400);
    });
  });

  // Restaurar respuestas originales (solo las 5 del documento; el registro queda vacío)
  document.getElementById('resetBtn').addEventListener('click', function () {
    if (!confirm('¿Restaurar las respuestas originales del documento? Se perderán tus cambios en las preguntas.')) return;
    ['q1', 'q2', 'q3', 'q4', 'q5'].forEach(function (k) {
      document.querySelector('[data-key="' + k + '"]').value = defaults[k];
      delete state.texts[k];
    });
    save();
    savedMsg.textContent = 'Respuestas originales restauradas.';
  });

  // ---------- 8. Inicio ----------
  renderChecks();
  renderProgress();
  show(location.hash.slice(1) || 'inicio');
})();
