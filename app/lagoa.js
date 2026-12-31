// A lagoa do celular: a paisagem do inicio (a mesma do app Android, Lagoa.kt).
// Ela e um medidor: cada conta e uma comporta, e o nivel da agua e o que resta do limite de 5 horas. O pato boia
// nele; trabalhando, nada; pedindo voce, sobe no cais; sem limite, dorme no fundo seco. O ceu segue a hora.
/* global SPRITE, tipoPato, el */
'use strict';

const CEUS = {
  noite: { ceu: ['#0b1533', '#152450', '#233a6b', '#3a5784'], longe: '#22395f', perto: '#15293f', mato: '#0f2030', agua: ['#4c8fa8', '#23607c', '#17485f', '#0f3448'], brilho: '#bfe3ea', astro: '#f4e9be', pedra: '#2b3f4e', junta: '#22333f', madeira: '#6b5444', sombra: '#4a392f', nuvem: '#2c4470', texto: '#f3f8f4', noite: true },
  aurora: { ceu: ['#93a2d0', '#c0a0c4', '#f3b09a', '#ffdda8'], longe: '#8e7fa6', perto: '#4f6b7a', mato: '#2f4f55', agua: ['#ffd3ae', '#7fb0b8', '#3f8391', '#276272'], brilho: '#fff1d6', astro: '#fff0b8', pedra: '#5e6c74', junta: '#4c5962', madeira: '#9a7454', sombra: '#6c4e3b', nuvem: '#ffd2bc', texto: '#10272a' },
  dia: { ceu: ['#5fb4dc', '#86cce6', '#b1e0ea', '#ddf2ea'], longe: '#8cc3bc', perto: '#5fa486', mato: '#3c7f62', agua: ['#b9ece4', '#4fb3b5', '#2b8e99', '#1c6d7c'], brilho: '#f2fffb', astro: '#ffe27a', pedra: '#7c9095', junta: '#687c82', madeira: '#b98a5c', sombra: '#87603f', nuvem: '#f7fdfb', texto: '#10272a' },
  tarde: { ceu: ['#2e3a75', '#74427f', '#c05468', '#ffb066'], longe: '#74476f', perto: '#483b5f', mato: '#292e49', agua: ['#ffc08a', '#b96f7e', '#6a5480', '#3c3d66'], brilho: '#ffe8c2', astro: '#ffe3a0', pedra: '#5e5670', junta: '#4d465e', madeira: '#9c6a50', sombra: '#6b4639', nuvem: '#e0707a', texto: '#f3f8f4' },
};
// Nas cores do Claude o ceu nao segue a hora: papel e barro no claro, brasa no escuro, e a agua azul para o nivel saltar.
const PAPEL = { ceu: ['#f5f1e8', '#f3eadd', '#f1e0cf', '#efd3bc'], longe: '#e3bba2', perto: '#cc9477', mato: '#9c6a52', agua: ['#d3e2ef', '#8db2d6', '#6a9bcc', '#4a79a8'], brilho: '#ffffff', astro: '#d97757', pedra: '#b9b2a2', junta: '#a39c8c', madeira: '#a9805f', sombra: '#7a5940', nuvem: '#ffffff', texto: '#1a1918' };
const BRASA = { ceu: ['#1f1e1d', '#292624', '#3b2d27', '#57392d'], longe: '#4a342b', perto: '#35271f', mato: '#251d18', agua: ['#7fa6cc', '#456b92', '#33526f', '#243c54'], brilho: '#d3e2ef', astro: '#f0d9b5', pedra: '#45423c', junta: '#37342f', madeira: '#7a5c48', sombra: '#4f3c30', nuvem: '#5a5248', texto: '#f5f4ef', noite: true };
const BAYER = [[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]];
const pontoDe = (x, y) => (BAYER[y & 3][x & 3] + 0.5) / 16;
const TINTA_PATO = '#1c2a2c';

const misturar = (a, b, f) =>
  '#' + [1, 3, 5].map((i) => { const x = parseInt(a.slice(i, i + 2), 16); return Math.round(x + (parseInt(b.slice(i, i + 2), 16) - x) * f).toString(16).padStart(2, '0'); }).join('');
const temaEscuro = () => { const t = document.documentElement.dataset.tema; return t && t !== 'sistema' ? t === 'escuro' : matchMedia('(prefers-color-scheme: dark)').matches; };
/** O ceu da hora de agora. No tema escuro, o dia tambem escurece: nada de clarao na tela. */
function ceuDeAgora(h = new Date().getHours(), escuro = temaEscuro()) {
  if (document.documentElement.dataset.cores !== 'lagoa') return escuro ? BRASA : PAPEL;
  const p = h >= 5 && h < 8 ? CEUS.aurora : h >= 8 && h < 17 ? CEUS.dia : h >= 17 && h < 19 ? CEUS.tarde : CEUS.noite;
  if (!escuro || p.noite) return p;
  const n = CEUS.noite;
  const r = { astro: p.astro, texto: n.texto };
  for (const k of ['longe', 'perto', 'mato', 'brilho', 'pedra', 'junta', 'madeira', 'sombra', 'nuvem']) r[k] = misturar(p[k], n[k], 0.68);
  for (const k of ['ceu', 'agua']) r[k] = p[k].map((c, i) => misturar(c, n[k][i], 0.68));
  return r;
}

function pincel(g) {
  const r = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y, w, h); };
  const agua = (x0, x1, topo, fim, a) => {
    const fundo = Math.max(1, fim - topo - 1);
    for (let x = x0; x < x1; x++)
      for (let y = topo; y < fim; y++) {
        const f = Math.min(1, (y - topo) / fundo) * 2;
        const k = 1 + Math.min(1, Math.floor(f));
        r(x, y, 1, 1, a[f - Math.floor(f) > pontoDe(x, y) ? k + 1 : k]);
      }
  };
  const crista = (x0, x1, topo, a, t, fase, onda) => {
    for (let x = x0; x < x1; x++) {
      const o = Math.round(Math.sin(x * 0.5 + t * (onda ? 0.5 : 0.2) + fase) * (onda ? 1 : 0.6));
      r(x, topo + Math.min(o, 0), 1, 1, a[0]);
      if (o < 0) r(x, topo, 1, 1, a[1]);
    }
  };
  const pato = (x, y, tipo, esquerda, estado, t, pes) => {
    const p = tipoPato(tipo);
    const dorme = estado === 'dorme' || estado === 'cansado';
    const pede = estado === 'pede';
    const cel = (cx, cy, c) => r(esquerda ? x + 15 - cx : x + cx, y + cy, 1, 1, c);
    SPRITE.forEach((l, cy) =>
      [...l].forEach((ch, cx) => {
        if (ch === '.') return;
        const cabeca = p.cabeca || p.penas;
        if (ch === 'f' || ch === 'g') return pes && cel(cx, cy, p.pe);
        if (ch === 'w') return cel(cx, pede && (t >> 1) % 2 === 0 ? cy - 1 : cy, p.asa);
        if (ch === 'q') return cel(cx, pede && Math.floor(t / 3) % 2 === 0 ? cy + 1 : cy, TINTA_PATO);
        if (ch === 'e') return cel(cx, cy, dorme || t % 37 === 0 ? cabeca : TINTA_PATO);
        cel(cx, cy, { B: cy < 4 ? cabeca : p.penas, b: p.penas, t: p.penas, k: p.bico }[ch] || p.contorno || TINTA_PATO);
      }),
    );
    if (dorme) {
      cel(10, 2, TINTA_PATO);
      cel(11, 2, TINTA_PATO);
      const sobe = Math.floor(t / 6) % 4;
      if (sobe < 3) for (const [zx, zy] of [[14, -4], [15, -4], [16, -4], [15, -3], [14, -2], [15, -2], [16, -2]]) cel(zx, zy - sobe, '#f3f8f4');
    }
    if (pede && t % 8 < 5) for (const k of [-6, -5, -4, -2]) (cel(11, k, '#ff8a3d'), cel(12, k, '#ff8a3d'));
  };
  // a barriga some na agua, com o reflexo embaixo e a esteira de quem nada
  const mergulhar = (x, nivel, a, brilho, esquerda, nada, t, de = 0, ate = 1e4) => {
    for (let i = x; i < x + 16; i++) (i + nivel) & 1 ? r(i, nivel + 1, 1, 1, a[1]) : r(i, nivel, 1, 1, a[0]);
    r(x + 1, nivel + 2, 14, 1, a[1]);
    r(x + 3, nivel + 3, 10, 1, a[2]);
    if (nada) for (let k = 0; k < 4; k++) { const d = 2 + k * 3 + ((t >> 1) % 3); const e = esquerda ? x + 14 + d : x - d; if (e >= de && e <= ate) r(e, nivel + (k % 2), 2, 1, brilho); }
  };
  return { r, agua, crista, pato, mergulhar };
}
const nadando = (e) => e === 'trabalha' || e === 'festa';
const resto = (a, n) => ((a % n) + n) % n;

/** O que nao se mexe e pintado uma vez, ponto por ponto, e reaproveitado enquanto [chave] nao mudar. */
function camadaFixa(g, nome, chave, w, h, pintar) {
  const fixas = (g.fixas ??= {});
  if (fixas[nome]?.chave !== chave) {
    const no = el('canvas');
    no.width = w;
    no.height = h;
    pintar(pincel(no.getContext('2d')));
    fixas[nome] = { chave, no };
  }
  g.drawImage(fixas[nome].no, 0, 0);
}

function pintarLagoa(g, w, h, p, contas, t, livre, comPato) {
  const { r, crista, pato, mergulhar } = pincel(g);
  const cais = h - 32;
  const horizonte = cais - 3;
  camadaFixa(g, 'ceu', `${w}x${h}|${p.ceu}`, w, h, ({ r: f1 }) => {
    for (let y = 0; y < horizonte; y++) {
      const f = (y / horizonte) * (p.ceu.length - 1);
      const i = Math.min(Math.floor(f), p.ceu.length - 2);
      const m = (f - i - 0.5) * 1.9 + 0.5;
      for (let x = 0; x < w; x++) f1(x, y, 1, 1, p.ceu[m > pontoDe(x, y) ? i + 1 : i]);
    }
  });
  const ax = w - 20;
  const ay = horizonte - 21;
  if (p.noite)
    for (let i = 0; i < w / 3; i++) {
      const x = (i * 47 + 13) % w;
      const y = (i * 29 + 5) % (horizonte - 12);
      if (y < 50 && x < livre) continue; // o titulo escrito no ceu fica sem estrelas
      r(x, y, 1, 1, i % 5 ? p.nuvem : p.astro);
      if (i % 11 === 0) { const c = Math.floor(t / 9 + i) % 3 ? p.nuvem : p.brilho; r(x - 1, y, 3, 1, c); r(x, y - 1, 1, 3, c); r(x, y, 1, 1, p.texto); }
    }
  for (let y = -7; y <= 7; y++) for (let x = -7; x <= 7; x++) if (x * x + y * y <= 50 && !(p.noite && (x - 3) ** 2 + (y + 2) ** 2 < 41)) r(ax + x, ay + y, 1, 1, p.astro);
  if (!p.noite)
    for (const [ini, y, v] of [[0, horizonte - 9, 26], [w >> 1, horizonte - 26, 41]]) {
      const x = resto(ini + Math.floor(t / v) + Math.floor((w * 2) / 3), w + 20) - 16;
      if (y < 50 && x < livre) continue;
      for (const [dx, dy, l] of [[3, 0, 5], [1, 1, 10], [0, 2, 14], [2, 3, 9]]) r(x + dx, y + dy, l, 1, p.nuvem);
    }
  for (let x = 0; x < w; x++) {
    const l = Math.round(9 + 4 * Math.sin(x * 0.07 + 0.8) + 2.5 * Math.sin(x * 0.19));
    r(x, horizonte - l, 1, l + 3, p.longe);
    const b = Math.round(5 + 2.5 * Math.sin(x * 0.055 + 3.1) + 1.5 * Math.sin(x * 0.23 + 1));
    r(x, horizonte - b, 1, b + 3, p.perto);
    if (x % 3 !== 1) { const c = 2 + ((x * 7) % 5); r(x, horizonte - c + 2, 1, c, p.mato); }
  }
  for (const x of [4, 7, 9, w - 6, w - 10, Math.floor(w * 0.45), Math.floor(w * 0.45) + 3]) { const c = 9 + ((x * 5) % 6); r(x, horizonte - c + 2, 1, c, p.mato); r(x, horizonte - c - 2, 1, 4, p.sombra); }

  const n = contas.length;
  const borda = (i) => Math.round((i * w) / n);
  const nivel = (c) => (c.uso >= 100 ? h - 4 : Math.round(cais + 6 + ((h - cais - 12) * Math.max(0, c.uso)) / 100));
  const limo = misturar(p.junta, p.mato, 0.45);
  camadaFixa(g, 'muro', `${w}x${h}|${limo}|${p.junta}|${p.pedra}|${p.agua}|${contas.map(nivel)}`, w, h, ({ r: f1, agua }) =>
    contas.forEach((c, i) => {
      const nv = nivel(c);
      for (let y = cais; y < h; y++)
        for (let x = borda(i); x < borda(i + 1); x++) {
          const fiada = Math.floor((y - cais) / 5);
          f1(x, y, 1, 1, y >= cais + 4 && y < nv && pontoDe(x, y) < 0.22 ? limo : (y - cais) % 5 === 4 || (x + (fiada % 2) * 5) % 11 === 0 ? p.junta : p.pedra);
        }
      for (const q of [1, 2, 3]) f1(borda(i + 1) - 7, cais + 6 + Math.floor(((h - cais - 12) * q) / 4), 4, 1, '#e9e2c8');
      agua(borda(i), borda(i + 1), nv, h, p.agua);
    }),
  );
  contas.forEach((c, i) => {
    const x0 = borda(i);
    const x1 = borda(i + 1);
    const nv = nivel(c);
    crista(x0, x1, nv, p.agua, t, i * 2, nadando(c.estado));
    if (c.uso < 100) for (let k = 0; k < 4; k++) { const y = nv + 5 + k * 6; if (y < h - 2) r(x0 + 4 + resto(k * 13 + i * 7 + Math.floor(t / 5) * (k % 2 ? -1 : 1), Math.max(1, x1 - x0 - 11)), y, 3 + (k % 3), 1, p.agua[1]); }
  });
  const claro = misturar(p.madeira, '#ffffff', 0.25);
  r(0, cais, w, 1, claro);
  r(0, cais + 1, w, 2, p.madeira);
  r(0, cais + 3, w, 1, p.sombra);
  for (let x = 5; x < w; x += 9) r(x, cais + 1, 1, 2, p.sombra);
  for (let i = 0; i <= n; i++) {
    const x = Math.min(w - 3, Math.max(0, borda(i) - 1));
    r(x, cais - 3, 1, h, claro);
    r(x + 1, cais - 3, 1, h, p.madeira);
    r(x + 2, cais - 3, 1, h, p.sombra);
    r(x, cais - 4, 3, 1, p.sombra);
  }
  if (!comPato) return;
  contas.forEach((c, i) => {
    const x0 = borda(i) + 3;
    const folga = Math.max(0, borda(i + 1) - 3 - x0 - 16);
    const meio = x0 + (folga >> 1);
    const nv = nivel(c);
    if (c.estado === 'pede') return pato(meio, cais - 12, c.pato, i % 2 === 1, 'pede', t, true);
    if (c.uso >= 100) return pato(meio, h - 12, c.pato, i % 2 === 1, 'cansado', t, false);
    const nada = nadando(c.estado);
    const k = resto((t >> 1) + i * 11, Math.max(1, folga) * 2);
    const volta = k >= Math.max(1, folga);
    const x = nada ? x0 + (volta ? Math.max(1, folga) * 2 - k : k) : meio;
    const esq = nada ? volta : i % 2 === 1;
    pato(x, nv - 8 + (Math.floor(t / 7 + i) % 2), c.pato, esq, c.estado, t, false);
    mergulhar(x, nv, p.agua, p.brilho, esq, nada, t, x0, x0 + folga + 14);
  });
}

/** Um canvas de pixels de 3 px que se redesenha 8 vezes por segundo enquanto esta na tela. */
function telaDePixels(classe, pintar, anima) {
  const no = el('canvas', { class: classe, 'aria-hidden': 'true' });
  let t = 1;
  const quadro = () => {
    const w = Math.ceil(no.clientWidth / 3);
    const h = Math.ceil(no.clientHeight / 3);
    if (w < 40 || h < 5) return;
    if (no.width !== w || no.height !== h) (no.width = w), (no.height = h);
    pintar(no.getContext('2d'), w, h, t);
  };
  // o relogio para quando a tela sai da pagina e volta com ela
  let relogio = 0;
  const passo = () => {
    if (!no.isConnected) return clearInterval(relogio), (relogio = 0);
    if (document.hidden || !anima()) return;
    const b = no.getBoundingClientRect();
    if (b.bottom < 0 || b.top > innerHeight) return;
    t++;
    quadro();
  };
  new ResizeObserver(() => (quadro(), (relogio ||= setInterval(passo, 125)))).observe(no);
  return { no, quadro };
}
