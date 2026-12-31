'use strict';
// duckV no notebook: todas as contas e sessoes numa janela so. Barra lateral com as contas e as
// sessoes de cada uma, paineis lado a lado com a conversa ou o terminal de verdade, fila unica de
// pedidos, busca rapida (Ctrl+K) e barra de status com o uso das contas.
/* global icone, Terminal, FitAddon */

// ------------------------------------------------------------ utilidades

function el(tag, props, ...kids) {
  const node = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      // "title" vira a dica propria do duckV (a do navegador e um balao cinza que nao segue o tema).
      else if (k === 'title') dicaEm(node, v);
      else if (k.startsWith('data-') || k.startsWith('aria-') || k === 'role' || k === 'for') node.setAttribute(k, v);
      else node[k] = v;
    }
  }
  for (const kid of kids.flat(Infinity)) {
    if (kid == null || kid === false) continue;
    node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return node;
}


const MAC = /Mac/.test(navigator.platform);
const CTRL = MAC ? '⌘' : 'Ctrl';

let avisoTimer = null;
function avisar(texto) {
  const a = document.getElementById('aviso');
  a.textContent = texto;
  a.classList.add('mostra');
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => a.classList.remove('mostra'), 3200);
}

// ------------------------------------------------------------ opcoes desta janela
const LOCAL = { tema: 'sistema', pato: 'animado', ferramentas: true, avisos: true, layout: '1', paineis: [], lateral: 'aberta', fechadas: [] };
try {
  Object.assign(LOCAL, JSON.parse(localStorage.getItem('duckv-notebook') || '{}'));
} catch {
  /* sem armazenamento: fica com o padrao */
}
// No app do computador a janela nao tem a barra de titulo do sistema: o topo da pagina faz esse papel
// e os botoes de minimizar, maximizar e fechar seguem as cores do tema.
const JANELA_APP = !!window.duckvApp?.janelaPropria;
if (JANELA_APP) {
  document.documentElement.classList.add('janela-app');
  if (window.duckvApp.plataforma === 'darwin') document.documentElement.classList.add('mac');
}
function corDaBarra() {
  if (!JANELA_APP) return;
  const css = getComputedStyle(document.documentElement);
  const hex = (v) => {
    const t = v.trim();
    return /^#[0-9a-f]{6}$/i.test(t) ? t : null;
  };
  const fundo = hex(css.getPropertyValue('--surface'));
  const simbolo = hex(css.getPropertyValue('--tinta'));
  if (fundo && simbolo) window.duckvApp.barra(fundo, simbolo);
}
function aplicarLocal() {
  document.documentElement.dataset.tema = LOCAL.tema;
  document.documentElement.dataset.pato = LOCAL.pato;
  corDaBarra();
}
matchMedia('(prefers-color-scheme: dark)').addEventListener('change', corDaBarra);
function guardarLocal(chave, valor) {
  LOCAL[chave] = valor;
  try {
    localStorage.setItem('duckv-notebook', JSON.stringify(LOCAL));
  } catch {
    /* modo privado: vale so nesta visita */
  }
  aplicarLocal();
}
aplicarLocal();

// ------------------------------------------------------------ o pato (o mesmo desenho do celular)
const EXTRAS = {
  'olho-fechado': [[10, 2.6, 2, 0.45]],
  som: [[17, 1], [18, 0], [17, 3.6]],
  'sinal exclama': [[11, -5], [11, -4], [11, -3], [11, -1]],
  'sinal sono': [[14, -4], [15, -4], [16, -4], [15, -3], [14, -2], [15, -2], [16, -2]],
  'sinal coracao': [[12, -4], [14, -4], [11, -3], [12, -3], [13, -3], [14, -3], [15, -3], [12, -2], [13, -2], [14, -2], [13, -1]],
};

function bicho(comGracinhas = true, opts = {}) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '-1 -5.5 20 20');
  svg.setAttribute('aria-hidden', 'true');
  const no = (tag, classe, pai) => {
    const n = document.createElementNS(SVG, tag);
    if (classe) n.setAttribute('class', classe);
    pai.append(n);
    return n;
  };
  const ponto = (pai, x, y, w = 1.03, h = 1.03) => {
    const r = no('rect', null, pai);
    r.setAttribute('x', x);
    r.setAttribute('y', y);
    r.setAttribute('width', w);
    r.setAttribute('height', h);
  };
  // A cor da conta aparece so na sombra em pixels sob os pes.
  const sombra = no('g', 'sombra-pato', svg);
  for (let x = 3; x < 12; x++) ponto(sombra, x, 13.4, 1.03, 0.9);
  const partes = {};
  for (const nome of ['pes', 'rabo', 'tronco', 'cabeca']) partes[nome] = { g: no('g', nome, svg), cores: {} };
  const camada = (parte, classe) => (partes[parte].cores[classe] ||= no('g', classe, partes[parte].g));
  SPRITE.forEach((linha, y) => [...linha].forEach((c, x) => PARTES[c] && ponto(camada(...PARTES[c]), x, y)));
  for (const [classe, pontos] of Object.entries(EXTRAS)) {
    const g = no('g', classe, classe.startsWith('sinal') ? svg : partes.cabeca.g);
    for (const [x, y, w, h] of pontos) ponto(g, x, y, w, h);
  }
  const pista = el('div', { class: 'pista', 'data-estado': 'dorme' }, el('div', { class: 'trilho' }, el('div', { class: 'vira' }, el('div', { class: 'bicho' }, svg))));
  pista.definir = (estado) => {
    if (pista.dataset.estado === estado) return;
    pista.dataset.estado = estado;
    delete pista.dataset.truque;
    pista.reagir?.();
  };
  if (opts.tipo) vestirPato(pista, opts.tipo);
  if (opts.roteiro) roteiro(pista, opts.inicio ?? 0.1);
  else if (comGracinhas) {
    let sumiu = 0;
    const gracinha = () => {
      if (!pista.isConnected && ++sumiu > 3) return;
      const opcoes = TRUQUES[pista.dataset.estado] || [];
      if (pista.isConnected && opcoes.length && !document.hidden && !semMovimento.matches && LOCAL.pato === 'animado') {
        sumiu = 0;
        const truque = opcoes[Math.floor(Math.random() * opcoes.length)];
        pista.dataset.truque = truque;
        setTimeout(() => pista.dataset.truque === truque && delete pista.dataset.truque, DURACAO[truque]);
      }
      setTimeout(gracinha, 3500 + Math.random() * 6000);
    };
    setTimeout(gracinha, 1500 + Math.random() * 4000);
  }
  return pista;
}

// ------------------------------------------------------------ o roteiro do pato
// O pato que mora numa pista larga (em cima da caixa de mensagem, no cartao da conta) nao fica so
// indo e voltando: ele escolhe o que fazer conforme o estado da sessao. Trabalhando, caminha ate um
// ponto, para, bica como quem digita, olha em volta, bate as asas; esperando, quase nao sai do lugar
// e faz uma gracinha de vez em quando; pedindo, corre para perto do botao de enviar e pula; dormindo,
// senta e cochila. Trocar de estado interrompe o que ele estava fazendo, e ele segue de onde parou,
// sem saltos.
const sorteio = (opcoes) => {
  const total = opcoes.reduce((s, [, p]) => s + p, 0);
  let r = Math.random() * total;
  for (const [o, p] of opcoes) if ((r -= p) <= 0) return o;
  return opcoes[0][0];
};
const entre = (a, b) => a + Math.random() * (b - a);
const ROTEIROS = {
  trabalha: [['anda', 34], ['bica', 18], ['olha', 12], ['bate', 8], ['pulinho', 8], ['grasna', 7], ['pisca', 7], ['gira', 4], ['alonga', 2]],
  festa: [['corre', 50], ['pulinho', 20], ['bate', 15], ['gira', 15]],
  parado: [['respira', 14], ['pisca', 14], ['olha', 14], ['rabo', 10], ['passeio', 16], ['alonga', 10], ['senta', 8], ['cisca', 8], ['grasna', 6]],
  pede: [['chama', 70], ['bate', 20], ['olha', 10]],
  dorme: [['cochila', 80], ['espia', 20]],
  cansado: [['cochila', 100]],
};
// quanto dura cada gracinha (ms); as que ja existiam no CSS mantem o tempo delas
const TEMPO = { ...DURACAO, bica: 1500, gira: 700, alonga: 1500, respira: 2600, amor: 1500, senta: 0, cochila: 0 };
// curva de cada passada: sai devagar, anda, chega devagar
const passada = (t) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
function roteiro(pista, inicio = 0.1) {
  const trilho = pista.querySelector('.trilho');
  const bicho = pista.querySelector('.bicho');
  pista.dataset.roteiro = 'sim';
  // A posicao (px a partir da esquerda) mora so aqui e e escrita no trilho a cada quadro. Nada e lido
  // do estilo calculado: assim nao ha salto quando a conversa sai da tela ou a janela fica escondida.
  let x = null;
  let geracao = 0; // muda a cada troca de estado: o que estava em andamento para ali mesmo
  let fora = 0;
  const larguraLivre = () => Math.max(0, pista.clientWidth - bicho.offsetWidth);
  // Pista sem largura (fora da tela): a posicao nao e tocada, para nao "prender" o pato na ponta.
  const por = (v) => {
    x = pista.clientWidth ? Math.max(0, Math.min(larguraLivre(), v)) : v;
    trilho.style.transform = `translateX(${x.toFixed(2)}px)`;
  };
  const virar = (dir) => (pista.dataset.lado = dir > 0 ? 'dir' : 'esq');
  const visivel = () => pista.isConnected && pista.clientWidth > 0 && !document.hidden;
  const quieto = () => !visivel() || semMovimento.matches || LOCAL.pato === 'parado' || LOCAL.pato === 'escondido';
  // Lugar inicial: assim que a pista tem largura (antes do primeiro quadro pintado), sem passar pelo meio.
  const assentar = () => x === null && pista.clientWidth > 0 && por(larguraLivre() * inicio);
  // A pista encolheu e a borda passou do pato: ele desliza para dentro em vez de pular.
  let deslizando = 0;
  const deslizar = (L) => {
    trilho.style.transition = 'transform 600ms cubic-bezier(0.33, 0, 0.2, 1)';
    por(L);
    clearTimeout(deslizando);
    deslizando = setTimeout(() => (trilho.style.transition = ''), 620);
  };
  new ResizeObserver(() => {
    if (!pista.clientWidth) return;
    if (x === null) return assentar();
    const L = larguraLivre();
    if (x <= L) return;
    pista.reagir(); // um passo que ia alem da borda nova para aqui
    deslizar(L);
  }).observe(pista);
  // espera que acaba antes se o estado mudar
  const espera = (ms, g) =>
    new Promise((ok) => {
      const fim = Date.now() + ms;
      const tique = () => (g !== geracao || Date.now() >= fim ? ok(g === geracao) : setTimeout(tique, Math.min(120, fim - Date.now())));
      tique();
    });
  // Caminha ate o destino quadro a quadro. Pista escondida (outra aba, Terminal, janela minimizada):
  // o relogio do passo para junto e continua de onde estava quando ela volta.
  const andar = (destino, pxPorSegundo, g) =>
    new Promise((ok) => {
      const de = x;
      const ate = Math.max(0, Math.min(larguraLivre(), destino));
      const dist = Math.abs(ate - de);
      if (dist < 4) return ok(true);
      const duracao = (dist / pxPorSegundo) * 1000;
      virar(ate > de ? 1 : -1);
      pista.dataset.anda = pxPorSegundo > 90 ? 'corre' : 'sim';
      let andado = 0;
      let antes = performance.now();
      const quadro = (agora) => {
        const dt = Math.min(agora - antes, 50); // nunca um pulo maior que um quadro lento
        antes = agora;
        if (g !== geracao) return fim(false);
        if (visivel()) andado += dt;
        const p = Math.min(1, andado / duracao);
        const alvo = de + (ate - de) * passada(p);
        // a pista encolheu no meio do passo (um painel abriu ao lado): para e desliza para dentro
        const L = larguraLivre();
        if (pista.clientWidth && alvo > L + 0.5) {
          deslizar(L);
          return fim(false);
        }
        por(alvo);
        if (p >= 1) return fim(true);
        requestAnimationFrame(quadro);
      };
      const fim = (chegou) => {
        delete pista.dataset.anda;
        ok(chegou && g === geracao);
      };
      requestAnimationFrame(quadro);
    });
  async function truque(nome, g, ms = TEMPO[nome] || 900) {
    pista.dataset.truque = nome;
    const seguiu = await espera(ms, g);
    if (pista.dataset.truque === nome) delete pista.dataset.truque;
    return seguiu;
  }
  async function passo(estado, g) {
    const L = larguraLivre();
    const acao = sorteio(ROTEIROS[estado] || ROTEIROS.parado);
    // "Sem gracinhas": so anda quando trabalha
    if (LOCAL.pato === 'calmo' && !['anda', 'corre', 'chama', 'cochila', 'respira'].includes(acao)) return espera(1500, g);
    switch (acao) {
      case 'anda': {
        // um trecho de um quarto a dois tercos da pista, sem ir sempre para o mesmo lado
        const alvo = x + (Math.random() < 0.5 ? -1 : 1) * entre(L * 0.25, L * 0.65);
        await andar(alvo < 0 || alvo > L ? x - (alvo - x) : alvo, entre(45, 80), g);
        return espera(entre(200, 700), g);
      }
      case 'corre':
        await andar(x < L / 2 ? entre(L * 0.7, L) : entre(0, L * 0.3), entre(120, 170), g);
        return truque('pulinho', g);
      case 'passeio':
        await andar(x + (Math.random() < 0.5 ? -1 : 1) * entre(24, 70), entre(25, 38), g);
        return espera(entre(800, 1800), g);
      case 'chama':
        // perto do botao de enviar (a direita) e virado para a pessoa
        if (x < L * 0.75) await andar(entre(L * 0.8, L), 110, g);
        if (g === geracao) virar(-1);
        return espera(entre(1400, 2600), g);
      case 'senta':
        pista.dataset.truque = 'senta';
        await espera(entre(3000, 6000), g);
        if (pista.dataset.truque === 'senta') delete pista.dataset.truque;
        return g === geracao && truque('alonga', g);
      case 'respira':
        return espera(entre(1200, 2400), g);
      case 'cochila':
        return espera(entre(4000, 8000), g);
      case 'olha':
        await truque('olha', g, 700);
        if (g === geracao) virar(pista.dataset.lado === 'esq' ? 1 : -1);
        return espera(entre(500, 1100), g);
      default:
        return truque(acao, g);
    }
  }
  async function viver() {
    while (true) {
      if (!pista.isConnected) {
        if (++fora > 120) return; // saiu da tela de vez (painel fechado)
        await new Promise((ok) => setTimeout(ok, 1000));
        continue;
      }
      fora = 0;
      assentar();
      if (x === null || quieto()) {
        await new Promise((ok) => setTimeout(ok, 600));
        continue;
      }
      const g = geracao;
      await passo(pista.dataset.estado, g);
      if (g === geracao) await espera(entre(250, 900), g);
    }
  }
  // troca de estado: o passo em andamento para onde estiver (a posicao ja esta em x)
  pista.reagir = () => {
    geracao++;
    delete pista.dataset.anda;
  };
  // Um clique no pato: ele reage (coracao, giro ou pulinho com grasnado).
  bicho.addEventListener('click', () => {
    if (quieto()) return;
    const r = ['amor', 'gira', 'pulinho', 'grasna'][Math.floor(Math.random() * 4)];
    pista.reagir();
    pista.dataset.truque = r;
    setTimeout(() => pista.dataset.truque === r && delete pista.dataset.truque, TEMPO[r] || 900);
  });
  viver();
}

const miniPato = (estado, cor, tipo) => {
  const p = bicho(false);
  p.definir(estado);
  const caixa = el('span', { class: 'mini-pato' }, p);
  if (cor) caixa.style.setProperty('--cor', cor);
  vestirPato(caixa, tipo);
  caixa.definir = p.definir;
  caixa.vestir = (t) => vestirPato(caixa, t);
  return caixa;
};

// ------------------------------------------------------------ estado e ligacao
const S = {
  pronto: false,
  contas: [],
  sessoes: [],
  ocultas: [], // conversas que o celular escondeu daqui: so os ids
  host: { available: false, agentes: [], folders: [], home: '', sep: '/' },
  prefs: { avisos: {}, rapidas: [] },
  arquivos: [],
  desktop: null, // so o app do notebook recebe: pareamento, aparelhos
  desvio: 0,
  ligado: null,
  pareado: true,
  demo: false,
};
const agora = () => Date.now() - S.desvio;
const conversas = new Map(); // sessao -> mensagens ja recebidas
const ouvintes = { conversa: new Map(), cru: new Map() }; // sessao -> Set de funcoes

let ws = null;
let espera = 800;
let ref = 0;
const pendentes = new Map();

function mandar(obj, aoResponder) {
  if (!ws || ws.readyState !== 1) {
    if (aoResponder) aoResponder('Sem conexão com o duckV.');
    return;
  }
  if (aoResponder) {
    obj.ref = ++ref;
    pendentes.set(obj.ref, aoResponder);
  }
  ws.send(JSON.stringify(obj));
}
const pedir = (obj) => new Promise((resolve, reject) => mandar(obj, (erro, r) => (erro ? reject(new Error(erro)) : resolve(r))));

// Recolocar no pai o que ja esta la tira o foco, reinicia a animacao do pato e perde o clique no meio.
function noLugar(pai, filho, i) {
  if (pai.children[i] !== filho) pai.insertBefore(filho, pai.children[i] || null);
}
function ouvir(tipo, id, f) {
  let lista = ouvintes[tipo].get(id);
  if (!lista) ouvintes[tipo].set(id, (lista = new Set()));
  lista.add(f);
  return () => lista.delete(f);
}
const avisarOuvintes = (tipo, id, ...args) => ouvintes[tipo].get(id)?.forEach((f) => f(...args));

function ligar() {
  if (ws) return; // a espera e a volta da aba podem chamar juntas: duas ligacoes repetiriam as mensagens
  ws = new WebSocket(`${location.protocol === 'https:' ? 'wss://' : 'ws://'}${location.host}/ws`);
  ws.onopen = () => {
    espera = 800;
    S.ligado = true;
    mandar({ t: 'vis', visible: document.visibilityState === 'visible' });
    for (const p of area.paineis()) p.religou();
    desenhar();
  };
  ws.onmessage = (ev) => {
    let m;
    try {
      m = JSON.parse(ev.data);
    } catch {
      return;
    }
    if (m.t === 'state') {
      const antes = S.pronto ? S.sessoes : null;
      S.pronto = true;
      S.contas = m.accounts;
      S.sessoes = m.instances;
      S.ocultas = m.ocultas || [];
      S.host = m.host || S.host;
      S.demo = !!m.demo;
      S.arquivos = m.arquivos || [];
      S.desktop = m.desktop || null;
      S.retomaveis = m.retomaveis || [];
      S.computador = m.tela || null;
      if (m.prefs) S.prefs = m.prefs;
      S.automacoes = m.automacoes || [];
      if (m.github) {
        const mudouLogin = S.github?.login !== m.github.login;
        S.github = m.github;
        ouvintesGithub.forEach((f) => f(mudouLogin));
      }
      S.desvio = Date.now() - m.now;
      if (antes) notificarMudancas(antes, S.sessoes);
      for (const { id } of S.ocultas) {
        conversas.delete(id);
        novasMsgs.delete(id);
        area.descartar(id);
      }
      desenhar();
    } else if (m.t === 'history') {
      conversas.set(m.instance, m.items);
      avisarOuvintes('conversa', m.instance, true, m.items);
    } else if (m.t === 'msgs') {
      const lista = conversas.get(m.instance) || [];
      lista.push(...m.items);
      if (lista.length > 5000) lista.splice(0, lista.length - 5000); // o mesmo limite do computador
      conversas.set(m.instance, lista);
      avisarOuvintes('conversa', m.instance, false, m.items);
      marcarNovas(m.instance, m.items);
    } else if (m.t === 'cru') {
      avisarOuvintes('cru', m.instance, m);
    } else if (m.t === 'ack' || m.t === 'err') {
      const f = pendentes.get(m.ref);
      pendentes.delete(m.ref);
      if (f) f(m.t === 'err' ? m.msg : null, m);
    }
  };
  ws.onclose = async () => {
    ws = null;
    S.ligado = false;
    for (const f of pendentes.values()) f('Sem conexão com o duckV.');
    pendentes.clear();
    try {
      const r = await fetch('/api/state', { credentials: 'same-origin' });
      S.pareado = r.status !== 401;
    } catch {
      /* duckV fora do ar: continua tentando */
    }
    desenhar();
    if (S.pareado) setTimeout(ligar, espera);
    espera = Math.min(espera * 1.7, 8000);
  };
  ws.onerror = () => {};
}
document.addEventListener('visibilitychange', () => {
  mandar({ t: 'vis', visible: document.visibilityState === 'visible' });
  if (document.visibilityState === 'visible' && !ws && S.pareado) ligar();
});

// ------------------------------------------------------------ regras de exibicao

const contaDe = (s) => S.contas.find((c) => c.id === s.account) || { id: s.account, nome: s.account, cor: '#ff7a1a', agente: 'claude', usage: {} };


function estadoDaConta(conta) {
  const ss = vivas(conta.id);
  const cinco = conta.usage?.five_hour;
  const t = agora();
  if (ss.some(precisa)) return { bicho: 'pede', texto: 'Precisa de você', pede: true };
  if (cinco && cinco.pct >= 100 && cinco.resetsAt) return { bicho: 'cansado', texto: `Sem energia até ${fHora.format(cinco.resetsAt)}` };
  const festa = conta.lastReset && t - conta.lastReset.at < 90000;
  const trabalhando = ss.filter((s) => s.status === 'working').length;
  if (trabalhando) return { bicho: festa ? 'festa' : 'trabalha', texto: `Trabalhando em ${plural(trabalhando, 'conversa', 'conversas')}` };
  if (festa) return { bicho: 'festa', texto: 'Limite reiniciado agora' };
  if (ss.some((s) => s.status === 'error')) return { bicho: 'parado', texto: 'Uma conversa parou com erro' };
  if (ss.length) return { bicho: 'parado', texto: `${plural(ss.length, 'conversa esperando', 'conversas esperando')} você` };
  return { bicho: 'dorme', texto: 'Nenhuma conversa aberta' };
}
function oQueFaz(s) {
  if (s.status === 'ended') return 'Encerrada';
  if (s.perms.length) return `Quer ${s.perms[0].quer}`;
  if (s.hosted && s.pergunta) return s.pergunta.titulo ? `Pergunta: ${s.pergunta.titulo}` : 'Fez uma pergunta';
  if (s.status === 'waiting') return s.origem === 'nuvem' || s.origem === 'cowork' ? s.activity || 'Pede algo na nuvem' : 'Pede permissão no terminal';
  if (s.status === 'working') return [atividadeDe(s).titulo, atividadeDe(s).detalhe].filter(Boolean).join(': ');
  if (s.status === 'error') return s.activity || 'Parou com erro';
  return s.lastText || 'Esperando sua mensagem';
}
// Equipes ("Todas as contas"): sessoes abertas juntas, uma por conta, dividindo a mesma tarefa. Elas
// aparecem num bloco so, na ordem dos patos. A que terminou fica no bloco com o pato dormindo, ate o
// duckV esquecer dela.
function equipes() {
  const mapa = new Map();
  for (const s of S.sessoes) {
    if (!s.equipe?.id) continue;
    const g = mapa.get(s.equipe.id) || { id: s.equipe.id, sessoes: [] };
    g.sessoes.push(s);
    mapa.set(g.id, g);
  }
  for (const g of mapa.values()) g.sessoes.sort((a, b) => (a.equipe.ordem || 0) - (b.equipe.ordem || 0));
  return [...mapa.values()];
}
// Mantem um bloco por equipe dentro de um container, criando e tirando conforme elas abrem e fecham.
function sincronizarEquipes(caixa, blocos, opts) {
  const times = equipes();
  for (const g of times) {
    let b = blocos.get(g.id);
    if (!b) {
      b = blocoEquipe(opts);
      blocos.set(g.id, b);
    }
    if (b.raiz.parentElement !== caixa) caixa.append(b.raiz);
    b.atualizar(g);
  }
  for (const [id, b] of blocos) {
    if (times.some((g) => g.id === id)) continue;
    b.raiz.remove();
    blocos.delete(id);
  }
  return times.length;
}

function textoDoReinicio(conta, chave, u) {
  const t = agora();
  if (u?.resetsAt && u.resetsAt > t) {
    const resta = u.resetsAt - t;
    return chave === 'five_hour' || resta < 20 * 3600e3 ? `Reinicia às ${fHora.format(u.resetsAt)}, em ${falta(resta)}` : `Reinicia ${fDia.format(u.resetsAt)} às ${fHora.format(u.resetsAt)}`;
  }
  if (u?.fresh) return 'Reiniciou. A contagem recomeça no próximo uso';
  return 'Horário de reinício ainda não informado';
}
function barra(pct, cor) {
  const b = el('div', { class: `barra${pct == null ? ' sem' : ''}`, role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100' });
  if (cor) b.style.setProperty('--cor', cor);
  const p = pct == null ? 0 : Math.max(0, Math.min(100, pct));
  const cheia = el('i', { class: 'cheia' });
  cheia.style.width = `calc(${p}% - ${p ? 2 : 0}px)`;
  if (!p) cheia.hidden = true;
  b.append(cheia, el('i', { class: 'trilho-b' }));
  if (pct != null) b.setAttribute('aria-valuenow', String(Math.round(p)));
  if (p >= 100) b.dataset.cheia = 'sim';
  return b;
}
// Anel do contexto ao lado do botao de enviar, como no app do Claude: enche conforme a conversa ocupa a memoria.
function anelContexto() {
  const NS = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const circ = (classe) => {
    const c = document.createElementNS(NS, 'circle');
    c.setAttribute('cx', '12');
    c.setAttribute('cy', '12');
    c.setAttribute('r', '9');
    c.setAttribute('pathLength', '100');
    c.setAttribute('class', classe);
    svg.append(c);
    return c;
  };
  circ('fundo');
  const cheio = circ('cheio');
  const numero = el('b');
  const raiz = el('span', { class: 'anel-ctx', role: 'meter', 'aria-valuemin': '0', 'aria-valuemax': '100', hidden: true }, svg, numero);
  raiz.definir = (pct, cor, dica) => {
    raiz.hidden = pct == null;
    if (pct == null) return;
    const p = Math.max(0, Math.min(100, pct));
    numero.textContent = `${Math.round(p)}%`;
    cheio.style.strokeDasharray = `${p} 100`;
    raiz.style.setProperty('--cor', cor || 'var(--laranja)');
    raiz.dataset.alto = p >= 80 ? 'sim' : 'nao';
    raiz.setAttribute('aria-valuenow', String(Math.round(p)));
    raiz.setAttribute('aria-label', `Contexto ${Math.round(p)}% usado`);
    dicaEm(raiz, dica);
  };
  return { raiz, definir: raiz.definir };
}
function chipAgente(conta) {
  const ag = agenteDaConta(conta);
  const c = el('span', { class: 'agente', title: ag.nome }, el('i'), ag.curto || ag.nome);
  if (ag.cor) c.style.setProperty('--ag', ag.cor);
  return c;
}

// De onde cada sessao vem. As do computador sao o caso comum e ficam sem selo; o resto se identifica.
const ORIGENS = {
  duckv: { rotulo: 'duckV', longo: 'Aberta pelo duckV', icone: 'terminal-window' },
  terminal: { rotulo: 'Terminal', longo: 'Terminal do computador', icone: 'terminal-window' },
  app: { rotulo: 'App Claude', longo: 'App Claude do computador', icone: 'monitor', selo: true },
  desktop: { rotulo: 'App Claude', longo: 'App Claude do computador', icone: 'monitor', selo: true },
  historico: { rotulo: 'Guardada', longo: 'Conversa guardada neste computador', icone: 'clock-counter-clockwise' },
  conta: { rotulo: 'Computador', longo: 'Conversa guardada neste computador', icone: 'clock-counter-clockwise' },
  nuvem: { rotulo: 'Nuvem', longo: 'Claude Code na nuvem', icone: 'cloud', selo: true },
  cowork: { rotulo: 'Cowork', longo: 'Tarefa do Cowork', icone: 'briefcase', selo: true },
};
const origemDe = (s) => ORIGENS[s?.origem] || ORIGENS.terminal;
function seloOrigem(origem, comTexto = true) {
  const o = ORIGENS[origem] || ORIGENS.terminal;
  return el('span', { class: 'origem', 'data-o': origem, title: o.longo }, icone(o.icone, 14), comTexto ? o.rotulo : null);
}
// Icone de cada ferramenta nas atividades da conversa.
const MODOS_AJUDA = {
  manual: 'Pede sua permissão antes de editar arquivos e rodar comandos.',
  default: 'Pede sua permissão antes de editar arquivos e rodar comandos.',
  acceptEdits: 'Edita arquivos sem perguntar. Comandos ainda pedem permissão.',
  plan: 'Só lê e monta um plano. Não altera nada até você aprovar.',
  auto: 'Trabalha sem perguntar. Uma verificação automática olha cada ação e barra o que parecer arriscado.',
};
const rotuloDe = (lista, id) => lista?.find((x) => x.id === id)?.rotulo || id;

// ------------------------------------------------------------ escolha automatica de conta
// A conta com mais limite livre: fora as que estouraram o limite, a de menor uso nas 5 horas
// (sem leitura conta como meio caminho), desempatando pela que tem menos sessoes abertas.
function contaAutomatica(agente) {
  const candidatas = S.contas.filter((c) => c.instalado !== false && (!agente || (c.agente || 'claude') === agente));
  const nota = (c) => {
    const u5 = c.usage?.five_hour?.pct;
    const u7 = c.usage?.seven_day?.pct;
    if (u5 >= 100 || u7 >= 100) return 1000 + (u5 || 0);
    return (u5 ?? 50) + Math.max(0, (u7 ?? 0) - 70) + vivas(c.id).length * 4;
  };
  const melhor = [...candidatas].sort((a, b) => nota(a) - nota(b))[0] || null;
  if (!melhor) return null;
  const u5 = melhor.usage?.five_hour?.pct;
  const motivo = u5 == null ? 'sem leitura de uso ainda' : `${Math.round(u5)}% do limite de 5 horas usado`;
  return { conta: melhor, motivo };
}

function criarMensagem(m, acoes = []) {
  if (m.role === 'tool') return grupoAtividade(m);
  if (m.role === 'sys') return el('div', { class: 'm sys', text: m.text });
  if (m.role === 'image' && /^[0-9a-f]{24}$/.test(m.img || '')) {
    const src = `/api/img/${m.img}`;
    return el('div', { class: `m imagem ${m.via === 'user' ? 'user' : ''}` }, el('button', { class: 'anexo-miniatura grande', type: 'button', title: 'Clique para ampliar', onclick: () => ampliarImagem(src, 'Imagem da conversa') }, el('img', { src, alt: 'Imagem da conversa', loading: 'lazy' })));
  }
  if (m.role === 'file') {
    const a = S.arquivos.find((x) => x.id === m.arq);
    return el('div', { class: 'm arquivo' }, icone('paperclip', 18), el('span', null, el('b', { text: a?.nome || 'Arquivo enviado ao celular' }), m.text ? ` · ${m.text}` : ''));
  }
  if (m.role === 'user') {
    const { texto, itens } = anexosDoTexto(m.text);
    return el(
      'div',
      { class: 'm user' },
      itens.length ? el('div', { class: 'anexos-msg' }, itens.map(anexoNaConversa)) : null,
      texto ? markdown(texto) : null,
      m.via === 'celular' ? el('span', { class: 'via', text: 'Enviada pelo duckV' }) : null,
      texto && m.id ? acoesDaMensagem([['copy', 'Copiar', (b) => copiarTexto(texto, b)], ...acoes]) : null,
    );
  }
  const copiar = el('button', { class: 'so-icone copiar-msg', type: 'button', 'aria-label': 'Copiar resposta', title: 'Copiar resposta' }, icone('copy', 16));
  copiar.addEventListener('click', () => navigator.clipboard.writeText(m.text || '').then(() => avisar('Resposta copiada')));
  return el('div', { class: 'm assistant' }, markdown(m.text), copiar);
}
const visiveis = (itens) => (LOCAL.ferramentas ? itens : itens.filter((m) => m.role !== 'tool'));

function anexoNaConversa(a) {
  if (a.imagem) {
    const img = el('img', { src: a.url, alt: a.nome, loading: 'lazy' });
    img.addEventListener('error', () => img.replaceWith(el('span', { class: 'anexo-sumiu', text: `${a.nome} (o arquivo não está mais no computador)` })), { once: true });
    return el('button', { class: 'anexo-miniatura', type: 'button', title: `${a.nome}\nClique para ampliar`, onclick: () => ampliarImagem(a.url, a.nome) }, img);
  }
  return el('a', { class: 'anexo-cartao', href: a.url, download: a.nome, title: 'Baixar' }, icone('paperclip', 16), el('span', { text: a.nome }));
}
// Imagem em tela cheia, num dialogo proprio (Esc ou clique fora fecha).
function ampliarImagem(src, nome) {
  const d = el('dialog', { class: 'ampliada', 'aria-label': nome || 'Imagem' }, el('img', { src, alt: nome || '' }), el('button', { class: 'so-icone fechar-ampliada', type: 'button', 'aria-label': 'Fechar', onclick: () => d.close() }, icone('x', 20)));
  d.addEventListener('click', (ev) => ev.target === d && d.close());
  d.addEventListener('close', () => setTimeout(() => d.remove(), 200));
  document.body.append(d);
  d.showModal();
}

// ------------------------------------------------------------ menus e confirmacoes
let menuAberto = null;
let menuAncora = null;
function fecharMenu() {
  menuAberto?.remove();
  menuAberto = null;
  if (menuAncora?.dataset.menu) {
    menuAncora.removeAttribute('aria-expanded');
    delete menuAncora.dataset.menu;
  }
  menuAncora = null;
}
function abrirMenu(ancora, itens) {
  const mesmo = menuAncora === ancora;
  fecharMenu();
  if (mesmo) return; // clicar de novo no mesmo botao fecha o menu
  menuAncora = ancora;
  // Botoes que so abrem este menu dizem que ele esta aberto (a linha da conta usa aria-expanded para outra coisa).
  if (ancora.tagName === 'BUTTON' && !ancora.hasAttribute('aria-expanded')) {
    ancora.dataset.menu = 'sim';
    ancora.setAttribute('aria-expanded', 'true');
  }
  const menu = el('div', { class: 'menu', role: 'menu' });
  for (const it of itens) {
    if (it === '-') menu.append(el('hr'));
    else if (it.rotulo) menu.append(el('p', { class: 'rotulo', text: it.rotulo }));
    else {
      menu.append(
        el(
          'button',
          {
            type: 'button',
            role: it.marcado != null ? 'menuitemradio' : 'menuitem',
            'aria-checked': it.marcado != null ? String(!!it.marcado) : null,
            class: it.perigo ? 'perigo' : null,
            disabled: !!it.desligado,
            onclick: () => {
              fecharMenu();
              it.acao();
            },
          },
          it.icone ? icone(it.icone, 18) : el('span', { style: 'width:18px' }),
          it.texto,
        ),
      );
    }
  }
  document.body.append(menu);
  const r = ancora.getBoundingClientRect();
  const w = menu.offsetWidth;
  const h = menu.offsetHeight;
  menu.style.left = `${Math.max(8, Math.min(r.right - w, innerWidth - w - 8))}px`;
  menu.style.top = `${r.bottom + h + 8 > innerHeight ? Math.max(8, r.top - h - 4) : r.bottom + 4}px`;
  menuAberto = menu;
  menu.querySelector('button:not(:disabled)')?.focus();
  menu.addEventListener('keydown', (ev) => {
    const bs = [...menu.querySelectorAll('button:not(:disabled)')];
    const i = bs.indexOf(document.activeElement);
    if (ev.key === 'ArrowDown') bs[(i + 1) % bs.length]?.focus();
    else if (ev.key === 'ArrowUp') bs[(i - 1 + bs.length) % bs.length]?.focus();
    else if (ev.key === 'Escape') {
      fecharMenu();
      ancora.focus();
    } else return;
    ev.preventDefault();
  });
}
window.addEventListener('resize', () => fecharMenu());
document.addEventListener('pointerdown', (ev) => {
  if (menuAberto && !menuAberto.contains(ev.target) && !menuAncora?.contains(ev.target)) fecharMenu();
  if (usoAberto && !usoAberto.contains(ev.target) && !ev.target.closest('.uso-chip')) fecharUso();
});
// Acoes que apagam ou encerram pedem um segundo clique no proprio botao.
function duasVezes(botao, texto, acao) {
  let armado = null;
  const rotulo = () => botao.querySelector('span') || botao;
  botao.addEventListener('click', () => {
    if (armado) {
      clearTimeout(armado);
      armado = null;
      botao.classList.remove('armado');
      rotulo().textContent = texto;
      return acao();
    }
    botao.classList.add('armado');
    rotulo().textContent = 'Clique de novo para confirmar';
    armado = setTimeout(() => {
      armado = null;
      botao.classList.remove('armado');
      rotulo().textContent = texto;
    }, 3500);
  });
  return botao;
}

// ------------------------------------------------------------ controles proprios
// Nada de controle do navegador na tela: menus suspensos, interruptores, confirmacoes e dicas sao
// desenhados aqui, no tema do duckV, com o mesmo teclado dos controles nativos.
const temPopover = typeof HTMLElement !== 'undefined' && 'showPopover' in HTMLElement.prototype;
const semAcento = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
let seqControle = 0;

// Menu suspenso (o "exposed dropdown" do Material 3). A lista abre na camada de cima da pagina
// (popover), entao funciona tambem dentro de dialogos e nunca e cortada pela rolagem.
// Uso: const s = seletor({ opcoes: [{ v, t, apoio }], valor, aoMudar, rotulo });
//      s.value, s.disabled e s.definirOpcoes(lista) funcionam como num <select>; s dispara 'change'.
function seletor({ opcoes = [], valor, aoMudar, rotulo, id } = {}) {
  const idLista = `seletor-${++seqControle}`;
  let lista = [];
  let atual = valor == null ? '' : String(valor);
  let ativo = -1;
  let desligado = false;
  const texto = el('span', { class: 'seletor-texto' });
  const campo = el(
    'button',
    { class: 'seletor-campo', type: 'button', id, role: 'combobox', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-controls': idLista, 'aria-label': rotulo || null },
    texto,
    el('span', { class: 'seletor-seta', 'aria-hidden': 'true' }, icone('caret-down', 18)),
  );
  const caixa = el('div', { class: 'seletor-lista', role: 'listbox', id: idLista, tabIndex: -1, 'aria-label': rotulo || null });
  if (temPopover) caixa.popover = 'auto';
  else caixa.hidden = true;
  const raiz = el('div', { class: 'seletor' }, campo, caixa);
  const aberto = () => campo.getAttribute('aria-expanded') === 'true';
  const indice = (v) => lista.findIndex((o) => o.v === v);

  function pintarCampo() {
    const o = lista[indice(atual)];
    texto.textContent = o ? o.t : '';
    texto.classList.toggle('vazio', !o);
  }
  function desenharOpcoes() {
    caixa.replaceChildren(
      ...lista.map((o, i) =>
        el(
          'div',
          {
            class: 'seletor-opcao',
            role: 'option',
            id: `${idLista}-${i}`,
            'aria-selected': String(o.v === atual),
            'aria-disabled': o.desligado ? 'true' : null,
            onpointermove: () => i !== ativo && marcar(i),
            onclick: () => !o.desligado && escolher(i),
          },
          el('span', { class: 'marca', 'aria-hidden': 'true' }, o.v === atual ? icone('check', 18) : null),
          el('span', { class: 't' }, el('b', { text: o.t }), o.apoio ? el('span', { text: o.apoio }) : null),
        ),
      ),
    );
  }
  function marcar(i) {
    ativo = i;
    [...caixa.children].forEach((n, k) => n.classList.toggle('ativa', k === i));
    if (i >= 0) {
      caixa.setAttribute('aria-activedescendant', `${idLista}-${i}`);
      caixa.children[i]?.scrollIntoView({ block: 'nearest' });
    } else caixa.removeAttribute('aria-activedescendant');
  }
  // A lista abre colada no campo, para baixo; sem espaco embaixo, abre para cima.
  function posicionar() {
    const r = campo.getBoundingClientRect();
    const alturaMax = 320;
    const embaixo = innerHeight - r.bottom - 12;
    const emCima = r.top - 12;
    const paraCima = embaixo < Math.min(alturaMax, caixa.scrollHeight) && emCima > embaixo;
    caixa.style.minWidth = `${Math.round(r.width)}px`;
    caixa.style.maxHeight = `${Math.max(120, Math.min(alturaMax, paraCima ? emCima : embaixo))}px`;
    const w = caixa.offsetWidth;
    caixa.style.left = `${Math.round(Math.max(8, Math.min(r.left, innerWidth - w - 8)))}px`;
    if (paraCima) {
      caixa.style.top = 'auto';
      caixa.style.bottom = `${Math.round(innerHeight - r.top + 4)}px`;
    } else {
      caixa.style.bottom = 'auto';
      caixa.style.top = `${Math.round(r.bottom + 4)}px`;
    }
    caixa.dataset.lado = paraCima ? 'cima' : 'baixo';
  }
  const aoRolar = (ev) => !caixa.contains(ev.target) && fechar(false);
  function abrir() {
    if (desligado || aberto() || !lista.length) return;
    desenharOpcoes();
    if (temPopover) caixa.showPopover();
    else caixa.hidden = false;
    campo.setAttribute('aria-expanded', 'true');
    posicionar();
    marcar(Math.max(0, indice(atual)));
    caixa.focus({ preventScroll: true });
    addEventListener('scroll', aoRolar, true);
    addEventListener('resize', aoRolar);
  }
  function fechar(focarCampo = true) {
    if (!aberto()) return;
    campo.setAttribute('aria-expanded', 'false');
    removeEventListener('scroll', aoRolar, true);
    removeEventListener('resize', aoRolar);
    if (temPopover) {
      try {
        caixa.hidePopover();
      } catch {
        /* ja fechado */
      }
    } else caixa.hidden = true;
    if (focarCampo) campo.focus({ preventScroll: true });
  }
  // Clicar fora ou apertar Esc fecha o popover sozinho: o campo so acompanha.
  caixa.addEventListener('toggle', (ev) => ev.newState === 'closed' && aberto() && fechar(caixa.contains(document.activeElement) || document.activeElement === document.body));
  function escolher(i) {
    const o = lista[i];
    fechar();
    if (!o || o.v === atual) return;
    atual = o.v;
    pintarCampo();
    aoMudar?.(o.v);
    raiz.dispatchEvent(new Event('change'));
  }
  // Digitar o comeco de uma opcao pula para ela, como num menu do sistema.
  let busca = '';
  let buscaTimer = null;
  function procurar(letra) {
    busca += semAcento(letra);
    clearTimeout(buscaTimer);
    buscaTimer = setTimeout(() => (busca = ''), 600);
    const de = aberto() ? ativo : indice(atual);
    const ordem = [...lista.keys()].map((k) => (k + de + (busca.length === 1 ? 1 : 0)) % lista.length);
    return ordem.find((k) => !lista[k].desligado && semAcento(lista[k].t).startsWith(busca)) ?? -1;
  }
  const proxima = (de, passo) => {
    for (let k = 1; k <= lista.length; k++) {
      const i = (de + passo * k + lista.length * k) % lista.length;
      if (!lista[i].desligado) return i;
    }
    return de;
  };
  campo.addEventListener('click', () => (aberto() ? fechar() : abrir()));
  campo.addEventListener('keydown', (ev) => {
    if (['ArrowDown', 'ArrowUp', 'F4'].includes(ev.key) || (ev.altKey && ev.key === 'ArrowDown')) {
      ev.preventDefault();
      abrir();
    } else if (ev.key.length === 1 && ev.key !== ' ' && !ev.ctrlKey && !ev.metaKey && !ev.altKey) {
      const i = procurar(ev.key);
      if (i >= 0) escolher(i);
    }
  });
  caixa.addEventListener('keydown', (ev) => {
    const k = ev.key;
    if (k === 'ArrowDown') marcar(proxima(ativo, 1));
    else if (k === 'ArrowUp') marcar(proxima(ativo, -1));
    else if (k === 'Home') marcar(proxima(-1, 1));
    else if (k === 'End') marcar(proxima(lista.length, -1));
    else if (k === 'Enter' || k === ' ') escolher(ativo);
    else if (k === 'Escape') fechar();
    else if (k === 'Tab') return fechar();
    else if (k.length === 1 && !ev.ctrlKey && !ev.metaKey) {
      const i = procurar(k);
      if (i >= 0) marcar(i);
    } else return;
    ev.preventDefault();
    ev.stopPropagation();
  });

  raiz.definirOpcoes = (novas) => {
    lista = novas.map((o) => (Array.isArray(o) ? { v: String(o[0]), t: o[1] } : { ...o, v: String(o.v) }));
    if (indice(atual) < 0) atual = lista[0]?.v ?? '';
    pintarCampo();
    if (aberto()) desenharOpcoes();
  };
  Object.defineProperties(raiz, {
    value: {
      get: () => atual,
      set: (v) => {
        const s = v == null ? '' : String(v);
        if (indice(s) >= 0) atual = s;
        pintarCampo();
      },
    },
    disabled: {
      get: () => desligado,
      set: (v) => {
        desligado = !!v;
        campo.disabled = desligado;
        if (desligado) fechar(false);
      },
    },
  });
  raiz.focus = () => campo.focus();
  raiz.definirOpcoes(opcoes);
  return raiz;
}

// Interruptor do Material 3: trilho, botao que cresce ao ligar e a marca de feito dentro dele.
function interruptor(marcado, aoMudar, rotulo) {
  const b = el('button', { class: 'interruptor', type: 'button', role: 'switch', 'aria-checked': String(!!marcado), 'aria-label': rotulo }, el('span', { class: 'polegar', 'aria-hidden': 'true' }, icone('check', 14)));
  b.addEventListener('click', async () => {
    const novo = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(novo));
    const r = await aoMudar(novo);
    if (r === false) b.setAttribute('aria-checked', String(!novo));
  });
  return b;
}

// Confirmacao propria (no lugar do confirm() do navegador). Resolve true ou false.
function confirmar({ titulo, texto, sim = 'Confirmar', perigo = false }) {
  return new Promise((resolver) => {
    const { d, corpo, pe, form } = dialogo(titulo, texto);
    d.classList.add('curto');
    corpo.remove();
    let resposta = false;
    const ok = el('button', { class: `botao ${perigo ? 'perigo' : 'principal'}`, type: 'submit', text: sim });
    pe.append(el('button', { class: 'botao texto', type: 'button', text: 'Cancelar', onclick: () => d.close() }), ok);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      resposta = true;
      d.close();
    });
    d.addEventListener('close', () => resolver(resposta));
    d.showModal();
    ok.focus();
  });
}

// Pergunta com campo de texto (no lugar do prompt() do navegador). Resolve o texto ou null.
function perguntar({ titulo, texto, rotulo, dica = '', sim = 'Enviar' }) {
  return new Promise((resolver) => {
    const { d, corpo, pe, form } = dialogo(titulo, texto);
    d.classList.add('curto');
    let resposta = null;
    const campo = el('textarea', { class: 'campo-texto', rows: 3, maxLength: 2000, placeholder: dica, 'aria-label': rotulo || titulo });
    campo.addEventListener('keydown', (ev) => ev.key === 'Enter' && !ev.shiftKey && (ev.preventDefault(), form.requestSubmit()));
    corpo.append(campo);
    pe.append(el('button', { class: 'botao texto', type: 'button', text: 'Cancelar', onclick: () => d.close() }), el('button', { class: 'botao principal', type: 'submit', text: sim }));
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      if (!campo.value.trim()) return campo.focus();
      resposta = campo.value.trim();
      d.close();
    });
    d.addEventListener('close', () => resolver(resposta));
    d.showModal();
    campo.focus();
  });
}

// Dicas ao parar o mouse (ou ao chegar pelo Tab): um balao do tema no lugar do "title" do navegador.
// Elas ficam na camada de cima, entao aparecem tambem sobre dialogos.
function dicaEm(no, texto) {
  if (texto) {
    no.dataset.dica = texto;
    if (!no.hasAttribute('aria-label') && !no.textContent.trim()) no.setAttribute('aria-label', String(texto).split('\n')[0]);
  } else delete no.dataset.dica;
}
const balao = el('div', { class: 'dica', role: 'tooltip', 'aria-hidden': 'true' });
if (temPopover) balao.popover = 'manual';
let dicaAlvo = null;
let dicaTimer = null;
function esconderDica() {
  clearTimeout(dicaTimer);
  dicaAlvo = null;
  if (balao.isConnected) balao.classList.remove('mostra');
}
function mostrarDica(alvo, demora) {
  clearTimeout(dicaTimer);
  dicaAlvo = alvo;
  dicaTimer = setTimeout(() => {
    if (dicaAlvo !== alvo || !alvo.isConnected || !alvo.dataset.dica) return;
    balao.textContent = alvo.dataset.dica;
    if (!balao.isConnected) document.body.append(balao);
    if (temPopover) {
      try {
        balao.hidePopover();
        balao.showPopover(); // reabrir poe o balao acima de um dialogo aberto depois dele
      } catch {
        /* sem camada de cima */
      }
    }
    const r = alvo.getBoundingClientRect();
    const w = balao.offsetWidth;
    const h = balao.offsetHeight;
    const embaixo = r.bottom + 8 + h < innerHeight - 8;
    balao.style.left = `${Math.round(Math.max(8, Math.min(r.left + r.width / 2 - w / 2, innerWidth - w - 8)))}px`;
    balao.style.top = `${Math.round(embaixo ? r.bottom + 8 : r.top - h - 8)}px`;
    balao.dataset.lado = embaixo ? 'baixo' : 'cima';
    balao.classList.add('mostra');
  }, demora);
}
document.addEventListener('pointerover', (ev) => {
  const alvo = ev.target.closest?.('[data-dica]');
  if (alvo === dicaAlvo) return;
  if (!alvo) return esconderDica();
  mostrarDica(alvo, 450);
});
document.addEventListener('focusin', (ev) => {
  const alvo = ev.target.closest?.('[data-dica]');
  if (alvo && ev.target.matches?.(':focus-visible')) mostrarDica(alvo, 250);
  else esconderDica();
});
for (const tipo of ['pointerdown', 'keydown', 'scroll', 'focusout']) document.addEventListener(tipo, esconderDica, true);
window.addEventListener('blur', esconderDica);

// Troca de tela com movimento: o conteudo novo chega com um leve fade e subida (padrao "fade through"
// do Material). Quem pediu menos movimento no sistema ve a troca direta.
function animarEntrada(no, classe = 'entra') {
  if (!no || semMovimento.matches) return;
  no.classList.remove(classe);
  void no.offsetWidth; // reinicia a animacao
  no.classList.add(classe);
  no.addEventListener('animationend', () => no.classList.remove(classe), { once: true });
}
// Saida curta antes de tirar um elemento da tela.
function animarSaida(no, classe = 'sai') {
  if (!no?.isConnected || semMovimento.matches) return Promise.resolve();
  return new Promise((ok) => {
    no.classList.add(classe);
    const fim = () => ok();
    no.addEventListener('animationend', fim, { once: true });
    setTimeout(fim, 260);
  });
}

// ------------------------------------------------------------ pedidos (permissao, pergunta, aviso)
let ultimaResposta = 0;
function cartaoPedido(sessao, perm, comOrigem) {
  const conta = contaDe(sessao);
  const aceitar = el('button', { class: 'botao principal', type: 'button', 'data-acao': 'aceitar' }, icone('check', 18), el('span', { text: 'Aceitar' }));
  const recusar = el('button', { class: 'botao', type: 'button', 'data-acao': 'recusar' }, icone('x', 18), el('span', { text: 'Recusar' }));
  const recado = el('textarea', { rows: 2, 'aria-label': 'O que fazer no lugar', placeholder: 'Diga o que ele deve fazer no lugar' });
  const enviarRecado = el('button', { class: 'botao', type: 'button', text: 'Recusar com este recado' });
  const caixaRecado = el('div', { class: 'recado', hidden: true }, recado, el('div', { class: 'botoes' }, enviarRecado));
  const abrirRecado = el('button', {
    class: 'botao texto pequeno',
    type: 'button',
    text: 'Recusar e dizer o que fazer',
    onclick: () => {
      caixaRecado.hidden = !caixaRecado.hidden;
      if (!caixaRecado.hidden) recado.focus();
    },
  });
  const botoes = [aceitar, recusar, enviarRecado];
  const responder = (behavior, note) => {
    // respondido um, o proximo cartao sobe para o mesmo lugar: o segundo clique de um clique duplo nao vale para ele
    if (Date.now() - ultimaResposta < 700) return;
    ultimaResposta = Date.now();
    for (const b of botoes) b.disabled = true;
    mandar({ t: 'verdict', instance: sessao.id, request_id: perm.id, behavior, note }, (erro) => {
      if (erro) {
        for (const b of botoes) b.disabled = false;
        avisar(erro);
      } else avisar(behavior === 'allow' ? `Aceito: ${perm.quer}` : `Recusado: ${perm.quer}`);
    });
  };
  // cortado em 4000 letras: a parte que falta pode ser a que importa
  const cortado = perm.preview?.endsWith('…');
  if (cortado) duasVezes(aceitar, 'Aceitar', () => responder('allow'));
  else aceitar.addEventListener('click', () => responder('allow'));
  recusar.addEventListener('click', () => responder('deny'));
  enviarRecado.addEventListener('click', () => (recado.value.trim() ? responder('deny', recado.value.trim()) : recado.focus()));
  const cartao = el(
    'section',
    { class: 'pedido', 'data-id': perm.id, 'aria-label': `Pedido de permissão: ${perm.quer}`, tabIndex: -1 },
    comOrigem ? origem(conta, sessao) : null,
    el('h3', null, icone('shield-check', 18), `Pode ${perm.quer}?`),
    perm.desc ? el('p', { class: 'oque', text: perm.desc }) : null,
    perm.preview ? el('pre', { text: perm.preview, tabIndex: 0 }) : null,
    cortado ? el('p', { class: 'oque', text: 'O pedido é maior do que cabe aqui e chegou cortado. Confira o resto no terminal antes de aceitar.' }) : null,
    el('div', { class: 'botoes' }, aceitar, recusar, el('span', { class: 'espaco' }), abrirRecado),
    caixaRecado,
  );
  cartao.style.setProperty('--cor', conta.cor);
  return cartao;
}
function origem(conta, sessao) {
  const o = el(
    'p',
    { class: 'de' },
    el('i'),
    `${conta.nome} · ${nomeDaSessao(sessao)}`,
    el('button', { class: 'botao texto pequeno', type: 'button', text: 'Abrir a conversa', onclick: () => area.abrir(sessao.id) }),
  );
  o.style.setProperty('--cor', conta.cor);
  return o;
}
function cartaoPergunta(sessao, id, comOrigem) {
  const conta = contaDe(sessao);
  const p = sessao.pergunta;
  // Um segundo clique iria para a tela seguinte. Se a pergunta continuar aberta, os botoes voltam.
  const tecla = (k) => {
    const botoes = cartao.querySelectorAll('.respostas button');
    for (const b of botoes) b.disabled = true;
    mandar({ t: 'key', instance: sessao.id, key: k }, (erro) => {
      if (erro) avisar(erro);
      setTimeout(() => botoes.forEach((b) => (b.disabled = false)), erro ? 0 : 3000);
    });
  };
  const cartao = el(
    'section',
    { class: 'pedido', 'data-id': id, 'aria-label': 'Pergunta do agente', tabIndex: -1 },
    comOrigem ? origem(conta, sessao) : null,
    el('h3', null, icone('chat-text', 18), p.titulo || `O ${agenteDaConta(conta).curto} pergunta`),
    p.contexto ? el('pre', { text: p.contexto, tabIndex: 0 }) : null,
    el(
      'div',
      { class: 'respostas' },
      p.opcoes.map((o) => {
        const b = el('button', { class: 'botao', type: 'button', onclick: o.confirmar || o.livre ? null : () => tecla(o.tecla) }, el('span', { class: 'numero', text: o.tecla }), el('span', { text: o.rotulo }));
        if (o.livre) {
          b.addEventListener('click', () => {
            perguntar({ titulo: o.rotulo, texto: 'O agente espera uma resposta escrita.', rotulo: o.rotulo }).then((resposta) => resposta && mandar({ t: 'responder', instance: sessao.id, tecla: o.tecla, texto: resposta }, (erro) => erro && avisar(erro)));
          });
          return b;
        }
        return o.confirmar ? duasVezes(b, o.rotulo, () => tecla(o.tecla)) : b;
      }),
    ),
    el('div', { class: 'botoes' }, el('button', { class: 'botao', type: 'button', onclick: () => tecla('esc') }, el('span', { text: 'Cancelar' })), sessao.hosted ? el('button', { class: 'botao texto pequeno', type: 'button', text: 'Ver no terminal', onclick: () => area.abrir(sessao.id, { modo: 'terminal' }) }) : null),
  );
  return cartao;
}
function cartaoLocal(sessao, id, comOrigem) {
  const conta = contaDe(sessao);
  // Na nuvem ou no Cowork, a resposta e la: o cartao diz o que ela pede e leva ate onde responder.
  if (sessao.origem === 'nuvem' || sessao.origem === 'cowork') {
    return el(
      'section',
      { class: 'pedido local', 'data-id': id },
      comOrigem ? origem(conta, sessao) : null,
      el('h3', null, icone(sessao.origem === 'nuvem' ? 'cloud' : 'briefcase', 18), sessao.origem === 'nuvem' ? 'Esperando você na nuvem' : 'Esperando você no Cowork'),
      el('p', { class: 'oque', text: sessao.activity || 'A conversa parou e espera uma resposta sua.' }),
      sessao.link ? el('div', { class: 'botoes' }, el('a', { class: 'botao principal', href: sessao.link, target: '_blank', rel: 'noopener noreferrer' }, icone('arrow-up-right', 18), 'Responder no claude.ai')) : el('p', { class: 'oque', text: 'Responda pelo app Claude do computador.' }),
    );
  }
  return el(
    'section',
    { class: 'pedido local', 'data-id': id },
    comOrigem ? origem(conta, sessao) : null,
    el('h3', null, icone('terminal-window', 18), 'Esperando resposta no terminal'),
    el('p', {
      class: 'oque',
      text: sessao.localAsk?.tool ? `${sessao.localAsk.tool} ${sessao.localAsk.text || ''}`.trim() : 'Esse pedido apareceu só na janela do terminal desta conversa. Responda por lá.',
    }),
  );
}
function pedidosDe(sessoes, comOrigem) {
  const itens = [];
  for (const s of sessoes) {
    if (s.status === 'ended') continue;
    for (const p of s.perms) itens.push({ id: p.id, at: p.at, criar: () => cartaoPedido(s, p, comOrigem) });
    if (s.hosted && s.pergunta && !s.perms.length) {
      const id = `q:${s.id}:${JSON.stringify(s.pergunta)}`; // com o contexto: a mesma pergunta pode ser de outro comando
      itens.push({ id, at: s.updatedAt, criar: () => cartaoPergunta(s, id, comOrigem) });
    } else if (!s.perms.length && s.status === 'waiting') {
      const id = `local-${s.id}:${s.localAsk?.at || ''}`;
      itens.push({ id, at: s.updatedAt, criar: () => cartaoLocal(s, id, comOrigem) });
    }
  }
  return itens.sort((a, b) => a.at - b.at);
}
function sincronizarPedidos(caixa, itens) {
  const querem = new Map(itens.map((i) => [i.id, i]));
  for (const no of [...caixa.children]) if (!querem.has(no.dataset.id)) no.remove();
  const tem = new Set([...caixa.children].map((n) => n.dataset.id));
  for (const [id, i] of querem) if (!tem.has(id)) caixa.append(i.criar());
}
const todosOsPedidos = () => pedidosDe(S.sessoes, true);

// ------------------------------------------------------------ avisos do sistema
const novasMsgs = new Set(); // sessoes com resposta que voce ainda nao viu
function marcarNovas(id, itens) {
  if (!itens.some((m) => m.role === 'assistant')) return;
  if (area.visivel(id) && document.hasFocus()) return;
  novasMsgs.add(id);
}
function notificar(titulo, corpo, sessaoId) {
  if (!LOCAL.avisos || !('Notification' in window) || Notification.permission !== 'granted') return;
  if (document.hasFocus() && document.visibilityState === 'visible') return;
  try {
    const n = new Notification(titulo, { body: corpo, tag: sessaoId, silent: false });
    n.onclick = () => {
      window.focus();
      if (sessaoId) area.abrir(sessaoId);
      n.close();
    };
  } catch {
    /* sem avisos neste sistema */
  }
}
function notificarMudancas(antes, depois) {
  if (S.prefs.avisos.soCelular) return;
  const velhas = new Map(antes.map((s) => [s.id, s]));
  for (const s of depois) {
    const a = velhas.get(s.id);
    const conta = contaDe(s);
    const permsAntes = new Set((a?.perms || []).map((p) => p.id));
    for (const p of s.perms) if (!permsAntes.has(p.id)) notificar(`${conta.nome} pede permissão`, `${p.quer}: ${p.preview || p.desc}`.slice(0, 180), s.id);
    if (s.hosted && s.pergunta && !a?.pergunta) notificar(`${conta.nome} precisa de você`, s.pergunta.titulo || 'Uma pergunta espera sua resposta.', s.id);
    if (a?.status === 'working' && s.status === 'idle') notificar(`${conta.nome} terminou`, s.lastText || nomeDaSessao(s), s.id);
  }
}
// No app do computador: o numero de pedidos vai para a bandeja e para o aviso do canto da tela,
// e o botao Abrir desse aviso traz a sessao para um painel.
let contagemAnterior = -1;
let abertasAnterior = -1;
function contarParaOApp() {
  // sessoes abertas pelo duckV: o app pergunta antes de sair, porque elas encerram junto
  const abertas = S.sessoes.filter((s) => s.hosted && s.status !== 'ended' && !s.login).length + S.ocultas.filter((o) => o.aberta).length;
  if (abertas !== abertasAnterior) {
    abertasAnterior = abertas;
    window.duckvApp?.sessoesAbertas?.(abertas);
  }
  // "so no celular": zero cala o cartao do canto, a bandeja e o piscar; os pedidos seguem dentro da janela
  const n = S.prefs.avisos.soCelular ? 0 : todosOsPedidos().length;
  if (n === contagemAnterior) return;
  contagemAnterior = n;
  window.duckvApp?.contagem?.(n);
}
// Sessoes recem-abertas pelo popup (uma equipe chega com varias de uma vez) esperam cada uma o seu
// estado: o area.abrir guarda so uma sessao esperando.
const abrirQuandoChegar = (id, aoLado, vez = 0) => (sessaoPorId(id) || vez >= 30 ? area.abrir(id, { aoLado }) : setTimeout(() => abrirQuandoChegar(id, aoLado, vez + 1), 200));
window.duckvApp?.aoAbrirSessao?.((id, aoLado) => S.pronto && abrirQuandoChegar(id, aoLado));
// "Mais opcoes" no popup rapido: o dialogo completo de nova sessao, ja com a conta, a pasta e o texto.
window.duckvApp?.aoAbrirNova?.((o) => S.pronto && abrirNova({ conta: o.conta || undefined, cwd: o.cwd, texto: o.texto }));

// ------------------------------------------------------------ painel de uma sessao
// Um painel mostra uma sessao: a conversa (com os pedidos e a caixa de mensagem) ou o terminal de verdade.
// ------------------------------------------------------------ mudancas (o diff da pasta da sessao)
function numeros(f) {
  return el('span', { class: 'mud-num' }, el('span', { class: 'mais', 'data-zero': String(!f.somadas), text: `+${f.somadas}` }), el('span', { class: 'menos', 'data-zero': String(!f.tiradas), text: `−${f.tiradas}` }));
}
function vistaDeMudancas(id, enviarTexto) {
  let dados = null;
  let carregando = false;
  let erro = '';
  const comentarios = new Map(); // "caminho|t|num" -> { caminho, t, num, x, texto }
  const fechados = new Set(); // arquivos recolhidos
  const resumo = el('div', { class: 'mud-resumo', role: 'status', 'aria-live': 'polite' });
  const atualizarBotao = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Ler as mudanças de novo', title: 'Ler de novo', onclick: () => carregar() }, icone('arrows-clockwise', 18));
  const topo = el('header', { class: 'mud-topo' }, resumo, atualizarBotao);
  const corpo = el('div', { class: 'mud-corpo', tabIndex: 0, 'aria-label': 'Mudanças' });
  const contagem = el('span', { class: 'mud-pronto' });
  const descartar = el('button', { class: 'botao texto', type: 'button', text: 'Descartar', onclick: () => (comentarios.clear(), desenhar()) });
  const enviar = el('button', { class: 'botao principal', type: 'button' }, icone('paper-plane-right', 18), el('span'));
  const rodape = el('footer', { class: 'mud-rodape', hidden: true }, contagem, descartar, enviar);
  const raiz = el('div', { class: 'p-corpo mudancas' }, topo, corpo, rodape);

  enviar.addEventListener('click', () => {
    const lista = [...comentarios.values()];
    if (!lista.length) return;
    enviar.disabled = true;
    enviarTexto(lista.map(linhaDoComentario).join('\n\n'), (falhou) => {
      enviar.disabled = false;
      if (falhou) return;
      comentarios.clear();
      desenhar();
    });
  });

  function carregar() {
    if (carregando) return;
    carregando = true;
    erro = '';
    if (!dados) desenhar();
    atualizarBotao.disabled = true;
    mandar({ t: 'diff', instance: id }, (e, r) => {
      carregando = false;
      if (e) erro = e;
      else dados = r;
      desenhar();
    });
  }

  function vazio(iconeNome, titulo, texto, acao) {
    return el('div', { class: 'vazio mud-vazio' }, icone(iconeNome, 28), el('b', { text: titulo }), texto ? el('p', { text: texto }) : null, acao);
  }

  function editor(chave, base, linhaNo, rascunho) {
    corpo.querySelector('.mud-comentar')?.remove();
    const atual = comentarios.get(chave);
    const campoId = `mud-c-${Math.random().toString(36).slice(2, 8)}`;
    const campo = el('textarea', { id: campoId, rows: 2, value: rascunho ?? atual?.texto ?? '' });
    const fechar = () => (caixa.remove(), linhaNo.focus());
    const salvar = () => {
      const texto = campo.value.trim();
      if (texto) comentarios.set(chave, { ...base, texto });
      else comentarios.delete(chave);
      caixa.remove();
      desenhar();
    };
    campo.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') return ev.preventDefault(), fechar();
      if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) return ev.preventDefault(), salvar();
    });
    const caixa = el(
      'div',
      { class: 'mud-comentar', 'data-chave': chave },
      el('label', { for: campoId, text: `Comentário sobre a linha ${base.num}` }),
      campo,
      el('div', { class: 'mud-comentar-acoes' }, el('span', { class: 'dica', text: `${CTRL}+Enter adiciona` }), el('button', { class: 'botao texto', type: 'button', text: 'Cancelar', onclick: fechar }), el('button', { class: 'botao', type: 'button', text: atual ? 'Salvar' : 'Adicionar', onclick: salvar })),
    );
    linhaNo.after(caixa);
    if (rascunho == null) {
      animarEntrada(caixa);
      caixa.scrollIntoView({ block: 'nearest', behavior: semMovimento.matches ? 'auto' : 'smooth' });
    }
    campo.focus({ preventScroll: true });
  }

  function linhaDoDiff(f, l) {
    const num = l.t === '-' ? l.a : l.n;
    const chave = `${f.caminho}|${l.t}|${num}`;
    const base = { caminho: f.caminho, t: l.t, num, x: l.x };
    const sinal = l.t === ' ' ? '' : l.t === '+' ? '+' : '−';
    const no = el(
      'div',
      { class: 'mud-linha', 'data-t': l.t, 'data-chave': chave, role: 'button', tabIndex: 0, 'aria-label': `${l.t === '+' ? 'Somada' : l.t === '-' ? 'Tirada' : 'Linha'} ${num}: ${l.x.trim() || 'vazia'}. Comentar` },
      el('span', { class: 'n', text: l.a ?? '' }),
      el('span', { class: 'n', text: l.n ?? '' }),
      el('span', { class: 's', 'aria-hidden': 'true', text: sinal }),
      el('code', { text: l.x || ' ' }),
    );
    const abrir = () => editor(chave, base, no);
    no.reabrir = (texto) => editor(chave, base, no, texto);
    no.addEventListener('click', abrir);
    no.addEventListener('keydown', (ev) => (ev.key === 'Enter' || ev.key === ' ') && (ev.preventDefault(), abrir()));
    const feito = comentarios.get(chave);
    if (!feito) return no;
    const tirar = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Tirar este comentário', title: 'Tirar', onclick: () => (comentarios.delete(chave), desenhar()) }, icone('x', 16));
    const editar = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Editar este comentário', title: 'Editar', onclick: () => editor(chave, base, no) }, icone('pencil-simple', 16));
    return [no, el('div', { class: 'mud-comentario' }, icone('chat-text', 16), el('p', { text: feito.texto }), editar, tirar)];
  }

  function arquivo(f) {
    const fechado = fechados.has(f.caminho);
    const cab = el(
      'button',
      { class: 'mud-arquivo-cab', type: 'button', 'aria-expanded': String(!fechado) },
      icone(fechado ? 'caret-right' : 'caret-down', 16),
      el('span', { class: 'caminho', text: f.caminho, title: f.antes ? `Antes: ${f.antes}` : f.caminho }),
      ESTADO_ARQUIVO[f.estado] ? el('span', { class: 'mud-estado', text: ESTADO_ARQUIVO[f.estado] }) : null,
      numeros(f),
    );
    cab.addEventListener('click', () => {
      if (fechado) fechados.delete(f.caminho);
      else fechados.add(f.caminho);
      desenhar();
    });
    let conteudo = null;
    if (!fechado) {
      if (f.grande) conteudo = el('p', { class: 'mud-grande', text: f.binario ? 'Arquivo binário: mudou, mas não dá para mostrar as linhas.' : 'Mudou, grande demais para mostrar aqui.' });
      else if (!f.trechos.length) conteudo = el('p', { class: 'mud-grande', text: f.estado === 'novo' ? 'Arquivo novo, vazio.' : 'Só mudou a permissão ou o nome do arquivo.' });
      else conteudo = el('div', { class: 'mud-trechos' }, f.trechos.map((h) => [el('div', { class: 'mud-cab', text: tituloDoTrecho(h.cab) }), h.linhas.map((l) => linhaDoDiff(f, l))]));
    }
    return el('section', { class: 'mud-arquivo', 'data-caminho': f.caminho }, cab, conteudo);
  }

  // So o rodape depende do estado da sessao: o resto so muda com um diff novo ou um comentario.
  function rodapeDe() {
    const n = comentarios.size;
    const s = sessaoPorId(id);
    rodape.hidden = !n;
    contagem.textContent = s && !s.canSend ? 'Esta conversa não recebe mensagens agora.' : n ? `${plural(n, 'comentário pronto', 'comentários prontos')} para mandar` : '';
    enviar.lastChild.textContent = n === 1 ? 'Enviar 1 comentário' : `Enviar ${n} comentários`;
    enviar.disabled = !s?.canSend;
  }
  function desenhar() {
    const rolagem = corpo.scrollTop;
    // O comentario sendo escrito sobrevive a um diff novo (o agente terminou um turno no meio).
    const aberto = corpo.querySelector('.mud-comentar');
    const escrevendo = aberto && { chave: aberto.dataset.chave, texto: aberto.querySelector('textarea').value };
    const n = comentarios.size;
    const s = sessaoPorId(id);
    rodape.hidden = !n;
    contagem.textContent = s && !s.canSend ? 'Esta conversa não recebe mensagens agora.' : n ? `${plural(n, 'comentário pronto', 'comentários prontos')} para mandar` : '';
    enviar.lastChild.textContent = n === 1 ? 'Enviar 1 comentário' : `Enviar ${n} comentários`;
    enviar.disabled = !s?.canSend;
    atualizarBotao.disabled = carregando;
    if (!dados) {
      resumo.textContent = carregando ? 'Lendo as mudanças' : '';
      const semRede = erro === 'Sem conexão com o duckV.';
      corpo.replaceChildren(
        erro
          ? vazio('warning-circle', semRede ? 'Sem conexão com o duckV' : 'Não deu para ler as mudanças', semRede ? 'Assim que a janela reconectar, tente de novo.' : erro, el('button', { class: 'botao quieto', type: 'button', onclick: () => carregar() }, icone('arrows-clockwise', 18), 'Tentar de novo'))
          : vazio('git-diff', 'Lendo as mudanças', 'Comparando a pasta da conversa com o último commit.'),
      );
      return;
    }
    if (erro) avisar(erro);
    if (!dados.git) {
      resumo.textContent = 'Sem repositório git';
      corpo.replaceChildren(vazio('folder', 'Esta pasta não usa git', dados.msg || 'Sem git não dá para saber o que o agente mudou.'));
      return;
    }
    const fs = dados.arquivos || [];
    resumo.replaceChildren(
      el('b', { text: fs.length ? plural(fs.length, 'arquivo mudou', 'arquivos mudaram') : 'Nada mudou' }),
      fs.length ? numeros(dados) : null,
      dados.ramo && dados.ramo !== 'HEAD' ? el('span', { class: 'mud-ramo', text: `no ramo ${dados.ramo}` }) : null,
    );
    if (dados.erro) return corpo.replaceChildren(vazio('warning-circle', 'O git não respondeu', dados.erro));
    if (!fs.length) return corpo.replaceChildren(vazio('check-circle', 'Nada mudou desde o último commit', 'Quando o agente mexer em algum arquivo desta pasta, a mudança aparece aqui.'));
    const irPara = (f) => {
      fechados.delete(f.caminho);
      desenhar();
      corpo.querySelector(`.mud-arquivo[data-caminho="${CSS.escape(f.caminho)}"]`)?.scrollIntoView({ block: 'start', behavior: semMovimento.matches ? 'auto' : 'smooth' });
    };
    const lista = el(
      'ul',
      { class: 'mud-lista', 'aria-label': 'Arquivos que mudaram' },
      fs.map((f) => el('li', null, el('button', { type: 'button', onclick: () => irPara(f) }, el('span', { class: 'caminho', text: f.caminho }), ESTADO_ARQUIVO[f.estado] ? el('span', { class: 'mud-estado', text: ESTADO_ARQUIVO[f.estado] }) : null, numeros(f)))),
    );
    corpo.replaceChildren(...[lista, dados.grande ? el('p', { class: 'mud-aviso', text: 'O diff inteiro é grande demais: alguns arquivos aparecem só com os números.' }) : null, ...fs.map(arquivo)].filter(Boolean));
    corpo.scrollTop = rolagem;
    if (escrevendo) [...corpo.querySelectorAll('.mud-linha')].find((x) => x.dataset.chave === escrevendo.chave)?.reabrir(escrevendo.texto);
  }

  return {
    raiz,
    carregar,
    desenhar,
    rodape: rodapeDe,
    get carregado() {
      return !!dados;
    },
  };
}

// ------------------------------------------------------------ busca na conversa (Ctrl+F)
// Marca os achados com a Custom Highlight API (o texto da conversa nao muda); so uma busca por vez.
let buscaAberta = null;
function buscaNaConversa(conversa) {
  const campo = el('input', { type: 'search', placeholder: 'Buscar na conversa', 'aria-label': 'Buscar na conversa', spellcheck: false });
  const contador = el('span', { class: 'busca-contador', role: 'status', 'aria-live': 'polite' });
  const anterior = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Achado anterior', title: 'Anterior (Shift+Enter)', onclick: () => ir(-1) }, icone('caret-up', 18));
  const proximo = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Próximo achado', title: 'Próximo (Enter)', onclick: () => ir(1) }, icone('caret-down', 18));
  const fechar = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Fechar a busca', title: 'Fechar (Esc)', onclick: () => obj.fechar() }, icone('x', 18));
  const raiz = el('div', { class: 'busca-conversa', role: 'search', hidden: true }, icone('magnifying-glass', 18), campo, contador, anterior, proximo, fechar);
  let achados = [];
  let atual = -1;
  const temApi = typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight === 'function';
  const visivel = (no) => (no.checkVisibility ? no.checkVisibility() : !!no.offsetParent);
  function procurar(manter) {
    const q = campo.value.trim().toLocaleLowerCase('pt-BR');
    const antes = achados[atual];
    achados = [];
    if (q) {
      const andar = document.createTreeWalker(conversa, NodeFilter.SHOW_TEXT);
      for (let no = andar.nextNode(); no; no = andar.nextNode()) {
        const pai = no.parentElement;
        if (!pai || pai.closest('button, .vazio') || !visivel(pai)) continue;
        const t = no.data.toLocaleLowerCase('pt-BR');
        for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length)) {
          const r = new Range();
          r.setStart(no, i);
          r.setEnd(no, i + q.length);
          achados.push(r);
        }
      }
    }
    // Com mensagens chegando, o achado de agora continua o mesmo; numa busca nova, comeca pelo mais recente.
    const mesmo = manter && antes ? achados.findIndex((r) => r.startContainer === antes.startContainer && r.startOffset === antes.startOffset) : -1;
    atual = mesmo >= 0 ? mesmo : achados.length - 1;
    pintar(mesmo < 0);
  }
  function pintar(rolar) {
    const tem = achados.length > 0;
    const digitado = !!campo.value.trim();
    contador.textContent = !digitado ? '' : tem ? `${atual + 1} de ${achados.length}` : 'Nenhum achado';
    contador.dataset.vazio = String(digitado && !tem);
    anterior.disabled = proximo.disabled = !tem;
    if (temApi) {
      CSS.highlights.set('busca', new Highlight(...achados));
      CSS.highlights.set('busca-atual', new Highlight(...(tem ? [achados[atual]] : [])));
    }
    if (rolar && tem) achados[atual].startContainer.parentElement?.scrollIntoView({ block: 'center', behavior: semMovimento.matches ? 'auto' : 'smooth' });
  }
  function ir(passo) {
    if (!achados.length) return;
    atual = (atual + passo + achados.length) % achados.length;
    pintar(true);
  }
  let espera = null;
  campo.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(() => procurar(false), 90);
  });
  campo.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') return ev.preventDefault(), ir(ev.shiftKey ? -1 : 1);
    if (ev.key === 'Escape') return ev.preventDefault(), obj.fechar();
  });
  const obj = {
    raiz,
    abrir() {
      if (buscaAberta && buscaAberta !== obj) buscaAberta.fechar(false);
      buscaAberta = obj;
      const era = raiz.hidden;
      raiz.hidden = false;
      if (era) animarEntrada(raiz);
      campo.focus();
      campo.select();
      if (campo.value) procurar(false);
    },
    fechar(focar = true) {
      if (raiz.hidden) return;
      raiz.hidden = true;
      achados = [];
      atual = -1;
      if (temApi && buscaAberta === obj) {
        CSS.highlights.delete('busca');
        CSS.highlights.delete('busca-atual');
      }
      if (buscaAberta === obj) buscaAberta = null;
      if (focar) conversa.focus();
    },
    // A conversa mudou (mensagem nova, conversa redesenhada): refaz os achados sem pular.
    refazer() {
      if (!raiz.hidden && campo.value.trim()) procurar(true);
    },
  };
  return obj;
}

function criarPainel(id, opts = {}) {
  let modo = opts.modo === 'terminal' || opts.modo === 'mudancas' ? opts.modo : 'conversa';
  const corConta = el('span', { class: 'p-cor', 'aria-hidden': 'true' });
  const titulo = el('h2');
  const linha = el('p');
  const segConversa = el('button', { type: 'button', role: 'tab', 'aria-label': 'Conversa', onclick: () => trocarModo('conversa') }, icone('chat-text', 16), el('span', { class: 'rot', text: 'Conversa' }));
  const segMudancas = el('button', { type: 'button', role: 'tab', 'aria-label': 'Mudanças', onclick: () => trocarModo('mudancas') }, icone('git-diff', 16), el('span', { class: 'rot', text: 'Mudanças' }));
  const segTerminal = el('button', { type: 'button', role: 'tab', 'aria-label': 'Terminal', onclick: () => trocarModo('terminal') }, icone('terminal-window', 16), el('span', { class: 'rot', text: 'Terminal' }));
  const mais = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Mais ações desta conversa', title: 'Mais ações', onclick: () => abrirMenu(mais, menuDaSessao()) }, icone('dots-three', 20));
  const fechar = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Fechar painel', title: `Fechar painel (${CTRL}+W)`, onclick: () => area.fechar(raiz) }, icone('x', 18));
  const topo = el('header', { class: 'p-topo' }, corConta, el('div', { class: 'p-titulo' }, titulo, linha), el('div', { class: 'segmentos', role: 'tablist', 'aria-label': 'Ver' }, segConversa, segMudancas, segTerminal), mais, fechar);

  // --- conversa
  const ctxTexto = el('span');
  const ctxCaixa = el('span', { class: 'ctx', title: 'Quanto da memória da conversa já foi usado' }, ctxTexto);
  const gasto = el('span');
  const tarefasTexto = el('button', { class: 'tarefas-botao', type: 'button', 'aria-expanded': 'false' });
  const tarefasLista = el('ol', { hidden: true });
  const tarefas = el('div', { class: 'tarefas' }, tarefasTexto, tarefasLista);
  tarefasTexto.addEventListener('click', () => {
    const abrir = tarefasLista.hidden;
    tarefasLista.hidden = !abrir;
    tarefasTexto.setAttribute('aria-expanded', String(abrir));
    if (abrir) animarEntrada(tarefasLista);
  });
  const info = el('div', { class: 'p-info' }, ctxCaixa, gasto, tarefas);
  const conversa = el('div', { class: 'conversa', role: 'log', 'aria-label': 'Conversa', tabIndex: 0 });
  const pedidos = el('div', { class: 'pedidos' });
  const rapidas = el('button', { class: 'so-icone anexar', type: 'button', 'aria-label': 'Mensagens prontas', title: 'Mensagens prontas', onclick: () => abrirMenu(rapidas, [{ rotulo: 'Mensagens prontas: um clique envia' }, ...S.prefs.rapidas.map((r) => ({ texto: r.length > 60 ? `${r.slice(0, 59)}…` : r, icone: 'arrow-up', acao: () => mandarDeNovo(r) }))]) }, icone('lightning', 18));
  const campo = el('textarea', { rows: 1, 'aria-label': 'Mensagem' });
  const enviar = el('button', { class: 'enviar', type: 'submit', 'aria-label': 'Enviar', onclick: () => enviar.dataset.modo === 'parar' && tecla('esc', 'Interrompido') }, icone('arrow-up', 20));
  const anexar = el('button', { class: 'so-icone anexar', type: 'button', 'aria-label': 'Anexar arquivo', title: 'Anexar arquivo (ou arraste para cá)' }, icone('paperclip', 18));
  const escolherArquivo = el('input', { type: 'file', hidden: true, multiple: true });
  const listaComandos = el('ul', { class: 'comandos-lista', role: 'listbox', hidden: true });
  const prontos = el('div', { class: 'anexos-prontos', role: 'list', 'aria-label': 'Anexos desta mensagem', hidden: true });
  // O pato da sessao mora em cima da caixa de mensagem: anda de ponta a ponta enquanto o agente
  // trabalha, pula com a exclamacao quando precisa de voce e cochila quando a sessao acaba.
  const pato = bicho(true, { roteiro: true, inicio: 0.06 });
  const estadoTxt = el('span', { class: 'doca-estado' });
  const anel = anelContexto();
  // ver a tela sem sair da conversa e mostrar ao agente
  const tela = telaNaConversa({
    classe: 'botao pequeno botao-tela',
    aoFoto: (a) => (anexos.length < 10 ? (anexos.push({ ...a, id: ++seqAnexo, novo: true }), desenharAnexos(), campo.focus()) : (avisar('Até 10 anexos por mensagem.'), false)),
    aoExpandir: () => vista.mostrar('computador'),
  });
  topo.insertBefore(tela.botao, topo.querySelector('.segmentos'));
  const barraEscrever = el('div', { class: 'escrever-barra' }, anexar, rapidas, estadoTxt, anel.raiz, enviar);
  const form = el('form', { class: 'escrever' }, listaComandos, prontos, campo, barraEscrever, escolherArquivo);
  const leitura = el('div', { class: 'leitura', hidden: true });
  const doca = el('div', { class: 'doca' }, el('div', { class: 'doca-pato' }, pato), form, leitura);
  const nota = el('p', { class: 'p-nota' });
  const mandarDeNovo = (texto) => {
    const respondeu = fim.mandou(texto);
    mandar({ t: 'send', instance: id, text: texto }, (erro) => {
      respondeu(erro);
      if (erro) (devolver(texto), avisar(erro));
    });
  };
  // "Mandar de novo", depois de um erro, repete a sua ultima mensagem
  const fim = fimDaConversa(conversa, { reenviar: () => mandarDeNovo((conversas.get(id) || []).findLast((m) => m.role === 'user')?.text || 'Continue de onde parou.') });
  const acoesDaSua = (m) => {
    if (!sessao()?.canSend) return [];
    return [
      ['pencil-simple', 'Editar e mandar de novo', () => ((campo.value = m.text), ajustarAltura(), campo.focus())],
      ['repeat', 'Mandar de novo', () => mandarDeNovo(m.text)],
    ];
  };
  const filaMsgs = filaDeMensagens(id, { aoTirar: fim.tirouDaFila, verTerminal: () => S.desktop && trocarModo('terminal'), enterSalva: true });
  const baixo = el('div', { class: 'p-baixo' }, pedidos, nota, filaMsgs.raiz, doca);
  const escritor = escritorDaConversa(fim, (m) => criarMensagem(m, acoesDaSua(m)));
  const busca = buscaNaConversa(conversa);
  const vistaConversa = el('div', { class: 'p-corpo' }, info, tela.painel, busca.raiz, conversa, baixo);

  // --- mudancas: o diff da pasta, lido de novo ao abrir a aba e quando o agente termina um turno
  const mudancas = vistaDeMudancas(id, (texto, pronto) =>
    mandar({ t: 'send', instance: id, text: texto }, (erro) => {
      avisar(erro || 'Comentários enviados para a conversa');
      pronto(!!erro);
    }),
  );
  const vistaMudancas = mudancas.raiz;
  let statusAntes = null;

  // --- terminal de verdade (xterm.js com a saida crua do terminal virtual)
  const caixaTerminal = el('div', { class: 'terminal-caixa' });
  const avisoTerminal = el('div', { class: 'terminal-aviso', hidden: true });
  const vistaTerminal = el('div', { class: 'p-corpo' }, caixaTerminal, avisoTerminal);

  const corpo = el('div', { class: 'p-corpo' });
  const raiz = el('section', { class: 'painel', 'aria-label': 'Conversa', tabIndex: -1 }, topo, corpo);
  raiz.dataset.sessao = id;

  const sessao = () => sessaoPorId(id);
  const tecla = (k, ok) => mandar({ t: 'key', instance: id, key: k }, (erro) => (erro ? avisar(erro) : ok && avisar(ok)));
  const enviarTexto = (texto, ok) => mandar({ t: 'send', instance: id, text: texto }, (erro) => avisar(erro || ok));

  function menuDaSessao() {
    const s = sessao();
    if (!s) return [{ texto: 'Fechar painel', icone: 'x', acao: () => area.fechar(raiz) }];
    const conta = contaDe(s);
    const ag = agenteDaConta(conta);
    const vivo = s.status !== 'ended';
    const itens = [];
    if (s.hosted && vivo) {
      itens.push({ texto: 'Interromper', icone: 'hand-palm', acao: () => tecla('esc', 'Interrompido') });
      if (ag.id === 'claude') {
        itens.push({ texto: 'Compactar conversa', icone: 'stack', acao: () => enviarTexto('/compact', 'Compactação pedida') });
        itens.push({ texto: 'Limpar conversa', icone: 'broom', acao: async () => (await confirmar({ titulo: 'Limpar a conversa?', texto: 'O agente começa do zero nesta conversa. A conversa antiga continua em "Todas as conversas".', sim: 'Limpar', perigo: true })) && enviarTexto('/clear', 'Conversa limpa') });
      }
      if (ag.modelos?.length > 1) {
        itens.push('-', { rotulo: 'Modelo' });
        const atual = String(s.model || '').toLowerCase();
        for (const m of ag.modelos) itens.push({ texto: m.rotulo, marcado: m.id !== 'default' && atual.includes(m.id), acao: () => enviarTexto(`/model ${m.id}`, `Modelo: ${m.rotulo}`) });
      }
      if (ag.id === 'claude' && ag.esforcos?.length) {
        itens.push('-', { rotulo: 'Esforço de raciocínio' });
        for (const e of ag.esforcos) itens.push({ texto: e.rotulo, marcado: s.effort === e.id, acao: () => enviarTexto(`/effort ${e.id}`, `Esforço: ${e.rotulo}`) });
      }
      if (ag.id === 'claude') {
        itens.push('-', { rotulo: 'Modo de permissão' });
        for (const m of ag.modos) {
          const atual = s.permMode === m.id || (m.id === 'manual' && (!s.permMode || s.permMode === 'default'));
          itens.push({ texto: m.rotulo, marcado: atual, acao: () => mandar({ t: 'modo', instance: id, mode: m.id }, (erro) => avisar(erro || `Modo: ${m.rotulo}`)) });
        }
      }
      itens.push('-');
    }
    itens.push({ texto: 'Abrir ao lado', icone: 'square-split-horizontal', acao: () => area.abrir(id, { aoLado: true, modo }) });
    if (s.cwd && S.desktop && vivo === false) itens.push({ texto: 'Continuar no terminal do sistema', icone: 'arrow-square-out', acao: () => abrirNoTerminalDoSistema(conta.id, s.cwd) });
    if (S.desktop && s.cwd) itens.push({ texto: 'Nova conversa nesta pasta, no terminal do sistema', icone: 'arrow-square-out', acao: () => abrirNoTerminalDoSistema(conta.id, s.cwd) });
    if (s.cwd) itens.push({ texto: 'Copiar caminho da pasta', icone: 'copy', acao: () => navigator.clipboard.writeText(s.cwd).then(() => avisar('Caminho copiado')) });
    if (s.hosted && vivo) itens.push('-', { texto: 'Encerrar conversa', icone: 'power', perigo: true, acao: async () => (await confirmar({ titulo: `Encerrar ${nomeDaSessao(s)}?`, texto: 'O agente fecha no computador. Dá para continuar a conversa depois, em "Todas as conversas".', sim: 'Encerrar', perigo: true })) && mandar({ t: 'stop', instance: id }, (erro) => avisar(erro || 'Conversa encerrada')) });
    if ((s.desktop || s.historico) && S.host.available && !s.hosted) itens.push('-', { texto: 'Continuar aqui no duckV', icone: 'arrows-clockwise', acao: () => continuar(s) });
    return itens;
  }
  function continuar(s) {
    mandar({ t: 'start', resume: s.sessionId, account: s.account, cols: 100, rows: 32 }, (erro, r) => {
      if (erro) return avisar(erro);
      area.trocar(raiz, r.instance);
    });
  }

  // --- composer: Enter envia, Shift+Enter quebra linha, "/" lista os comandos, "@" cita um arquivo
  // da pasta da sessao e, com a caixa vazia, as setas para cima e para baixo trazem o que ja foi mandado.
  let comandos = null;
  let selecionado = 0;
  let arquivosAchados = { q: null, itens: [] };
  let esperaArquivos = null;
  const pintarEnviar = () => {
    const tem = campo.value.trim() || anexos.some((a) => a.caminho);
    const s = sessao();
    const parar = !tem && !!s?.hosted && s.status === 'working';
    modoDoEnviar(enviar, parar);
    enviar.dataset.pronto = tem || parar ? 'sim' : 'nao';
  };
  const ajustarAltura = () => {
    campo.style.height = 'auto';
    campo.style.height = `${Math.min(campo.scrollHeight, 240)}px`;
    pintarEnviar();
  };
  // O "@palavra" que esta sendo digitado agora, logo antes do cursor.
  const citacao = () => {
    const antes = campo.value.slice(0, campo.selectionStart);
    const m = /(^|\s)@([^\s@]*)$/.exec(antes);
    return m ? { ini: antes.length - m[2].length - 1, q: m[2] } : null;
  };
  function mostrarLista(itens) {
    if (!itens.length) {
      listaComandos.hidden = true;
      return;
    }
    selecionado = Math.min(selecionado, itens.length - 1);
    listaComandos.replaceChildren(
      ...itens.map((c, i) =>
        el(
          'li',
          {
            role: 'option',
            'aria-selected': String(i === selecionado),
            onmousedown: (ev) => {
              ev.preventDefault();
              c.aplicar();
            },
          },
          el('b', { text: c.rotulo }),
          el('span', { text: c.desc || '' }),
        ),
      ),
    );
    listaComandos.hidden = false;
    listaComandos.achados = itens;
    listaComandos.children[selecionado]?.scrollIntoView({ block: 'nearest' });
  }
  function filtrarComandos() {
    const v = campo.value;
    const cit = citacao();
    if (cit) {
      if (arquivosAchados.q !== cit.q) {
        clearTimeout(esperaArquivos);
        esperaArquivos = setTimeout(() => {
          const q = cit.q;
          mandar({ t: 'arquivos', instance: id, q }, (erro, r) => {
            arquivosAchados = { q, itens: erro ? [] : r.itens || [] };
            if (citacao()?.q === q) filtrarComandos();
          });
        }, 120);
        if (arquivosAchados.q == null) return;
      }
      const itens = arquivosAchados.itens.slice(0, 40).map((c) => {
        const corte = c.lastIndexOf('/');
        return { rotulo: corte >= 0 ? c.slice(corte + 1) : c, desc: corte >= 0 ? c.slice(0, corte) : 'na raiz da pasta', aplicar: () => citar(cit, c) };
      });
      return mostrarLista(itens);
    }
    if (!/^\/\S*$/.test(v) || !comandos) {
      listaComandos.hidden = true;
      return;
    }
    const q = v.slice(1).toLowerCase();
    mostrarLista(comandos.filter((c) => c.nome.toLowerCase().startsWith(q)).slice(0, 40).map((c) => ({ rotulo: `/${c.nome}`, desc: c.descricao, nome: c.nome, aplicar: () => completar(c) })));
  }
  function completar(c) {
    campo.value = `/${c.nome} `;
    listaComandos.hidden = true;
    ajustarAltura();
    campo.focus();
  }
  function citar(cit, caminho) {
    const fim = campo.selectionStart;
    const texto = `@${caminho} `;
    campo.value = campo.value.slice(0, cit.ini) + texto + campo.value.slice(fim);
    const pos = cit.ini + texto.length;
    campo.setSelectionRange(pos, pos);
    listaComandos.hidden = true;
    arquivosAchados = { q: null, itens: [] };
    ajustarAltura();
    campo.focus();
  }
  // Historico: as mensagens que voce mandou nesta sessao, da mais nova para a mais velha.
  let passoHistorico = -1;
  let rascunho = '';
  const historico = () => {
    const lista = [];
    for (const m of conversas.get(id) || []) {
      const t = m.role === 'user' ? anexosDoTexto(m.text).texto.trim() : '';
      if (t && lista[lista.length - 1] !== t) lista.push(t);
    }
    return lista.reverse();
  };
  function andarNoHistorico(passo) {
    const lista = historico();
    const novo = Math.max(-1, Math.min(lista.length - 1, passoHistorico + passo));
    if (novo === passoHistorico) return false;
    if (passoHistorico === -1) rascunho = campo.value;
    passoHistorico = novo;
    campo.value = novo === -1 ? rascunho : lista[novo];
    ajustarAltura();
    campo.setSelectionRange(campo.value.length, campo.value.length);
    return true;
  }
  campo.addEventListener('input', () => {
    ajustarAltura();
    passoHistorico = -1;
    if (campo.value.startsWith('/') && !comandos) {
      comandos = [];
      mandar({ t: 'comandos', instance: id }, (erro, r) => {
        if (erro) return void (comandos = null); // tenta de novo na proxima letra
        comandos = (r.itens || []).map((c) => ({ nome: String(c.nome || c.name || '').replace(/^\//, ''), descricao: c.descricao || c.description || '' })).filter((c) => c.nome);
        filtrarComandos();
      });
    }
    selecionado = 0;
    filtrarComandos();
  });
  campo.addEventListener('keydown', (ev) => {
    if (!listaComandos.hidden) {
      const n = listaComandos.achados?.length || 0;
      if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
        selecionado = (selecionado + (ev.key === 'ArrowDown' ? 1 : -1) + n) % n;
        mostrarLista(listaComandos.achados);
        return ev.preventDefault();
      }
      const escolhido = listaComandos.achados[selecionado];
      if (ev.key === 'Tab' || (ev.key === 'Enter' && !ev.shiftKey && !(escolhido?.nome && campo.value.trim() === `/${escolhido.nome}`))) {
        escolhido?.aplicar();
        return ev.preventDefault();
      }
      if (ev.key === 'Escape') {
        listaComandos.hidden = true;
        return ev.preventDefault();
      }
    }
    // Setas no historico so com a caixa vazia (ou ja mostrando um item dele), para nao roubar o cursor do texto.
    if ((ev.key === 'ArrowUp' || ev.key === 'ArrowDown') && !ev.shiftKey && !ev.altKey && !ev.ctrlKey && !ev.metaKey) {
      const navegando = passoHistorico >= 0 && campo.value === historico()[passoHistorico];
      if ((!campo.value || navegando) && andarNoHistorico(ev.key === 'ArrowUp' ? 1 : -1)) return ev.preventDefault();
    }
    if (ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) {
      ev.preventDefault();
      form.requestSubmit();
    }
  });
  campo.addEventListener('blur', () => setTimeout(() => (listaComandos.hidden = true), 120));
  // O computador recusou: o texto volta para a caixa, junto do que ja foi escrito depois.
  function devolver(texto, vao = []) {
    campo.value = [texto, campo.value].filter(Boolean).join('\n\n');
    anexos = [...vao, ...anexos];
    desenharAnexos();
    ajustarAltura();
  }
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (anexos.some((a) => a.estado === 'enviando')) return avisar('Espere os anexos terminarem de subir.');
    const prontosAgora = anexos.filter((a) => a.caminho);
    // Os caminhos vao no fim da mensagem, um por linha: o agente le os arquivos, e a conversa mostra
    // a miniatura no lugar do caminho (veja anexosDoTexto).
    const texto = [campo.value.trim(), prontosAgora.map((a) => a.caminho).join('\n')].filter(Boolean).join('\n\n');
    if (!texto) return;
    // A mensagem aparece na conversa na hora. Se o computador recusar, ela volta para a caixa.
    const escrito = campo.value;
    const respondeu = fim.mandou(texto);
    campo.value = '';
    passoHistorico = -1;
    anexos = anexos.filter((a) => !prontosAgora.includes(a));
    desenharAnexos();
    ajustarAltura();
    mandar({ t: 'send', instance: id, text: texto }, (erro) => {
      respondeu(erro);
      if (erro) (devolver(escrito, prontosAgora), avisar(erro));
    });
  });

  // --- anexos: o arquivo sobe para a pasta do duckV na hora e aparece como miniatura acima da caixa
  // de mensagem; o caminho so entra na mensagem quando ela e enviada.
  let anexos = []; // { id, nome, tamanho, imagem, previa, estado: 'enviando' | 'pronto' | 'erro', caminho, erro }
  let seqAnexo = 0;
  const tamanhoLegivel = (n) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`);
  // Miniatura pequena feita aqui mesmo (data: URL), sem esperar o envio e sem abrir a politica de seguranca.
  async function miniatura(arquivo) {
    try {
      const bmp = await createImageBitmap(arquivo);
      const lado = 160;
      const k = Math.min(1, lado / Math.max(bmp.width, bmp.height));
      const c = document.createElement('canvas');
      c.width = Math.max(1, Math.round(bmp.width * k));
      c.height = Math.max(1, Math.round(bmp.height * k));
      c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
      bmp.close?.();
      return c.toDataURL('image/png');
    } catch {
      return null;
    }
  }
  function desenharAnexos() {
    prontos.hidden = !anexos.length;
    prontos.replaceChildren(
      ...anexos.map((a) => {
        const tirar = el('button', { class: 'anexo-tirar', type: 'button', 'aria-label': `Tirar ${a.nome}`, title: 'Tirar da mensagem', onclick: () => ((anexos = anexos.filter((x) => x !== a)), desenharAnexos(), ajustarAltura(), campo.focus()) }, icone('x', 14));
        const situacao = a.estado === 'enviando' ? 'Enviando…' : a.estado === 'erro' ? a.erro || 'Não foi' : tamanhoLegivel(a.tamanho);
        const item = a.previa
          ? el('div', { class: 'anexo-item imagem', role: 'listitem', 'data-estado': a.estado, title: `${a.nome}\n${situacao}` }, el('img', { src: a.previa, alt: a.nome }), a.estado === 'enviando' ? el('span', { class: 'anexo-girando', 'aria-hidden': 'true' }) : null, tirar)
          : el('div', { class: 'anexo-item arquivo', role: 'listitem', 'data-estado': a.estado }, icone(a.estado === 'erro' ? 'warning-circle' : 'paperclip', 18), el('span', { class: 't' }, el('b', { text: a.nome }), el('span', { text: situacao })), tirar);
        if (a.novo) {
          animarEntrada(item, 'entra-anexo');
          a.novo = false;
        }
        return item;
      }),
    );
  }
  async function anexarArquivos(arquivos, colado = false) {
    if (anexos.length + arquivos.length > 10) {
      avisar('Até 10 anexos por mensagem.');
      arquivos = arquivos.slice(0, Math.max(0, 10 - anexos.length));
    }
    await Promise.all(
      arquivos.map(async (f, i) => {
        if (f.size > 25 * 1024 * 1024) return avisar(`${f.name}: grande demais (máximo de 25 MB).`);
        const imagem = /^image\/(png|jpe?g|gif|webp|bmp)$/.test(f.type);
        // Print colado chega como "image.png": ganha um nome com a hora, para dar para diferenciar.
        const agora = new Date();
        const nome = colado && imagem ? `print-${String(agora.getHours()).padStart(2, '0')}${String(agora.getMinutes()).padStart(2, '0')}${String(agora.getSeconds()).padStart(2, '0')}${arquivos.length > 1 ? `-${i + 1}` : ''}.${f.type.split('/')[1].replace('jpeg', 'jpg')}` : f.name;
        const a = { id: ++seqAnexo, nome, tamanho: f.size, imagem, previa: null, estado: 'enviando', caminho: null, novo: true };
        anexos.push(a);
        desenharAnexos();
        if (imagem) {
          a.previa = await miniatura(f);
          desenharAnexos();
        }
        try {
          const r = await fetch(`/api/anexo?nome=${encodeURIComponent(nome)}`, { method: 'POST', credentials: 'same-origin', body: f });
          const j = await r.json();
          if (!r.ok) throw new Error(j.erro || 'falhou');
          Object.assign(a, { estado: 'pronto', caminho: j.caminho, url: j.url });
        } catch (e) {
          Object.assign(a, { estado: 'erro', erro: e.message === 'Failed to fetch' ? 'Sem conexão' : e.message });
          avisar(`Não consegui anexar ${nome}: ${a.erro}`);
        }
        if (anexos.includes(a)) desenharAnexos();
        ajustarAltura();
      }),
    );
    campo.focus();
  }
  anexar.addEventListener('click', () => escolherArquivo.click());
  escolherArquivo.addEventListener('change', () => {
    anexarArquivos([...escolherArquivo.files]);
    escolherArquivo.value = '';
  });
  form.addEventListener('dragover', (ev) => {
    if (![...ev.dataTransfer.types].includes('Files')) return;
    ev.preventDefault();
    form.classList.add('solta');
  });
  form.addEventListener('dragleave', () => form.classList.remove('solta'));
  form.addEventListener('drop', (ev) => {
    form.classList.remove('solta');
    if (!ev.dataTransfer.files.length) return;
    ev.preventDefault();
    anexarArquivos([...ev.dataTransfer.files]);
  });
  campo.addEventListener('paste', (ev) => {
    const fs = [...(ev.clipboardData?.files || [])];
    if (fs.length) {
      ev.preventDefault();
      anexarArquivos(fs, true);
    }
  });

  // --- conversa
  const textoVazio = (s) =>
    s?.hosted
      ? 'A conversa aparece aqui depois da sua primeira mensagem. Se o agente perguntar algo ao abrir, a pergunta surge logo abaixo, com botões.'
      : s?.origem === 'nuvem' || s?.origem === 'cowork'
        ? 'Buscando as mensagens na Anthropic.'
        : 'As mensagens aparecem aqui assim que a conversa começar.';
  const vazioDaConversa = (s) => el('div', { class: 'vazio' }, icone(s?.origem === 'nuvem' ? 'cloud' : s?.origem === 'cowork' ? 'briefcase' : 'chat-text', 28), el('p', { text: textoVazio(s) }));
  function desenharConversa(tudo, novas) {
    if (tudo) {
      const guardadas = conversas.get(id);
      const itens = visiveis(guardadas || []);
      escritor.zerar();
      if (itens.length) for (const m of itens.slice(-600)) escritor.por(m, false);
      else fim.por(guardadas ? vazioDaConversa(sessao()) : esqueletoDaConversa());
      fim.chegou(guardadas || [], true);
      busca.refazer();
      return;
    }
    const itens = visiveis(novas);
    if (itens.length) conversa.querySelector(':scope > .vazio, :scope > .conversa-esqueleto')?.remove();
    for (const m of itens) escritor.por(m, true);
    fim.chegou(novas, false);
    busca.refazer();
  }
  const largarConversa = ouvir('conversa', id, desenharConversa);

  // --- terminal
  let term = null;
  let fit = null;
  let ligadoCru = false;
  let tamanhoTimer = null;
  const observador = new ResizeObserver(() => {
    clearTimeout(tamanhoTimer);
    tamanhoTimer = setTimeout(ajustarTerminal, 120);
  });
  function temaTerminal() {
    return {
      background: '#1f1e1d',
      foreground: '#f5f4ef',
      cursor: '#d97757',
      cursorAccent: '#1f1e1d',
      selectionBackground: 'rgba(255, 140, 58, 0.35)',
      black: '#30302e', red: '#ff6b5e', green: '#7fd48a', yellow: '#ffd84a', blue: '#7aa7ff', magenta: '#e58ac9', cyan: '#6fd3d1', white: '#d8c2b6',
      brightBlack: '#8f8d84', brightRed: '#ffb4ab', brightGreen: '#a8e6b0', brightYellow: '#ffe58a', brightBlue: '#a9c4ff', brightMagenta: '#f3b5df', brightCyan: '#a3e8e6', brightWhite: '#fff8f5',
    };
  }
  function montarTerminal() {
    if (term || typeof Terminal === 'undefined') return;
    term = new Terminal({
      fontFamily: "'JetBrains Mono', ui-monospace, Consolas, monospace",
      fontSize: 13,
      lineHeight: 1.15,
      cursorBlink: true,
      scrollback: 5000,
      allowProposedApi: false,
      theme: temaTerminal(),
      macOptionIsMeta: true,
    });
    fit = new FitAddon.FitAddon();
    term.loadAddon(fit);
    term.open(caixaTerminal);
    // em pedacos: o servidor recusa entradas grandes, e um texto colado sumiria inteiro (o "u" nao parte um emoji)
    term.onData((data) => {
      if (ligadoCru) for (const pedaco of data.match(/[\s\S]{1,4000}/gu) || []) mandar({ t: 'cruEntrada', instance: id, data: pedaco });
    });
    // Ctrl+C com texto marcado copia; o resto vai para o programa. Os atalhos do duckV, dentro do
    // terminal, levam Shift junto (Ctrl+Shift+K...), para nao roubar as teclas do agente.
    term.attachCustomKeyEventHandler((ev) => {
      if (ev.type !== 'keydown') return true;
      const mod = ev.ctrlKey || ev.metaKey;
      if (mod && ev.key.toLowerCase() === 'c' && term.hasSelection()) {
        navigator.clipboard.writeText(term.getSelection());
        term.clearSelection();
        return false;
      }
      if (mod && ev.shiftKey && ev.key.toLowerCase() === 'v') {
        ev.preventDefault(); // o navegador tambem colaria, e o texto sairia em dobro
        navigator.clipboard.readText().then((t) => t && term.paste(t));
        return false;
      }
      // Ctrl+V fica com o navegador, que cola o texto; sem isto iria so a tecla para o programa
      if (mod && !ev.altKey && ev.key.toLowerCase() === 'v') return false;
      if (mod && ev.shiftKey) return false;
      return true;
    });
    // so imagem na area de transferencia: o Ctrl+V vai para o agente, que a le
    caixaTerminal.addEventListener('paste', (ev) => {
      if (!ev.clipboardData.getData('text') && ligadoCru) mandar({ t: 'cruEntrada', instance: id, data: '\x16' });
    }, true);
    observador.observe(caixaTerminal);
  }
  function ajustarTerminal() {
    if (!term || modo !== 'terminal' || !caixaTerminal.clientWidth) return;
    try {
      fit.fit();
    } catch {
      return;
    }
    if (ligadoCru) mandar({ t: 'cruTamanho', instance: id, cols: term.cols, rows: term.rows });
  }
  function ligarCru() {
    const s = sessao();
    if (!S.desktop) return mostrarAvisoTerminal('O terminal de verdade só abre no app do duckV para o computador.');
    if (!s?.hosted) {
      const conta = s && contaDe(s);
      return mostrarAvisoTerminal(
        s?.status === 'ended' ? 'Esta conversa foi encerrada.' : 'Esta conversa roda numa janela de terminal do computador, fora do duckV. As mensagens e os pedidos aparecem aqui; o terminal dela fica naquela janela.',
        s?.cwd && conta && S.desktop ? el('button', { class: 'botao quieto', type: 'button', onclick: () => abrirNoTerminalDoSistema(conta.id, s.cwd) }, icone('arrow-square-out', 18), 'Abrir outra no terminal do sistema') : null,
      );
    }
    avisoTerminal.hidden = true;
    montarTerminal();
    if (!term) return mostrarAvisoTerminal('Não consegui carregar o terminal (xterm.js).');
    requestAnimationFrame(() => {
      try {
        fit.fit();
      } catch {
        /* painel escondido */
      }
      mandar({ t: 'cru', instance: id, on: true, cols: term.cols, rows: term.rows }, (erro) => {
        if (erro) return mostrarAvisoTerminal(erro);
        ligadoCru = true;
        term.focus();
      });
    });
  }
  function desligarCru() {
    if (!ligadoCru) return;
    ligadoCru = false;
    mandar({ t: 'cru', instance: id, on: false });
  }
  function mostrarAvisoTerminal(texto, extra) {
    avisoTerminal.replaceChildren(el('div', null, icone('terminal-window', 28), el('p', { text: texto }), extra));
    avisoTerminal.hidden = false;
  }
  const largarCru = ouvir('cru', id, (m) => {
    if (!term) return;
    if (m.inicio) term.reset();
    if (m.data) term.write(m.data);
    if (m.fim) {
      ligadoCru = false;
      term.write('\r\n\x1b[38;2;160;141;132m[conversa encerrada]\x1b[0m\r\n');
    }
  });

  function trocarModo(novo) {
    if (novo === modo && corpo.firstChild) return;
    if (modo === 'terminal' && novo !== 'terminal') desligarCru();
    modo = novo;
    area.salvar();
    atualizar();
    if (modo === 'terminal') ligarCru();
    else if (modo === 'mudancas') mudancas.carregar();
    else {
      conversa.scrollTop = conversa.scrollHeight;
      campo.focus();
    }
  }

  // --- sessao so de leitura
  let marcaLeitura = '';
  function desenharLeitura(s, conta) {
    const m = JSON.stringify([s.origem, s.status, s.link, s.arquivada, S.host.available, s.hosted, s.desktop]);
    if (m === marcaLeitura) return;
    marcaLeitura = m;
    let texto;
    const acoes = [];
    if (s.origem === 'nuvem') {
      texto = s.arquivada ? 'Esta conversa rodou na nuvem e foi arquivada. Dá para ler tudo por aqui.' : 'Esta conversa roda na nuvem da Anthropic. Por aqui você acompanha; para responder, abra no claude.ai.';
      if (s.link) acoes.push(el('a', { class: 'botao principal', href: s.link, target: '_blank', rel: 'noopener noreferrer' }, icone('arrow-up-right', 18), 'Abrir no claude.ai'));
    } else if (s.origem === 'cowork') {
      texto = 'Tarefa do Cowork. Por aqui você acompanha; para responder, use o app Claude do computador.';
    } else if (s.status === 'ended') {
      texto = 'Conversa encerrada.';
      if ((s.desktop || s.historico) && S.host.available) acoes.push(el('button', { class: 'botao principal', type: 'button', onclick: () => continuar(s) }, icone('arrows-clockwise', 18), 'Continuar aqui no duckV'));
    } else if (s.desktop) {
      texto = s.status === 'working' ? 'Esta conversa está trabalhando no app Claude. Espere ela terminar para continuar por aqui.' : 'Conversa do app Claude ou guardada. Para mandar mensagens, continue a mesma conversa aqui. Feche-a no app antes, para as duas não escreverem juntas.';
      if (S.host.available) acoes.push(el('button', { class: 'botao principal', type: 'button', disabled: s.status === 'working', onclick: () => continuar(s) }, icone('arrows-clockwise', 18), 'Continuar aqui no duckV'));
    } else {
      texto = `Esta conversa não recebe mensagens do duckV. Abra-a pelo atalho de ${conta.nome}, com o duckV ligado, ou continue a conversa aqui.`;
      if (s.sessionId && S.host.available) acoes.push(el('button', { class: 'botao quieto', type: 'button', onclick: () => continuar(s) }, icone('arrows-clockwise', 18), 'Continuar aqui'));
    }
    leitura.replaceChildren(el('p', { text: texto }), ...(acoes.length ? [el('div', { class: 'leitura-acoes' }, acoes)] : []));
  }

  function atualizar() {
    const daTela = pegarFotoDaTela(id);
    if (daTela) {
      anexos.push({ ...daTela, id: ++seqAnexo, novo: true });
      desenharAnexos();
    }
    const s = sessao();
    const vista = modo === 'terminal' ? vistaTerminal : modo === 'mudancas' ? vistaMudancas : vistaConversa;
    if (corpo.firstChild !== vista) {
      const tinha = !!corpo.firstChild;
      corpo.replaceChildren(vista);
      if (tinha) animarEntrada(vista, 'entra-modo');
    }
    segConversa.setAttribute('aria-selected', String(modo === 'conversa'));
    segMudancas.setAttribute('aria-selected', String(modo === 'mudancas'));
    segTerminal.setAttribute('aria-selected', String(modo === 'terminal'));
    if (!s) {
      titulo.textContent = S.pronto ? 'Conversa encerrada' : 'Carregando';
      linha.replaceChildren(S.pronto ? 'Ela não está mais aberta no computador.' : 'Buscando a conversa.');
      pato.definir('dorme');
      baixo.hidden = true;
      info.hidden = true;
      tela.atualizar(false, false);
      return;
    }
    const conta = contaDe(s);
    raiz.style.setProperty('--cor', conta.cor);
    titulo.textContent = nomeDaSessao(s);
    dicaEm(titulo, s.cwd || '');
    const ondeTxt = [conta.nome, nomeModelo(s.model), s.cwd].filter(Boolean).join(' · ');
    linha.replaceChildren(chipAgente(conta), ...(origemDe(s).selo ? [seloOrigem(s.origem)] : []), el('span', { class: 'onde', text: ondeTxt, title: ondeTxt }));
    pato.definir(estadoDoPato(s));
    // o mesmo patinho da conta (tipo e cor), como no celular
    pato.style.setProperty('--cor', conta.cor);
    vestirPato(pato, conta.pato);
    doca.dataset.estado = estadoDoPato(s);
    segTerminal.disabled = !S.desktop;
    dicaEm(segTerminal, S.desktop ? (s.hosted ? 'Terminal de verdade desta conversa' : 'Esta conversa roda num terminal do computador') : 'Só no app do duckV para o computador');
    if (area.visivel(id)) novasMsgs.delete(id);

    pintarEnviar();
    // Na barra da caixa: com o que ela trabalha. O que faz agora aparece no fim da conversa.
    fim.atualizar(s);
    const ag = agenteDaConta(conta);
    estadoTxt.textContent =
      s.status === 'ended' ? 'Conversa encerrada'
        : s.arquivada ? 'Arquivada na nuvem'
          : [nomeModelo(s.model), s.effort && (ESFORCOS[s.effort] || s.effort), s.permMode && rotuloDe(ag.modos, s.permMode)].filter(Boolean).join(' · ');
    anel.definir(s.ctx?.size ? s.ctx.pct ?? 0 : null, conta.cor, s.ctx?.size ? `Contexto: ${Math.round(s.ctx.pct ?? 0)}% usado · ${compacto.format(s.ctx.in)} de ${compacto.format(s.ctx.size)} tokens` : '');
    ctxCaixa.hidden = true;
    const gastos = s.tokens.in + s.tokens.cw + s.tokens.out;
    gasto.hidden = !gastos;
    if (gastos) gasto.replaceChildren('Gasto ', el('b', { text: compacto.format(gastos) }), ' tokens', ...(s.lines && (s.lines.add || s.lines.rem) ? ['  ·  Linhas ', el('b', { text: `+${s.lines.add} −${s.lines.rem}` })] : []));
    tarefas.hidden = !s.tasks.length;
    if (s.tasks.length) {
      const feitas = s.tasks.filter((t) => t.status === 'completed').length;
      tarefasTexto.replaceChildren(icone('list-checks', 16), `Tarefas: ${feitas} de ${s.tasks.length}`);
      tarefasLista.replaceChildren(...s.tasks.map((t) => el('li', { 'data-s': t.status }, icone(t.status === 'completed' ? 'check' : 'caret-right', 14), el('span', { text: t.subject }))));
    }
    const vazio = conversa.querySelector(':scope > .vazio p');
    if (vazio) vazio.textContent = textoVazio(s);

    sincronizarPedidos(pedidos, pedidosDe([s], false));
    rapidas.hidden = !s.canSend || s.status === 'ended' || !S.prefs.rapidas.length;
    filaMsgs.desenhar(s);
    segMudancas.disabled = !s.cwd;
    dicaEm(segMudancas, s.cwd ? 'O que mudou na pasta desta conversa' : 'Esta conversa não tem pasta');
    // O agente terminou um turno: a aba Mudancas le o diff de novo (e, fora dela, na proxima vez que abrir).
    const terminouTurno = (statusAntes === 'working' || statusAntes === 'waiting') && s.status !== 'working' && s.status !== 'waiting';
    statusAntes = s.status;
    if (modo === 'mudancas') {
      if (terminouTurno || !mudancas.carregado) mudancas.carregar();
      else mudancas.rodape();
    }
    const viva = s.status !== 'ended';
    baixo.hidden = false;
    // Sessao que o duckV so le: no lugar da caixa, o que da para fazer com ela (o pato continua em cima).
    const soLeitura = !s.canSend && !s.login;
    form.hidden = soLeitura;
    leitura.hidden = !soLeitura;
    if (soLeitura) desenharLeitura(s, conta);
    campo.disabled = enviar.disabled = !s.canSend;
    anexar.disabled = !s.canSend;
    campo.placeholder = s.canSend ? (s.hosted ? `Mensagem para ${conta.nome} ou /comando  ·  Enter envia, Shift+Enter quebra linha` : `Mensagem para ${conta.nome}`) : '';
    nota.textContent = s.login && viva ? 'Siga a entrada na conta pelo Terminal.' : '';
    nota.hidden = !nota.textContent;
    info.hidden = !s.tasks.length && !gastos;
    tela.atualizar(modo === 'conversa', !!s.canSend && viva);
    if (modo === 'terminal' && !ligadoCru && avisoTerminal.hidden && term == null) ligarCru();
  }

  return {
    raiz,
    get id() {
      return id;
    },
    get modo() {
      return modo;
    },
    atualizar,
    focar: () => (modo === 'terminal' ? term?.focus() : campo.focus()),
    // Ctrl+F: a busca fica na Conversa; de outra aba, volta para ela antes.
    buscar() {
      if (modo !== 'conversa') trocarModo('conversa');
      busca.abrir();
    },
    iniciar() {
      mandar({ t: 'open', instance: id, junto: true });
      desenharConversa(true);
      atualizar();
      if (modo === 'terminal') ligarCru();
    },
    religou() {
      mandar({ t: 'open', instance: id, junto: true });
      if (modo === 'terminal' && sessao()?.hosted) ligarCru();
    },
    fechar() {
      desligarCru();
      tela.desligar();
      fim.fechar();
      largarConversa();
      largarCru();
      observador.disconnect();
      term?.dispose();
      mandar({ t: 'close', instance: id });
    },
  };
}

// ------------------------------------------------------------ acoes de uma conta
// O mesmo menu aparece no clique direito da conta na lateral, no botao ⋯ ao lado dela e no cartao da visao geral.
function menuDaConta(c) {
  const ag = agenteDaConta(c);
  const abertas = vivas(c.id).filter((s) => !s.login);
  const itens = [
    { texto: 'Nova conversa nesta conta', icone: 'plus', desligado: !S.host.available || c.instalado === false, acao: () => abrirNova({ conta: c.id }) },
    ...(S.desktop ? [{ texto: 'Abrir no terminal do sistema', icone: 'arrow-square-out', acao: () => abrirNova({ conta: c.id, onde: 'sistema' }) }] : []),
    { texto: 'Todas as conversas', icone: 'chats', acao: () => abrirHistorico(c.id) },
    '-',
    { texto: c.email ? 'Entrar com outro login' : 'Entrar nesta conta', icone: 'sign-in', desligado: c.padrao && ag.id === 'claude', acao: () => entrarNaConta(c) },
  ];
  if (c.email && !c.padrao && ag.podeSair) itens.push({ texto: 'Sair desta conta', icone: 'sign-out', perigo: true, acao: () => sairDaConta(c) });
  if (abertas.some((s) => s.hosted)) itens.push({ texto: `Encerrar ${plural(abertas.filter((s) => s.hosted).length, 'conversa aberta', 'conversas abertas')}`, icone: 'power', perigo: true, acao: () => encerrarSessoesDa(c) });
  itens.push('-', { texto: 'Ajustes da conta', icone: 'gear-six', acao: () => vista.mostrar('opcoes', 'contas') });
  return itens;
}

// Fecha as sessoes que o duckV abriu nesta conta e espera o estado confirmar (ate 10 s).
async function encerrarSessoesDa(c, perguntarAntes = true) {
  const minhas = vivas(c.id).filter((s) => s.hosted && !s.login);
  if (!minhas.length) return true;
  if (perguntarAntes && !(await confirmar({ titulo: `Encerrar as conversas de ${c.nome}?`, texto: `${plural(minhas.length, 'conversa aberta pelo duckV fecha', 'conversas abertas pelo duckV fecham')} no computador. As conversas continuam em "Todas as conversas".`, sim: 'Encerrar', perigo: true }))) return false;
  for (const s of minhas) mandar({ t: 'stop', instance: s.id });
  for (let i = 0; i < 40 && vivas(c.id).some((s) => s.hosted && !s.login); i++) await new Promise((ok) => setTimeout(ok, 250));
  return !vivas(c.id).some((s) => s.hosted && !s.login);
}

// Sair do login de uma conta: a conta, as conversas e as opcoes ficam; para usar de novo, e so entrar.
async function sairDaConta(c) {
  const abertas = vivas(c.id).filter((s) => !s.login);
  const deFora = abertas.filter((s) => !s.hosted);
  if (deFora.length) {
    return confirmar({ titulo: `Feche as janelas de ${c.nome} antes`, texto: `${plural(deFora.length, 'conversa desta conta roda', 'conversas desta conta rodam')} numa janela de terminal do computador. Feche ${deFora.length === 1 ? 'essa janela' : 'essas janelas'} e tente de novo.`, sim: 'Entendi' });
  }
  const ok = await confirmar({
    titulo: `Sair de ${c.nome}?`,
    texto: `O login${c.email ? ` de ${c.email}` : ''} sai deste computador${abertas.length ? ` e ${plural(abertas.length, 'a conversa aberta fecha', 'as conversas abertas fecham')}` : ''}. A conta, as conversas e as opções continuam aqui: para usar de novo, é só entrar.`,
    sim: 'Sair da conta',
    perigo: true,
  });
  if (!ok) return;
  if (abertas.length && !(await encerrarSessoesDa(c, false))) return avisar('Algumas conversas não fecharam. Tente de novo em instantes.');
  mandar({ t: 'conta', op: 'sair', id: c.id }, (e) => avisar(e || `Você saiu de ${c.nome}`));
}

function abrirNoTerminalDoSistema(contaId, cwd) {
  mandar({ t: 'terminalDoSistema', account: contaId, cwd }, (erro) => avisar(erro || 'Abrindo uma janela de terminal'));
}

// ------------------------------------------------------------ area de trabalho (paineis)
const LAYOUTS = [
  ['1', 'Um painel', 'square', 1],
  ['2c', 'Dois lado a lado', 'square-split-horizontal', 2],
  ['2l', 'Dois empilhados', 'square-split-vertical', 2],
  ['3', 'Três', 'stack', 3],
  ['4', 'Quatro em grade', 'squares-four', 4],
];
const vagas = (layout) => LAYOUTS.find((l) => l[0] === layout)?.[3] || 1;

const area = (() => {
  const grade = el('div', { class: 'paineis' });
  let lista = []; // paineis na ordem da grade
  let foco = null;
  function salvar() {
    guardarLocal('paineis', lista.map((p) => ({ id: p.id, modo: p.modo })));
  }
  function aplicar() {
    const layout = LOCAL.layout;
    grade.dataset.layout = vagas(layout) >= lista.length ? layout : lista.length >= 4 ? '4' : lista.length === 3 ? '3' : '2c';
    // Vaga sem sessao: um convite para arrastar uma sessao para la, em vez de um buraco.
    const sobra = lista.length ? Math.max(0, vagas(grade.dataset.layout) - lista.length) : 0;
    const vaga = () => {
      const v = el('div', { class: 'painel-vago' }, el('div', null, icone('square-split-horizontal', 28), el('p', { text: 'Arraste uma conversa da barra lateral para cá.' }), el('p', { class: 'apoio', text: `${CTRL}+clique numa conversa também abre ao lado.` })));
      v.addEventListener('dragover', (ev) => {
        if (!ev.dataTransfer.types.includes('text/duckv-sessao')) return;
        ev.preventDefault();
        v.classList.add('alvo');
      });
      v.addEventListener('dragleave', () => v.classList.remove('alvo'));
      v.addEventListener('drop', (ev) => {
        const sid = ev.dataTransfer.getData('text/duckv-sessao');
        if (sid) {
          ev.preventDefault();
          abrir(sid, { aoLado: true });
        }
      });
      return v;
    };
    grade.replaceChildren(...lista.map((p) => p.raiz), ...Array.from({ length: sobra }, vaga));
    for (const p of lista) p.raiz.dataset.foco = p === foco && lista.length > 1 ? 'sim' : 'nao';
  }
  function focar(p) {
    foco = p;
    for (const x of lista) x.raiz.dataset.foco = x === foco && lista.length > 1 ? 'sim' : 'nao';
  }
  function criar(id, modo) {
    const p = criarPainel(id, { modo });
    p.raiz.addEventListener('focusin', () => focar(p));
    p.raiz.addEventListener('pointerdown', () => focar(p));
    // Arrastar uma sessao da barra lateral para um painel troca o que ele mostra.
    p.raiz.addEventListener('dragover', (ev) => {
      if (!ev.dataTransfer.types.includes('text/duckv-sessao')) return;
      ev.preventDefault();
      p.raiz.classList.add('alvo');
    });
    p.raiz.addEventListener('dragleave', (ev) => !p.raiz.contains(ev.relatedTarget) && p.raiz.classList.remove('alvo'));
    p.raiz.addEventListener('drop', (ev) => {
      p.raiz.classList.remove('alvo');
      const sid = ev.dataTransfer.getData('text/duckv-sessao');
      if (sid) {
        ev.preventDefault();
        trocar(p.raiz, sid);
      }
    });
    return p;
  }
  // Abre uma sessao: se ja esta num painel, vai ate ele; "aoLado" cria um painel novo; sem isso,
  // ocupa o painel em foco (ou cria um, se ainda houver vaga no layout).
  let esperando = null; // sessao recem-criada que ainda nao chegou no estado
  function abrir(id, opts = {}) {
    if (!sessaoPorId(id) && S.pronto) {
      // Sessao que acabou de abrir chega no proximo estado (o servidor junta as mudancas em ~80 ms).
      if (!opts.esperou) {
        esperando = { id, opts: { ...opts, esperou: true }, ate: Date.now() + 5000 };
        return;
      }
      return avisar('Essa conversa não está mais aberta.');
    }
    novasMsgs.delete(id);
    const ja = lista.find((p) => p.id === id);
    if (ja && !opts.aoLado) {
      if (opts.modo && ja.modo !== opts.modo) {
        trocar(ja.raiz, id, opts.modo);
        return;
      }
      focar(ja);
      ja.focar();
      vista.mostrar('paineis');
      return;
    }
    const novo = criar(id, opts.modo);
    if (opts.aoLado || lista.length < vagas(LOCAL.layout) || !foco) {
      const i = foco ? lista.indexOf(foco) + 1 : lista.length;
      lista.splice(i, 0, novo);
      if (lista.length > vagas(LOCAL.layout)) guardarLocal('layout', lista.length === 2 ? '2c' : lista.length === 3 ? '3' : '4');
      if (lista.length > 4) {
        const sai = lista.find((p) => p !== novo);
        lista = lista.filter((p) => p !== sai);
        sai.fechar();
      }
    } else {
      const i = lista.indexOf(foco);
      foco.fechar();
      lista[i] = novo;
    }
    vista.mostrar('paineis');
    aplicar();
    animarEntrada(novo.raiz, 'entra-painel');
    novo.iniciar();
    focar(novo);
    setTimeout(() => novo.focar(), 50);
    salvar();
    desenhar();
  }
  // "Abrir lado a lado": a equipe toda em paineis, com o layout do tamanho dela (ate 4). As sessoes
  // recem-abertas chegam no proximo estado, entao o pedido espera por elas.
  let esperandoTime = null;
  function juntas(ids) {
    esperandoTime = { ids: [...ids], ate: Date.now() + 5000 };
    tentarJuntas();
  }
  function tentarJuntas() {
    if (!esperandoTime) return;
    const alvos = esperandoTime.ids.filter((id) => sessaoPorId(id));
    if (alvos.length < esperandoTime.ids.length && Date.now() < esperandoTime.ate) return;
    const todos = esperandoTime.ids.length;
    esperandoTime = null;
    if (!alvos.length) return avisar('Essas conversas não estão mais abertas.');
    const cabem = alvos.slice(0, 4);
    for (const p of lista) p.fechar();
    lista = cabem.map((id) => {
      novasMsgs.delete(id);
      return criar(id);
    });
    guardarLocal('layout', cabem.length >= 4 ? '4' : cabem.length === 3 ? '3' : cabem.length === 2 ? '2c' : '1');
    vista.mostrar('paineis');
    aplicar();
    for (const p of lista) {
      animarEntrada(p.raiz, 'entra-painel');
      p.iniciar();
    }
    focar(lista[0]);
    setTimeout(() => lista[0]?.focar(), 50);
    salvar();
    desenhar();
    if (cabem.length < todos) avisar(`Os painéis cabem 4 conversas: abri as ${cabem.length} primeiras da equipe.`);
  }
  function trocar(raiz, id, modo) {
    const i = lista.findIndex((p) => p.raiz === raiz);
    if (i < 0) return abrir(id, { modo });
    const outro = lista.findIndex((p) => p.id === id);
    if (outro >= 0 && outro !== i) {
      lista[outro].fechar();
      lista.splice(outro, 1);
    }
    const j = lista.findIndex((p) => p.raiz === raiz);
    lista[j].fechar();
    const novo = criar(id, modo);
    lista[j] = novo;
    aplicar();
    animarEntrada(novo.raiz, 'entra-painel');
    novo.iniciar();
    focar(novo);
    salvar();
    desenhar();
  }
  async function fechar(raiz) {
    const p = lista.find((x) => x.raiz === raiz);
    if (!p || p.saindo) return;
    p.saindo = true;
    await animarSaida(p.raiz, 'sai-painel');
    p.fechar();
    lista = lista.filter((x) => x !== p);
    if (foco === p) foco = lista[0] || null;
    aplicar();
    salvar();
    desenhar();
  }
  // A conversa foi escondida pelo celular: o painel sai na hora, sem animacao, com tudo o que mostrava.
  function descartar(id) {
    const some = lista.filter((p) => p.id === id);
    if (!some.length) return;
    lista = lista.filter((p) => !some.includes(p));
    for (const p of some) {
      p.fechar();
      p.raiz.remove();
    }
    if (some.includes(foco)) foco = lista[0] || null;
    aplicar();
    salvar();
  }
  function layout(l) {
    guardarLocal('layout', l);
    while (lista.length > vagas(l)) {
      const p = lista.pop();
      p.fechar();
    }
    aplicar();
    salvar();
    desenhar();
  }
  function restaurar() {
    for (const { id, modo } of LOCAL.paineis || []) {
      if (!sessaoPorId(id) || lista.some((p) => p.id === id)) continue;
      const p = criar(id, modo);
      lista.push(p);
      p.iniciar();
    }
    foco = lista[0] || null;
    aplicar();
    salvar();
  }
  return {
    grade,
    abrir,
    juntas,
    trocar,
    fechar,
    descartar,
    layout,
    restaurar,
    salvar,
    paineis: () => lista,
    focado: () => foco,
    visivel: (id) => vista.atual === 'paineis' && lista.some((p) => p.id === id),
    proximo(delta) {
      if (!lista.length) return;
      const i = (lista.indexOf(foco) + delta + lista.length) % lista.length;
      focar(lista[i]);
      lista[i].focar();
    },
    atualizar() {
      if (esperandoTime) tentarJuntas();
      if (esperando && (sessaoPorId(esperando.id) || Date.now() > esperando.ate)) {
        const e = esperando;
        esperando = null;
        return abrir(e.id, e.opts);
      }
      for (const p of lista) p.atualizar();
    },
  };
})();

// ------------------------------------------------------------ bloco da equipe
// O mesmo bloco serve a barra lateral (compacto) e a Visao geral: o pato de cada conta anda na mesma
// pista larga, com o nome da conta e o que ele faz agora embaixo. Clicar num pato abre a sessao dele;
// "Abrir lado a lado" poe a equipe toda em paineis.
function blocoEquipe({ compacto = false } = {}) {
  const apoio = el('span');
  const tarefa = el('p', { class: 'equipe-tarefa' });
  const botaoJuntas = el('button', { class: 'botao texto pequeno', type: 'button' }, icone('square-split-horizontal', 16), 'Abrir lado a lado');
  const pista = el('div', { class: 'equipe-pista', role: 'list' });
  const resultado = compacto ? null : resultadoDaEquipe();
  const raiz = el(
    'section',
    { class: `equipe${compacto ? ' compacta' : ''}` },
    el('div', { class: 'equipe-cabeca' }, el('div', { class: 'equipe-quem' }, el('b', { text: 'Equipe' }), apoio), botaoJuntas),
    compacto ? null : tarefa,
    pista,
    resultado?.raiz,
  );
  const colunas = new Map();
  let ids = [];
  botaoJuntas.addEventListener('click', () => area.juntas(ids));

  // Uma coluna por pato: a pista dele, o nome da conta e o que ele faz agora.
  function coluna() {
    const p = bicho(true, { roteiro: true, inicio: entre(0.15, 0.85) });
    const nome = el('b');
    const faz = el('span', { class: 'equipe-faz' });
    const botao = el('button', { class: 'equipe-pato', type: 'button', role: 'listitem' }, el('span', { class: 'equipe-trilha' }, p), nome, faz);
    let sessao = null;
    botao.addEventListener('click', (ev) => sessao && area.abrir(sessao.id, { aoLado: ev.ctrlKey || ev.metaKey }));
    return {
      raiz: botao,
      atualizar(s) {
        sessao = s;
        const c = contaDe(s);
        botao.style.setProperty('--cor', c.cor);
        p.definir(estadoDoPato(s));
        vestirPato(p, c.pato);
        nome.textContent = c.nome;
        faz.textContent = oQueFaz(s);
        faz.classList.toggle('pede', precisa(s));
        botao.setAttribute('aria-label', `${c.nome}: ${oQueFaz(s)}`);
        dicaEm(botao, `${c.nome}: ${oQueFaz(s)}
${nomeDaSessao(s)}

Clique para abrir; ${CTRL}+clique abre ao lado.`);
      },
    };
  }
  return {
    raiz,
    atualizar(g) {
      ids = g.sessoes.map((s) => s.id);
      // Isolada, cada sessao abre na copia dela: a pasta que a tela mostra e sempre a do projeto.
      const onde = pasta(g.sessoes[0]?.equipe?.principal || g.sessoes[0]?.cwd);
      apoio.textContent = `${plural(g.sessoes.length, 'pato', 'patos')}${compacto ? '' : ' na mesma pasta'}${onde ? ` · ${onde}` : ''}`;
      tarefa.textContent = g.sessoes[0] ? nomeDaSessao(g.sessoes[0]) : '';
      tarefa.hidden = !tarefa.textContent;
      for (const s of g.sessoes) {
        let col = colunas.get(s.id);
        if (!col) {
          col = coluna();
          colunas.set(s.id, col);
        }
        if (col.raiz.parentElement !== pista) pista.append(col.raiz);
        col.atualizar(s);
      }
      for (const [id, col] of colunas) {
        if (g.sessoes.some((s) => s.id === id)) continue;
        col.raiz.remove();
        colunas.delete(id);
      }
      resultado?.atualizar(g);
    },
  };
}

// O que cada pato fez: com uma copia por pato (git worktree), o branch, os commits e as linhas de cada
// um, "Juntar este" (merge na pasta principal) e "Limpar a equipe". Carrega so quando aberto: cada
// leitura roda git na pasta. Sem copias (pasta sem git), uma frase diz que todos usam os mesmos arquivos.
const MOTIVO_SEM_COPIA = {
  'nao-git': 'A pasta não é um repositório git: os patos trabalham todos nos mesmos arquivos.',
  'sem-commits': 'O repositório ainda não tem nenhum commit: os patos trabalham todos nos mesmos arquivos.',
  desligado: 'As cópias foram desligadas ao abrir: os patos trabalham todos nos mesmos arquivos.',
  erro: 'Não deu para criar as cópias: os patos trabalham todos nos mesmos arquivos.',
};
function resultadoDaEquipe() {
  const nota = el('p', { class: 'equipe-nota', hidden: true });
  const abrirBotao = el('button', { class: 'botao texto pequeno', type: 'button', 'aria-expanded': 'false' }, icone('list-checks', 16), el('span', { text: 'O que cada pato fez' }));
  const atualizarBotao = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Ler de novo', title: 'Ler de novo', hidden: true }, icone('arrows-clockwise', 16));
  const corpo = el('div', { class: 'equipe-resultado', hidden: true, 'aria-live': 'polite' });
  const barra = el('div', { class: 'equipe-resultado-barra' }, abrirBotao, el('span', { class: 'espaco' }), atualizarBotao);
  const raiz = el('div', { class: 'equipe-resultado-caixa', hidden: true }, barra, corpo);
  let equipe = null;
  let aberto = false;
  let lendo = false;

  function ler() {
    if (!equipe || lendo) return;
    lendo = true;
    if (!corpo.firstChild) corpo.replaceChildren(el('p', { class: 'p-nota', text: 'Lendo os branches…' }));
    mandar({ t: 'equipeResultado', equipe }, (erro, r) => {
      lendo = false;
      if (erro) return corpo.replaceChildren(el('p', { class: 'erro', text: erro }));
      desenhar(r);
    });
  }
  function desenhar(r) {
    const linhas = r.patos.map((p) => {
      const c = S.contas.find((x) => x.id === p.conta) || { nome: p.nome || p.conta, cor: '#ff7a1a' };
      const feito = p.erro ? p.erro : p.commits ? `${plural(p.commits, 'commit', 'commits')}, +${p.mais} −${p.menos}` : 'Ainda não commitou nada';
      const extra = p.juntado ? 'Já juntado na pasta principal' : p.pendentes ? `${plural(p.pendentes, 'arquivo', 'arquivos')} ainda sem commit` : '';
      const juntar = el('button', { class: 'botao quieto pequeno', type: 'button', disabled: !p.commits || !!p.juntado || !r.principalLimpa }, el('span', { text: p.juntado ? 'Juntado' : 'Juntar este' }));
      juntar.addEventListener('click', () => {
        juntar.disabled = true;
        juntar.firstChild.textContent = 'Juntando…';
        mandar({ t: 'equipeJuntar', equipe, conta: p.conta }, (erro, rr) => {
          if (erro) {
            juntar.disabled = false;
            juntar.firstChild.textContent = 'Juntar este';
            return avisar(erro);
          }
          avisar(rr?.msg || `O trabalho de ${c.nome} foi juntado na pasta principal`);
          ler();
        });
      });
      const li = el('li', null, el('i', { class: 'ponto-conta' }), el('span', { class: 't' }, el('b', { text: c.nome }), el('code', { text: p.branch }), el('span', { class: p.erro ? 'erro' : '', text: [feito, extra].filter(Boolean).join('. ') })), juntar);
      li.style.setProperty('--cor', c.cor);
      return li;
    });
    const limpar = duasVezes(el('button', { class: 'botao perigo pequeno', type: 'button' }, icone('trash', 16), el('span', { text: 'Limpar a equipe' })), 'Limpar a equipe', () =>
      mandar({ t: 'equipeLimpar', equipe }, (erro) => (erro ? avisar(erro) : (avisar('Cópias e branches da equipe removidos'), ler()))),
    );
    const comparar = el('button', { class: 'botao quieto pequeno', type: 'button', onclick: () => compararPatos(r) }, icone('square-split-horizontal', 16), el('span', { text: 'Comparar lado a lado' }));
    // replaceChildren escreveria "null" no lugar do aviso ausente
    corpo.replaceChildren(
      ...[
        r.principalLimpa ? null : el('p', { class: 'equipe-aviso' }, icone('warning-circle', 16), el('span', { text: 'A pasta principal tem mudanças sem commit. Faça um commit (ou guarde as mudanças) antes de juntar um pato.' })),
        el('ul', { class: 'equipe-patos' }, ...linhas),
        el('div', { class: 'equipe-resultado-pe' }, el('span', { class: 'p-nota', text: 'Juntar traz o branch do pato para a pasta principal com um merge. Limpar apaga as cópias e os branches, depois que as conversas terminam.' }), comparar, limpar),
      ].filter(Boolean),
    );
  }
  abrirBotao.addEventListener('click', () => {
    aberto = !aberto;
    abrirBotao.setAttribute('aria-expanded', String(aberto));
    corpo.hidden = !aberto;
    atualizarBotao.hidden = !aberto;
    if (aberto) ler();
  });
  atualizarBotao.addEventListener('click', ler);
  return {
    raiz: el('div', null, nota, raiz),
    atualizar(g) {
      const eq = g.sessoes[0]?.equipe || {};
      equipe = eq.id || null;
      const isolada = !!eq.isolado;
      raiz.hidden = !isolada;
      nota.hidden = isolada || !eq.motivo;
      nota.textContent = MOTIVO_SEM_COPIA[eq.motivo] || '';
      // um pato terminou o turno: se o resultado esta aberto, le de novo (os commits podem ter mudado)
      const marca = g.sessoes.map((s) => s.status).join();
      if (aberto && raiz.dataset.marca && raiz.dataset.marca !== marca) ler();
      raiz.dataset.marca = marca;
    },
  };
}

// ------------------------------------------------------------ automacoes agendadas
const fDiaSemana = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
// "hoje às 08:30", "amanhã às 08:30" ou "sex., 23 de out. às 08:30"
function quandoRelativo(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const hoje = new Date(agora());
  const dias = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 86400000);
  const dia = dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : dias === -1 ? 'ontem' : fDiaSemana.format(d);
  return `${dia} às ${fHora.format(d)}`;
}

function criarAutomacoesTela() {
  const raiz = el('div', { class: 'pagina' });
  let marca = '';
  const nova = () => editarAutomacao(null);
  function atualizar() {
    const lista = S.automacoes || [];
    const m = JSON.stringify([lista, S.contas.map((c) => [c.id, c.nome]), Math.floor(agora() / 60000)]);
    if (m === marca) return;
    marca = m;
    const cabeca = el(
      'div',
      { class: 'pagina-cabeca' },
      el('div', null, el('h2', { class: 'titulo-pagina', text: 'Automações' }), el('p', { class: 'sub', text: 'Na hora marcada, o duckV abre uma conversa com a primeira mensagem que você escreveu. Se o computador estiver desligado na hora, ela espera a próxima.' })),
      lista.length ? el('button', { class: 'botao principal', type: 'button', onclick: nova }, icone('plus', 18), 'Nova automação') : null,
    );
    if (!lista.length) {
      raiz.replaceChildren(
        el(
          'div',
          { class: 'pagina-largura' },
          cabeca,
          el('section', { class: 'bloco vazio-bloco' }, miniPato('dorme'), el('b', { text: 'Nenhuma automação ainda' }), el('p', { text: 'Por exemplo: todo dia às 8h, rodar os testes e corrigir o que falhar; ou toda sexta, revisar o que mudou na semana.' }), el('button', { class: 'botao principal', type: 'button', onclick: nova }, icone('plus', 18), 'Nova automação')),
        ),
      );
      return;
    }
    const itens = lista.map((a) => {
      const conta = a.conta ? S.contas.find((c) => c.id === a.conta) : null;
      const rodar = el('button', { class: 'botao quieto pequeno', type: 'button' }, icone('lightning', 16), el('span', { text: 'Rodar agora' }));
      rodar.addEventListener('click', () => {
        rodar.disabled = true;
        mandar({ t: 'automacaoRodar', id: a.id }, (erro, r) => {
          rodar.disabled = false;
          if (erro) return avisar(erro);
          avisar(`${a.nome}: conversa aberta`);
          if (r.instance) area.abrir(r.instance);
        });
      });
      const apagar = duasVezes(el('button', { class: 'botao perigo pequeno', type: 'button' }, el('span', { text: 'Apagar' })), 'Apagar', () => mandar({ t: 'automacaoApagar', id: a.id }, (e) => avisar(e || `${a.nome} apagada`)));
      const chave = interruptor(a.ativa, (v) => new Promise((res) => mandar({ t: 'automacaoPausar', id: a.id, ativa: v }, (e) => (e ? (avisar(e), res(false)) : res(true)))), a.ativa ? `Pausar ${a.nome}` : `Ligar ${a.nome}`);
      const ultima = a.ultima ? textoDaExecucao(a.ultima) : 'Ainda não rodou';
      return el(
        'li',
        { class: `automacao${a.ativa ? '' : ' pausada'}` },
        el('span', { class: 'automacao-ic' }, icone('clock-counter-clockwise', 20)),
        el(
          'span',
          { class: 't' },
          el('b', { text: a.nome }),
          el('span', { text: `${a.quandoTexto}, ${conta ? conta.nome : 'conta automática'}, ${pasta(a.pasta) || a.pasta}` }),
          el('span', { class: 'automacao-proxima', text: a.ativa ? (a.proxima ? `Próxima: ${quandoRelativo(a.proxima)}` : 'Sem próxima hora possível') : 'Pausada' }),
          el('span', { class: `automacao-ultima${a.ultima?.erro ? ' erro' : ''}`, text: ultima }),
          el(
            'span',
            { class: 'automacao-acoes' },
            rodar,
            el('button', { class: 'botao texto pequeno', type: 'button', onclick: () => editarAutomacao(a) }, icone('pencil-simple', 16), 'Editar'),
            el('button', { class: 'botao texto pequeno', type: 'button', onclick: () => historicoDaAutomacao(a) }, icone('clock-counter-clockwise', 16), `Histórico (${a.execucoes})`),
            apagar,
          ),
        ),
        chave,
      );
    });
    raiz.replaceChildren(el('div', { class: 'pagina-largura' }, cabeca, el('section', { class: 'bloco' }, el('ul', { class: 'automacoes' }, ...itens))));
  }
  return { raiz, atualizar };
}

function editarAutomacao(a) {
  const { d, corpo, pe, form } = dialogo(a ? 'Editar automação' : 'Nova automação', 'Na hora marcada, o duckV abre uma conversa com esta primeira mensagem.');
  const q = a?.quando || { tipo: 'dias-uteis', hora: '09:00' };
  let tipo = q.tipo;
  const nome = el('input', { id: 'aut-nome', type: 'text', maxLength: 60, autocomplete: 'off', value: a?.nome || '', placeholder: 'Ex.: Testes da manhã' });
  const hora = el('input', { id: 'aut-hora', type: 'text', inputMode: 'numeric', maxLength: 5, autocomplete: 'off', value: q.hora || '09:00', placeholder: '08:30' });
  const dia = seletor({ id: 'aut-dia', opcoes: DIAS_SEMANA.map((t, i) => ({ v: String(i), t })), valor: String(q.dia ?? 1) });
  const cron = el('input', { id: 'aut-cron', type: 'text', spellcheck: false, autocomplete: 'off', class: 'mono', value: q.cron || '', placeholder: '30 8 * * 1-5' });
  const conta = seletor({ id: 'aut-conta', opcoes: [{ v: '', t: 'Automática', apoio: 'A de mais limite livre na hora' }, ...S.contas.filter((c) => c.instalado !== false).map((c) => ({ v: c.id, t: c.nome }))], valor: a?.conta || '' });
  const pastaCampo = el('input', { id: 'aut-pasta', type: 'text', spellcheck: false, autocomplete: 'off', value: a?.pasta || S.host.folders[0] || '', placeholder: S.host.home || '' });
  const recentes = el('div', { class: 'chips' }, ...S.host.folders.slice(0, 5).map((f) => el('button', { class: 'chip', type: 'button', title: f, onclick: () => (pastaCampo.value = f) }, icone('folder', 16), pasta(f) || f)));
  const texto = el('textarea', { id: 'aut-texto', class: 'campo-texto', rows: 4, maxLength: 8000, placeholder: 'Ex.: Rode os testes e corrija o que estiver falhando. No fim, resuma o que mudou.' });
  texto.value = a?.texto || '';
  const erros = {};
  const erroDe = (campo) => (erros[campo] = el('p', { class: 'erro', role: 'alert', hidden: true }));
  const campo = (id, rotulo, ...filhos) => el('div', { class: 'campo' }, el('label', { for: id, text: rotulo }), ...filhos);
  const tipos = el('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Quando' });
  const campoHora = campo('aut-hora', 'Hora', hora);
  const campoDia = campo('aut-dia', 'Dia da semana', dia);
  const campoCron = campo('aut-cron', 'Expressão cron', cron, el('p', { class: 'ajuda', text: 'Minuto, hora, dia do mês, mês e dia da semana. Ex.: 30 8 * * 1-5 (8:30 de segunda a sexta).' }));
  function desenharTipo() {
    tipos.replaceChildren(
      ...[['diario', 'Todo dia'], ['dias-uteis', 'Dias úteis'], ['semanal', 'Uma vez por semana'], ['cron', 'Cron']].map(([v, t]) =>
        el('button', { class: 'chip', type: 'button', role: 'radio', 'aria-checked': String(tipo === v), onclick: () => ((tipo = v), desenharTipo()) }, t),
      ),
    );
    campoHora.hidden = tipo === 'cron';
    campoDia.hidden = tipo !== 'semanal';
    campoCron.hidden = tipo !== 'cron';
  }
  const quandoErro = erroDe('quando');
  corpo.append(
    campo('aut-nome', 'Nome', nome, erroDe('nome')),
    el('div', { class: 'campo' }, el('span', { class: 'rotulo', text: 'Quando' }), tipos, quandoErro),
    el('div', { class: 'lado-a-lado' }, campoHora, campoDia),
    campoCron,
    campo('aut-conta', 'Conta', conta, erroDe('conta')),
    campo('aut-pasta', 'Pasta do projeto', pastaCampo, recentes, erroDe('pasta')),
    campo('aut-texto', 'Primeira mensagem da conversa', texto, erroDe('texto')),
  );
  const salvar = el('button', { class: 'botao principal', type: 'submit', text: a ? 'Salvar' : 'Criar automação' });
  pe.append(el('button', { class: 'botao texto', type: 'button', text: 'Cancelar', onclick: () => d.close() }), salvar);
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    Object.values(erros).forEach((e) => (e.hidden = true));
    const quando = tipo === 'cron' ? { tipo, cron: cron.value.trim() } : { tipo, hora: hora.value.trim(), ...(tipo === 'semanal' ? { dia: Number(dia.value) } : {}) };
    const automacao = { nome: nome.value.trim() || 'Automação', quando, conta: conta.value || null, pasta: pastaCampo.value.trim(), texto: texto.value.trim(), ativa: a ? a.ativa : true };
    salvar.disabled = true;
    mandar(a ? { t: 'automacaoEditar', id: a.id, automacao } : { t: 'automacaoCriar', automacao }, (erro, r) => {
      salvar.disabled = false;
      if (erro) {
        const alvo = erros[r?.campo] || quandoErro;
        Object.assign(alvo, { hidden: false, textContent: erro });
        return alvo.scrollIntoView({ block: 'nearest' });
      }
      d.close();
      avisar(a ? 'Automação salva' : `Automação criada. Próxima: ${quandoRelativo(r.automacao?.proxima)}`);
    });
  });
  desenharTipo();
  d.showModal();
  (a ? texto : nome).focus();
}

function historicoDaAutomacao(a) {
  const { d, corpo, pe } = dialogo(`Histórico: ${a.nome}`, a.quandoTexto);
  const lista = el('ul', { class: 'automacao-historico', 'aria-busy': 'true' }, el('li', { class: 'p-nota', text: 'Carregando…' }));
  corpo.append(lista);
  pe.append(el('button', { class: 'botao texto', type: 'button', text: 'Fechar', onclick: () => d.close() }));
  mandar({ t: 'automacaoHistorico', id: a.id }, (erro, r) => {
    lista.removeAttribute('aria-busy');
    if (erro) return lista.replaceChildren(el('li', { class: 'erro', text: erro }));
    const h = r.historico || [];
    lista.replaceChildren(
      ...(h.length
        ? h.map((x) =>
            el(
              'li',
              { class: x.erro ? 'erro' : x.perdida ? 'perdida' : '' },
              icone(x.erro ? 'warning-circle' : x.perdida ? 'clock-counter-clockwise' : 'check-circle', 18),
              el('span', { text: textoDaExecucao(x) }),
              x.instancia && sessaoPorId(x.instancia) ? el('button', { class: 'botao texto pequeno', type: 'button', text: 'Abrir', onclick: () => (d.close(), area.abrir(x.instancia)) }) : null,
            ),
          )
        : [el('li', { class: 'p-nota', text: 'Ainda não rodou nenhuma vez.' })]),
    );
  });
  d.showModal();
}

// Comparar lado a lado: uma coluna por pato com os arquivos que ele mexeu, do que mudou mais para o que
// mudou menos. Arquivo que mais de um pato mexeu vem marcado: e ali que o merge do segundo pode brigar.
function compararPatos(r) {
  const patos = r.patos.filter((p) => !p.erro);
  const { d, corpo, pe } = dialogo('O que cada pato mexeu', 'Os arquivos de cada branch, lado a lado. O que aparece em mais de uma coluna é onde eles se encontram.');
  d.classList.add('largo');
  const quantos = new Map();
  for (const p of patos) for (const a of p.arquivos || []) quantos.set(a.caminho, (quantos.get(a.caminho) || 0) + 1);
  const colunas = patos.map((p) => {
    const c = S.contas.find((x) => x.id === p.conta) || { nome: p.nome || p.conta, cor: '#ff7a1a' };
    const arquivos = p.arquivos || [];
    const col = el(
      'div',
      { class: 'comparar-coluna' },
      el('div', { class: 'comparar-cabeca' }, el('i', { class: 'ponto-conta' }), el('b', { text: c.nome }), el('span', { class: 'p-nota', text: p.commits ? `${plural(p.commits, 'commit', 'commits')}, ${plural(arquivos.length, 'arquivo', 'arquivos')}` : 'Ainda não commitou nada' })),
      el('code', { class: 'comparar-branch', text: p.branch }),
      arquivos.length
        ? el(
            'ul',
            { class: 'comparar-arquivos' },
            ...arquivos.map((a) =>
              el(
                'li',
                { class: quantos.get(a.caminho) > 1 ? 'junto' : '', title: a.caminho },
                el('span', { class: 'comparar-nome', text: a.caminho }),
                el('span', { class: 'comparar-linhas', text: a.binario ? 'binário' : `+${a.mais} −${a.menos}` }),
              ),
            ),
          )
        : el('p', { class: 'p-nota', text: 'Nenhum arquivo commitado neste branch.' }),
    );
    col.style.setProperty('--cor', c.cor);
    return col;
  });
  const juntos = [...quantos.entries()].filter(([, n]) => n > 1).map(([caminho]) => caminho);
  corpo.append(
    el('div', { class: 'comparar' }, ...colunas),
    juntos.length
      ? el('p', { class: 'equipe-aviso' }, icone('warning-circle', 16), el('span', { text: `${plural(juntos.length, 'arquivo foi mexido', 'arquivos foram mexidos')} por mais de um pato: ${juntos.slice(0, 6).join(', ')}${juntos.length > 6 ? '…' : ''}. Junte um de cada vez e resolva o que o git apontar.` }))
      : el('p', { class: 'p-nota', text: 'Nenhum arquivo foi mexido por mais de um pato: os branches não se encostam.' }),
  );
  pe.append(el('button', { class: 'botao texto', type: 'button', text: 'Fechar', onclick: () => d.close() }));
  d.showModal();
}

// ------------------------------------------------------------ barra lateral
const lateral = (() => {
  const novaSessao = el('button', { class: 'botao principal', type: 'button', onclick: () => abrirNova() }, icone('plus', 20), 'Nova conversa');
  const busca = el('button', { class: 'busca-botao', type: 'button', onclick: () => abrirBusca() }, icone('magnifying-glass', 18), el('span', { text: 'Buscar ou comandar' }), el('kbd', { class: 'atalho', text: `${CTRL} K` }));
  const contPedidos = el('span', { class: 'contador' });
  const navVisao = el('button', { class: 'nav-item', type: 'button', onclick: () => vista.mostrar('visao') }, icone('squares-four', 20), el('span', { text: 'Visão geral' }));
  const navPaineis = el('button', { class: 'nav-item', type: 'button', onclick: () => vista.mostrar('paineis') }, icone('square-split-horizontal', 20), el('span', { text: 'Painéis' }), el('span', { class: 'contador quieto' }));
  const navFila = el('button', { class: 'nav-item', type: 'button', onclick: () => fila.alternar() }, icone('bell', 20), el('span', { text: 'Precisa de você' }), contPedidos);
  const contas = el('div');
  const soCelular = el('p', { class: 'so-celular', hidden: true }, icone('lock-simple', 16), el('span'));
  const navCelulares = el('button', { class: 'nav-item', type: 'button', onclick: () => vista.mostrar('celulares') }, icone('device-mobile', 20), el('span', { text: 'Celulares' }), el('span', { class: 'contador quieto' }));
  const navOpcoes = el('button', { class: 'nav-item', type: 'button', onclick: () => vista.mostrar('opcoes') }, icone('gear-six', 20), el('span', { text: 'Opções' }));
  const navAutomacoes = el('button', { class: 'nav-item', type: 'button', onclick: () => vista.mostrar('automacoes') }, icone('clock-counter-clockwise', 20), el('span', { text: 'Automações' }), el('span', { class: 'contador quieto' }));
  const navComputador = el('button', { class: 'nav-item', type: 'button', onclick: () => vista.mostrar('computador') }, icone('monitor', 20), el('span', { text: 'Computador' }), el('span', { class: 'contador', text: 'em uso' }));
  // Equipes ("Todas as contas"): um bloco por equipe, antes das contas, porque as sessoes dela vem juntas.
  const tituloEquipes = el('div', { class: 'secao-titulo', hidden: true }, el('span', { text: 'Equipes' }));
  const caixaEquipes = el('div');
  const recolher = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Recolher barra lateral', title: `Recolher barra lateral (${CTRL}+B)`, onclick: () => alternarLateral() }, icone('sidebar-simple', 20));
  const raiz = el(
    'aside',
    { class: 'lateral', 'aria-label': 'Contas e conversas' },
    el('div', { class: 'lateral-topo' }, el('div', { class: 'marca-duckv', 'aria-label': 'duckV' }, 'duck', el('b', { text: 'V' })), recolher),
    el('div', { class: 'lateral-acoes' }, novaSessao, busca),
    el('nav', { class: 'nav', 'aria-label': 'Seções' }, navVisao, navPaineis, navFila),
    el(
      'div',
      { class: 'lateral-rolo' },
      tituloEquipes,
      caixaEquipes,
      el('div', { class: 'secao-titulo' }, el('span', { text: 'Contas' }), el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Adicionar conta', title: 'Adicionar conta', onclick: () => vista.mostrar('opcoes', 'contas') }, icone('user-plus', 18))),
      contas,
      soCelular,
    ),
    el('div', { class: 'lateral-pe' }, navComputador, navAutomacoes, navCelulares, navOpcoes),
  );
  const grupos = new Map();
  const blocos = new Map();

  function grupoConta(c) {
    const pato = miniPato('dorme', c.cor);
    const nome = el('span');
    const estado = el('span', { class: 'estado' });
    const usoTxt = el('span');
    const uso = el('span', { class: 'uso' }, usoTxt);
    const linhaConta = el('button', { class: 'conta-linha', type: 'button', 'aria-expanded': 'true' }, pato, el('span', { class: 'quem' }, el('span', { class: 'nome' }, nome), estado), uso);
    const sessoes = el('div', { class: 'sessoes-conta', role: 'list' });
    const maisConta = el('button', { class: 'so-icone conta-mais', type: 'button', 'aria-label': `Ações de ${c.nome}`, title: 'Entrar, sair, encerrar conversas e ajustes', onclick: () => abrirMenu(maisConta, menuDaConta(c)) }, icone('dots-three', 18));
    const raizG = el('div', { class: 'grupo-conta', 'data-aberto': 'sim' }, el('div', { class: 'conta-cabeca' }, linhaConta, maisConta), sessoes);
    linhaConta.addEventListener('click', () => {
      const aberto = raizG.dataset.aberto !== 'sim';
      raizG.dataset.aberto = aberto ? 'sim' : 'nao';
      linhaConta.setAttribute('aria-expanded', String(aberto));
      sessoes.hidden = !aberto;
      if (aberto) animarEntrada(sessoes);
      guardarLocal('fechadas', aberto ? LOCAL.fechadas.filter((x) => x !== c.id) : [...LOCAL.fechadas, c.id]);
    });
    linhaConta.addEventListener('contextmenu', (ev) => {
      ev.preventDefault();
      abrirMenu(linhaConta, menuDaConta(c));
    });
    if (LOCAL.fechadas.includes(c.id)) {
      raizG.dataset.aberto = 'nao';
      linhaConta.setAttribute('aria-expanded', 'false');
      sessoes.hidden = true;
    }
    let marca = '';
    function atualizar(conta) {
      c = conta;
      raizG.style.setProperty('--cor', conta.cor);
      pato.style.setProperty('--cor', conta.cor);
      const e = estadoDaConta(conta);
      pato.definir(e.bicho);
      pato.vestir(conta.pato);
      nome.textContent = conta.nome;
      if (!nome.nextSibling) nome.after(chipAgente(conta));
      else nome.nextSibling.replaceWith(chipAgente(conta));
      estado.textContent = e.texto;
      estado.classList.toggle('pede', !!e.pede);
      const u5 = conta.usage?.five_hour;
      usoTxt.textContent = typeof u5?.pct === 'number' ? `${Math.round(u5.pct)}%` : '';
      uso.querySelector('.barra')?.remove();
      if (typeof u5?.pct === 'number') uso.append(barra(u5.pct, conta.cor));
      dicaEm(uso, typeof u5?.pct === 'number' ? `Limite de 5 horas: ${Math.round(u5.pct)}% usado. ${textoDoReinicio(conta, 'five_hour', u5)}.` : 'Sem leitura do limite ainda');
      const ss = S.sessoes.filter((s) => s.account === conta.id && !s.equipe && (s.status !== 'ended' || area.paineis().some((p) => p.id === s.id))).sort((a, b) => a.startedAt - b.startedAt);
      const focada = area.focado()?.id;
      const nova = JSON.stringify([ss.map((s) => [s.id, s.status, nomeDaSessao(s), oQueFaz(s), Math.round(s.ctx?.pct ?? -1), novasMsgs.has(s.id), area.visivel(s.id), s.id === focada]), S.host.available]);
      if (nova === marca) return;
      marca = nova;
      sessoes.replaceChildren(
        ...ss.map((s) => {
          const b = el(
            'button',
            {
              class: `sessao-linha${precisa(s) ? ' pede' : ''}${novasMsgs.has(s.id) ? ' nova-msg' : ''}`,
              type: 'button',
              role: 'listitem',
              draggable: true,
              'aria-current': area.visivel(s.id) ? 'true' : 'false',
              title: `${nomeDaSessao(s)}${s.cwd ? `\n${s.cwd}` : ''}\n\nClique para abrir; ${CTRL}+clique abre ao lado; arraste para um painel.`,
              onclick: (ev) => area.abrir(s.id, { aoLado: ev.ctrlKey || ev.metaKey }),
            },
            el('span', { class: 'ponto', 'data-s': precisa(s) ? 'waiting' : s.status, 'aria-hidden': 'true' }),
            el('span', { class: 't' }, el('b', { text: nomeDaSessao(s) }), el('span', { text: oQueFaz(s) })),
            origemDe(s).selo ? el('span', { class: 'lado', title: origemDe(s).longo }, icone(origemDe(s).icone, 16)) : el('span', { class: 'lado', text: s.ctx?.pct != null ? `${Math.round(s.ctx.pct)}%` : '' }),
          );
          b.addEventListener('dragstart', (ev) => {
            ev.dataTransfer.setData('text/duckv-sessao', s.id);
            ev.dataTransfer.effectAllowed = 'move';
          });
          b.addEventListener('contextmenu', (ev) => {
            ev.preventDefault();
            abrirMenu(b, [
              { texto: 'Abrir', icone: 'chat-text', acao: () => area.abrir(s.id) },
              { texto: 'Abrir ao lado', icone: 'square-split-horizontal', acao: () => area.abrir(s.id, { aoLado: true }) },
              ...(s.hosted && S.desktop ? [{ texto: 'Abrir o terminal', icone: 'terminal-window', acao: () => area.abrir(s.id, { modo: 'terminal' }) }] : []),
            ]);
          });
          return b;
        }),
      );
      if (!ss.length) {
        sessoes.append(
          el(
            'p',
            { class: 'vazio-conta' },
            'Nenhuma conversa. ',
            S.host.available ? el('button', { type: 'button', text: 'Abrir uma', onclick: () => abrirNova({ conta: conta.id }) }) : null,
          ),
        );
      }
    }
    return { raiz: raizG, atualizar };
  }

  function atualizar() {
    tituloEquipes.hidden = !sincronizarEquipes(caixaEquipes, blocos, { compacto: true });
    const n = todosOsPedidos().length;
    contPedidos.textContent = String(n);
    contPedidos.hidden = !n;
    navFila.setAttribute('aria-label', n ? `Precisa de você: ${n}` : 'Precisa de você');
    soCelular.hidden = !S.ocultas.length;
    soCelular.lastChild.textContent = `${plural(S.ocultas.length, 'conversa', 'conversas')} só no celular`;
    navVisao.setAttribute('aria-current', String(vista.atual === 'visao'));
    navPaineis.setAttribute('aria-current', String(vista.atual === 'paineis'));
    navPaineis.lastChild.textContent = String(area.paineis().length);
    navPaineis.lastChild.hidden = !area.paineis().length;
    navOpcoes.setAttribute('aria-current', String(vista.atual === 'opcoes'));
    navAutomacoes.setAttribute('aria-current', String(vista.atual === 'automacoes'));
    navComputador.setAttribute('aria-current', String(vista.atual === 'computador'));
    navComputador.lastChild.hidden = !S.computador?.uso;
    // quantas estao ligadas (as pausadas nao contam)
    const ligadas = (S.automacoes || []).filter((a) => a.ativa).length;
    navAutomacoes.lastChild.textContent = ligadas ? String(ligadas) : '';
    navAutomacoes.lastChild.hidden = !ligadas;
    navCelulares.setAttribute('aria-current', String(vista.atual === 'celulares'));
    navCelulares.hidden = !S.desktop;
    const nAp = S.desktop?.aparelhos?.length || 0;
    navCelulares.lastChild.textContent = S.desktop?.pedidos?.length ? '!' : String(nAp);
    navCelulares.lastChild.className = S.desktop?.pedidos?.length ? 'contador' : 'contador quieto';
    navCelulares.lastChild.hidden = !nAp && !S.desktop?.pedidos?.length;
    novaSessao.disabled = !S.pronto || !S.host.available;
    for (const c of S.contas) {
      let g = grupos.get(c.id);
      if (!g) {
        g = grupoConta(c);
        grupos.set(c.id, g);
      }
      noLugar(contas, g.raiz, S.contas.indexOf(c));
      g.atualizar(c);
    }
    for (const [id, g] of grupos) {
      if (!S.contas.some((c) => c.id === id)) {
        g.raiz.remove();
        grupos.delete(id);
      }
    }
  }
  return { raiz, atualizar };
})();

function alternarLateral() {
  fecharMenu();
  const app = document.getElementById('app');
  const estreita = matchMedia('(max-width: 860px)').matches;
  const atual = app.dataset.lateral || (estreita ? 'fechada' : 'aberta');
  const nova = atual === 'aberta' ? 'fechada' : 'aberta';
  app.dataset.lateral = nova;
  if (!estreita) guardarLocal('lateral', nova);
}

// ------------------------------------------------------------ fila de pedidos (gaveta da direita)
const fila = (() => {
  const corpo = el('div', { class: 'gaveta-corpo' });
  const vazia = el('div', { class: 'gaveta-vazia' }, miniPato('parado'), el('b', { text: 'Nada esperando você' }), el('p', { text: 'Pedidos de permissão e perguntas de todas as contas aparecem aqui, do mais antigo para o mais novo.' }));
  const lista = el('div', { class: 'pedidos' });
  corpo.append(vazia, lista);
  const raiz = el(
    'aside',
    { class: 'gaveta', 'aria-label': 'Precisa de você', 'data-aberta': 'nao', tabIndex: -1 },
    el(
      'div',
      { class: 'gaveta-topo' },
      el('h2', { text: 'Precisa de você' }),
      el('span', { class: 'atalho', title: 'Aceitar o primeiro pedido' }, 'A aceita'),
      el('span', { class: 'atalho', title: 'Recusar o primeiro pedido' }, 'R recusa'),
      el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Fechar', onclick: () => alternar(false) }, icone('x', 20)),
    ),
    corpo,
  );
  raiz.inert = true;
  function alternar(abrir) {
    const aberta = abrir ?? raiz.dataset.aberta !== 'sim';
    raiz.dataset.aberta = aberta ? 'sim' : 'nao';
    raiz.inert = !aberta;
    if (aberta) setTimeout(() => (lista.querySelector('.pedido') || raiz).focus(), 60);
  }
  // A e R respondem o primeiro pedido de permissao da fila (o mais antigo), com a gaveta aberta.
  raiz.addEventListener('keydown', (ev) => {
    if (ev.target.closest('textarea, input')) return;
    if (ev.key === 'Escape') return alternar(false);
    const k = ev.key.toLowerCase();
    if (k !== 'a' && k !== 'r') return;
    const alvo = ev.target.closest('.pedido') || lista.querySelector('.pedido');
    alvo?.querySelector(`[data-acao='${k === 'a' ? 'aceitar' : 'recusar'}']`)?.click();
  });
  function atualizar() {
    const itens = todosOsPedidos();
    sincronizarPedidos(lista, itens);
    vazia.hidden = !!itens.length;
  }
  return { raiz, alternar, atualizar, aberta: () => raiz.dataset.aberta === 'sim' };
})();

// ------------------------------------------------------------ barra de status
let usoAberto = null;
function fecharUso() {
  usoAberto?.remove();
  usoAberto = null;
}
function abrirUso() {
  if (usoAberto) return fecharUso();
  const caixa = el('div', { class: 'uso-popover', role: 'dialog', 'aria-label': 'Uso das contas' }, el('h3', { text: 'Uso das contas' }));
  const ordenadas = [...S.contas].sort((a, b) => (b.usage?.five_hour?.pct ?? -1) - (a.usage?.five_hour?.pct ?? -1));
  for (const c of ordenadas) {
    const item = el('div', { class: 'item' }, el('div', { class: 'cab' }, el('i'), c.nome, chipAgente(c)));
    item.style.setProperty('--cor', c.cor);
    const temUso = typeof c.usage?.five_hour?.pct === 'number' || typeof c.usage?.seven_day?.pct === 'number';
    if (!temUso) item.append(el('p', { class: 'reinicio', text: c.usage?.erro === 'login' ? 'A conta saiu do login. Entre de novo para ver o limite.' : 'Sem leitura ainda: o número aparece depois da primeira resposta nesta conta.' }));
    for (const [k, r] of [['five_hour', 'Limite de 5 h'], ['seven_day', 'Semana']]) {
      const u = c.usage?.[k];
      if (typeof u?.pct !== 'number') continue;
      item.append(el('div', { class: 'janela' }, el('span', { text: r }), barra(u.pct, c.cor), el('b', { text: `${Math.round(u.pct)}%` })), el('p', { class: 'reinicio', text: textoDoReinicio(c, k, u) }));
    }
    if (c.usage?.at && agora() - c.usage.at > 5 * 60000) item.append(el('p', { class: 'reinicio', text: `Leitura de ${falta(agora() - c.usage.at)} atrás.` }));
    caixa.append(item);
  }
  document.body.append(caixa);
  usoAberto = caixa;
}
const status = (() => {
  const ligacao = el('button', { class: 'ligacao', type: 'button', title: 'Ligação com o duckV' }, el('i'), el('span'));
  const usos = el('div', { class: 'usos' });
  const demo = el('span', { class: 'demo', text: 'Demonstração', hidden: true });
  const sino = el('button', { class: 'sino', type: 'button', onclick: () => fila.alternar() }, icone('bell', 16), el('span'));
  const celulares = el('button', { type: 'button', onclick: () => vista.mostrar('celulares') }, icone('device-mobile', 16), el('span'));
  const raiz = el('footer', { class: 'status' }, ligacao, demo, usos, celulares, sino);
  function atualizar() {
    ligacao.dataset.ok = S.ligado ? 'sim' : S.ligado === false ? 'nao' : '';
    ligacao.lastChild.textContent = S.ligado ? (S.desktop?.tailnet ? `Ligado · ${S.desktop.tailnet}` : 'Ligado') : S.ligado === false ? 'Sem conexão: tentando de novo' : 'Conectando';
    demo.hidden = !S.demo;
    usos.replaceChildren(
      ...S.contas
        .filter((c) => typeof c.usage?.five_hour?.pct === 'number')
        .map((c) => {
          const u = c.usage.five_hour;
          const b = el('button', { class: 'uso-chip', type: 'button', onclick: abrirUso, title: `${c.nome}: ${Math.round(u.pct)}% do limite de 5 horas. ${textoDoReinicio(c, 'five_hour', u)}.` }, el('i'), c.nome, el('b', { text: `${Math.round(u.pct)}%` }));
          b.style.setProperty('--cor', c.cor);
          b.dataset.alerta = u.pct >= 100 ? 'cheio' : u.pct >= 80 ? 'sim' : 'nao';
          return b;
        }),
    );
    if (!usos.childElementCount && S.contas.length) usos.append(el('button', { type: 'button', onclick: abrirUso, text: 'Uso das contas' }));
    const n = todosOsPedidos().length;
    sino.dataset.tem = n ? 'sim' : 'nao';
    sino.lastChild.textContent = n ? plural(n, 'pedido', 'pedidos') : 'Nada esperando';
    celulares.hidden = !S.desktop;
    celulares.lastChild.textContent = plural(S.desktop?.aparelhos?.length || 0, 'celular', 'celulares');
  }
  return { raiz, atualizar };
})();

// ------------------------------------------------------------ comecar escrevendo
// A caixa do inicio: escreve, confere a conta e a pasta e a sessao abre ja com a primeira mensagem, com
// os padroes da conta. O resto (nuvem, equipe, modelo, modo) continua no dialogo, com o texto levado junto.
function criarComecar() {
  let contaId = 'auto';
  let cwd = null;
  let enviando = false;
  const titulo = el('h2');
  const texto = el('textarea', { rows: 1, maxLength: 8000, placeholder: 'O que vamos fazer?', 'aria-label': 'Primeira mensagem da nova conversa' });
  const nomeConta = el('span');
  const cor = el('i', { class: 'ponto-conta', 'aria-hidden': 'true' });
  const escolherConta = el('button', { class: 'escolher', type: 'button', 'aria-label': 'Conta' }, cor, nomeConta, icone('caret-down', 14));
  const nomePasta = el('span');
  const escolherPasta = el('button', { class: 'escolher', type: 'button', 'aria-label': 'Pasta' }, icone('folder', 16), nomePasta, icone('caret-down', 14));
  const mais = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Mais opções da conversa', title: 'Nuvem, todas as contas, modelo e modo', onclick: () => completar() }, icone('sliders-horizontal', 18));
  const enviar = el('button', { class: 'enviar', type: 'submit', 'aria-label': 'Abrir a conversa', title: 'Abrir a conversa (Enter)' }, icone('arrow-up', 18));
  const erro = el('p', { class: 'erro', role: 'alert', hidden: true });
  const caixa = el('form', { class: 'escrever' }, texto, el('div', { class: 'escrever-barra' }, escolherConta, escolherPasta, mais, el('span', { class: 'espaco' }), enviar));
  const raiz = el('section', { class: 'comecar', 'aria-label': 'Nova conversa' }, titulo, caixa, erro);
  const conta = () => (contaId === 'auto' ? contaAutomatica('claude')?.conta || contaAutomatica()?.conta : S.contas.find((c) => c.id === contaId));
  const pastaAtual = () => cwd || conta()?.padroes?.cwd || S.host.folders?.[0] || '';
  const completar = () => abrirNova({ conta: contaId, cwd: pastaAtual(), texto: texto.value });
  const falhou = (m) => ((erro.textContent = m || ''), (erro.hidden = !m));
  function crescer() {
    texto.style.height = 'auto';
    texto.style.height = `${Math.min(texto.scrollHeight, 220)}px`;
    enviar.dataset.pronto = texto.value.trim() ? 'sim' : 'nao';
  }
  escolherConta.addEventListener('click', () =>
    abrirMenu(escolherConta, [
      { texto: 'Automática', icone: 'sparkle', marcado: contaId === 'auto', acao: () => ((contaId = 'auto'), atualizar()) },
      ...S.contas.filter((c) => c.instalado !== false).map((c) => ({ texto: c.nome, icone: 'robot', marcado: contaId === c.id, acao: () => ((contaId = c.id), atualizar()) })),
    ]),
  );
  escolherPasta.addEventListener('click', () =>
    abrirMenu(escolherPasta, [
      ...(S.host.folders || []).slice(0, 8).map((f) => ({ texto: pasta(f) || f, icone: 'folder', marcado: f === pastaAtual(), acao: () => ((cwd = f), atualizar()) })),
      '-',
      { texto: 'Outra pasta', icone: 'folder-open', acao: completar },
    ]),
  );
  texto.addEventListener('input', () => (falhou(''), crescer()));
  texto.addEventListener('keydown', (ev) => {
    if (ev.key !== 'Enter' || ev.shiftKey || ev.isComposing) return;
    ev.preventDefault();
    caixa.requestSubmit();
  });
  caixa.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const c = conta();
    const t = texto.value.trim();
    if (enviando || !t) return texto.focus();
    if (!c || !pastaAtual()) return completar();
    const p = c.padroes || {};
    const ag = agenteDaConta(c);
    enviando = enviar.disabled = true;
    falhou('');
    mandar({ t: 'start', account: c.id, cwd: pastaAtual(), texto: t, model: p.model || ag.modelos?.[0]?.id || 'default', effort: p.effort || null, mode: p.mode || ag.modos?.[0]?.id, cols: 110, rows: 34 }, (e, r) => {
      enviando = enviar.disabled = false;
      if (e) return falhou(e);
      texto.value = '';
      crescer();
      area.abrir(r.instance);
    });
  });
  function atualizar() {
    const c = conta();
    nomeConta.textContent = contaId === 'auto' ? (c ? `Automática: ${c.nome}` : 'Automática') : c?.nome || 'Conta';
    cor.style.setProperty('--cor', c?.cor || 'var(--contorno)');
    nomePasta.textContent = pasta(pastaAtual()) || 'Escolher pasta';
    escolherPasta.title = pastaAtual();
    const h = new Date().getHours();
    titulo.textContent = h < 5 || h >= 18 ? 'Boa noite. Por onde começamos?' : h < 12 ? 'Bom dia. Por onde começamos?' : 'Boa tarde. Por onde começamos?';
    raiz.hidden = !S.host.available;
  }
  crescer();
  return { raiz, atualizar };
}

// ------------------------------------------------------------ visao geral
function criarVisao() {
  const comecar = criarComecar();
  const cabTitulo = el('h3');
  const cabSub = el('p');
  const resumoFila = el('div', { class: 'fila-resumo' });
  const grade = el('div', { class: 'contas-grade' });
  const dicas = el(
    'div',
    { class: 'atalhos-dicas' },
    el('span', null, el('kbd', { class: 'atalho', text: `${CTRL} K` }), 'buscar conversas e comandos'),
    el('span', null, el('kbd', { class: 'atalho', text: `${CTRL} N` }), 'nova conversa'),
    el('span', null, el('kbd', { class: 'atalho', text: `${CTRL} J` }), 'precisa de você'),
    el('span', null, el('kbd', { class: 'atalho', text: `${CTRL} 1–4` }), 'layout dos painéis'),
    el('span', null, el('kbd', { class: 'atalho', text: `${CTRL} B` }), 'barra lateral'),
  );
  const caixaEquipes = el('div', { class: 'equipes-visao' });
  const raiz = el('div', { class: 'visao' }, comecar.raiz, el('div', { class: 'visao-cabeca' }, el('div', null, cabTitulo, cabSub)), resumoFila, caixaEquipes, grade, dicas);
  const cartoes = new Map();
  const blocos = new Map();

  function cartao(c) {
    const pista = bicho(true, { roteiro: true, inicio: 0.5 });
    const nome = el('h3');
    const estado = el('p');
    const cinco = el('div', { class: 'limite' });
    const semana = el('div', { class: 'limite-semana' });
    const lista = el('div', { class: 'lista' });
    const acoes = el('div', { class: 'acoes' });
    const raizC = el('section', { class: 'conta-cartao' }, el('div', { class: 'cabeca' }, el('div', null, nome, estado), el('div', { class: 'pato-grande' }, pista)), cinco, semana, lista, acoes);
    let marca = '';
    function atualizar(conta) {
      raizC.style.setProperty('--cor', conta.cor);
      const e = estadoDaConta(conta);
      pista.definir(e.bicho);
      vestirPato(pista, conta.pato);
      nome.replaceChildren(conta.nome, chipAgente(conta));
      estado.textContent = conta.email ? `${e.texto} · ${conta.email}` : e.texto;
      estado.classList.toggle('pede', !!e.pede);
      const ss = vivas(conta.id).filter((s) => !s.equipe); // as de uma equipe aparecem no bloco dela, acima dos cartoes
      // Igual ao que ja esta na tela: refazer os botoes a cada estado perderia o foco e o clique no meio.
      const nova = JSON.stringify([conta, S.host.available, Math.floor(Date.now() / 60_000), ss.map((s) => [s.id, nomeDaSessao(s), oQueFaz(s), s.status, precisa(s), s.ctx?.pct])]);
      if (nova === marca) return;
      marca = nova;
      const u = conta.usage?.five_hour;
      const tem = typeof u?.pct === 'number';
      cinco.replaceChildren(
        el('div', { class: 'linha' }, el('span', { class: 'rotulo', text: 'Limite de 5 horas' }), tem ? el('span', { class: 'valor' }, String(Math.round(u.pct)), el('small', { text: '%' })) : el('span', { class: 'valor sem', text: 'sem leitura' })),
        barra(tem ? u.pct : null, conta.cor),
        el('p', { class: 'quando', text: tem ? `${textoDoReinicio(conta, 'five_hour', u)}.` : conta.usage?.erro === 'login' ? 'A conta saiu do login. Entre de novo nela.' : (conta.agente || 'claude') === 'claude' || conta.agente === 'codex' ? 'O número aparece depois da primeira resposta nesta conta.' : 'Este agente não informa limite de uso.' }),
      );
      const s7 = conta.usage?.seven_day;
      const tok = conta.tokens ? conta.tokens.in + conta.tokens.cw + conta.tokens.out : null;
      semana.replaceChildren(
        el('div', null, 'Semana', el('b', { text: typeof s7?.pct === 'number' ? `${Math.round(s7.pct)}%` : '—' }), typeof s7?.pct === 'number' && s7.resetsAt ? textoDoReinicio(conta, 'seven_day', s7) : ''),
        el('div', null, 'Tokens nesta janela', el('b', { text: tok != null ? compacto.format(tok) : '—' })),
      );
      lista.replaceChildren(
        ...ss.map((s) =>
          el(
            'button',
            { class: `sessao-linha${precisa(s) ? ' pede' : ''}`, type: 'button', onclick: (ev) => area.abrir(s.id, { aoLado: ev.ctrlKey || ev.metaKey }) },
            el('span', { class: 'ponto', 'data-s': precisa(s) ? 'waiting' : s.status }),
            el('span', { class: 't' }, el('b', { text: nomeDaSessao(s) }), el('span', { text: oQueFaz(s) })),
            el('span', { class: 'lado', text: s.ctx?.pct != null ? `${Math.round(s.ctx.pct)}%` : '' }),
          ),
        ),
      );
      lista.hidden = !ss.length;
      acoes.replaceChildren(
        ...[
          el('button', { class: 'botao quieto pequeno', type: 'button', disabled: !S.host.available || conta.instalado === false, onclick: () => abrirNova({ conta: conta.id }) }, icone('plus', 16), 'Nova conversa'),
          el('button', { class: 'botao texto pequeno', type: 'button', onclick: () => abrirHistorico(conta.id) }, 'Todas as conversas'),
          conta.instalado === false ? el('span', { class: 'p-nota', text: `${agenteDaConta(conta).nome} não está instalado` }) : null,
          !conta.email && conta.instalado !== false ? el('button', { class: 'botao texto pequeno', type: 'button', onclick: () => entrarNaConta(conta) }, icone('sign-in', 16), 'Entrar nesta conta') : null,
          el('span', { class: 'espaco' }),
          el('button', { class: 'so-icone', type: 'button', 'aria-label': `Ações de ${conta.nome}`, title: 'Entrar, sair, encerrar conversas e ajustes', onclick: (ev) => abrirMenu(ev.currentTarget, menuDaConta(conta)) }, icone('dots-three', 20)),
        ].filter(Boolean),
      );
    }
    return { raiz: raizC, atualizar };
  }
  function atualizar() {
    const pedidos = todosOsPedidos();
    const ativas = S.sessoes.filter((s) => s.status !== 'ended');
    const trabalhando = ativas.filter((s) => s.status === 'working').length;
    cabTitulo.textContent = pedidos.length ? `${plural(pedidos.length, 'coisa espera', 'coisas esperam')} você` : trabalhando ? `${plural(trabalhando, 'conversa trabalhando', 'conversas trabalhando')}` : 'Tudo em dia';
    cabSub.textContent = `${plural(S.contas.length, 'conta', 'contas')} · ${plural(ativas.length, 'conversa aberta', 'conversas abertas')}`;
    comecar.atualizar();
    sincronizarPedidos(resumoFila, pedidos.slice(0, 3).map((p) => ({ ...p })));
    sincronizarEquipes(caixaEquipes, blocos, { compacto: false });
    if (pedidos.length > 3) resumoFila.append(el('button', { class: 'botao texto', type: 'button', onclick: () => fila.alternar(true), text: `Ver os outros ${pedidos.length - 3}` }));
    for (const c of S.contas) {
      let v = cartoes.get(c.id);
      if (!v) {
        v = cartao(c);
        cartoes.set(c.id, v);
      }
      noLugar(grade, v.raiz, S.contas.indexOf(c));
      v.atualizar(c);
    }
    for (const [id, v] of cartoes) if (!S.contas.some((c) => c.id === id)) (v.raiz.remove(), cartoes.delete(id));
  }
  return { raiz, atualizar };
}

// ------------------------------------------------------------ dialogo de nova sessao
function dialogo(titulo, sub) {
  const corpo = el('div', { class: 'dialogo-corpo' });
  const pe = el('div', { class: 'dialogo-pe' });
  const d = el('dialog', null, el('form', { class: 'dialogo', method: 'dialog', noValidate: true }, el('div', { class: 'dialogo-topo' }, el('h2', { text: titulo }), sub ? el('p', { text: sub }) : null), corpo, pe));
  d.addEventListener('close', () => setTimeout(() => d.remove(), 200));
  document.body.append(d);
  return { d, corpo, pe, form: d.firstChild };
}

// ------------------------------------------------------------ GitHub (login pelo gh do computador)
// Um cartao so, usado nas Opcoes e na escolha de repositorio da sessao na nuvem: quem esta logado,
// o botao de entrar e, durante o login, o codigo de 8 letras e o atalho para github.com/login/device.
const ouvintesGithub = new Set();
function cartaoGithub({ compacto = false, aoMudarLogin } = {}) {
  const raiz = el('div', { class: `github${compacto ? ' compacto' : ''}`, 'aria-live': 'polite' });
  let marca = '';
  // replaceChildren escreveria "null" no lugar das partes ausentes
  const pintar = (...partes) => raiz.replaceChildren(...partes.filter(Boolean));
  const acao = (texto, ic, classe, f) => el('button', { class: `botao ${classe}`, type: 'button', onclick: f }, ic ? icone(ic, 18) : null, texto);
  function desenhar(mudouLogin) {
    if (mudouLogin && aoMudarLogin) aoMudarLogin(S.github?.login || null);
    const g = S.github || {};
    const nova = JSON.stringify([g.instalado, g.login, g.entrando?.codigo, g.erro]);
    if (nova === marca) return;
    marca = nova;
    if (g.instalado === false) {
      pintar(
        el('div', { class: 'github-linha' }, el('span', { class: 'github-ic' }, icone('warning-circle', 18)), el('span', { class: 't' }, el('b', { text: 'GitHub CLI não instalado' }), el('span', { text: 'O duckV usa o GitHub CLI (gh) deste computador para entrar no GitHub. Instale e volte aqui.' }))),
        el('div', { class: 'github-acoes' }, el('a', { class: 'botao quieto', href: 'https://cli.github.com', target: '_blank', rel: 'noopener noreferrer' }, icone('arrow-up-right', 18), 'Como instalar')),
      );
    } else if (g.entrando) {
      const copiar = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Copiar o código', title: 'Copiar o código', onclick: () => navigator.clipboard.writeText(g.entrando.codigo).then(() => avisar('Código copiado')) }, icone('copy', 18));
      const minutos = Math.max(1, Math.round((g.entrando.ate - agora()) / 60000));
      pintar(
        el('p', { class: 'github-passo', text: 'No GitHub, digite este código para liberar o duckV:' }),
        el('div', { class: 'github-codigo' }, el('span', { text: g.entrando.codigo }), copiar),
        el('div', { class: 'github-acoes' }, el('a', { class: 'botao principal', href: g.entrando.url, target: '_blank', rel: 'noopener noreferrer' }, icone('arrow-up-right', 18), 'Abrir github.com/login/device'), acao('Cancelar', null, 'texto', () => mandar({ t: 'githubCancelar' }))),
        el('p', { class: 'ajuda', text: `Vale por ${minutos} min. Pode autorizar pelo celular também; quando terminar, esta tela atualiza sozinha.` }),
      );
      animarEntrada(raiz.querySelector('.github-codigo'));
    } else if (g.login) {
      pintar(
        el('div', { class: 'github-linha' }, el('span', { class: 'github-ic ok' }, icone('check-circle', 18)), el('span', { class: 't' }, el('b', null, 'Conectado como ', el('code', { text: g.login })), compacto ? null : el('span', { text: 'Pelo GitHub CLI deste computador. O token fica no cofre do sistema, nunca no duckV.' }))),
        compacto ? null : el('div', { class: 'github-acoes' }, acao('Trocar de conta', 'arrows-clockwise', 'quieto', () => mandar({ t: 'githubEntrar' }, (e) => e && avisar(e))), acao('Sair do GitHub', 'sign-out', 'perigo', async () => (await confirmar({ titulo: `Sair de ${g.login} no GitHub?`, texto: 'O GitHub CLI deste computador fica sem login. Outros programas que usam o gh também saem.', sim: 'Sair', perigo: true })) && mandar({ t: 'githubSair' }, (e) => avisar(e || 'Saiu do GitHub')))),
      );
    } else {
      pintar(
        el('div', { class: 'github-linha' }, el('span', { class: 'github-ic' }, icone('globe', 18)), el('span', { class: 't' }, el('b', { text: 'Entre no GitHub' }), el('span', { text: 'Para escolher os seus repositórios ao criar conversas na nuvem.' }))),
        el('div', { class: 'github-acoes' }, acao('Entrar no GitHub', 'sign-in', 'principal', () => mandar({ t: 'githubEntrar' }, (e) => e && avisar(e)))),
        g.erro ? el('p', { class: 'erro', text: g.erro }) : null,
      );
    }
  }
  // para de ouvir so depois de ter estado na tela e sair dela (dialogo fechado)
  let esteve = false;
  const ouvir = (m) => {
    if (raiz.isConnected) esteve = true;
    else if (esteve) return ouvintesGithub.delete(ouvir);
    desenhar(m);
  };
  ouvintesGithub.add(ouvir);
  desenhar(false);
  return raiz;
}

function abrirNova(opts = {}) {
  if (!S.host.available) return avisar('Este computador não conseguiu carregar o terminal virtual. Rode a instalação de novo.');
  const { d, corpo, pe, form } = dialogo('Nova conversa', 'Abre no computador. Você acompanha e comanda daqui, do celular ou pelo terminal.');
  // "todas" vem do popup rapido: e o "Todas as contas" daqui
  let contaId = opts.conta === 'todas' ? 'equipe' : opts.conta || 'auto';
  let onde = opts.onde === 'sistema' && S.desktop ? 'sistema' : opts.onde === 'nuvem' ? 'nuvem' : 'duckv';
  // O texto da sessao: a primeira mensagem neste computador, a tarefa na nuvem (so ela e o repositorio; o
  // resto a nuvem decide) ou a tarefa da equipe. Um campo so, para o texto seguir quem troca de lugar.
  const tarefa = el('textarea', { id: 'nova-tarefa', class: 'campo-texto', rows: 3, maxLength: 8000, 'aria-describedby': 'nova-tarefa-ajuda' });
  tarefa.value = String(opts.texto || '').slice(0, 8000);
  const rotuloTarefa = el('label', { for: 'nova-tarefa' });
  const ajudaTarefa = el('p', { class: 'ajuda', id: 'nova-tarefa-ajuda', text: 'Em branco, a conversa abre esperando você.' });
  const campoTarefa = el('div', { class: 'campo' }, rotuloTarefa, tarefa, ajudaTarefa);
  const ajudaNuvem = el('p', { class: 'ajuda nuvem-ajuda', hidden: true }, icone('cloud', 16), el('span', { text: 'Roda nos servidores da Anthropic, a partir do repositório escolhido, e continua mesmo com o computador desligado. Repositório que não está no computador ganha uma cópia leve na pasta do duckV. Você acompanha por aqui; para responder, abra no claude.ai.' }));
  // "Todas as contas": uma sessao em cada conta, na mesma pasta, dividindo a tarefa.
  const ajudaEquipe = el('p', { class: 'ajuda equipe-ajuda', hidden: true }, icone('stack', 16), el('span', { text: 'Cada conta abre uma conversa, todas ao mesmo tempo. A divisão do trabalho é combinada num arquivo da pasta: o primeiro pato propõe as partes e cada um anota ali o que pegou e o que terminou.' }));
  // Uma copia por pato (git worktree): cada conta no seu branch, e voce junta o melhor no fim.
  let isolar = true;
  const chaveIsolar = interruptor(true, (v) => (isolar = v), 'Uma cópia por pato');
  const campoIsolar = el(
    'div',
    { class: 'linha-opcao', hidden: true },
    el('span', { class: 't' }, el('b', { text: 'Uma cópia por pato' }), el('span', { text: 'Num repositório git, cada conta trabalha no seu branch, numa cópia da pasta, e você junta o melhor depois. Sem git, todas usam a mesma pasta.' })),
    chaveIsolar,
  );
  const contas = el('div', { class: 'escolhas', role: 'radiogroup', 'aria-label': 'Conta' });
  const caminho = el('input', { id: 'nova-pasta', type: 'text', autocomplete: 'off', spellcheck: false, placeholder: S.host.home || '' });
  caminho.value = String(opts.cwd || '').slice(0, 1000);
  const procurar = el('button', { class: 'botao quieto', type: 'button' }, icone('folder-open', 18), 'Procurar');
  const navegador = el('div', { class: 'navegador', hidden: true });
  const recentes = el('div', { class: 'chips' });
  const erroPasta = el('p', { class: 'erro', role: 'alert', hidden: true });
  const nome = el('input', { id: 'nova-nome', type: 'text', autocomplete: 'off', maxLength: 50, placeholder: 'Opcional' });
  const modelo = seletor({ id: 'nova-modelo' });
  const esforco = seletor({ id: 'nova-esforco' });
  const modo = seletor({ id: 'nova-modo' });
  const ajudaModo = el('p', { class: 'ajuda' });
  const ondeChips = el('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Onde abrir' });
  const erroGeral = el('p', { class: 'erro', role: 'alert', hidden: true });
  // o erro aparece onde a pessoa esta olhando: o dialogo rola ate ele
  const falhou = (texto) => {
    Object.assign(erroGeral, { hidden: false, textContent: texto });
    erroGeral.scrollIntoView({ block: 'nearest', behavior: semMovimento.matches ? 'auto' : 'smooth' });
  };
  const abrir = el('button', { class: 'botao principal', type: 'submit', value: 'abrir', text: 'Começar' });
  const ajustes = el('div', { class: 'lado-a-lado' }, el('div', { class: 'campo' }, el('label', { for: 'nova-modelo', text: 'Modelo' }), modelo), el('div', { class: 'campo' }, el('label', { for: 'nova-esforco', text: 'Esforço' }), esforco), el('div', { class: 'campo' }, el('label', { for: 'nova-modo', text: 'Permissões' }), modo));

  const campoNome = el('div', { class: 'campo' }, el('label', { for: 'nova-nome', text: 'Nome da conversa' }), nome);
  const campoPasta = el('div', { class: 'campo' }, el('label', { for: 'nova-pasta', text: 'Pasta do projeto' }), el('div', { class: 'pasta-linha' }, caminho, procurar), erroPasta, navegador, recentes);
  // Na nuvem: um repositorio do GitHub (os seus, pelo gh), esteja ele no computador ou nao.
  let repoEscolhido = null;
  let repos = null;
  const buscaRepo = el('input', { id: 'nova-repo', type: 'search', autocomplete: 'off', spellcheck: false, placeholder: 'Buscar entre os seus repositórios', 'aria-label': 'Buscar repositório do GitHub' });
  const listaRepos = el('div', { class: 'escolhas repos-lista', role: 'radiogroup', 'aria-label': 'Repositório do GitHub' });
  const avisoRepos = el('p', { class: 'historico-aviso', hidden: true });
  const github = cartaoGithub({ compacto: true, aoMudarLogin: () => ((repos = null), carregarRepos()) });
  const campoRepo = el('div', { class: 'campo', hidden: true }, el('label', { for: 'nova-repo', text: 'Repositório do GitHub' }), github, buscaRepo, avisoRepos, listaRepos);
  function desenharRepos() {
    if (!repos) return listaRepos.replaceChildren(...Array.from({ length: 4 }, () => el('div', { class: 'escolha esqueleto', 'aria-hidden': 'true' }, el('i'), el('span', { class: 't' }, el('b'), el('span')))));
    const q = semAcento(buscaRepo.value.trim());
    const achados = repos.filter((r) => !q || semAcento(`${r.repo} ${r.descricao || ''}`).includes(q)).slice(0, 60);
    listaRepos.replaceChildren(
      ...(achados.length
        ? achados.map((r) =>
            el(
              'button',
              { class: 'escolha', type: 'button', role: 'radio', 'aria-checked': String(repoEscolhido === r.repo), onclick: () => ((repoEscolhido = r.repo), desenharRepos()) },
              el('span', { class: 'hist-ic' }, icone(r.pasta ? 'folder' : 'globe', 18)),
              el('span', { class: 't' }, el('b', { text: r.repo }), el('span', { text: [r.pasta ? 'Neste computador' : 'Baixa uma cópia leve ao criar', r.privado ? 'privado' : null, r.descricao].filter(Boolean).join(' · ') })),
              el('span', { class: 'radio' }),
            ),
          )
        : [el('p', { class: 'p-nota historico-nada', text: q ? 'Nenhum repositório com esse nome.' : 'Nenhum repositório encontrado.' })]),
    );
  }
  function carregarRepos() {
    if (repos) return;
    desenharRepos();
    mandar({ t: 'repos' }, (erro, r) => {
      repos = erro ? [] : r.itens || [];
      // sem login, quem explica e o cartao do GitHub logo acima
      const aviso = S.github?.login === null || S.github?.instalado === false ? null : erro || r.erro;
      avisoRepos.hidden = !aviso;
      avisoRepos.replaceChildren(icone('warning-circle', 16), el('span', { text: aviso || '' }));
      // ja vem escolhido o repositorio da pasta padrao da conta, se ele estiver na lista
      if (!repoEscolhido) repoEscolhido = repos.find((x) => x.pasta && x.pasta === caminho.value.trim())?.repo || null;
      desenharRepos();
    });
  }
  buscaRepo.addEventListener('input', desenharRepos);
  corpo.append(
    el('div', { class: 'campo' }, el('span', { class: 'rotulo', text: 'Conta' }), contas),
    el('div', { class: 'campo' }, el('span', { class: 'rotulo', text: 'Onde roda' }), ondeChips),
    campoPasta,
    campoRepo,
    campoTarefa,
    ajudaNuvem,
    ajudaEquipe,
    campoIsolar,
    campoNome,
    ajustes,
    ajudaModo,
    erroGeral,
  );
  pe.append(el('button', { class: 'botao texto', type: 'button', text: 'Cancelar', onclick: () => d.close() }), abrir);

  const contaEscolhida = () => (contaId === 'auto' ? contaAutomatica('claude')?.conta || contaAutomatica()?.conta : S.contas.find((c) => c.id === contaId));
  // As contas que entram no "Todas as contas": as que tem o agente instalado.
  const contasDoTime = () => S.contas.filter((c) => c.instalado !== false);
  const ehTime = () => contaId === 'equipe';
  if (ehTime() && contasDoTime().length < 2) contaId = 'auto';
  function desenharContas() {
    const auto = contaAutomatica('claude') || contaAutomatica();
    const linhaEscolha = (id, rotulo, apoio, cor, uso) => {
      const b = el(
        'button',
        { class: 'escolha', type: 'button', role: 'radio', 'aria-checked': String(contaId === id), onclick: () => ((contaId = id), desenharContas(), desenharOnde(), aplicarAgente(true)) },
        cor ? el('i', { class: 'ponto-conta' }) : icone('sparkle', 18),
        el('span', { class: 't' }, el('b', { text: rotulo }), el('span', { text: apoio })),
        el('span', { class: 'uso-escolha', text: uso || '' }),
      );
      if (cor) b.style.setProperty('--cor', cor);
      return b;
    };
    const time = contasDoTime();
    contas.replaceChildren(
      linhaEscolha('auto', 'Automática', auto ? `Agora seria ${auto.conta.nome}: ${auto.motivo}` : 'Nenhuma conta disponível', null, ''),
      // Uma sessao em cada conta, dividindo a tarefa: so faz sentido com duas contas ou mais.
      ...(time.length >= 2
        ? [
            el(
              'button',
              { class: 'escolha', type: 'button', role: 'radio', 'aria-checked': String(ehTime()), onclick: () => ((contaId = 'equipe'), desenharContas(), desenharOnde(), aplicarAgente(true)) },
              el('span', { class: 'patos-equipe' }, ...time.slice(0, 5).map((c) => miniPato('parado', c.cor, c.pato))),
              el('span', { class: 't' }, el('b', { text: 'Todas as contas' }), el('span', { text: 'Cada conta abre uma conversa e elas dividem a tarefa' })),
              el('span', { class: 'uso-escolha', text: plural(time.length, 'conta', 'contas') }),
            ),
          ]
        : []),
      ...S.contas.map((c) => {
        const u = c.usage?.five_hour?.pct;
        return linhaEscolha(c.id, c.nome, `${agenteDaConta(c).nome}${c.instalado === false ? ' · não instalado' : ''}${c.email ? ` · ${c.email}` : ''}`, c.cor, typeof u === 'number' ? `${Math.round(u)}% em 5 h` : '');
      }),
    );
  }
  function desenharOnde() {
    // A nuvem e so do Claude Code; o terminal do sistema, so no app do computador.
    const claude = (contaEscolhida()?.agente || 'claude') === 'claude';
    if (ehTime() || (onde === 'nuvem' && !claude)) onde = 'duckv';
    ondeChips.replaceChildren(
      ...[
        ['duckv', 'Neste computador', 'monitor', true],
        ['nuvem', 'Na nuvem', 'cloud', claude && !ehTime()],
        ['sistema', 'Terminal do sistema', 'terminal-window', !!S.desktop && !ehTime()],
      ]
        .filter(([, , , pode]) => pode)
        .map(([v, t, ic]) => el('button', { class: 'chip', type: 'button', role: 'radio', 'aria-checked': String(onde === v), onclick: () => ((onde = v), desenharOnde(), aplicarAgente(false)) }, icone(ic, 16), t)),
    );
  }
  let agenteAtual = null;
  function aplicarAgente(trocouConta) {
    const c = contaEscolhida();
    const ag = agenteDaConta(c);
    const p = c?.padroes || {};
    if (agenteAtual !== ag.id) {
      agenteAtual = ag.id;
      modelo.definirOpcoes(ag.modelos.map((m) => ({ v: m.id, t: m.rotulo })));
      esforco.definirOpcoes([{ v: '', t: 'Padrão' }, ...ag.esforcos.map((e) => ({ v: e.id, t: e.rotulo }))]);
      modo.definirOpcoes(ag.modos.map((m) => ({ v: m.id, t: m.rotulo, apoio: MODOS_AJUDA[m.id] || '' })));
    }
    if (trocouConta) {
      if (p.model) modelo.value = p.model;
      esforco.value = p.effort || '';
      if (p.mode) modo.value = p.mode;
      if (p.cwd && !caminho.value.trim()) caminho.value = p.cwd;
    }
    esforco.disabled = !ag.esforcos.length;
    const nuvem = onde === 'nuvem';
    const time = ehTime();
    // Na equipe, cada conta abre com os padroes dela: modelo, esforco e modo saem de cena, e a tarefa
    // (obrigatoria) da o nome das sessoes.
    ajustes.hidden = onde !== 'duckv' || time;
    ajudaModo.hidden = onde !== 'duckv' || time;
    campoNome.hidden = nuvem || time;
    campoPasta.hidden = nuvem;
    campoRepo.hidden = !nuvem;
    if (nuvem) carregarRepos();
    // o terminal do sistema abre o agente cru, sem primeira mensagem
    campoTarefa.hidden = onde === 'sistema';
    rotuloTarefa.textContent = time ? 'O que as contas devem fazer' : nuvem ? 'O que a conversa deve fazer' : 'Primeira mensagem';
    tarefa.placeholder = time
      ? 'Ex.: Revise o app inteiro e corrija o que estiver fora do padrão.'
      : nuvem
        ? 'Ex.: Corrija o teste de pagamento que está falhando e abra um pull request.'
        : 'Opcional. Ex.: Rode os testes e corrija o que estiver falhando.';
    tarefa.maxLength = nuvem ? 4000 : 8000;
    ajudaTarefa.hidden = nuvem || time;
    ajudaNuvem.hidden = !nuvem;
    ajudaEquipe.hidden = !time;
    campoIsolar.hidden = !time;
    ajudaModo.textContent = MODOS_AJUDA[modo.value] || '';
    abrir.textContent = time ? `Abrir com ${contasDoTime().length} contas` : onde === 'sistema' ? 'Abrir no terminal' : nuvem ? 'Criar na nuvem' : 'Começar';
    d.querySelector('.dialogo-topo p').textContent = time
      ? 'Uma conversa em cada conta, na mesma pasta, trabalhando ao mesmo tempo.'
      : nuvem
        ? 'Cria uma conversa do Claude Code na nuvem da Anthropic.'
        : 'Abre no computador. Você acompanha e comanda daqui, do celular ou pelo terminal.';
  }
  modo.addEventListener('change', () => (ajudaModo.textContent = MODOS_AJUDA[modo.value] || ''));
  function navegar(dir) {
    mandar({ t: 'ls', path: dir }, (erro, r) => {
      navegador.hidden = false;
      if (erro) return navegador.replaceChildren(el('p', { class: 'sem', text: erro }));
      caminho.value = r.path;
      erroPasta.hidden = true;
      navegador.replaceChildren(
        el('p', { class: 'onde-estou', text: r.path }),
        el(
          'ul',
          null,
          r.parent ? el('li', null, el('button', { type: 'button', onclick: () => navegar(r.parent) }, icone('arrow-up', 16), 'Pasta de cima')) : null,
          r.dirs.map((x) => el('li', null, el('button', { type: 'button', onclick: () => navegar(r.path + (r.path.endsWith(S.host.sep) ? '' : S.host.sep) + x) }, icone('folder', 16), x))),
        ),
        ...(r.dirs.length ? [] : [el('p', { class: 'sem', text: 'Sem subpastas. Esta pasta já está escolhida.' })]),
      );
    });
  }
  procurar.addEventListener('click', () => navegar(caminho.value.trim() || S.host.home));
  recentes.replaceChildren(
    ...S.host.folders.slice(0, 6).map((f) =>
      el('button', { class: 'chip', type: 'button', title: f, onclick: () => ((caminho.value = f), (erroPasta.hidden = true), (navegador.hidden = true)) }, icone('folder', 16), pasta(f) || f),
    ),
  );
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    erroGeral.hidden = true;
    const c = contaEscolhida();
    const cwd = caminho.value.trim();
    if (!c && !ehTime()) return falhou('Escolha uma conta.');
    if (onde === 'nuvem' && !repoEscolhido) {
      falhou('Escolha o repositório do GitHub.');
      return buscaRepo.focus();
    }
    if (!cwd && onde !== 'nuvem') {
      erroPasta.textContent = 'Escolha a pasta do projeto.';
      erroPasta.hidden = false;
      return caminho.focus();
    }
    // "Todas as contas": o servidor abre uma sessao por conta e manda o briefing de equipe em cada uma.
    if (ehTime()) {
      if (tarefa.value.trim().length < 3) {
        falhou('Escreva o que as contas devem fazer.');
        return tarefa.focus();
      }
      abrir.disabled = true;
      abrir.textContent = 'Abrindo as conversas…';
      return mandar({ t: 'equipe', cwd, texto: tarefa.value, isolar }, (erro, r) => {
        abrir.disabled = false;
        aplicarAgente(false);
        if (erro) return falhou(erro);
        d.close();
        const abertas = (r.instances || []).length;
        const falhas = r.falhas || [];
        const onde = r.isolamento?.isolado ? 'cada uma no seu branch' : 'na mesma pasta';
        avisar(falhas.length ? `${plural(abertas, 'conta abriu', 'contas abriram')}. ${falhas[0].conta}: ${falhas[0].erro}` : `${plural(abertas, 'conta trabalhando', 'contas trabalhando')}, ${onde}`);
        area.juntas(r.instances || []);
      });
    }
    if (onde === 'nuvem' && tarefa.value.trim().length < 3) {
      falhou('Escreva o que a conversa deve fazer.');
      return tarefa.focus();
    }
    abrir.disabled = true;
    if (onde === 'nuvem') {
      abrir.textContent = 'Criando na nuvem…';
      const local = repos?.find((x) => x.repo === repoEscolhido)?.pasta;
      abrir.textContent = local ? 'Criando na nuvem…' : 'Baixando e criando…';
      return mandar({ t: 'nuvemNova', account: c.id, repo: repoEscolhido, texto: tarefa.value }, (erro, r) => {
        abrir.disabled = false;
        abrir.textContent = 'Criar na nuvem';
        if (erro) return falhou(erro);
        avisar('Conversa criada na nuvem');
        d.close();
        area.abrir(r.instance, { aoLado: opts.aoLado });
      });
    }
    if (onde === 'sistema') {
      return mandar({ t: 'terminalDoSistema', account: c.id, cwd }, (erro) => {
        abrir.disabled = false;
        if (erro) return falhou(erro);
        avisar(`Abrindo ${c.nome} numa janela de terminal`);
        d.close();
      });
    }
    const primeira = tarefa.value.trim();
    mandar({ t: 'start', account: c.id, cwd, name: nome.value.trim(), texto: primeira || undefined, model: modelo.value, effort: esforco.value || null, mode: modo.value, cols: 110, rows: 34 }, (erro, r) => {
      abrir.disabled = false;
      if (erro) return falhou(erro);
      d.close();
      area.abrir(r.instance, { aoLado: opts.aoLado });
    });
  });
  desenharContas();
  desenharOnde();
  aplicarAgente(true);
  d.showModal();
  (!caminho.value ? caminho : ehTime() ? tarefa : nome).focus();
}

// ------------------------------------------------------------ historico de conversas
function abrirHistorico(contaId) {
  const conta = S.contas.find((c) => c.id === contaId);
  if (!conta) return;
  const claude = (conta.agente || 'claude') === 'claude';
  const { d, corpo, pe } = dialogo(`Conversas de ${conta.nome}`, claude ? 'Deste computador, do app Claude, da nuvem e do Cowork. Abra para ler ou continuar.' : 'Inclusive as feitas no computador. Abra para ler ou continuar.');
  d.classList.add('historico');
  const filtro = el('input', { type: 'search', placeholder: 'Filtrar por título, pasta ou repositório', 'aria-label': 'Filtrar conversas' });
  // Filtro por origem: so aparecem as origens que tem alguma conversa.
  const GRUPOS = [
    ['todas', 'Todas', null, null],
    ['computador', 'Computador', 'conta', (x) => x.origem !== 'desktop' && x.origem !== 'nuvem' && x.origem !== 'cowork'],
    ['app', 'App Claude', 'app', (x) => x.origem === 'desktop'],
    ['nuvem', 'Nuvem', 'nuvem', (x) => x.origem === 'nuvem'],
    ['cowork', 'Cowork', 'cowork', (x) => x.origem === 'cowork'],
  ];
  let grupo = 'todas';
  const chips = el('div', { class: 'chips', role: 'radiogroup', 'aria-label': 'Origem' });
  const esqueleto = () => el('div', { class: 'escolha esqueleto', 'aria-hidden': 'true' }, el('i'), el('span', { class: 't' }, el('b'), el('span')));
  const lista = el('div', { class: 'escolhas historico-lista', 'aria-busy': 'true' }, ...Array.from({ length: 5 }, esqueleto));
  const aviso = el('p', { class: 'historico-aviso', hidden: true });
  corpo.append(filtro, chips, aviso, lista);
  const atualizar = el('button', { class: 'botao texto', type: 'button', onclick: () => buscar(true) }, icone('arrows-clockwise', 18), 'Atualizar');
  pe.append(atualizar, el('span', { class: 'espaco' }), el('button', { class: 'botao texto', type: 'button', text: 'Fechar', onclick: () => d.close() }));
  let itens = [];
  const desenharChips = () => {
    chips.replaceChildren(
      ...GRUPOS.filter(([, , , teste]) => !teste || itens.some(teste)).map(([id, rotulo, origem, teste]) =>
        el(
          'button',
          { class: 'chip', type: 'button', role: 'radio', 'aria-checked': String(grupo === id), onclick: () => ((grupo = id), desenharChips(), desenharLista()) },
          origem ? icone(ORIGENS[origem].icone, 16) : null,
          rotulo,
          el('span', { class: 'n', text: String(teste ? itens.filter(teste).length : itens.length) }),
        ),
      ),
    );
    chips.hidden = chips.childElementCount < 3;
  };
  const desenharLista = () => {
    const q = semAcento(filtro.value.trim());
    const teste = GRUPOS.find(([id]) => id === grupo)?.[3];
    const achados = itens.filter((x) => (!teste || teste(x)) && (!q || semAcento(`${x.titulo} ${x.cwd || ''} ${x.repo || ''}`).includes(q))).slice(0, 200);
    lista.removeAttribute('aria-busy');
    lista.replaceChildren(
      ...(achados.length
        ? achados.map((x) => {
            const o = ORIGENS[x.origem] || ORIGENS.conta;
            const onde = [x.resumo, x.repo || pasta(x.cwd), x.mtime ? `${fData.format(x.mtime)} ${fHora.format(x.mtime)}` : ''].filter(Boolean).join(' · ');
            const estado = x.estado === 'working' ? 'Trabalhando' : x.estado === 'waiting' ? 'Esperando você' : x.estado === 'ended' ? 'Arquivada' : null;
            return el(
              'button',
              {
                class: 'escolha',
                type: 'button',
                'data-o': x.origem,
                onclick: (ev) =>
                  mandar({ t: 'abrirHistorico', account: contaId, sid: x.sid }, (erro, r) => {
                    if (erro) return avisar(erro);
                    d.close();
                    area.abrir(r.instance, { aoLado: ev.ctrlKey || ev.metaKey });
                  }),
              },
              el('span', { class: 'hist-ic', title: o.longo }, icone(o.icone, 18)),
              el('span', { class: 't' }, el('b', { text: x.titulo || 'Sem título' }), el('span', { text: onde })),
              estado ? el('span', { class: 'hist-estado', 'data-e': x.estado, text: estado }) : el('span'),
            );
          })
        : [el('p', { class: 'p-nota historico-nada', text: q ? 'Nada com esse filtro.' : 'Nenhuma conversa ainda.' })]),
    );
  };
  filtro.addEventListener('input', desenharLista);
  function buscar(denovo = false) {
    atualizar.disabled = true;
    mandar({ t: 'historico', account: contaId, atualizar: denovo }, (erro, r) => {
      atualizar.disabled = false;
      if (erro) return lista.replaceChildren(el('p', { class: 'erro', text: erro }));
      itens = r.itens || [];
      aviso.hidden = !r.nuvem?.erro;
      aviso.replaceChildren(icone('cloud', 16), el('span', { text: r.nuvem?.erro || '' }));
      if (!GRUPOS.some(([id, , , t]) => id === grupo && (!t || itens.some(t)))) grupo = 'todas';
      desenharChips();
      desenharLista();
    });
  }
  buscar();
  d.showModal();
  filtro.focus();
}

// ------------------------------------------------------------ busca rapida (Ctrl+K)
function abrirBusca() {
  if (document.querySelector('dialog.busca-dialogo[open]')) return;
  const campo = el('input', { type: 'search', placeholder: 'Buscar conversas, contas e comandos', 'aria-label': 'Buscar', autocomplete: 'off' });
  const lista = el('ul', { class: 'busca-lista', role: 'listbox' });
  const d = el(
    'dialog',
    { class: 'busca-dialogo' },
    el('div', { class: 'busca-campo' }, icone('magnifying-glass', 20), campo),
    lista,
    el('div', { class: 'busca-pe' }, el('span', null, el('kbd', { class: 'atalho', text: '↑↓' }), 'escolher'), el('span', null, el('kbd', { class: 'atalho', text: 'Enter' }), 'abrir'), el('span', null, el('kbd', { class: 'atalho', text: `${CTRL} Enter` }), 'abrir ao lado'), el('span', null, el('kbd', { class: 'atalho', text: 'Esc' }), 'fechar')),
  );
  d.addEventListener('close', () => d.remove());
  d.addEventListener('click', (ev) => ev.target === d && d.close());
  document.body.append(d);
  let opcoes = [];
  let sel = 0;
  function itens() {
    const r = [];
    for (const p of todosOsPedidos()) {
      const s = S.sessoes.find((x) => x.perms.some((y) => y.id === p.id) || p.id.includes(x.id));
      if (s) r.push({ grupo: 'Precisa de você', icone: 'bell', titulo: nomeDaSessao(s), apoio: `${contaDe(s).nome} · ${oQueFaz(s)}`, acao: (lado) => area.abrir(s.id, { aoLado: lado }) });
    }
    for (const s of S.sessoes.filter((x) => x.status !== 'ended')) r.push({ grupo: 'Conversas', icone: 'chat-text', titulo: nomeDaSessao(s), apoio: `${contaDe(s).nome} · ${oQueFaz(s)}`, busca: s.cwd, acao: (lado) => area.abrir(s.id, { aoLado: lado }) });
    for (const s of S.sessoes.filter((x) => x.status !== 'ended' && x.hosted) ) if (S.desktop) r.push({ grupo: 'Terminais', icone: 'terminal-window', titulo: `Terminal de ${nomeDaSessao(s)}`, apoio: contaDe(s).nome, acao: (lado) => area.abrir(s.id, { modo: 'terminal', aoLado: lado }) });
    for (const c of S.contas) {
      r.push({ grupo: 'Contas', icone: 'plus', titulo: `Nova conversa em ${c.nome}`, apoio: agenteDaConta(c).nome, acao: () => abrirNova({ conta: c.id }) });
      r.push({ grupo: 'Contas', icone: 'chats', titulo: `Conversas de ${c.nome}`, apoio: 'Histórico para ler ou continuar', acao: () => abrirHistorico(c.id) });
    }
    r.push({ grupo: 'Comandos', icone: 'plus', titulo: 'Nova conversa', apoio: `${CTRL}+N`, acao: () => abrirNova() });
    r.push({ grupo: 'Comandos', icone: 'bell', titulo: 'Precisa de você', apoio: `${CTRL}+J`, acao: () => fila.alternar(true) });
    r.push({ grupo: 'Comandos', icone: 'squares-four', titulo: 'Visão geral', acao: () => vista.mostrar('visao') });
    for (const [l, t, ic] of LAYOUTS) r.push({ grupo: 'Comandos', icone: ic, titulo: `Layout: ${t}`, acao: () => (area.layout(l), vista.mostrar('paineis')) });
    if (S.desktop) r.push({ grupo: 'Comandos', icone: 'qr-code', titulo: 'Conectar um celular', acao: () => vista.mostrar('celulares') });
    r.push({ grupo: 'Comandos', icone: 'monitor', titulo: 'Tela do computador', apoio: 'Quem pode ver e usar', acao: () => vista.mostrar('computador') });
    if (S.computador?.uso) r.push({ grupo: 'Comandos', icone: 'stop-circle', titulo: 'Parar o uso da tela', apoio: `${CTRL}+Alt+P`, acao: () => mandar({ t: 'telaParar' }) });
    r.push({ grupo: 'Comandos', icone: 'gear-six', titulo: 'Opções', acao: () => vista.mostrar('opcoes') });
    return r;
  }
  const todos = itens();
  function filtrar() {
    const q = campo.value.trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    const norm = (t) => String(t || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
    opcoes = todos.filter((o) => !q || q.split(/\s+/).every((p) => norm(`${o.titulo} ${o.apoio} ${o.busca || ''} ${o.grupo}`).includes(p))).slice(0, 60);
    sel = Math.min(sel, Math.max(0, opcoes.length - 1));
    const filhos = [];
    let grupo = '';
    opcoes.forEach((o, i) => {
      if (o.grupo !== grupo) filhos.push(el('li', { class: 'grupo-b', role: 'presentation', text: (grupo = o.grupo) }));
      filhos.push(el('li', { role: 'option', 'aria-selected': String(i === sel), onclick: (ev) => escolher(i, ev.ctrlKey || ev.metaKey), onmousemove: () => sel !== i && ((sel = i), marcar()) }, icone(o.icone, 18), el('span', { class: 't' }, el('b', { text: o.titulo }), o.apoio ? el('span', { text: o.apoio }) : null)));
    });
    if (!opcoes.length) filhos.push(el('li', { class: 'grupo-b', text: 'Nada encontrado.' }));
    lista.replaceChildren(...filhos);
  }
  function marcar() {
    [...lista.querySelectorAll('[role=option]')].forEach((li, i) => li.setAttribute('aria-selected', String(i === sel)));
    lista.querySelectorAll('[role=option]')[sel]?.scrollIntoView({ block: 'nearest' });
  }
  function escolher(i, lado) {
    const o = opcoes[i];
    if (!o) return;
    d.close();
    o.acao(lado);
  }
  campo.addEventListener('input', () => ((sel = 0), filtrar()));
  campo.addEventListener('keydown', (ev) => {
    if (ev.key === 'ArrowDown' || ev.key === 'ArrowUp') {
      sel = (sel + (ev.key === 'ArrowDown' ? 1 : -1) + opcoes.length) % Math.max(1, opcoes.length);
      marcar();
      ev.preventDefault();
    } else if (ev.key === 'Enter') {
      ev.preventDefault();
      escolher(sel, ev.ctrlKey || ev.metaKey);
    }
  });
  filtrar();
  d.showModal();
  campo.focus();
}

// ------------------------------------------------------------ pareamento de celulares
function qrSvg(linhas) {
  const n = linhas.length;
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', `-2 -2 ${n + 4} ${n + 4}`);
  svg.setAttribute('role', 'img');
  svg.setAttribute('aria-label', 'Código QR de pareamento');
  svg.setAttribute('shape-rendering', 'crispEdges');
  let d = '';
  linhas.forEach((l, y) => [...l].forEach((c, x) => c === '1' && (d += `M${x} ${y}h1v1h-1z`)));
  const p = document.createElementNS(SVG, 'path');
  p.setAttribute('d', d);
  p.setAttribute('fill', '#1a120e');
  svg.append(p);
  return svg;
}
// Um celular pediu para entrar: a janela pede os 4 numeros que so aparecem nele.
let dialogoPar = null;
function verificarPareamento() {
  const pedidos = S.desktop?.pedidos || [];
  if (!pedidos.length) {
    dialogoPar?.d.close();
    dialogoPar = null;
    return;
  }
  if (dialogoPar) return;
  const p = pedidos[0];
  const dl = dialogo('Um aparelho quer se conectar', `${p.nome} pediu para entrar no duckV. Para liberar, digite os 4 números que aparecem na tela dele.`);
  dialogoPar = dl;
  const caixas = Array.from({ length: 4 }, (_, i) => el('input', { type: 'text', inputMode: 'numeric', maxLength: 1, autocomplete: 'off', 'aria-label': `Número ${i + 1}` }));
  const erro = el('p', { class: 'erro', role: 'alert', hidden: true });
  dl.corpo.append(el('div', { class: 'par-numeros' }, caixas), erro, el('p', { class: 'p-nota', text: 'Se não foi você, recuse. Três números errados derrubam o pedido.' }));
  const liberar = el('button', { class: 'botao principal', type: 'submit', text: 'Liberar' });
  dl.pe.append(el('button', { class: 'botao perigo', type: 'button', onclick: () => mandar({ t: 'parearRecusar' }, () => (avisar('Pedido recusado'), dl.d.close())) }, el('span', { text: 'Não fui eu, recusar' })), el('span', { class: 'espaco' }), liberar);
  caixas.forEach((c, i) => {
    c.addEventListener('input', () => {
      c.value = c.value.replace(/\D/g, '').slice(-1);
      if (c.value && caixas[i + 1]) caixas[i + 1].focus();
      if (caixas.every((x) => x.value)) dl.form.requestSubmit();
    });
    c.addEventListener('keydown', (ev) => ev.key === 'Backspace' && !c.value && caixas[i - 1]?.focus());
    c.addEventListener('paste', (ev) => {
      const t = (ev.clipboardData.getData('text') || '').replace(/\D/g, '').slice(0, 4);
      if (t.length === 4) {
        ev.preventDefault();
        t.split('').forEach((d, k) => (caixas[k].value = d));
        dl.form.requestSubmit();
      }
    });
  });
  dl.form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    const numeros = caixas.map((c) => c.value).join('');
    if (numeros.length !== 4) return caixas.find((c) => !c.value)?.focus();
    liberar.disabled = true;
    mandar({ t: 'parear', numeros }, (e, r) => {
      liberar.disabled = false;
      if (e) {
        erro.textContent = e;
        erro.hidden = false;
        caixas.forEach((c) => (c.value = ''));
        caixas[0].focus();
        return;
      }
      avisar(r.msg || 'Aparelho conectado');
      dl.d.close();
    });
  });
  dl.d.addEventListener('close', () => {
    if (dialogoPar === dl) dialogoPar = null;
  });
  dl.d.showModal();
  caixas[0].focus();
  notificar('Um aparelho quer se conectar', `${p.nome}: digite os 4 números na janela do duckV.`);
}

// O Tailscale embutido: a pessoa entra na conta dela pela pagina do Tailscale, sem instalar nada.
const LOGIN_TAILSCALE = 'https://login.tailscale.com/';
// Quem tocou em Entrar ve a pagina abrir sozinha quando o link chega.
let querLoginTailscale = false;
function abrirLoginTailscale(r, jaPediu = querLoginTailscale) {
  if (!jaPediu || !r?.url?.startsWith(LOGIN_TAILSCALE)) return;
  querLoginTailscale = false;
  window.open(LOGIN_TAILSCALE + r.url.slice(LOGIN_TAILSCALE.length));
}
function blocoRede(r) {
  const botao = (texto, icon, onclick, classe = 'botao pequeno') => el('button', { class: classe, type: 'button', onclick }, icone(icon, 16), texto);
  const pedir = (m) => mandar(m, (e) => e && avisar(e));
  const entrar = () => {
    querLoginTailscale = true;
    pedir({ t: 'redeLigar' });
  };
  const desistir = () => botao('Cancelar', 'x', () => {
    querLoginTailscale = false;
    pedir({ t: 'redeDesligar' });
  }, 'botao texto pequeno');
  const passos = {
    desligada: ['Use o duckV fora de casa', 'Entre com a sua conta do Tailscale (é grátis) aqui e no celular. Não precisa instalar mais nada.', botao('Entrar com Tailscale', 'sign-in', entrar)],
    baixando: ['Preparando a conexão…', 'Baixo uma vez só o que falta para este computador entrar na sua rede.'],
    ligando: ['Conectando ao Tailscale…', 'Leva alguns segundos.', desistir()],
    entrar: ['Falta entrar na sua conta', 'Entre na página do Tailscale e volte para cá: o código aparece sozinho.', botao('Abrir a página de login', 'arrow-square-out', () => abrirLoginTailscale(r, true)), desistir()],
    aprovar: ['Falta aprovar este computador', 'Quem cuida da sua rede do Tailscale precisa aprovar o aparelho no painel dela.', desistir()],
    erro: ['Não consegui conectar', r.texto || 'Tente de novo.', botao('Tentar de novo', 'arrows-clockwise', entrar)],
  }[r.estado];
  return passos && el('div', { class: 'aviso-faixa neutra', role: 'status' }, icone(r.estado === 'erro' ? 'warning-circle' : 'device-mobile', 20), el('div', null, el('b', { text: passos[0] }), el('p', { text: passos[1] }), el('div', { class: 'chips' }, ...passos.slice(2))));
}

function procurarTailscale(botao) {
  botao.disabled = true;
  mandar({ t: 'tailscaleConferir' }, (e, r) => {
    botao.disabled = false;
    avisar(e || (r.tailnet ? `Tailscale conectado: ${r.tailnet}. O código já foi atualizado.` : 'O Tailscale ainda não está conectado neste computador.'));
  });
}

function criarComputador() {
  // Na propria maquina a pessoa ja ve a tela: aqui ficam as permissoes e o que foi feito. Num navegador de
  // outro computador, a imagem ao vivo vem primeiro.
  const visor = criarTelaViva({ aoMandar: (id) => area.abrir(id) });
  const registro = registroDaTela();
  const sub = el('p', { class: 'sub' });
  const longe = el('p', { class: 'ajuda', hidden: true });
  const agentes = interruptor(true, (v) => mudar({ agentes: v }), 'Agentes podem pedir para usar a tela');
  const mudar = (o) => mandar({ t: 'telaPermissao', ...o }, (erro) => erro && avisar(erro));
  const niveis = [
    { v: 'nao', t: 'Não vê', apoio: 'Este celular não vê a tela.' },
    { v: 'ver', t: 'Só ver', apoio: 'Vê a tela ao vivo, sem tocar em nada.' },
    { v: 'controlar', t: 'Ver e controlar', apoio: 'Também clica, digita e troca de janela, como se estivesse aqui.' },
  ];
  // uma linha por aparelho; ela so e refeita quando a lista muda, para nao fechar um menu aberto
  const lista = el('ul', { class: 'aparelhos' });
  let marca = '';
  let menus = new Map();
  function desenharAparelhos(aps) {
    const nova = JSON.stringify(aps.map((a) => [a.id, a.nome]));
    if (nova !== marca) {
      marca = nova;
      menus = new Map(aps.map((a) => [a.id, seletor({ opcoes: niveis, valor: a.tela, rotulo: `O que ${a.nome} pode fazer com a tela`, aoMudar: (v) => mudar({ aparelho: a.id, celular: v }) })]));
      lista.replaceChildren(...(aps.length ? aps.map((a) => el('li', null, icone('device-mobile', 22), el('span', { class: 't' }, el('b', { text: a.nome })), menus.get(a.id))) : [el('li', { class: 'p-nota', text: 'Nenhum aparelho conectado ainda. Conecte em Celulares.' })]));
    }
    for (const a of aps) if (menus.get(a.id).value !== a.tela) menus.get(a.id).value = a.tela;
  }
  const vendo = el('p', { class: 'ajuda' });
  const permissoes = el(
    'div',
    { class: 'comp-permissoes' },
    el('section', { class: 'bloco' }, el('h3', { text: 'Agentes' }), el('div', { class: 'linha-opcao' }, el('span', { class: 't' }, el('b', { text: 'Podem pedir para usar a tela' }), el('span', { text: 'Cada conversa pede antes, diz para quê e recebe 30 minutos. Você para a qualquer momento.' })), agentes), el('p', { class: 'ajuda', text: 'O agente não digita em terminais nem no menu Iniciar, não abre gerenciadores de senha, não mexe no duckV e solta o mouse quando você pega nele. Senhas, compras e códigos ficam com você.' })),
    el('section', { class: 'bloco' }, el('h3', { text: 'Tela no celular' }), el('p', { class: 'ajuda', text: 'Cada aparelho tem a própria permissão. Um celular novo começa sem ver a tela.' }), lista, vendo),
  );
  const indisponivel = el('p', { class: 'aviso-faixa neutra', hidden: true });
  const raiz = el('div', { class: 'pagina' }, el('div', { class: 'pagina-largura' }, el('div', null, el('h2', { class: 'titulo-pagina', text: 'Tela do computador' }), sub), indisponivel, visor.raiz, longe, permissoes, el('section', { class: 'bloco' }, el('h3', { text: 'O que foi feito' }), registro.raiz)));
  let ligado = false;
  return {
    raiz,
    atualizar() {
      const c = S.computador;
      if (!c) return;
      const aoVivo = !c.maquina && podeVerTela();
      indisponivel.hidden = c.ok;
      indisponivel.textContent = c.motivo || '';
      sub.textContent = c.maquina ? 'Quem pode ver esta tela e usar o mouse e o teclado.' : 'A tela ao vivo do computador onde o duckV está ligado.';
      permissoes.hidden = !c.maquina || !c.ok;
      longe.hidden = c.maquina;
      longe.textContent = !podeVerTela() ? 'A tela está fechada para outros aparelhos. Só dá para abrir no próprio computador, nesta mesma página.' : podeMexerNaTela() ? 'Clique na imagem para usar o mouse e o teclado. Shift+Esc devolve o teclado ao duckV.' : 'Só ver está liberado.';
      agentes.setAttribute('aria-checked', String(!!c.agentes));
      if (c.maquina) desenharAparelhos(c.aparelhos || []);
      vendo.textContent = c.vendo?.length ? `Vendo agora: ${c.vendo.join(', ')}.` : 'Ninguém está vendo agora.';
      registro.atualizar();
      visor.raiz.hidden = !aoVivo;
      visor.atualizar();
      if (aoVivo !== ligado) (ligado = aoVivo) ? visor.ligar() : visor.desligar();
    },
    sair() {
      ligado = false;
      visor.desligar();
    },
  };
}
// Dois celulares do mesmo modelo chegam com o mesmo nome: aqui da para dizer de quem e cada um.
function renomearAparelho(a) {
  const dl = dialogo('Nome do aparelho', 'É como ele aparece neste computador e nas conversas.');
  const campo = el('input', { type: 'text', id: 'nome-aparelho', value: a.nome, maxLength: 40 });
  const erro = el('p', { class: 'erro', role: 'alert', hidden: true });
  dl.corpo.append(el('div', { class: 'campo' }, el('label', { for: 'nome-aparelho', text: 'Nome' }), campo), erro);
  dl.pe.append(el('span', { class: 'espaco' }), el('button', { class: 'botao texto', type: 'button', text: 'Cancelar', onclick: () => dl.d.close() }), el('button', { class: 'botao principal', type: 'submit', text: 'Salvar' }));
  dl.form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    mandar({ t: 'aparelhoNome', id: a.id, nome: campo.value }, (e) => {
      if (!e) return dl.d.close();
      erro.textContent = e;
      erro.hidden = false;
    });
  });
  dl.d.showModal();
  campo.select();
}
function criarCelulares() {
  const raiz = el('div', { class: 'pagina' });
  let marca = '';
  const situacao = (a) => `${a.ligado ? 'Ligado agora' : a.visto ? `Visto por último ${haQuanto(a.visto)}` : 'Ainda não apareceu'}. Conectado em ${fData.format(a.criado).replace(/\.$/, '')}.`;
  function atualizar() {
    const dk = S.desktop;
    // o texto entra na marca: "ha 5 min" anda sozinho, e "visto" mudar sem mudar o texto nao refaz a lista
    abrirLoginTailscale(dk?.rede);
    const nova = JSON.stringify([dk?.link, dk?.rede, dk?.aparelhos.map((a) => [a.id, a.nome, situacao(a)]), !!dk]);
    if (nova === marca) return;
    marca = nova;
    if (!dk) {
      raiz.replaceChildren(el('div', { class: 'pagina-largura' }, el('h2', { class: 'titulo-pagina', text: 'Celulares' }), el('p', { class: 'sub', text: 'Conectar celulares só pelo app do duckV no computador.' })));
      return;
    }
    const lista = el(
      'ul',
      { class: 'aparelhos' },
      dk.aparelhos.map((a) =>
        el(
          'li',
          null,
          icone('device-mobile', 22),
          el('span', { class: 't' }, el('b', { text: a.nome }), el('span', { text: situacao(a) })),
          el('button', { class: 'so-icone', type: 'button', 'aria-label': `Mudar o nome de ${a.nome}`, title: 'Mudar o nome', onclick: () => renomearAparelho(a) }, icone('pencil-simple', 18)),
          duasVezes(el('button', { class: 'botao perigo pequeno', type: 'button' }, el('span', { text: 'Desconectar' })), 'Desconectar', () => mandar({ t: 'aparelhoTirar', id: a.id }, (e) => avisar(e || `${a.nome} desconectado`))),
        ),
      ),
    );
    // quem ja entrou vem primeiro: cortar um acesso nao pode depender de rolar a pagina
    const n = dk.aparelhos.length;
    const conectados = n
      ? el('section', { class: 'bloco' }, el('h3', { text: 'Aparelhos conectados' }), el('p', { class: 'ajuda', text: 'Desconectar corta o acesso na hora, sem mexer nos outros.' }), lista,
          n > 1 ? el('div', { class: 'chips' }, duasVezes(el('button', { class: 'botao perigo pequeno', type: 'button' }, el('span', { text: 'Desconectar todos' })), 'Desconectar todos', () => mandar({ t: 'aparelhoTirarTodos' }, (e) => avisar(e || 'Todos os aparelhos foram desconectados')))) : null)
      : null;
    raiz.replaceChildren(
      el(
        'div',
        { class: 'pagina-largura' },
        el('div', null, el('h2', { class: 'titulo-pagina', text: 'Celulares' }), el('p', { class: 'sub', text: 'Acompanhe e comande as mesmas conversas pelo app duckV no Android, ou pelo navegador no iPhone, no Mac e em outros computadores.' })),
        conectados,
        el(
          'section',
          { class: 'bloco' },
          el('h3', { text: n ? 'Conectar outro celular' : 'Conectar um celular' }),
          el(
            'div',
            { class: 'par-grade' },
            el('div', { class: 'qr-caixa' }, qrSvg(dk.qr)),
            el(
              'div',
              { class: 'campo' },
              el(
                'ol',
                { class: 'passos' },
                el('li', null, 'Abra o app ', el('b', { text: 'duckV' }), ' no celular e toque em ', el('b', { text: 'Escanear código' }), '. Se ele já usa outro computador, toque antes no nome do computador, no alto, e em ', el('b', { text: 'Conectar outro computador' }), '.'),
                el('li', null, 'Aponte a câmera para o código ao lado.'),
                el('li', null, 'O celular mostra ', el('b', { text: '4 números' }), ': esta janela vai pedir que você os digite.'),
              ),
              dk.tailnet
                ? el('p', { class: 'ajuda', text: `Pelo Tailscale (${dk.tailnet}), o celular conecta de qualquer lugar.` })
                : dk.rede?.existe
                ? blocoRede(dk.rede)
                : el(
                    'div',
                    { class: 'aviso-faixa neutra' },
                    icone('warning-circle', 20),
                    el(
                      'div',
                      null,
                      el('b', { text: 'O Tailscale não está conectado neste computador' }),
                      el('p', { text: 'Sem ele, este código só funciona aqui mesmo. Ligue o Tailscale (no computador e no celular, com a mesma conta): o duckV percebe sozinho em até 20 segundos e troca o código.' }),
                      el('button', { class: 'botao texto pequeno', type: 'button', onclick: (ev) => procurarTailscale(ev.currentTarget) }, icone('arrows-clockwise', 16), 'Procurar o Tailscale agora'),
                    ),
                  ),
              dk.rede?.estado === 'ligada'
                ? el('div', { class: 'chips' }, duasVezes(el('button', { class: 'botao texto pequeno', type: 'button' }, el('span', { text: 'Sair do Tailscale' })), 'Sair do Tailscale', () => mandar({ t: 'redeDesligar', sair: true }, (e) => avisar(e || 'Este computador saiu da sua conta do Tailscale.'))))
                : null,
              el('p', { class: 'ajuda', text: 'O código muda depois de cada celular conectado. Não compartilhe a imagem.' }),
              el('div', { class: 'chips' }, el('button', { class: 'botao quieto pequeno', type: 'button', onclick: () => mandar({ t: 'parearNovoCodigo' }, (e) => avisar(e || 'Código novo gerado')) }, icone('arrows-clockwise', 16), 'Gerar outro código')),
            ),
          ),
        ),
        el(
          'section',
          { class: 'bloco' },
          el('h3', { text: 'No navegador: Mac, iPhone ou outro computador' }),
          el('p', { class: 'ajuda', text: 'O duckV também abre no navegador, sem instalar nada. No Mac e em outros computadores aparece esta mesma tela; no iPhone, a versão para celular.' }),
          el(
            'ol',
            { class: 'passos' },
            el('li', null, el('b', { text: 'iPhone: ' }), 'abra o app Câmera e aponte para o código acima. O link abre no Safari, que mostra 4 números para você digitar aqui. Depois, toque em Compartilhar e em ', el('b', { text: 'Adicionar à Tela de Início' }), ' para ter o ícone do duckV.'),
            el('li', null, el('b', { text: 'Mac ou outro computador: ' }), 'copie o link abaixo e abra no navegador de lá (mande para você mesmo, por exemplo). Ele mostra 4 números para você digitar aqui.'),
          ),
          dk.tailnet ? null : el('p', { class: 'ajuda', text: 'Sem o Tailscale, o link só abre neste computador.' }),
          el(
            'div',
            { class: 'chips' },
            el('button', { class: 'botao quieto pequeno', type: 'button', onclick: () => navigator.clipboard.writeText(dk.link).then(() => avisar('Link copiado. Ele vale para um aparelho e muda depois de usado.'), () => avisar('Não consegui copiar o link.')) }, icone('copy', 16), 'Copiar link para um navegador'),
          ),
          el('p', { class: 'ajuda', text: 'O link sozinho não dá acesso: o aparelho só entra depois que você digita aqui os 4 números que aparecem nele.' }),
        ),
      ),
    );
  }
  return { raiz, atualizar };
}

// ------------------------------------------------------------ opcoes
const CORES = [
  ['#ff7a1a', 'Clássico'], ['#f2a900', 'De borracha'], ['#2b8a6e', 'Marreco'], ['#f26b4e', 'Pêssego'],
  ['#b5651d', 'Chocolate'], ['#3d8bfd', 'Do mar'], ['#7e57c2', 'Noturno'], ['#e0569a', 'Rosa'],
  ['#ffb22e', 'Âmbar'], ['#c4420a', 'Queimado'],
];
function criarOpcoes() {
  const raiz = el('div', { class: 'pagina' });
  let marcaContas = '';
  const caixaContas = el('section', { class: 'bloco', id: 'opcoes-contas' });
  const salvar = (msg, ok = 'Salvo') => mandar({ t: 'prefs', ...msg }, (erro) => avisar(erro || ok));
  const linhaSwitch = (titulo, apoio, marcado, aoMudar) => {
    const c = interruptor(marcado, aoMudar, titulo);
    return el('label', { class: 'linha-opcao' }, el('span', { class: 't' }, el('b', { text: titulo }), apoio ? el('span', { text: apoio }) : null), c);
  };
  const chipsUnicos = (rotulo, opcoes, atual, aoEscolher) => {
    const caixa = el('div', { class: 'chips', role: 'radiogroup', 'aria-label': rotulo });
    const pintarSel = (v) => [...caixa.children].forEach((b) => b.setAttribute('aria-checked', String(b.dataset.v === String(v))));
    for (const [v, t] of opcoes) caixa.append(el('button', { class: 'chip', type: 'button', role: 'radio', 'data-v': String(v), text: t, onclick: () => (pintarSel(v), aoEscolher(v)) }));
    pintarSel(atual);
    return el('div', { class: 'campo' }, el('span', { class: 'rotulo', text: rotulo }), caixa);
  };

  function blocoConta(c) {
    const ag = agenteDaConta(c);
    const p = c.padroes || {};
    const nome = el('input', { type: 'text', value: c.nome, maxLength: 30, 'aria-label': `Nome de ${c.nome}` });
    nome.addEventListener('change', () => salvar({ op: 'conta', id: c.id, nome: nome.value }));
    const cores = el('div', { class: 'amostras', role: 'radiogroup', 'aria-label': 'Cor da conta' });
    for (const [hex, rotulo] of CORES) {
      const b = el('button', { type: 'button', role: 'radio', class: 'amostra', title: rotulo, 'aria-label': rotulo, 'aria-checked': String(hex === c.cor.toLowerCase()), onclick: () => ([...cores.children].forEach((o) => o.setAttribute('aria-checked', String(o === b))), salvar({ op: 'conta', id: c.id, cor: hex })) });
      b.style.setProperty('--cor', hex);
      cores.append(b);
    }
    const sel = (rotulo, opcoes, atual, chave) => {
      const s = seletor({ rotulo, opcoes, valor: atual ?? '', aoMudar: (v) => salvar({ op: 'conta', id: c.id, padroes: { [chave]: v || null } }) });
      return el('div', { class: 'campo' }, el('span', { class: 'rotulo', text: rotulo }), s);
    };
    const pastaPadrao = el('input', { type: 'text', value: p.cwd || '', spellcheck: false, placeholder: S.host.home || '', 'aria-label': 'Pasta padrão' });
    pastaPadrao.addEventListener('change', () => salvar({ op: 'conta', id: c.id, padroes: { cwd: pastaPadrao.value } }));
    const entrar = el('button', { class: 'botao quieto pequeno', type: 'button', onclick: () => entrarNaConta(c) }, icone('sign-in', 16), c.email ? 'Entrar de novo' : 'Entrar nesta conta');
    const remover = el('button', {
      class: 'botao perigo pequeno',
      type: 'button',
      onclick: async () =>
        (await confirmar({ titulo: `Remover ${c.nome} do duckV?`, texto: 'A conta sai da lista e o atalho dela é apagado. O login e as conversas continuam na pasta da conta, no computador.', sim: 'Remover', perigo: true })) &&
        mandar({ t: 'conta', op: 'remover', id: c.id }, (e) => avisar(e || 'Conta removida')),
    }, icone('trash', 16), 'Remover conta');
    const podeSair = c.email && !c.padrao && ag.podeSair;
    const sair = podeSair ? el('button', { class: 'botao quieto pequeno', type: 'button', onclick: () => sairDaConta(c) }, icone('sign-out', 16), 'Sair desta conta') : null;
    const pato = miniPato('parado', c.cor, c.pato);
    // o patinho da conta: escolher um troca a cara do pato e a cor da conta de uma vez, como no celular
    const patinhos = el('div', { class: 'patinhos', role: 'radiogroup', 'aria-label': 'Patinho da conta' });
    for (const t of TIPOS_PATO) {
      const b = el('button', { type: 'button', role: 'radio', class: 'patinho', title: `${t.nome}: ${t.sobre}`, 'aria-label': t.nome, 'aria-checked': String(tipoPato(c.pato).id === t.id), onclick: () => ([...patinhos.children].forEach((o) => o.setAttribute('aria-checked', String(o === b))), salvar({ op: 'conta', id: c.id, pato: t.id, cor: t.cor }, `Patinho: ${t.nome}`)) }, miniPato('parado', t.cor, t.id), el('span', { text: t.nome }));
      patinhos.append(b);
    }
    return el(
      'div',
      { class: 'conta-edicao' },
      el('div', { class: 'cab' }, pato, el('span', { class: 't' }, el('b', null, c.nome, chipAgente(c)), el('span', { text: [c.email || 'Sem login', c.plano].filter(Boolean).join(' · ') })), entrar),
      el('div', { class: 'lado-a-lado' }, el('div', { class: 'campo' }, el('span', { class: 'rotulo', text: 'Nome' }), nome), el('div', { class: 'campo', style: 'grid-column: span 2' }, el('span', { class: 'rotulo', text: 'Cor' }), cores)),
      el('div', { class: 'campo' }, el('span', { class: 'rotulo', text: 'Patinho' }), patinhos),
      el('div', { class: 'lado-a-lado' }, sel('Modelo ao abrir', ag.modelos.map((m) => [m.id, m.rotulo]), p.model || 'default', 'model'), sel('Esforço', [['', 'Padrão'], ...ag.esforcos.map((e) => [e.id, e.rotulo])], p.effort || '', 'effort'), sel('Permissões', ag.modos.map((m) => [m.id, m.rotulo]), p.mode || ag.modos[0]?.id, 'mode')),
      el('div', { class: 'campo' }, el('span', { class: 'rotulo', text: 'Pasta padrão' }), pastaPadrao),
      el('div', { class: 'chips' }, sair, remover),
      c.padrao && c.email ? el('p', { class: 'ajuda', text: 'Esta conta usa o login de sempre deste computador. Para sair dela, use /logout no próprio agente.' }) : null,
    );
  }
  function desenharContas() {
    const nova = JSON.stringify(S.contas.map((c) => [c.id, c.nome, c.cor, c.pato, c.email, c.padroes, c.agente, c.instalado]));
    if (nova === marcaContas) return;
    if (caixaContas.contains(document.activeElement) && marcaContas) return;
    marcaContas = nova;
    const nomeNova = el('input', { type: 'text', maxLength: 30, placeholder: 'Nome da conta nova', 'aria-label': 'Nome da conta nova' });
    const agNova = seletor({ rotulo: 'Agente da conta nova', opcoes: (S.host.agentes || []).map((a) => ({ v: a.id, t: a.nome, apoio: a.empresa })) });
    const add = el('form', { class: 'form-linha', noValidate: true }, nomeNova, agNova, el('button', { class: 'botao', type: 'submit' }, icone('user-plus', 18), 'Adicionar'));
    add.addEventListener('submit', (ev) => {
      ev.preventDefault();
      mandar({ t: 'conta', op: 'nova', nome: nomeNova.value.trim(), agente: agNova.value }, (e) => {
        if (e) return avisar(e);
        avisar('Conta criada. Agora entre nela.');
        nomeNova.value = '';
      });
    });
    caixaContas.replaceChildren(el('h3', { text: 'Contas' }), el('p', { class: 'ajuda', text: 'Nome, cor e como cada conta começa uma conversa aberta pelo duckV.' }), ...S.contas.map(blocoConta), el('div', { class: 'conta-edicao' }, el('span', { class: 'rotulo', text: 'Adicionar conta' }), add));
  }
  let montado = false;
  function montar() {
    montado = true;
    const a = S.prefs.avisos || {};
    let rapidas = [...(S.prefs.rapidas || [])];
    const caixaRapidas = el('ul', { class: 'lista-rapidas' });
    const desenharRapidas = () => {
      caixaRapidas.replaceChildren(
        ...rapidas.map((t, i) => el('li', null, el('span', { text: t }), el('button', { class: 'so-icone', type: 'button', 'aria-label': `Remover: ${t}`, onclick: () => ((rapidas = rapidas.filter((_, n) => n !== i)), desenharRapidas(), salvar({ op: 'rapidas', lista: rapidas })) }, icone('trash', 18)))),
      );
      if (!rapidas.length) caixaRapidas.append(el('li', { class: 'p-nota', text: 'Nenhuma mensagem rápida.' }));
    };
    desenharRapidas();
    const nova = el('input', { type: 'text', maxLength: 200, placeholder: 'Rode o lint e corrija o que aparecer.', 'aria-label': 'Nova mensagem rápida' });
    const formR = el('form', { class: 'form-linha', noValidate: true }, nova, el('button', { class: 'botao', type: 'submit' }, icone('plus', 18), 'Adicionar'));
    formR.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const t = nova.value.trim();
      if (!t) return nova.focus();
      if (rapidas.length >= 12) return avisar('O limite é de 12 mensagens rápidas.');
      rapidas = [...rapidas, t];
      nova.value = '';
      desenharRapidas();
      salvar({ op: 'rapidas', lista: rapidas });
    });
    const permissaoAvisos = 'Notification' in window ? Notification.permission : 'denied';
    raiz.replaceChildren(
      el(
        'div',
        { class: 'pagina-largura' },
        el('div', null, el('h2', { class: 'titulo-pagina', text: 'Opções' }), el('p', { class: 'sub', text: 'Aparência desta janela, contas, avisos e mensagens rápidas.' })),
        el(
          'section',
          { class: 'bloco' },
          el('h3', { text: 'Aparência' }),
          chipsUnicos('Tema', [['sistema', 'Igual ao sistema'], ['claro', 'Claro'], ['escuro', 'Escuro']], LOCAL.tema, (v) => guardarLocal('tema', v)),
          chipsUnicos('Pato', [['animado', 'Animado, com gracinhas'], ['calmo', 'Sem gracinhas'], ['parado', 'Parado'], ['escondido', 'Sem pato']], LOCAL.pato, (v) => guardarLocal('pato', v)),
          linhaSwitch('Mostrar as ferramentas na conversa', 'As linhas com cada ferramenta que o agente usa.', LOCAL.ferramentas, (v) => (guardarLocal('ferramentas', v), area.paineis().forEach((p) => p.iniciar()))),
        ),
        caixaContas,
        el(
          'section',
          { class: 'bloco' },
          el('h3', { text: 'Avisos' }),
          linhaSwitch('Avisos nesta janela', permissaoAvisos === 'denied' ? 'O sistema bloqueou os avisos desta janela.' : 'Quando a janela não está em foco: pedidos, perguntas e fim de tarefa.', LOCAL.avisos && permissaoAvisos !== 'denied', async (v) => {
            if (v && 'Notification' in window && Notification.permission === 'default') await Notification.requestPermission();
            if (v && 'Notification' in window && Notification.permission === 'denied') {
              avisar('O sistema bloqueou os avisos desta janela. Libere nas configurações do navegador.');
              return false;
            }
            guardarLocal('avisos', v);
          }),
          linhaSwitch('Avisar só no celular', 'Este computador não mostra o cartão no canto da tela nem notificações. Só um celular novo querendo se conectar ainda aparece.', a.soCelular, (v) => salvar({ op: 'avisos', soCelular: v })),
          el('p', { class: 'ajuda', text: 'Nos celulares conectados:' }),
          linhaSwitch('Quando uma conta pedir permissão', null, a.perm, (v) => salvar({ op: 'avisos', perm: v })),
          linhaSwitch('Quando uma conversa terminar a vez', null, a.fim, (v) => salvar({ op: 'avisos', fim: v })),
          linhaSwitch('Quando um limite reiniciar', null, a.reset, (v) => salvar({ op: 'avisos', reset: v })),
        ),
        el('section', { class: 'bloco' }, el('h3', { text: 'GitHub' }), el('p', { class: 'ajuda', text: 'Para criar conversas na nuvem a partir dos seus repositórios.' }), cartaoGithub()),
        el('section', { class: 'bloco' }, el('h3', { text: 'Mensagens rápidas' }), el('p', { class: 'ajuda', text: 'Botões acima da caixa de mensagem de cada conversa, aqui e no celular.' }), caixaRapidas, formR),
        !JANELA_APP && window.duckvTrocarTela
          ? el(
              'section',
              { class: 'bloco' },
              el('h3', { text: 'Versão da tela' }),
              el('p', { class: 'ajuda', text: 'Este navegador abre a versão para computador. Num celular ou numa janela estreita, a versão para celular fica mais confortável.' }),
              el('div', { class: 'chips' }, el('button', { class: 'botao quieto pequeno', type: 'button', onclick: () => window.duckvTrocarTela('celular') }, icone('device-mobile', 16), 'Usar a versão para celular')),
            )
          : null,
        el(
          'section',
          { class: 'bloco' },
          el('h3', { text: 'Pelo terminal' }),
          el('p', { class: 'ajuda', text: 'Prefere o terminal? Tudo continua funcionando por ele: o atalho de cada conta (conta1, conta2...) abre o agente numa janela de terminal ligada ao duckV, e o “iniciar-duckv” liga o duckV sem esta janela. Em Nova conversa, escolha “Terminal do sistema”.' }),
        ),
      ),
    );
    desenharContas();
  }
  function atualizar() {
    if (!S.pronto) return;
    if (!montado) montar();
    else desenharContas();
  }
  return { raiz, atualizar, irPara: (secao) => secao === 'contas' && setTimeout(() => caixaContas.scrollIntoView({ behavior: 'smooth', block: 'start' }), 60) };
}

// Entrar numa conta: no Claude Code, a pagina da Anthropic e o codigo que ela mostra; nos outros agentes,
// o proprio login do agente no terminal de verdade.
function entrarNaConta(c) {
  mandar({ t: 'login', account: c.id, cols: 100, rows: 30 }, (erro, r) => {
    if (erro) return avisar(erro);
    if (r.instance) return area.abrir(r.instance, { modo: S.desktop ? 'terminal' : 'conversa' });
    // aberta neste computador, a pagina volta sozinha para o Claude Code; de outro lugar, sobra o codigo para colar
    const direto = /^(localhost|127\.0\.0\.1)$/.test(location.hostname) && r.direto;
    const pagina = direto ? direto.url : r.url;
    const pronto = (rr) => (avisar(`Pronto: ${rr.email || c.nome}`), d.close());
    const { d, corpo, pe, form } = dialogo(`Entrar em ${c.nome}`, direto ? 'Autorize na página do Claude. O duckV percebe sozinho e termina aqui.' : 'A página de entrada abriu no navegador. Entre na conta e copie o código que ela mostra no fim.');
    const codigo = el('input', { type: 'text', autocomplete: 'off', spellcheck: false, placeholder: 'Cole o código aqui', 'aria-label': 'Código da página de entrada' });
    const erroC = el('p', { class: 'erro', role: 'alert', hidden: true });
    const deNovo = el('p', null, el('a', { href: pagina, target: '_blank', rel: 'noopener noreferrer', text: 'Abrir a página de entrada de novo' }));
    const ok = el('button', { class: 'botao principal', type: 'submit', text: 'Entrar' });
    if (direto) {
      corpo.append(el('div', { class: 'entrar-espera', role: 'status' }, miniPato('trabalha'), el('span', { text: 'Esperando você autorizar…' })), deNovo, erroC);
      ok.hidden = true;
      mandar({ t: 'loginEsperar', account: c.id }, (e, rr) => {
        if (!d.open) return;
        if (e) return Object.assign(erroC, { hidden: false, textContent: e });
        pronto(rr);
      });
    } else corpo.append(deNovo, codigo, erroC);
    pe.append(el('button', { class: 'botao texto', type: 'button', text: 'Cancelar', onclick: () => d.close() }), ok);
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      ok.disabled = true;
      mandar({ t: 'loginCodigo', account: c.id, codigo: codigo.value.trim() }, (e, rr) => {
        ok.disabled = false;
        if (e) return Object.assign(erroC, { hidden: false, textContent: e });
        pronto(rr);
      });
    });
    window.open(pagina, '_blank', 'noopener');
    d.showModal();
    if (!direto) codigo.focus();
  });
}

// ------------------------------------------------------------ vistas da area principal
const vista = (() => {
  const titulo = el('span');
  const apoio = el('span', { class: 'apoio' });
  const abrirLateral = el('button', { class: 'so-icone so-estreita', type: 'button', 'aria-label': 'Mostrar a barra lateral', title: `Mostrar a barra lateral (${CTRL}+B)`, onclick: alternarLateral }, icone('sidebar-simple', 20));
  const layouts = el(
    'div',
    { class: 'layouts', role: 'group', 'aria-label': 'Layout dos painéis' },
    LAYOUTS.map(([l, t, ic], i) => el('button', { class: 'so-icone', type: 'button', 'aria-label': t, title: `${t} (${CTRL}+${i + 1})`, 'data-l': l, onclick: () => area.layout(l) }, icone(ic, 18))),
  );
  const fila = el('button', { class: 'botao quieto pequeno', type: 'button', onclick: () => window.fila.alternar() }, icone('bell', 16), el('span'));
  const topo = el('header', { class: 'area-topo' }, abrirLateral, el('h1', null, titulo, apoio), layouts, fila);
  const corpo = el('div', { class: 'area-corpo' });
  const retomar = faixaRetomar();
  const faixa = criarFaixaTela(() => obj.mostrar('computador'));
  const raiz = el('main', { class: 'area' }, topo, faixa.raiz, retomar.raiz, corpo);
  const vazio = el(
    'div',
    { class: 'visao' },
    el(
      'div',
      { class: 'inteira', style: 'position:absolute' },
      el('div', null, miniPato('parado'), el('h1', { text: 'Nenhum painel aberto' }), el('p', { text: 'Clique numa conversa na barra lateral para abrir aqui. Com Ctrl, ela abre ao lado; também dá para arrastar uma conversa até um painel.' }), el('button', { class: 'botao principal', type: 'button', onclick: () => abrirNova() }, icone('plus', 18), 'Nova conversa')),
    ),
  );
  const telas = { visao: criarVisao(), opcoes: criarOpcoes(), celulares: criarCelulares(), automacoes: criarAutomacoesTela(), computador: criarComputador() };
  const obj = {
    atual: LOCAL.paineis?.length ? 'paineis' : 'visao',
    raiz,
    mostrar(nome, secao) {
      fecharMenu();
      const trocou = obj.atual !== nome || !corpo.firstChild;
      if (obj.atual !== nome) telas[obj.atual]?.sair?.();
      obj.atual = nome;
      if (nome === 'paineis') corpo.replaceChildren(area.paineis().length ? area.grade : vazio);
      else corpo.replaceChildren(telas[nome].raiz);
      if (trocou) animarEntrada(corpo.firstChild, 'entra-tela');
      telas[nome]?.irPara?.(secao);
      if (matchMedia('(max-width: 860px)').matches) document.getElementById('app').dataset.lateral = 'fechada';
      desenhar();
    },
    atualizar() {
      if (obj.atual === 'paineis' && corpo.firstChild !== (area.paineis().length ? area.grade : vazio)) corpo.replaceChildren(area.paineis().length ? area.grade : vazio);
      const nomes = { paineis: 'Painéis', visao: 'Visão geral', opcoes: 'Opções', celulares: 'Celulares', automacoes: 'Automações', computador: 'Computador' };
      faixa.atualizar();
      titulo.textContent = nomes[obj.atual];
      apoio.textContent = obj.atual === 'paineis' ? plural(area.paineis().length, 'conversa', 'conversas') : '';
      layouts.hidden = obj.atual !== 'paineis';
      for (const b of layouts.children) b.setAttribute('aria-pressed', String(b.dataset.l === LOCAL.layout));
      const n = todosOsPedidos().length;
      fila.hidden = !n;
      fila.lastChild.textContent = `${plural(n, 'pedido', 'pedidos')} esperando`;
      retomar.atualizar();
      telas[obj.atual]?.atualizar();
    },
  };
  return obj;
})();
window.fila = fila;

// ------------------------------------------------------------ retomar depois de desligar
// As sessoes abertas pelo duckV que estavam vivas quando ele desligou: uma faixa no topo da area
// principal oferece retomar todas (na mesma conversa, com --resume) ou descartar. Nada abre sozinho.
function faixaRetomar() {
  const titulo = el('b');
  const quais = el('span');
  const retomarTodas = el('button', { class: 'botao principal pequeno', type: 'button' }, icone('arrows-clockwise', 16), 'Retomar');
  const descartar = el('button', { class: 'botao texto pequeno', type: 'button', text: 'Descartar' });
  const raiz = el('section', { class: 'aviso-faixa neutra retomar-faixa', 'aria-live': 'polite', hidden: true }, icone('clock-counter-clockwise', 20), el('div', { class: 't' }, titulo, quais), el('div', { class: 'acoes' }, descartar, retomarTodas));
  let marca = '';
  const ocupado = (sim) => (retomarTodas.disabled = descartar.disabled = sim);
  retomarTodas.addEventListener('click', () => {
    ocupado(true);
    retomarTodas.lastChild.textContent = 'Retomando…';
    mandar({ t: 'retomar' }, (erro, r) => {
      ocupado(false);
      retomarTodas.lastChild.textContent = 'Retomar';
      if (erro) return avisar(erro);
      const falhas = r.falhas || [];
      avisar(falhas.length ? `${plural(r.instances.length, 'conversa retomada', 'conversas retomadas')}. ${falhas.map((f) => `${f.nome || 'Uma conversa'}: ${f.erro}`).join(' ')}` : plural(r.instances.length, 'conversa retomada', 'conversas retomadas'));
      (r.instances || []).slice(0, 4).forEach((id, i) => area.abrir(id, { aoLado: i > 0 }));
    });
  });
  descartar.addEventListener('click', () => {
    ocupado(true);
    mandar({ t: 'retomarDescartar' }, (erro) => (ocupado(false), erro && avisar(erro)));
  });
  return {
    raiz,
    atualizar() {
      const lista = S.retomaveis || [];
      const nova = JSON.stringify(lista);
      if (nova === marca) return;
      const apareceu = !marca || marca === '[]';
      marca = nova;
      raiz.hidden = !lista.length;
      if (!lista.length) return;
      titulo.textContent = `${lista.length === 1 ? 'Uma conversa estava aberta' : `${lista.length} conversas estavam abertas`} quando o duckV desligou`;
      const nomes = lista.slice(0, 3).map((r) => `${r.name || pasta(r.cwd) || 'Conversa'} (${contaDe({ account: r.account }).nome})`);
      quais.textContent = `${nomes.join(', ')}${lista.length > 3 ? ` e mais ${lista.length - 3}` : ''}. Retomar continua cada conversa de onde parou.`;
      if (apareceu) animarEntrada(raiz);
    },
  };
}

// ------------------------------------------------------------ teclado
document.addEventListener('keydown', (ev) => {
  const mod = ev.ctrlKey || ev.metaKey;
  if (!mod || ev.altKey) return;
  // No terminal, os atalhos do duckV pedem Shift (Ctrl+Shift+K); sem ele, a tecla e do agente.
  if (ev.target.closest?.('.xterm') && !ev.shiftKey) return;
  const k = ev.key.toLowerCase();
  if (document.querySelector('dialog[open]') && k !== 'k') return;
  if (k === 'k') abrirBusca();
  else if (k === 'n') abrirNova();
  else if (k === 'j') fila.alternar();
  else if (k === 'b') alternarLateral();
  else if (k === 'w' && vista.atual === 'paineis' && area.focado()) area.fechar(area.focado().raiz);
  else if (k === 'f' && !ev.shiftKey && vista.atual === 'paineis' && area.focado()) area.focado().buscar();
  else if (k === 'tab') area.proximo(ev.shiftKey ? -1 : 1);
  else if (/^[1-5]$/.test(k)) {
    area.layout(LAYOUTS[Number(k) - 1][0]);
    vista.mostrar('paineis');
  } else if (k === ',') vista.mostrar('opcoes');
  else return;
  ev.preventDefault();
});

// ------------------------------------------------------------ desenho geral
const app = document.getElementById('app');
let telaInteira = null;
function mostrarInteira(titulo, texto, extra) {
  if (!telaInteira) {
    telaInteira = el('div', { class: 'inteira' });
    document.body.append(telaInteira);
  }
  const nova = telaInteira.dataset.titulo !== titulo;
  telaInteira.dataset.titulo = titulo;
  telaInteira.replaceChildren(el('div', null, miniPato('dorme'), el('h1', { text: titulo }), el('p', { text: texto }), extra));
  if (nova) animarEntrada(telaInteira.firstChild, 'entra-tela');
}
let montado = false;
function desenhar() {
  if (!S.pareado) {
    if (JANELA_APP) mostrarInteira('Esta janela não está conectada', 'Abra o duckV pelo app do computador. Se ele já está aberto num terminal, feche aquela janela e abra o app, ou continue pelo terminal.');
    else
      mostrarInteira(
        'Este navegador ainda não foi conectado',
        'Para usar o duckV aqui, ele precisa ser liberado no computador onde o duckV está ligado:',
        el(
          'ol',
          { class: 'passos-inteira' },
          el('li', null, 'No computador do duckV, abra a tela ', el('b', { text: 'Celulares' }), ' e clique em ', el('b', { text: 'Copiar link para um navegador' }), '. Pelo terminal, use o link que ele mostra ao ligar.'),
          el('li', null, 'Abra esse link aqui. No iPhone, basta apontar a Câmera para o código da tela Celulares.'),
          el('li', null, 'Este navegador mostra ', el('b', { text: '4 números' }), ': digite-os no computador para liberar.'),
        ),
      );
    return;
  }
  if (telaInteira && S.pronto) {
    telaInteira.remove();
    telaInteira = null;
  }
  if (!S.pronto) {
    mostrarInteira(S.ligado === false ? 'Sem conexão com o duckV' : 'Conectando', S.ligado === false ? 'Esperando o servidor do duckV responder neste computador. A janela continua tentando.' : 'Buscando as contas e as conversas.');
    return;
  }
  if (!montado) {
    montado = true;
    app.dataset.lateral = matchMedia('(max-width: 860px)').matches ? 'fechada' : LOCAL.lateral;
    app.replaceChildren(lateral.raiz, vista.raiz, status.raiz);
    document.body.append(fila.raiz);
    area.restaurar();
    vista.mostrar(area.paineis().length ? 'paineis' : 'visao');
    if (LOCAL.avisos && 'Notification' in window && Notification.permission === 'default') Notification.requestPermission().catch(() => {});
    return;
  }
  lateral.atualizar();
  vista.atualizar();
  area.atualizar();
  fila.atualizar();
  status.atualizar();
  verificarPareamento();
  contarParaOApp();
  document.title = todosOsPedidos().length ? `(${todosOsPedidos().length}) duckV` : 'duckV';
}
setInterval(() => S.pronto && desenhar(), 20000); // contagens regressivas em dia
window.addEventListener('focus', () => S.pronto && desenhar());

desenhar();
ligar();
