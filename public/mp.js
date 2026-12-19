/* PowerGun – multiplayer online (Firebase Realtime Database)
 *
 * Como funciona (resumo):
 *  - Cada jogador roda o jogo inteiro no próprio aparelho, com o mesmo mapa (semente compartilhada).
 *  - Só o jogador da vez controla o veículo. Ele envia: posição/mira (a cada 0,1 s), o tiro e o resultado.
 *  - Quando o turno termina, ele envia um "retrato" do estado (posições, vida, vento) e todos se alinham.
 *  - Espectadores recebem tudo e não têm nenhum controle.
 *  - Acesso: login com Google ou e-mail/senha. O administrador aprova ou bloqueia cada cadastro (menu Administração).
 *  - Segurança: as regras do banco (database.rules.json) só liberam o multiplayer para contas aprovadas.
 */
(function () {
  'use strict';
  const VER = '1.2.0';
  const ADMIN_EMAIL = 'claudio.softcom@gmail.com';
  const CFG = window.FIREBASE_CONFIG || null;
  const MOCK = /[?&]mock=1/.test(location.search);
  const SZ = { '1v1': 1, '2v2': 2, '3v3': 3 };
  const FMT = [['1v1', '1x1'], ['2v2', '2x2'], ['3v3', '3x3']];
  const SPAWN = { 1: [[300], [2700]], 2: [[240, 360], [2640, 2760]], 3: [[220, 300, 380], [2620, 2700, 2780]] };
  const $ = id => document.getElementById(id);
  const el = (tag, cls, txt) => { const e = document.createElement(tag); if (cls) e.className = cls; if (txt != null) e.textContent = txt; return e; };

  /* ---------- estilo ---------- */
  const css = document.createElement('style');
  css.textContent = `
#pick{z-index:7}
#mp{position:fixed;inset:0;display:none;background:linear-gradient(#17132f,#241f4d);overflow:auto;padding:calc(env(safe-area-inset-top,0px) + 14px) 12px calc(env(safe-area-inset-bottom,0px) + 60px);color:#fff3e0;z-index:6;overscroll-behavior:contain;-webkit-overflow-scrolling:touch}
#mp,#mp *{touch-action:pan-y !important}
#mp .w{margin:0 auto;max-width:520px;width:100%;display:flex;flex-direction:column;gap:12px;text-align:left}
#mp h2{font-size:22px;font-weight:400;margin:0;text-align:center}
#mp .code{font-size:34px;letter-spacing:.18em;text-align:center;margin:0}
#mp label{font-size:12px;opacity:.8;display:block}
#mp small,#mp .mut{font-size:12px;opacity:.8}
#mp .card2{background:rgba(255,243,224,.08);border-radius:14px;padding:12px;display:flex;flex-direction:column;gap:8px}
#mp .row{display:flex;gap:8px;flex-wrap:wrap;align-items:center}
#mp .row.sp{justify-content:space-between;flex-wrap:nowrap}
#mp .row.c{justify-content:center}
#mp .grow{flex:1;min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
#mp button{width:auto;height:42px;padding:0 14px;font-size:14px;border-radius:12px;background:rgba(255,243,224,.14);color:#fff3e0}
#mp button.s{height:34px;padding:0 10px;font-size:12px;border-radius:10px}
#mp button.pri{background:var(--p1);color:#2a1a00}
#mp button.red{background:#ff5a4d;color:#fff}
#mp button.on{background:var(--p1);color:#2a1a00}
#mp button:disabled{opacity:.4}
#mp input[type=text],#mp input[type=email],#mp input[type=password]{font:inherit;font-size:16px;padding:10px 12px;border-radius:10px;border:0;background:rgba(255,255,255,.95);color:#2a1a00;min-width:0;width:100%;user-select:text;-webkit-user-select:text}
#mp input.cd{text-transform:uppercase;letter-spacing:.2em;text-align:center;width:130px}
#mp .dot{display:inline-block;width:12px;height:12px;border-radius:50%;border:1.5px solid rgba(255,255,255,.5);vertical-align:-1px;margin-right:6px}
#mp .slot{background:rgba(0,0,0,.25);border-radius:10px;padding:8px 10px;font-size:13px;min-height:36px;display:flex;align-items:center;gap:6px}
#mp .slot.e{opacity:.5;font-style:italic}
#mp .t0{border-left:4px solid #4aa3ff}
#mp .t1{border-left:4px solid #ff5a4d}
#mp .warn{color:#ffd23f;font-size:13px}
#mp .sep{text-align:center;font-size:12px;opacity:.6;margin:2px 0}
#mp .acct{font-size:12px;opacity:.85;text-align:center}
#mp button.link{background:none;text-decoration:underline;height:32px;padding:0;font-size:13px;opacity:.85}
#mp button.gg{background:#fff;color:#2a1a00}
#toast{position:fixed;left:50%;transform:translateX(-50%);bottom:calc(env(safe-area-inset-bottom,0px) + 96px);background:rgba(26,22,48,.97);color:#fff3e0;padding:10px 16px;border-radius:12px;font-size:13px;z-index:9;display:none;max-width:86vw;text-align:center;border:1px solid rgba(255,255,255,.25)}
`;
  document.head.appendChild(css);

  /* ---------- adaptador: Firebase real ---------- */
  function makeFirebase(cfg) {
    let M = null, db = null, Au = null, auth = null;
    const norm = u => u ? { uid: u.uid, email: (u.email || '').toLowerCase(), name: u.displayName || '', verified: !!u.emailVerified, provider: (u.providerData || []).some(p => p.providerId === 'google.com') ? 'google' : 'senha' } : null;
    return {
      async init() {
        const base = 'https://www.gstatic.com/firebasejs/10.14.1/';
        const [A, A2, D] = await Promise.all([import(base + 'firebase-app.js'), import(base + 'firebase-auth.js'), import(base + 'firebase-database.js')]);
        M = D; Au = A2;
        const app = A.initializeApp(cfg);
        auth = Au.getAuth(app);
        db = D.getDatabase(app);
      },
      auth: {
        user: async () => { await auth.authStateReady(); return norm(auth.currentUser); },
        google: async () => norm((await Au.signInWithPopup(auth, new Au.GoogleAuthProvider())).user),
        signIn: async (e, p) => norm((await Au.signInWithEmailAndPassword(auth, e, p)).user),
        signUp: async (e, p, n) => {
          const c = await Au.createUserWithEmailAndPassword(auth, e, p);
          try { if (n) await Au.updateProfile(c.user, { displayName: n }); await Au.sendEmailVerification(c.user); } catch (x) { console.warn(x); }
          return norm(c.user);
        },
        reset: e => Au.sendPasswordResetEmail(auth, e),
        verifyMail: () => Au.sendEmailVerification(auth.currentUser),
        refresh: async () => { await auth.currentUser.reload(); await auth.currentUser.getIdToken(true); return norm(auth.currentUser); },
        signOut: () => Au.signOut(auth)
      },
      set: (p, v) => M.set(M.ref(db, p), v),
      update: (p, v) => M.update(M.ref(db, p), v),
      remove: p => M.remove(M.ref(db, p)),
      get: async p => (await M.get(M.ref(db, p))).val(),
      push: async (p, v) => (await M.push(M.ref(db, p), v)).key,
      on: (p, cb) => M.onValue(M.ref(db, p), s => cb(s.val())),
      onAdd: (p, cb, after) => {
        const r = M.ref(db, p);
        const q = after ? M.query(r, M.orderByKey(), M.startAfter(after)) : r;
        return M.onChildAdded(q, s => cb(s.key, s.val()));
      },
      onDisc: (p, v) => { const d = M.onDisconnect(M.ref(db, p)); return v === null ? d.remove() : d.set(v); },
      onConn: cb => M.onValue(M.ref(db, '.info/connected'), s => cb(s.val() === true))
    };
  }

  /* ---------- adaptador: simulado (testes locais, ?mock=1; usa localStorage entre abas) ---------- */
  function makeMock() {
    const KEY = 'pgmock';
    const AK = 'pgmock-auth';
    let cur = null; try { cur = JSON.parse(sessionStorage.getItem('pguser') || 'null'); } catch (e) { }
    const uidOf = e => 'u_' + e.replace(/[^a-z0-9]/gi, '_');
    const rdA = () => { try { return JSON.parse(localStorage.getItem(AK) || '{}'); } catch (e) { return {}; } };
    const wrA = d => localStorage.setItem(AK, JSON.stringify(d));
    const setCur = u => { cur = u; try { u ? sessionStorage.setItem('pguser', JSON.stringify(u)) : sessionStorage.removeItem('pguser'); } catch (e) { } return u; };
    window.__mockVerify = e => { const A = rdA(); if (A[e]) { A[e].verified = true; wrA(A); } };
    const read = () => { try { return JSON.parse(localStorage.getItem(KEY) || '{}'); } catch (e) { return {}; } };
    const save = d => localStorage.setItem(KEY, JSON.stringify(d));
    const ks = p => p.split('/').filter(Boolean);
    const get = (d, p) => { let o = d; for (const k of ks(p)) { if (o == null || typeof o !== 'object' || !(k in o)) return null; o = o[k]; } return o === undefined ? null : o; };
    const strip = v => { if (v && typeof v === 'object') { for (const k of Object.keys(v)) { if (v[k] === null || v[k] === undefined) delete v[k]; else strip(v[k]); } } return v; };
    const prune = o => { for (const k of Object.keys(o)) { const v = o[k]; if (v && typeof v === 'object' && !Array.isArray(v)) { prune(v); if (!Object.keys(v).length) delete o[k]; } } };
    const put = (d, p, v) => { const a = ks(p); let o = d; for (let i = 0; i < a.length - 1; i++) { if (o[a[i]] == null || typeof o[a[i]] !== 'object') o[a[i]] = {}; o = o[a[i]]; } const k = a[a.length - 1]; if (v == null) delete o[k]; else o[k] = strip(JSON.parse(JSON.stringify(v))); prune(d); };
    const subs = new Set(); let cnt = 0; const disc = [];
    function fire() {
      const d = read();
      for (const s of [...subs]) {
        if (s.t === 'v') { const v = get(d, s.p), j = JSON.stringify(v); if (j !== s.j) { s.j = j; s.cb(v); } }
        else { const v = get(d, s.p) || {}; for (const k of Object.keys(v).sort()) { if (s.seen.has(k)) continue; s.seen.add(k); if (s.after && k <= s.after) continue; s.cb(k, v[k]); } }
      }
    }
    addEventListener('storage', e => { if (e.key === KEY) fire(); });
    addEventListener('pagehide', () => { const d = read(); for (const [p, v] of disc) put(d, p, v); save(d); });
    const later = () => setTimeout(fire, 0);
    return {
      init: async () => { },
      auth: {
        user: async () => cur,
        google: async () => {
          const e = (prompt('E-mail do Google (simulado):') || '').trim().toLowerCase();
          if (!e) throw { code: 'auth/popup-closed-by-user' };
          return setCur({ uid: uidOf(e), email: e, name: e.split('@')[0], verified: true, provider: 'google' });
        },
        signIn: async (e, p) => {
          e = e.toLowerCase(); const a = rdA()[e];
          if (!a || a.pw !== p) throw { code: 'auth/invalid-credential' };
          return setCur({ uid: uidOf(e), email: e, name: a.name, verified: !!a.verified, provider: 'senha' });
        },
        signUp: async (e, p, n) => {
          e = e.toLowerCase(); const A = rdA();
          if (A[e]) throw { code: 'auth/email-already-in-use' };
          if (p.length < 6) throw { code: 'auth/weak-password' };
          A[e] = { pw: p, name: n || '', verified: false }; wrA(A);
          return setCur({ uid: uidOf(e), email: e, name: n || '', verified: false, provider: 'senha' });
        },
        reset: async () => { }, verifyMail: async () => { },
        refresh: async () => { const a = rdA()[cur.email]; if (a && a.verified) cur.verified = true; return setCur(cur); },
        signOut: async () => { setCur(null); }
      },
      set: async (p, v) => { const d = read(); put(d, p, v); save(d); later(); },
      update: async (p, o) => { const d = read(); for (const k of Object.keys(o)) put(d, p + '/' + k, o[k]); save(d); later(); },
      remove: async p => { const d = read(); put(d, p, null); save(d); later(); },
      get: async p => get(read(), p),
      push: async (p, v) => { const d = read(); const k = String(Date.now()).padStart(14, '0') + '-' + String(++cnt).padStart(5, '0') + (cur ? cur.uid : 'x'); put(d, p + '/' + k, v); save(d); later(); return k; },
      on: (p, cb) => { const s = { t: 'v', p, cb, j: undefined }; subs.add(s); later(); return () => subs.delete(s); },
      onAdd: (p, cb, after) => { const s = { t: 'a', p, cb, after, seen: new Set() }; subs.add(s); later(); return () => subs.delete(s); },
      onDisc: async (p, v) => { disc.push([p, v]); },
      onConn: cb => { setTimeout(() => cb(true), 0); return () => { }; }
    };
  }

  /* ---------- estado ---------- */
  let db = null, uid = null, code = null, isHost = false, role = 'p';
  let S = { meta: null, pl: {}, req: {}, sp: {}, pres: {} };
  let subs = [], evUn = null, liveUn = null, unList = null;
  let inMatch = false, starting = false, myGid = 0, lobbyOn = false, wasIn = false, lastCnt = -1;
  const root = $('mp');
  const P_ = s => 'rooms/' + code + '/' + s;
  const fmtLabel = f => (FMT.find(x => x[0] === f) || [0, f])[1];
  const sizeOf = m => SZ[m.fmt] || 1;
  const safe = pr => Promise.resolve(pr).catch(e => { console.warn(e); return null; });

  function toast(msg) {
    const t = $('toast'); t.textContent = msg; t.style.display = 'block';
    clearTimeout(toast.t); toast.t = setTimeout(() => { t.style.display = 'none'; }, 3800);
  }
  const getName = () => { try { return localStorage.getItem('pgname') || ''; } catch (e) { return ''; } };
  const saveName = n => { try { localStorage.setItem('pgname', n); } catch (e) { } };
  const cleanName = s => (s || '').replace(/[^\p{L}\p{N} _.-]/gu, '').trim().slice(0, 12) || 'Jogador';

  mpHold = () => root.style.display === 'block';
  const openMp = () => { root.style.display = 'block'; };
  const closeMp = () => { root.style.display = 'none'; };
  function page() { root.innerHTML = ''; const w = el('div', 'w'); root.appendChild(w); openMp(); return w; }
  const card = () => el('div', 'card2');
  const rowEl = (kids, cls) => { const r = el('div', 'row' + (cls ? ' ' + cls : '')); kids.forEach(k => r.appendChild(k)); return r; };
  function btn(txt, fn, cls) { const b = el('button', cls || null, txt); b.onclick = fn; return b; }
  function chips(parent, label, items, get, set) {
    parent.appendChild(el('label', null, label));
    const g = el('div', 'row'), bs = [];
    const mark = () => bs.forEach(([b, v]) => b.classList.toggle('on', v === get()));
    items.forEach(([v, t]) => { const b = el('button', null, t); b.onclick = () => { set(v); mark(); }; bs.push([b, v]); g.appendChild(b); });
    mark(); parent.appendChild(g);
  }

  // 'ok' | 'cfg' (Firebase não configurado) | 'err' (sem conexão)
  async function initDb() {
    if (db) return 'ok';
    try {
      if (MOCK) { db = makeMock(); await db.init(); return 'ok'; }
      if (!CFG || !CFG.apiKey || /COLE|YOUR|XXXX/i.test(CFG.apiKey)) return 'cfg';
      db = makeFirebase(CFG); await db.init(); return 'ok';
    } catch (e) { db = null; console.warn(e); return 'err'; }
  }
  const ensureDb = async () => !!(db && uid);

  /* ---------- conta: entrar, cadastrar, aprovação ---------- */
  let acct = null, isAdmin = false, selfUn = null, homeUns = [], admTab = 'pending', onPending = false;
  const ERR = {
    'auth/invalid-credential': 'E-mail ou senha incorretos.', 'auth/wrong-password': 'E-mail ou senha incorretos.', 'auth/user-not-found': 'E-mail ou senha incorretos.',
    'auth/invalid-email': 'E-mail inválido.', 'auth/email-already-in-use': 'Este e-mail já está cadastrado. Toque em Entrar.',
    'auth/weak-password': 'A senha precisa ter pelo menos 6 caracteres.', 'auth/missing-password': 'Digite a senha.',
    'auth/network-request-failed': 'Sem conexão com a internet.', 'auth/too-many-requests': 'Muitas tentativas. Aguarde um pouco e tente de novo.',
    'auth/popup-blocked': 'O navegador bloqueou a janela do Google. Libere pop-ups para este site e tente de novo.',
    'auth/unauthorized-domain': 'O endereço deste site ainda não foi autorizado no Firebase (veja FIREBASE.md).',
    'auth/operation-not-allowed': 'Esse tipo de login ainda não foi ativado no Firebase (veja FIREBASE.md).',
    'auth/account-exists-with-different-credential': 'Já existe uma conta com este e-mail usando outro método de login.'
  };
  const errMsg = e => ERR[(e && e.code) || ''] || ('Erro: ' + ((e && (e.code || e.message)) || 'tente de novo'));
  const fmtDate = t => { try { return new Date(t).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }); } catch (e) { return ''; } };

  function stopList() {
    if (unList) { unList(); unList = null; }
    homeUns.forEach(u => { try { u(); } catch (e) { } }); homeUns = [];
  }
  function toMenu() { stopList(); closeMp(); $('home').style.display = 'grid'; }

  async function startMp(prefill) {
    stopList(); onPending = false;
    const w = page(); w.appendChild(rowEl([btn('← Voltar', toMenu)])); w.appendChild(el('h2', null, 'Multiplayer'));
    w.appendChild(el('div', 'mut', 'Conectando…'));
    const r = await initDb();
    if (r !== 'ok') {
      const w2 = page(); w2.appendChild(rowEl([btn('← Voltar', toMenu)])); w2.appendChild(el('h2', null, 'Multiplayer'));
      const c = card();
      c.appendChild(el('div', 'warn', r === 'cfg' ? 'O servidor do multiplayer ainda não foi configurado. Veja o arquivo FIREBASE.md.' : 'Não foi possível conectar ao servidor. Verifique a internet e tente de novo.'));
      if (r === 'err') c.appendChild(btn('Tentar de novo', () => startMp(prefill), 'pri'));
      w2.appendChild(c); return;
    }
    let u = null; try { u = await db.auth.user(); } catch (e) { console.warn(e); }
    if (!u) return screenAuth(prefill);
    afterLogin(u, prefill);
  }

  async function afterLogin(u, prefill) {
    acct = u; uid = u.uid; isAdmin = u.email === ADMIN_EMAIL && u.verified;
    if (u.email === ADMIN_EMAIL && !u.verified) return screenVerify(u, prefill);
    let rec = null;
    try {
      rec = await db.get('users/' + uid);
      if (!rec) {
        rec = { email: u.email, name: (u.name || u.email.split('@')[0]).slice(0, 60), prov: u.provider, status: isAdmin ? 'approved' : 'pending', ts: Date.now() };
        await db.set('users/' + uid, rec);
      } else if (isAdmin && rec.status !== 'approved') { await db.update('users/' + uid, { status: 'approved' }); rec.status = 'approved'; }
    } catch (e) {
      console.warn(e);
      const w = page(); w.appendChild(el('h2', null, 'Não foi possível verificar seu cadastro'));
      const c = card(); c.appendChild(el('div', 'warn', 'Confira se as regras do Firebase foram publicadas (veja FIREBASE.md) e tente de novo.'));
      c.appendChild(btn('Tentar de novo', () => afterLogin(u, prefill), 'pri')); c.appendChild(btn('Sair da conta', logout));
      w.appendChild(c); return;
    }
    watchSelf();
    if (isAdmin || rec.status === 'approved') return screenHome(prefill);
    if (rec.status === 'blocked') return screenBlocked();
    screenPending();
  }

  // acompanha o próprio cadastro: aprovação libera a tela na hora; bloqueio derruba na hora
  function watchSelf() {
    if (selfUn) { selfUn(); selfUn = null; }
    let last = null;
    selfUn = db.on('users/' + uid + '/status', st => {
      const prev = last; last = st;
      if (isAdmin) return;
      if (st === 'approved' && onPending) { onPending = false; toast('Seu acesso foi aprovado!'); screenHome(); }
      else if (st === 'blocked' && prev !== 'blocked' && prev !== null) { leaveRoom({ quiet: true }); screenBlocked(); }
    });
  }

  async function logout() {
    leaveRoom({ quiet: true }); stopList(); onPending = false;
    if (selfUn) { selfUn(); selfUn = null; }
    try { if (db) await db.auth.signOut(); } catch (e) { console.warn(e); }
    acct = null; uid = null; isAdmin = false;
    closeMp(); $('home').style.display = 'grid'; toast('Você saiu da conta.');
  }

  function screenAuth(prefill, mode) {
    mode = mode || 'in'; stopList(); onPending = false;
    const w = page();
    w.appendChild(rowEl([btn('← Voltar', toMenu)]));
    w.appendChild(el('h2', null, mode === 'in' ? 'Entrar' : 'Criar conta'));
    w.appendChild(el('div', 'acct', 'Para jogar online é preciso ter uma conta aprovada pelo administrador.'));
    let busy = false;
    const run = async fn => {
      if (busy) return; busy = true;
      try { const u = await fn(); if (u) { busy = false; afterLogin(u, prefill); return; } }
      catch (e) { const c = (e && e.code) || ''; if (c !== 'auth/popup-closed-by-user' && c !== 'auth/cancelled-popup-request') toast(errMsg(e)); }
      busy = false;
    };
    const g = card(); g.appendChild(btn('Continuar com Google', () => run(() => db.auth.google()), 'gg')); w.appendChild(g);
    w.appendChild(el('div', 'sep', '— ou com e-mail e senha —'));
    const c = card();
    c.appendChild(rowEl([btn('Entrar', () => screenAuth(prefill, 'in'), mode === 'in' ? 'on' : ''), btn('Cadastrar', () => screenAuth(prefill, 'up'), mode === 'up' ? 'on' : '')]));
    let ni = null;
    if (mode === 'up') { c.appendChild(el('label', null, 'Seu nome')); ni = el('input'); ni.type = 'text'; ni.maxLength = 30; ni.placeholder = 'Como quer ser chamado'; ni.autocomplete = 'name'; c.appendChild(ni); }
    c.appendChild(el('label', null, 'E-mail')); const ei = el('input'); ei.type = 'email'; ei.autocomplete = 'email'; ei.placeholder = 'voce@exemplo.com'; ei.autocapitalize = 'none'; c.appendChild(ei);
    c.appendChild(el('label', null, mode === 'up' ? 'Senha (mínimo 6 caracteres)' : 'Senha')); const pi = el('input'); pi.type = 'password'; pi.autocomplete = mode === 'up' ? 'new-password' : 'current-password'; c.appendChild(pi);
    const go = () => {
      const em = ei.value.trim().toLowerCase(), pw = pi.value;
      if (!/^\S+@\S+\.\S+$/.test(em)) return toast('Digite um e-mail válido.');
      if (!pw) return toast('Digite a senha.');
      if (mode === 'up') { if (pw.length < 6) return toast('A senha precisa ter pelo menos 6 caracteres.'); return run(() => db.auth.signUp(em, pw, (ni.value || '').trim().slice(0, 30))); }
      return run(() => db.auth.signIn(em, pw));
    };
    pi.onkeydown = ev => { if (ev.key === 'Enter') go(); };
    c.appendChild(btn(mode === 'in' ? 'Entrar' : 'Criar conta', go, 'pri'));
    if (mode === 'in') c.appendChild(btn('Esqueci minha senha', async () => {
      const em = ei.value.trim().toLowerCase(); if (!/^\S+@\S+\.\S+$/.test(em)) return toast('Digite seu e-mail acima primeiro.');
      try { await db.auth.reset(em); toast('Se o e-mail estiver cadastrado, enviamos um link para criar nova senha.'); } catch (e) { toast(errMsg(e)); }
    }, 'link'));
    else c.appendChild(el('small', null, 'Depois do cadastro, o administrador precisa aprovar seu acesso. Você verá a liberação aqui, sem precisar refazer nada.'));
    w.appendChild(c);
  }

  function screenVerify(u, prefill) {
    stopList();
    const w = page(); w.appendChild(el('h2', null, 'Confirme seu e-mail'));
    const c = card();
    c.appendChild(el('div', null, 'Para usar a conta de administrador com e-mail e senha, é preciso confirmar o endereço ' + u.email + '. Enviamos um link para a sua caixa de entrada (veja também o spam).'));
    c.appendChild(el('small', null, 'Dica: entrar com o Google dispensa esta etapa.'));
    c.appendChild(btn('Já confirmei', async () => {
      try { const u2 = await db.auth.refresh(); if (u2.verified) afterLogin(u2, prefill); else toast('Ainda não confirmado. Abra o link do e-mail e toque aqui de novo.'); } catch (e) { toast(errMsg(e)); }
    }, 'pri'));
    c.appendChild(btn('Reenviar e-mail', async () => { try { await db.auth.verifyMail(); toast('E-mail reenviado.'); } catch (e) { toast(errMsg(e)); } }));
    c.appendChild(btn('Sair da conta', logout));
    w.appendChild(c);
  }

  function screenPending() {
    stopList(); onPending = true;
    const w = page(); w.appendChild(rowEl([btn('← Voltar', toMenu)])); w.appendChild(el('h2', null, 'Aguardando aprovação'));
    const c = card();
    c.appendChild(el('div', null, 'Seu cadastro (' + acct.email + ') foi enviado. Assim que o administrador aprovar, o multiplayer é liberado aqui automaticamente.'));
    c.appendChild(el('small', null, 'Enquanto isso, o Single Player já está disponível.'));
    c.appendChild(btn('Sair da conta', logout));
    w.appendChild(c);
  }

  function screenBlocked() {
    stopList(); onPending = false; lobbyOn = false;
    const w = page(); w.appendChild(rowEl([btn('← Voltar', toMenu)])); w.appendChild(el('h2', null, 'Acesso bloqueado'));
    const c = card();
    c.appendChild(el('div', null, 'O administrador bloqueou o acesso desta conta (' + (acct ? acct.email : '') + ') ao multiplayer. O Single Player continua liberado.'));
    c.appendChild(btn('Sair da conta', logout));
    w.appendChild(c);
  }

  /* ---------- administração ---------- */
  function screenAdmin() {
    if (!isAdmin) return;
    stopList();
    const w = page();
    w.appendChild(rowEl([btn('← Voltar', () => screenHome())]));
    w.appendChild(el('h2', null, 'Administração'));
    w.appendChild(el('div', 'acct', 'Aceite ou bloqueie o acesso de cada usuário ao multiplayer. A mudança vale na hora.'));
    const tabs = el('div', 'row c'); w.appendChild(tabs);
    const list = el('div', 'card2'); w.appendChild(list);
    let data = {};
    const setSt = async (id, st, nome) => {
      try { await db.update('users/' + id, { status: st }); toast(nome + (st === 'approved' ? ' liberado.' : ' bloqueado.')); } catch (e) { console.warn(e); toast('Não foi possível alterar. Confira as regras do Firebase.'); }
    };
    const render = () => {
      const us = Object.entries(data || {}).map(([id, u]) => Object.assign({ id }, u)).filter(u => u.id !== uid && u.email !== ADMIN_EMAIL);
      const by = { pending: [], approved: [], blocked: [] };
      us.forEach(u => (by[u.status] || by.pending).push(u));
      const names = { pending: 'Pendentes', approved: 'Aprovados', blocked: 'Bloqueados' };
      tabs.innerHTML = '';
      for (const k of ['pending', 'approved', 'blocked']) tabs.appendChild(btn(names[k] + ' (' + by[k].length + ')', () => { admTab = k; render(); }, admTab === k ? 'on' : ''));
      list.innerHTML = '';
      const arr = by[admTab].sort((a, b) => (b.ts || 0) - (a.ts || 0));
      if (!arr.length) list.appendChild(el('small', null, admTab === 'pending' ? 'Nenhum cadastro aguardando aprovação.' : 'Ninguém nesta lista.'));
      for (const u of arr) {
        const r = el('div', 'slot'); const t = el('div', 'grow');
        t.appendChild(el('div', null, u.name || u.email));
        t.appendChild(el('small', null, u.email + ' · ' + (u.prov === 'google' ? 'Google' : 'e-mail/senha') + ' · ' + fmtDate(u.ts)));
        t.style.whiteSpace = 'normal'; r.appendChild(t);
        const nome = u.name || u.email;
        if (admTab !== 'approved') r.appendChild(btn(admTab === 'blocked' ? 'Desbloquear' : '✅ Aceitar', () => setSt(u.id, 'approved', nome), 's pri'));
        if (admTab !== 'blocked') r.appendChild(btn('⛔ Bloquear', () => setSt(u.id, 'blocked', nome), 's red'));
        list.appendChild(r);
      }
    };
    render();
    homeUns.push(db.on('users', v => { data = v || {}; render(); }));
  }

  /* ---------- telas: início ---------- */
  async function screenHome(prefill) {
    stopList(); lobbyOn = false; onPending = false;
    const w = page();
    w.appendChild(rowEl([btn('← Voltar', toMenu), btn('Sair da conta', logout, 's')], 'sp'));
    w.appendChild(el('h2', null, 'Multiplayer'));
    w.appendChild(el('div', 'acct', '👤 ' + (acct ? (acct.name || acct.email) + (acct.name ? ' · ' + acct.email : '') : '')));
    if (isAdmin) {
      const ab = btn('🛠 Administração', () => screenAdmin(), 's'); ab.style.alignSelf = 'center'; w.appendChild(ab);
      homeUns.push(db.on('users', v => {
        const n = Object.values(v || {}).filter(u => u && u.status === 'pending').length;
        ab.textContent = '🛠 Administração' + (n ? ' · ' + n + ' pendente' + (n > 1 ? 's' : '') : '');
        ab.className = 's' + (n ? ' pri' : '');
      }));
    }
    const c1 = card(); c1.appendChild(el('label', null, 'Seu nome no jogo'));
    const ni = el('input'); ni.type = 'text'; ni.maxLength = 12; ni.placeholder = 'Jogador'; ni.value = getName() || (acct && acct.name ? cleanName(acct.name) : ''); c1.appendChild(ni); w.appendChild(c1);
    const nm = () => { const n = cleanName(ni.value); saveName(n); return n; };

    const c2 = card();
    c2.appendChild(btn('➕ Criar sala', async () => { if (await ensureDb()) screenCreate(nm); }, 'pri'));
    w.appendChild(c2);

    const c3 = card(); c3.appendChild(el('label', null, 'Entrar com o código da sala'));
    const ci = el('input', 'cd'); ci.type = 'text'; ci.maxLength = 5; ci.placeholder = 'ABCDE'; ci.autocapitalize = 'characters'; if (prefill) ci.value = prefill.toUpperCase();
    c3.appendChild(rowEl([ci, btn('Entrar', () => joinRoom(ci.value, 'p', nm()), 'pri'), btn('👁 Assistir', () => joinRoom(ci.value, 's', nm()))]));
    c3.appendChild(el('small', null, 'Ao entrar, o criador da sala precisa aceitar você. Quem assiste não joga, só observa.'));
    w.appendChild(c3);

    const c4 = card(); c4.appendChild(el('label', null, 'Salas abertas'));
    const list = el('div', 'card2'); list.style.padding = '0'; list.style.background = 'none';
    c4.appendChild(list); w.appendChild(c4);
    unList = db.on('lobby', v => {
      list.innerHTML = '';
      const ents = Object.entries(v || {}).filter(([c, r]) => r && r.v === VER && r.hn && Date.now() - r.ts < 10800000);
      if (!ents.length) { list.appendChild(el('small', null, 'Nenhuma sala aberta agora. Crie a sua!')); return; }
      for (const [c, r] of ents) {
        const full = r.cnt >= r.max;
        const t = el('div', 'grow', r.hn + ' · ' + fmtLabel(r.fmt) + ' · ' + r.cnt + '/' + r.max);
        const row = rowEl([t, btn(full ? 'Cheia' : 'Entrar', () => joinRoom(c, 'p', nm()), 's' + (full ? '' : ' pri')), btn('👁', () => joinRoom(c, 's', nm()), 's')], 'sp');
        row.querySelector('button').disabled = full;
        list.appendChild(el('div', 'slot')).appendChild(row).style.width = '100%';
      }
    });
  }

  /* ---------- telas: criar sala ---------- */
  function screenCreate(nm) {
    const o = { fmt: '1v1', tm: 'manual', sec: 30, map: mapSel, spec: 1, pub: 1 };
    const w = page();
    w.appendChild(rowEl([btn('← Voltar', () => screenHome())]));
    w.appendChild(el('h2', null, 'Criar sala'));
    const c = card();
    chips(c, 'Formato da partida', FMT, () => o.fmt, v => { o.fmt = v; });
    chips(c, 'Montagem dos times', [['manual', 'Eu escolho os times'], ['random', 'Sortear']], () => o.tm, v => { o.tm = v; });
    chips(c, 'Tempo de cada turno (para ajustar e atirar)', [[10, '10 s'], [15, '15 s'], [20, '20 s'], [30, '30 s']], () => o.sec, v => { o.sec = v; });
    chips(c, 'Mapa', THEMES.map((T, i) => [i, T.n]), () => o.map, v => { o.map = v; });
    chips(c, 'Aparecer na lista de salas abertas', [[1, 'Sim'], [0, 'Não (só por código)']], () => o.pub, v => { o.pub = v; });
    chips(c, 'Permitir espectadores', [[1, 'Sim'], [0, 'Não']], () => o.spec, v => { o.spec = v; });
    w.appendChild(c);
    w.appendChild(btn('Criar sala', () => createRoom(o, nm()), 'pri'));
  }

  const ALPHA = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  const genCode = () => Array.from({ length: 5 }, () => ALPHA[Math.floor(Math.random() * ALPHA.length)]).join('');

  async function createRoom(o, name) {
    try {
      let c = genCode();
      for (let i = 0; i < 5 && await db.get('rooms/' + c + '/meta'); i++) c = genCode();
      const size = SZ[o.fmt];
      await db.set('rooms/' + c + '/meta', { host: uid, hn: name, v: VER, fmt: o.fmt, tm: o.tm, sec: o.sec, map: o.map, pub: o.pub, spec: o.spec, st: 'lobby', gid: 0, ts: Date.now() });
      await db.set('rooms/' + c + '/pl/' + uid, { n: name, veh: sel[0], c: colSel[0].c, c2: colSel[0].c2 || null });
      if (o.pub) await db.set('lobby/' + c, { host: uid, hn: name, fmt: o.fmt, cnt: 1, max: size * 2, ts: Date.now(), v: VER });
      enterRoom(c, true, 'p');
    } catch (e) { console.warn(e); toast('Não foi possível criar a sala (confira as regras do Firebase).'); }
  }

  /* ---------- entrar em sala ---------- */
  async function joinRoom(c, want, name) {
    c = (c || '').trim().toUpperCase();
    if (c.length < 4) return toast('Digite o código da sala.');
    if (!await ensureDb()) return;
    try {
      const meta = await db.get('rooms/' + c + '/meta');
      if (!meta) return toast('Sala não encontrada.');
      if (meta.v !== VER) return toast('Essa sala usa outra versão (' + meta.v + '). Recarregue a página para atualizar.');
      if (want === 's') {
        if (!meta.spec) return toast('Esta sala não permite espectadores.');
        return enterRoom(c, false, 's', name);
      }
      const pl = (await db.get('rooms/' + c + '/pl')) || {};
      if (pl[uid]) return enterRoom(c, meta.host === uid, 'p', name);
      if (meta.st === 'playing') return toast('A partida já começou. Você pode assistir.');
      if (Object.keys(pl).length >= sizeOf(meta) * 2) return toast('Sala cheia.');
      const ts = Date.now();
      await db.set('rooms/' + c + '/req/' + uid, { n: name, veh: sel[0], c: colSel[0].c, c2: colSel[0].c2 || null, ts });
      db.onDisc('rooms/' + c + '/req/' + uid, null);
      screenWaiting(c, ts);
    } catch (e) { console.warn(e); toast('Erro ao entrar na sala.'); }
  }

  function screenWaiting(c, ts) {
    stopList();
    const w = page(); let uns = [];
    const stop = () => { uns.forEach(u => { try { u(); } catch (e) { } }); uns = []; };
    w.appendChild(el('h2', null, 'Sala ' + c));
    const cd = card(); cd.appendChild(el('div', 'mut', 'Pedido enviado. Aguardando o criador da sala aceitar você…'));
    w.appendChild(cd);
    w.appendChild(btn('Cancelar', () => { stop(); safe(db.remove('rooms/' + c + '/req/' + uid)); screenHome(); }, 'red'));
    uns.push(db.on('rooms/' + c + '/pl/' + uid, v => { if (v) { stop(); enterRoom(c, false, 'p'); } }));
    uns.push(db.on('rooms/' + c + '/den/' + uid, v => { if (v && v.ts === ts) { stop(); safe(db.remove('rooms/' + c + '/req/' + uid)); screenHome(); toast('O criador recusou seu pedido.'); } }));
    uns.push(db.on('rooms/' + c + '/meta', v => { if (!v) { stop(); screenHome(); toast('A sala foi encerrada.'); } }));
  }

  /* ---------- dentro da sala ---------- */
  function enterRoom(c, host, r) {
    leaveRoom({ quiet: true });
    code = c; isHost = host; role = r; S = { meta: null, pl: {}, req: {}, sp: {}, pres: {} };
    wasIn = false; lastCnt = -1; myGid = 0; inMatch = false; starting = false;
    subs.push(db.on(P_('meta'), v => { S.meta = v; onMeta(); }));
    subs.push(db.on(P_('pl'), v => { S.pl = v || {}; onChange(); }));
    subs.push(db.on(P_('req'), v => { S.req = v || {}; onChange(); }));
    subs.push(db.on(P_('sp'), v => { S.sp = v || {}; onChange(); }));
    subs.push(db.on(P_('pres'), v => { S.pres = v || {}; }));
    const cu = db.onConn(on => {
      if (!on || !code) return;
      safe(db.set(P_('pres/' + uid), true)); safe(db.onDisc(P_('pres/' + uid), null));
      if (role === 's') { safe(db.set(P_('sp/' + uid), { n: cleanName(getName()) })); safe(db.onDisc(P_('sp/' + uid), null)); }
      if (isHost && S.meta && S.meta.pub && S.meta.st === 'lobby') {
        safe(db.set('lobby/' + code, { host: uid, hn: S.meta.hn, fmt: S.meta.fmt, cnt: Object.keys(S.pl).length || 1, max: sizeOf(S.meta) * 2, ts: Date.now(), v: VER }));
        safe(db.onDisc('lobby/' + code, null));
      }
    });
    subs.push(cu);
    lobbyOn = true;
    const pageW = page(); pageW.appendChild(el('h2', null, 'Entrando na sala…'));
  }

  function leaveRoom(o) {
    o = o || {};
    const c = code;
    subs.forEach(u => { try { u(); } catch (e) { } }); subs = [];
    if (evUn) { evUn(); evUn = null; } if (liveUn) { liveUn(); liveUn = null; }
    if (db && c) {
      safe(db.remove('rooms/' + c + '/pres/' + uid));
      if (role === 's') safe(db.remove('rooms/' + c + '/sp/' + uid));
      const lobbyPhase = S.meta && S.meta.st === 'lobby';
      if (isHost && !o.keep && (lobbyPhase || o.del)) { safe(db.remove('rooms/' + c)); safe(db.remove('lobby/' + c)); }
      else if (role === 'p' && !isHost && lobbyPhase) safe(db.remove('rooms/' + c + '/pl/' + uid));
    }
    code = null; inMatch = false; lobbyOn = false; starting = false; wasIn = false; myGid = 0;
    rt = null;
    if (!o.quiet) { $('end').style.display = 'none'; }
  }

  function onMeta() {
    const m = S.meta;
    if (!m) {
      if (code) { leaveRoom({ quiet: true }); screenHome(); toast('A sala foi encerrada.'); }
      return;
    }
    if (m.st === 'playing' && m.gid !== myGid && !starting) { startMatch(); return; }
    if (m.st === 'lobby' && inMatch) { backToLobby(); return; }
    renderLobby();
  }

  function onChange() {
    if (!code || !S.meta) return;
    if (role === 'p') {
      if (S.pl[uid]) wasIn = true;
      else if (wasIn && !inMatch) { leaveRoom({ quiet: true }); screenHome(); toast('Você foi removido da sala.'); return; }
    }
    if (isHost && S.meta.pub && S.meta.st === 'lobby') {
      const cnt = Object.keys(S.pl).length;
      if (cnt !== lastCnt) { lastCnt = cnt; safe(db.update('lobby/' + code, { cnt })); }
    }
    renderLobby();
  }

  /* ---------- sala (lobby) ---------- */
  function vehLabel(p) { return (MODELS[Math.min(p.veh | 0, MODELS.length - 1)] || { n: '?' }).n; }
  function playerRow(id, p, extra) {
    const r = el('div', 'slot');
    const dot = el('span', 'dot'); dot.style.background = p.c || '#fff';
    const t = el('div', 'grow'); t.appendChild(dot); t.appendChild(document.createTextNode(p.n + (id === S.meta.host ? ' ★' : '') + (id === uid ? ' (você)' : '') + ' · ' + vehLabel(p)));
    r.appendChild(t); (extra || []).forEach(x => r.appendChild(x)); return r;
  }
  function freeSlot(team, size, exceptId) {
    const used = new Set(Object.entries(S.pl).filter(([id, p]) => p.team === team && id !== exceptId).map(([, p]) => p.slot));
    for (let s = 0; s < size; s++) if (!used.has(s)) return s; return -1;
  }
  function assign(id, team, size) {
    const s = freeSlot(team, size, id);
    if (s < 0) return toast('Esse time já está completo.');
    safe(db.update(P_('pl/' + id), { team, slot: s }));
  }

  function renderLobby() {
    if (!S.meta || inMatch || !lobbyOn || starting) return;
    const top = root.scrollTop;
    const m = S.meta, size = sizeOf(m), w = page(); root.scrollTop = top;
    const players = Object.entries(S.pl).map(([id, p]) => [id, p]);
    const need = size * 2;

    w.appendChild(rowEl([btn('← Sair da sala', () => { leaveRoom({}); screenHome(); })]));
    w.appendChild(el('h2', null, 'Sala'));
    w.appendChild(el('div', 'code', code));
    w.appendChild(rowEl([btn('📋 Compartilhar convite', shareInvite)], 'c'));
    const info = card();
    info.appendChild(el('div', 'mut', fmtLabel(m.fmt) + ' · turno de ' + m.sec + ' s · mapa ' + THEMES[m.map].n + ' · times ' + (m.tm === 'random' ? 'sorteados ao iniciar' : 'escolhidos pelo criador') + ' · criador: ' + m.hn));
    w.appendChild(info);

    // jogadores
    const pc = card(); pc.appendChild(el('label', null, 'Jogadores (' + players.length + '/' + need + ')'));
    if (m.tm === 'manual') {
      for (let t = 0; t < 2; t++) {
        pc.appendChild(el('label', null, 'Time ' + (t + 1)));
        for (let s = 0; s < size; s++) {
          const e = players.find(([, p]) => p.team === t && p.slot === s);
          if (e) {
            const extra = isHost ? [btn('↩', () => safe(db.update(P_('pl/' + e[0]), { team: null, slot: null })), 's')] : [];
            const r = playerRow(e[0], e[1], extra); r.classList.add('t' + t); pc.appendChild(r);
          } else { const r = el('div', 'slot e t' + t, '— vaga —'); pc.appendChild(r); }
        }
      }
      const un = players.filter(([, p]) => p.team !== 0 && p.team !== 1);
      if (un.length) {
        pc.appendChild(el('label', null, isHost ? 'Sem time (toque para colocar)' : 'Aguardando o criador colocar em um time'));
        for (const [id, p] of un) {
          const extra = isHost ? [btn('Time 1', () => assign(id, 0, size), 's'), btn('Time 2', () => assign(id, 1, size), 's')] : [];
          pc.appendChild(playerRow(id, p, extra));
        }
      }
    } else {
      for (const [id, p] of players) pc.appendChild(playerRow(id, p, []));
      for (let i = players.length; i < need; i++) pc.appendChild(el('div', 'slot e', '— vaga —'));
    }
    if (isHost) {
      const kicks = players.filter(([id]) => id !== uid);
      if (kicks.length) {
        pc.appendChild(el('label', null, 'Remover jogador'));
        pc.appendChild(rowEl(kicks.map(([id, p]) => btn('✕ ' + p.n, () => kickPlayer(id), 's red'))));
      }
    }
    w.appendChild(pc);

    // pedidos
    if (isHost) {
      const rq = Object.entries(S.req || {});
      if (rq.length) {
        const rc = card(); rc.appendChild(el('label', null, 'Pedidos para entrar'));
        const full = players.length >= need;
        for (const [id, r] of rq) {
          const row = el('div', 'slot');
          const t = el('div', 'grow'); t.textContent = r.n + ' quer entrar'; row.appendChild(t);
          const ok = btn('✅ Aceitar', () => acceptReq(id, r), 's pri'); ok.disabled = full;
          row.appendChild(ok); row.appendChild(btn('❌ Recusar', () => denyReq(id, r), 's red'));
          rc.appendChild(row);
        }
        if (full) rc.appendChild(el('small', 'warn', 'A sala está cheia. Recuse ou remova alguém para aceitar.'));
        w.appendChild(rc);
      }
    }

    const nsp = Object.keys(S.sp || {}).length;
    if (m.spec) w.appendChild(el('div', 'mut', '👁 ' + nsp + (nsp === 1 ? ' espectador' : ' espectadores') + ' na sala'));

    // ações
    if (role === 'p') w.appendChild(btn('🚗 Meu veículo e cores', pickVeh));
    if (isHost) {
      const ready = players.length === need && (m.tm === 'random' || checkTeams(players, size));
      const row = [];
      if (m.tm === 'manual') row.push(btn('🎲 Sortear times agora', () => shuffleTeams(size), null));
      const go = btn('▶ Iniciar partida', hostStart, 'pri'); go.disabled = !ready; row.push(go);
      w.appendChild(rowEl(row));
      if (!ready) w.appendChild(el('small', 'warn', players.length < need ? 'Faltam ' + (need - players.length) + ' jogador(es) para completar a sala.' : 'Coloque cada jogador em um time (' + size + ' por time).'));
    } else if (role === 'p') {
      w.appendChild(el('div', 'mut', m.st === 'playing' ? 'Partida em andamento. Aguarde o criador voltar para a sala.' : 'Aguardando o criador iniciar a partida…'));
    } else {
      w.appendChild(el('div', 'mut', '👁 Você está assistindo. A tela da partida abre quando ela começar.'));
    }
  }

  function checkTeams(players, size) {
    for (let t = 0; t < 2; t++) {
      const slots = players.filter(([, p]) => p.team === t).map(([, p]) => p.slot);
      if (slots.length !== size || new Set(slots).size !== size) return false;
    }
    return true;
  }
  function shuffleTeams(size) {
    const ids = Object.keys(S.pl).sort(() => Math.random() - .5);
    const up = {};
    ids.forEach((id, i) => { up[id + '/team'] = i < size ? 0 : 1; up[id + '/slot'] = i % size; });
    safe(db.update(P_('pl'), up));
  }
  function pickVeh() {
    showPick(1, {
      onBack: () => renderLobby(),
      onDone: i => { safe(db.update(P_('pl/' + uid), { veh: i, c: colSel[0].c, c2: colSel[0].c2 || null })); renderLobby(); }
    });
  }
  async function acceptReq(id, r) {
    // se a cor principal já está em uso na sala, entrega uma cor livre (o jogador pode trocar depois)
    const used = new Set(Object.values(S.pl).map(p => p.c));
    let c = r.c;
    if (used.has(c)) { const f = PAL.find(x => !used.has(x[1])); if (f) c = f[1]; }
    await safe(db.set(P_('pl/' + id), { n: r.n, veh: r.veh | 0, c, c2: r.c2 || null }));
    await safe(db.remove(P_('req/' + id)));
  }
  async function denyReq(id, r) {
    await safe(db.set(P_('den/' + id), { ts: r.ts }));
    await safe(db.remove(P_('req/' + id)));
  }
  async function kickPlayer(id) {
    await safe(db.set(P_('den/' + id), { ts: Date.now() * 2 }));
    await safe(db.remove(P_('pl/' + id)));
  }
  async function shareInvite() {
    const link = location.origin + location.pathname + '?sala=' + code;
    try {
      if (navigator.share) { await navigator.share({ title: 'PowerGun', text: 'Entre na minha sala do PowerGun! Código: ' + code, url: link }); return; }
    } catch (e) { return; }
    try { await navigator.clipboard.writeText(link); toast('Link copiado!'); } catch (e) { toast('Código da sala: ' + code); }
  }

  /* ---------- iniciar partida ---------- */
  async function hostStart() {
    const m = S.meta, size = sizeOf(m), ids = Object.keys(S.pl);
    if (ids.length !== size * 2) return toast('Complete a sala antes de iniciar.');
    try {
      const pls = Object.entries(S.pl);
      if (m.tm === 'random') {
        const sh = ids.sort(() => Math.random() - .5), up = {};
        sh.forEach((id, i) => { up[id + '/team'] = i < size ? 0 : 1; up[id + '/slot'] = i % size; });
        await db.update(P_('pl'), up);
      } else if (!checkTeams(pls, size)) return toast('Coloque cada jogador em um time.');
      await db.remove(P_('g'));
      await db.update(P_('meta'), { st: 'playing', gid: Date.now(), seed: Math.floor(Math.random() * 2147483646) + 1 });
      if (m.pub) safe(db.remove('lobby/' + code));
    } catch (e) { console.warn(e); toast('Não foi possível iniciar a partida.'); }
  }

  async function startMatch() {
    if (starting || !S.meta) return; starting = true;
    const m = S.meta; myGid = m.gid;
    let pl, evs;
    try { pl = (await db.get(P_('pl'))) || {}; } catch (e) { starting = false; return toast('Erro ao carregar a partida.'); }
    const size = sizeOf(m), T = [[], []];
    for (const [id, p] of Object.entries(pl)) if ((p.team === 0 || p.team === 1) && p.slot != null) T[p.team][p.slot] = Object.assign({ uid: id }, p);
    const list = [];
    for (let t = 0; t < 2; t++) for (let s = 0; s < size; s++) {
      const p = T[t][s];
      if (!p) { starting = false; myGid = 0; return toast('Os times não estão completos.'); }
      list.push({ uid: p.uid, n: p.n, m: Math.min(p.veh | 0, MODELS.length - 1), c: p.c, c2: p.c2 || null, t, d: t ? -1 : 1, x: SPAWN[size][t][s] });
    }
    const ord = []; for (let s = 0; s < size; s++) for (let t = 0; t < 2; t++) ord.push(t * size + s);
    const me = list.findIndex(o => o.uid === uid);
    closeMp(); $('pick').style.display = 'none'; $('home').style.display = 'none';
    inMatch = true; lobbyOn = false; qsent = {}; gone = {};
    $('again').textContent = 'Voltar à sala';
    startGame({ seed: m.seed, map: m.map, pl: list, order: ord, me, sec: m.sec });
    // reconstitui o que já aconteceu (quem entra no meio da partida, ou reconecta)
    try { evs = (await db.get(P_('g/ev'))) || {}; } catch (e) { evs = {}; }
    const keys = Object.keys(evs).sort(); let last = null;
    for (const k of keys) {
      const e = evs[k];
      if (e.k === 'r' && e.t === 'x') carve(e.x, e.y, e.r);
      else if (e.k === 't') last = e;
      else if (e.k === 'q' && P[e.p]) { P[e.p].hp = 0; P[e.p].alive = 0; }
    }
    if (last) applySnap(last, true);
    evUn = db.onAdd(P_('g/ev'), (k, e) => onEv(e), keys.length ? keys[keys.length - 1] : null);
    liveUn = db.on(P_('g/live'), onLive);
    starting = false;
  }

  function backToLobby() {
    if (evUn) { evUn(); evUn = null; } if (liveUn) { liveUn(); liveUn = null; }
    inMatch = false; lobbyOn = true; rt = null;
    $('end').style.display = 'none'; cancelAnimationFrame(endRaf);
    renderLobby();
  }

  /* ---------- sincronização durante a partida ---------- */
  netSend = function (msg) {
    if (!db || !code || !inMatch) return;
    msg.u = uid;
    safe(db.push(P_('g/ev'), msg));
  };

  function onEv(e) {
    if (!e || e.u === uid) return;
    if (e.k === 's') {
      if (e.n !== turnN || state !== 'aim' || e.p !== turn) return;
      const t = P[e.p]; if (!t) return;
      t.x = e.x; t.y = e.y; t.d = e.d; t.ang = e.ang; t.w = e.w; pw = e.pw; rt = null; fire(t, true);
    } else if (e.k === 'r') { if (e.n === turnN) onRes(e); }
    else if (e.k === 't') { if (e.n > turnN) applySnap(e); }
    else if (e.k === 'q') onQuitEv(e.p);
  }

  // movimento/mira do jogador da vez (suavizado)
  let rt = null;
  function onLive(v) {
    if (!v || v.u === uid || !inMatch || state !== 'aim' || v.n !== turnN || v.p !== turn) return;
    const t = P[v.p]; if (!t) return;
    t.odo = (t.odo || 0) + Math.min(6, Math.abs(v.x - t.x));
    rt = { p: v.p, x: v.x, y: v.y };
    t.d = v.d; t.ang = v.ang; t.w = v.w; pw = v.pw; t.fuel = v.f;
  }
  (function lerp() {
    if (rt && inMatch && state === 'aim' && rt.p === turn) { const t = P[rt.p]; if (t) { t.x += (rt.x - t.x) * .3; t.y += (rt.y - t.y) * .3; } }
    requestAnimationFrame(lerp);
  })();

  let lastKey = '';
  setInterval(() => {
    if (!inMatch || !db || meIdx < 0 || turn !== meIdx || state !== 'aim') return;
    const t = P[turn];
    const key = [t.x | 0, t.y | 0, t.d, Math.round(t.ang * 2), Math.round(pw), t.w].join();
    if (key === lastKey) return; lastKey = key;
    safe(db.set(P_('g/live'), { u: uid, n: turnN, p: turn, x: t.x, y: t.y, d: t.d, ang: t.ang, pw: pw, w: t.w, f: t.fuel }));
  }, 100);

  /* ---------- quem decide quando alguém some ---------- */
  let qsent = {}, gone = {};
  function arbFor(ex) {
    for (let i = 0; i < P.length; i++) {
      const q = P[i];
      if (i === ex || !q.alive || !q.uid) continue;
      if (i === meIdx || S.pres[q.uid]) return i;
    }
    return -1;
  }
  mpArbiter = () => meIdx >= 0 && arbFor(turn) === meIdx;

  function onQuitEv(p) {
    const q = P[p]; if (!q || !q.alive) return;
    q.hp = 0; q.alive = 0; boom(q.x, q.y - 6, 50); Snd.boom(90);
    if (checkOver()) return;
    if (turn === p && state === 'aim' && arbFor(p) === meIdx) nextTurn();
  }
  setInterval(() => {
    if (!inMatch || !db || meIdx < 0 || state === 'over') return;
    P.forEach((q, i) => {
      if (!q.uid || !q.alive || i === meIdx) return;
      if (S.pres[q.uid]) { gone[i] = 0; return; }
      gone[i] = (gone[i] || 0) + 1;
      if (gone[i] >= 5 && arbFor(i) === meIdx && !qsent[i]) { qsent[i] = 1; netSend({ k: 'q', p: i, n: turnN }); onQuitEv(i); }
    });
  }, 3000);

  /* ---------- sair / fim de partida ---------- */
  mpQuit = function () {
    if (meIdx >= 0 && state !== 'over') netSend({ k: 'q', p: meIdx, n: turnN });
    const stay = S.meta && S.meta.st === 'playing';
    setTimeout(() => { leaveRoom({ keep: stay }); screenHome(); }, 300);
  };
  mpAfter = async function () {
    if (isHost && S.meta) {
      await safe(db.remove(P_('g')));
      await safe(db.update(P_('meta'), { st: 'lobby' }));
      if (S.meta.pub) safe(db.set('lobby/' + code, { host: uid, hn: S.meta.hn, fmt: S.meta.fmt, cnt: Object.keys(S.pl).length, max: sizeOf(S.meta) * 2, ts: Date.now(), v: VER }));
    }
    backToLobby();
  };
  mpExit = function () {
    leaveRoom({ del: isHost });
    $('home').style.display = 'grid';
  };
  $('zq').addEventListener('click', () => {
    const h = document.querySelector('#qm h2'), p = document.querySelector('#qm p');
    if (mp && meIdx < 0) { h.textContent = 'Sair da sala?'; p.textContent = 'Você deixa de assistir a esta partida.'; }
    else if (mp) { h.textContent = 'Sair da partida?'; p.textContent = 'Seu veículo é eliminado e seu time perde um jogador.'; }
    else { h.textContent = 'Sair da partida?'; p.textContent = 'O adversário vence por desistência.'; }
  });

  /* ---------- início ---------- */
  $('mpbtn').addEventListener('click', () => { $('home').style.display = 'none'; startMp(); });
  const inv = new URLSearchParams(location.search).get('sala');
  if (inv) { $('home').style.display = 'none'; startMp(inv); }
  window.__pg = { get S() { return S; }, get uid() { return uid; }, get code() { return code; }, get admin() { return isAdmin; } };
})();
