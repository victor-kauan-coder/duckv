'use strict';
// duckV: app do celular. Mostra as contas, o uso, as sessoes e os pedidos de
// permissao, e comanda as sessoes abertas por aqui.
/* global icone, markdown, fimDaConversa, escritorDaConversa, esqueletoDaConversa, modoDoEnviar, acoesDaMensagem, copiarTexto, atividadeDe, turnoDe, haQuanto, criarFaixaTela, criarTelaViva, registroDaTela, podeVerTela, podeMexerNaTela, pegarFotoDaTela, telaNaConversa */

// ------------------------------------------------------------ utilidades

function el(tag, props, ...kids) {
  const node = document.createElement(tag);
  if (props) {
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else if (k.startsWith('data-') || k.startsWith('aria-') || k === 'role' || k === 'for') node.setAttribute(k, v);
      else node[k] = v;
    }
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    node.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return node;
}

// ------------------------------------------------------------ controles proprios
// Nada de controle do navegador: no iPhone e no Android, o menu suspenso abre como uma folha que sobe
// do pe da tela (com alvos grandes para o dedo), e a caixa de marcar e desenhada no estilo do app.
let seqControle = 0;
// Uso: const s = folhaSeletor({ id, rotulo, opcoes: [{ v, t, apoio }] | [[v, t]], valor, aoMudar });
//      s.value, s.disabled e s.definirOpcoes(lista) funcionam como num <select>; s dispara 'change'.
function folhaSeletor({ id, rotulo, opcoes = [], valor, aoMudar } = {}) {
  let lista = [];
  let atual = valor == null ? '' : String(valor);
  let desligado = false;
  const texto = el('span', { class: 'seletor-texto' });
  const campo = el('button', { class: 'seletor-campo', type: 'button', id, 'aria-haspopup': 'dialog', 'aria-expanded': 'false', 'aria-label': rotulo || null }, texto, icone('caret-down', 20));
  const raiz = el('div', { class: 'seletor' }, campo);
  const indice = (v) => lista.findIndex((o) => o.v === v);
  const pintar = () => (texto.textContent = lista[indice(atual)]?.t || '');
  function abrir() {
    if (desligado || !lista.length) return;
    const titulo = rotulo || document.querySelector(`label[for='${id}']`)?.textContent || 'Escolha';
    const opcoesEl = lista.map((o) =>
      el(
        'button',
        { class: 'folha-opcao', type: 'button', role: 'radio', 'aria-checked': String(o.v === atual), onclick: () => escolher(o.v) },
        el('span', { class: 'folha-marca', 'aria-hidden': 'true' }, o.v === atual ? icone('check', 20) : null),
        el('span', { class: 't' }, el('b', { text: o.t }), o.apoio ? el('span', { text: o.apoio }) : null),
      ),
    );
    const d = el('dialog', { class: 'folha', 'aria-label': titulo }, el('div', { class: 'folha-alca', 'aria-hidden': 'true' }), el('h2', { text: titulo }), el('div', { class: 'folha-lista', role: 'radiogroup', 'aria-label': titulo }, opcoesEl));
    d.addEventListener('click', (ev) => ev.target === d && d.close());
    d.addEventListener('close', () => {
      campo.setAttribute('aria-expanded', 'false');
      campo.focus({ preventScroll: true });
      setTimeout(() => d.remove(), 260);
    });
    d.addEventListener('keydown', (ev) => {
      if (ev.key !== 'ArrowDown' && ev.key !== 'ArrowUp') return;
      const i = opcoesEl.indexOf(document.activeElement);
      opcoesEl[(i + (ev.key === 'ArrowDown' ? 1 : -1) + opcoesEl.length) % opcoesEl.length]?.focus();
      ev.preventDefault();
    });
    function escolher(v) {
      d.close();
      if (v === atual) return;
      atual = v;
      pintar();
      aoMudar?.(v);
      raiz.dispatchEvent(new Event('change'));
    }
    document.body.append(d);
    campo.setAttribute('aria-expanded', 'true');
    d.showModal();
    (opcoesEl[indice(atual)] || opcoesEl[0]).focus();
  }
  campo.addEventListener('click', abrir);
  raiz.definirOpcoes = (novas) => {
    lista = novas.map((o) => (Array.isArray(o) ? { v: String(o[0]), t: o[1] } : { ...o, v: String(o.v) }));
    if (indice(atual) < 0) atual = lista[0]?.v ?? '';
    pintar();
  };
  Object.defineProperties(raiz, {
    value: { get: () => atual, set: (v) => ((atual = indice(String(v ?? '')) >= 0 ? String(v ?? '') : atual), pintar()) },
    disabled: { get: () => desligado, set: (v) => ((desligado = !!v), (campo.disabled = desligado)) },
  });
  raiz.definirOpcoes(opcoes);
  return raiz;
}
// Caixa de marcar desenhada (quadrada, borda grossa, como os botoes do app).
function caixaMarcar(marcado, aoMudar, rotulo) {
  const b = el('button', { class: 'caixa-marcar', type: 'button', role: 'checkbox', 'aria-checked': String(!!marcado), 'aria-label': rotulo || null }, icone('check', 18));
  b.addEventListener('click', () => {
    const v = b.getAttribute('aria-checked') !== 'true';
    b.setAttribute('aria-checked', String(v));
    aoMudar(v);
  });
  return b;
}
// Confirmacao propria, no lugar do confirm() do navegador.
function confirmarNoCelular({ titulo, texto, sim = 'Confirmar', perigo = false }) {
  return new Promise((resolver) => {
    let r = false;
    const ok = el('button', { class: `botao ${perigo ? 'perigo' : 'principal'}`, type: 'button', text: sim, onclick: () => ((r = true), d.close()) });
    const d = el('dialog', { class: 'folha', 'aria-label': titulo }, el('div', { class: 'folha-alca', 'aria-hidden': 'true' }), el('h2', { text: titulo }), texto ? el('p', { class: 'folha-texto', text: texto }) : null, el('div', { class: 'acoes' }, el('button', { class: 'botao', type: 'button', text: 'Cancelar', onclick: () => d.close() }), ok));
    d.addEventListener('click', (ev) => ev.target === d && d.close());
    d.addEventListener('close', () => (resolver(r), setTimeout(() => d.remove(), 260)));
    document.body.append(d);
    d.showModal();
    ok.focus();
  });
}

let avisoTimer = null;
function avisar(texto) {
  const a = document.getElementById('aviso');
  a.textContent = texto;
  a.classList.add('mostra');
  clearTimeout(avisoTimer);
  avisoTimer = setTimeout(() => a.classList.remove('mostra'), 2800);
}

// Cor do texto que fica legivel em cima da cor de uma conta.
function luminancia(hex) {
  const n = hex.replace('#', '');
  const [r, g, b] = [0, 2, 4].map((i) => {
    const c = parseInt(n.slice(i, i + 2), 16) / 255;
    return c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
const contraste = (a, b) => {
  const [x, y] = [luminancia(a), luminancia(b)].sort((p, q) => q - p);
  return (x + 0.05) / (y + 0.05);
};
function pintar(no, cor) {
  no.style.setProperty('--cor', cor);
  no.style.setProperty('--sobre', contraste('#1d1410', cor) >= contraste('#fff6ee', cor) ? '#1d1410' : '#fff6ee');
}

// ------------------------------------------------------------ opcoes deste celular
const LOCAL = { tema: 'sistema', cores: 'claude', texto: 'normal', pato: 'animado', ferramentas: true };
try {
  Object.assign(LOCAL, JSON.parse(localStorage.getItem('claudev-opcoes') || '{}'));
} catch {
  /* sem armazenamento: fica com o padrao */
}
function aplicarLocal() {
  const raiz = document.documentElement;
  raiz.dataset.tema = LOCAL.tema;
  raiz.dataset.cores = LOCAL.cores;
  raiz.dataset.texto = LOCAL.texto;
  raiz.dataset.pato = LOCAL.pato;
}
function guardarLocal(chave, valor) {
  LOCAL[chave] = valor;
  try {
    localStorage.setItem('claudev-opcoes', JSON.stringify(LOCAL));
  } catch {
    /* modo privado: vale so nesta visita */
  }
  aplicarLocal();
}
aplicarLocal();

// ------------------------------------------------------------ o bichinho
const EXTRAS = {
  'olho-fechado': [[10, 2.6, 2, 0.45]],
  som: [[17, 1], [18, 0], [17, 3.6]],
  'sinal exclama': [[11, -5], [11, -4], [11, -3], [11, -1]],
  'sinal sono': [[14, -4], [15, -4], [16, -4], [15, -3], [14, -2], [15, -2], [16, -2]],
};

// `truques` desligado: o pato fica parado no estado que receber, para os patinhos pequenos dos chips.
function bicho(truques = true) {
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '-1 -5.5 20 19');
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
  const partes = {};
  for (const nome of ['pes', 'rabo', 'tronco', 'cabeca']) partes[nome] = { g: no('g', nome, svg), cores: {} };
  const camada = (parte, classe) => (partes[parte].cores[classe] ||= no('g', classe, partes[parte].g));
  SPRITE.forEach((linha, y) =>
    [...linha].forEach((c, x) => {
      if (PARTES[c]) ponto(camada(...PARTES[c]), x, y);
    }),
  );
  for (const [classe, pontos] of Object.entries(EXTRAS)) {
    const g = no('g', classe, classe.startsWith('sinal') ? svg : partes.cabeca.g);
    for (const [x, y, w, h] of pontos) ponto(g, x, y, w, h);
  }

  const pista = el('div', { class: 'pista', 'data-estado': 'dorme' }, el('div', { class: 'trilho' }, el('div', { class: 'vira' }, el('div', { class: 'bicho' }, svg))));

  let sumiu = 0;
  function gracinha() {
    if (!pista.isConnected && ++sumiu > 3) return; // a tela foi trocada: para de agendar
    const opcoes = TRUQUES[pista.dataset.estado] || [];
    if (pista.isConnected && opcoes.length && !document.hidden && !semMovimento.matches && LOCAL.pato === 'animado') {
      sumiu = 0;
      const truque = opcoes[Math.floor(Math.random() * opcoes.length)];
      pista.dataset.truque = truque;
      setTimeout(() => {
        if (pista.dataset.truque === truque) delete pista.dataset.truque;
      }, DURACAO[truque]);
    }
    setTimeout(gracinha, 3500 + Math.random() * 6000);
  }
  if (truques) setTimeout(gracinha, 1500 + Math.random() * 4000);

  pista.definir = (estado) => {
    if (pista.dataset.estado === estado) return;
    pista.dataset.estado = estado;
    delete pista.dataset.truque;
  };
  return pista;
}

// Patinho pequeno e parado, com a cor da conta: serve de icone, como no chip "Todas as contas".
function miniPato(estado, cor) {
  const p = bicho(false);
  p.definir(estado);
  const caixa = el('span', { class: 'mini-pato' }, p);
  if (cor) caixa.style.setProperty('--cor', cor);
  return caixa;
}

// ------------------------------------------------------------ estado e ligacao
const S = {
  pronto: false,
  contas: [],
  sessoes: [],
  automacoes: [], // as automacoes agendadas, como o computador as conta
  host: { available: false, models: [], efforts: [], modes: [], folders: [], home: '', sep: '/' },
  prefs: { avisos: { perm: true, fim: true, reset: true, limiar: 80 }, rapidas: [] },
  desvio: 0, // diferenca entre o relogio do celular e o do computador
  ligado: null,
  pareado: true,
  aberta: null,
  conversa: null, // null enquanto o computador ainda nao mandou
  arquivos: [],
  tela: null, // ultima tela do terminal recebida
  computador: null, // a tela do computador: quem pode ver, quem esta usando e o que ja fez
};
const agora = () => Date.now() - S.desvio;

let ws = null;
let espera = 800;
let ref = 0;
const pendentes = new Map();

// Ao trocar de rede ou acordar, o celular pode achar que segue ligado sem estar: o pedido ficaria sem resposta e
// o botao, desligado. Um "ping" sem volta derruba a ligacao, e a pagina reconecta.
let ouviu = 0; // quando chegou a ultima mensagem do computador
function conferirLigacao() {
  const w = ws;
  if (w?.readyState !== 1) return;
  const t = Date.now();
  w.send('{"t":"ping"}');
  setTimeout(() => {
    if (ws !== w || ouviu >= t) return;
    const caiu = w.onclose;
    w.onclose = w.onmessage = null;
    w.close();
    caiu();
  }, 5000);
}

// Envia ao computador. Com `aoResponder`, chama de volta com (erro, resposta).
function mandar(obj, aoResponder) {
  if (!ws || ws.readyState !== 1) {
    if (aoResponder) aoResponder('Sem conexão com o computador.');
    return;
  }
  if (aoResponder) {
    obj.ref = ++ref;
    pendentes.set(obj.ref, aoResponder);
    setTimeout(() => pendentes.has(obj.ref) && conferirLigacao(), 8000);
  }
  ws.send(JSON.stringify(obj));
}

function ligar() {
  if (ws) return; // voltar para a pagina ja religou
  const proto = location.protocol === 'https:' ? 'wss://' : 'ws://';
  ws = new WebSocket(`${proto}${location.host}/ws`);
  ws.onopen = () => {
    espera = 800;
    S.ligado = true;
    mandar({ t: 'vis', visible: document.visibilityState === 'visible' });
    if (S.aberta) mandar({ t: 'open', instance: S.aberta });
    telaAtual?.religou?.();
    desenhar();
  };
  ws.onmessage = (ev) => {
    ouviu = Date.now();
    let m;
    try {
      m = JSON.parse(ev.data);
    } catch {
      return;
    }
    if (m.t === 'state') {
      S.pronto = true;
      S.contas = m.accounts;
      S.sessoes = m.instances;
      S.automacoes = m.automacoes || [];
      S.host = m.host || S.host;
      S.demo = !!m.demo;
      S.retomaveis = m.retomaveis || [];
      S.arquivos = m.arquivos || [];
      S.computador = m.tela || null;
      if (m.prefs) S.prefs = m.prefs;
      S.desvio = Date.now() - m.now;
      desenhar();
    } else if (m.t === 'history' && m.instance === S.aberta) {
      S.conversa = m.items;
      telaAtual?.conversa?.(true);
    } else if (m.t === 'msgs' && m.instance === S.aberta) {
      (S.conversa ||= []).push(...m.items);
      telaAtual?.conversa?.(false, m.items);
    } else if (m.t === 'screen' && m.instance === S.aberta) {
      S.tela = m;
      telaAtual?.terminal?.();
    } else if (m.t === 'ack' || m.t === 'err') {
      const f = pendentes.get(m.ref);
      pendentes.delete(m.ref);
      if (f) f(m.t === 'err' ? m.msg : null, m);
    }
  };
  ws.onclose = async () => {
    ws = null;
    S.ligado = false;
    for (const f of pendentes.values()) f('Sem conexão com o computador.');
    pendentes.clear();
    try {
      const r = await fetch('/api/state', { credentials: 'same-origin', signal: AbortSignal.timeout?.(5000) });
      S.pareado = r.status !== 401;
    } catch {
      /* computador fora do ar: continua tentando */
    }
    desenhar();
    if (S.pareado) setTimeout(ligar, espera);
    espera = Math.min(espera * 1.7, 10000);
  };
  ws.onerror = () => {};
}

document.addEventListener('visibilitychange', () => {
  const visivel = document.visibilityState === 'visible';
  mandar({ t: 'vis', visible: visivel });
  if (visivel && ws) conferirLigacao();
  if (visivel && !ws && S.pareado) ligar();
});

// ------------------------------------------------------------ regras de exibicao
const contaDe = (s) => S.contas.find((c) => c.id === s.account) || { id: s.account, nome: s.account, cor: '#ff7a1a' };

function estadoDaConta(conta) {
  const ss = vivas(conta.id);
  const cinco = conta.usage?.five_hour;
  const t = agora();
  if (ss.some(precisa)) return { bicho: 'pede', vida: 'ativa', texto: 'Precisa de você' };
  if (cinco && cinco.pct >= 100 && cinco.resetsAt) {
    return { bicho: 'cansado', vida: 'esgotada', texto: `Sem energia até ${fHora.format(cinco.resetsAt)}` };
  }
  const festa = conta.lastReset && t - conta.lastReset.at < 90000;
  const trabalhando = ss.filter((s) => s.status === 'working').length;
  if (trabalhando) {
    return { bicho: festa ? 'festa' : 'trabalha', vida: 'ativa', texto: `Trabalhando em ${plural(trabalhando, 'conversa', 'conversas')}` };
  }
  if (festa) return { bicho: 'festa', vida: 'ativa', texto: 'Limite reiniciado agora' };
  if (ss.some((s) => s.status === 'error')) return { bicho: 'parado', vida: 'ativa', texto: 'Uma conversa parou com erro' };
  if (ss.length) return { bicho: 'parado', vida: 'ativa', texto: 'Esperando sua mensagem' };
  return { bicho: 'dorme', vida: 'apagada', texto: 'Nenhuma conversa aberta' };
}

function oQueFaz(s) {
  if (s.status === 'ended') return 'Encerrada';
  if (precisa(s)) return s.perms.length ? 'Pedindo permissão' : 'Pedindo permissão no computador';
  if (s.status === 'working') return s.activity || 'Trabalhando';
  if (s.status === 'error') return s.activity || 'Parou com erro';
  return s.lastText || 'Esperando sua mensagem';
}

// "Todas as contas": as contas que entram numa equipe sao as instaladas, com login e com limite sobrando.
const contasDaEquipe = () =>
  S.contas.filter((c) => c.instalado !== false && c.usage?.erro !== 'login' && !(c.usage?.five_hour?.pct >= 100) && !(c.usage?.seven_day?.pct >= 100));

// As equipes com alguma sessao viva (sessoes com o mesmo equipe.id), da mais nova para a mais antiga.
function equipesVivas() {
  const mapa = new Map();
  for (const s of S.sessoes) {
    if (!s.equipe?.id) continue;
    const g = mapa.get(s.equipe.id) || { id: s.equipe.id, sessoes: [] };
    g.sessoes.push(s);
    mapa.set(g.id, g);
  }
  for (const g of mapa.values()) g.sessoes.sort((a, b) => (a.equipe.ordem || 0) - (b.equipe.ordem || 0));
  return [...mapa.values()]
    .filter((g) => g.sessoes.some((s) => s.status !== 'ended'))
    .sort((a, b) => Math.max(...b.sessoes.map((s) => s.startedAt)) - Math.max(...a.sessoes.map((s) => s.startedAt)));
}

// O que o pato da equipe faz agora, em duas palavras: o estado fica sempre escrito embaixo dele.
const fazNaEquipe = (s) =>
  s.status === 'ended' ? 'Terminou' : precisa(s) ? 'Pede você' : s.status === 'working' ? s.activity || 'Trabalhando' : s.status === 'error' ? 'Parou com erro' : 'Esperando você';

// A equipe em uma frase: quantas pedem voce, quantas trabalham, quantas ja terminaram.
function resumoDaEquipe(ss) {
  const pedem = ss.filter((s) => s.status !== 'ended' && precisa(s)).length;
  const trabalham = ss.filter((s) => s.status !== 'ended' && !precisa(s) && s.status === 'working').length;
  if (pedem) return { texto: pedem === 1 ? '1 pede você' : `${pedem} pedem você`, como: 'pede' };
  if (trabalham) return { texto: `${trabalham} trabalhando`, como: 'trabalha' };
  if (ss.every((s) => s.status === 'ended')) return { texto: 'Todas terminaram', como: 'fim' };
  return { texto: 'Esperando sua mensagem', como: 'parado' };
}

function celulas(caixa, total, cheias, opts = {}) {
  if (caixa.childElementCount !== total) {
    caixa.replaceChildren(...Array.from({ length: total }, () => document.createElement('i')));
  }
  [...caixa.children].forEach((c, i) => {
    let cls = '';
    if (i < cheias) cls = opts.quenteDe != null && i >= opts.quenteDe ? 'on quente' : 'on';
    if (opts.agora === i) cls += ' agora';
    if (c.className !== cls) c.className = cls;
  });
}

const MODELOS = { default: 'Padrão da conta', best: 'O melhor disponível', fable: 'Fable', opus: 'Opus', sonnet: 'Sonnet', haiku: 'Haiku', opusplan: 'Opus para planejar' };
const MODOS = {
  manual: ['Perguntar sempre', 'O Claude pede sua permissão antes de editar arquivos e rodar comandos.'],
  acceptEdits: ['Aceitar edições', 'Edita arquivos sem perguntar. Comandos ainda pedem permissão.'],
  plan: ['Planejar antes', 'Só lê e monta um plano. Não altera nada até você aprovar.'],
  auto: ['Automático', 'Trabalha sem perguntar. Uma verificação automática olha cada ação e barra o que parecer arriscado.'],
};
const nomeDoModo = (m) => (MODOS[m === 'default' ? 'manual' : m] || [m || 'ainda não informado'])[0];

// ------------------------------------------------------------ pedido de permissao
let ultimaResposta = 0;
function cartaoPedido(conta, sessao, perm) {
  const aceitar = el('button', { class: 'botao principal', type: 'button' }, icone('check', 18), 'Aceitar');
  const recusar = el('button', { class: 'botao', type: 'button' }, icone('x', 18), 'Recusar');
  const recado = el('textarea', { rows: 2, 'aria-label': 'Recado para o Claude', placeholder: 'Diga o que ele deve fazer no lugar' });
  const enviarRecado = el('button', { class: 'botao', type: 'button', text: 'Recusar com este recado' });
  const caixaRecado = el('div', { class: 'recado', hidden: true }, recado, enviarRecado);
  const abrirRecado = el('button', {
    class: 'ligacao-texto',
    type: 'button',
    'aria-expanded': 'false',
    text: 'Recusar e dizer o que fazer',
    onclick: () => {
      caixaRecado.hidden = !caixaRecado.hidden;
      abrirRecado.setAttribute('aria-expanded', String(!caixaRecado.hidden));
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
      } else avisar(behavior === 'allow' ? 'Aceito' : 'Recusado');
    });
  };
  // cortado em 4000 letras: a parte que falta pode ser a que importa
  const cortado = perm.preview?.endsWith('…');
  if (cortado) duasVezes(aceitar, 'Aceitar', () => responder('allow'));
  else aceitar.addEventListener('click', () => responder('allow'));
  recusar.addEventListener('click', () => responder('deny'));
  enviarRecado.addEventListener('click', () => {
    if (!recado.value.trim()) return recado.focus();
    responder('deny', recado.value.trim());
  });
  return el(
    'section',
    { class: 'pedido', 'aria-label': 'Pedido de permissão' },
    el('h2', { text: `${conta.nome} pede permissão em ${nomeDaSessao(sessao)}` }),
    el('p', { class: 'oque' }, el('b', { text: `Quer ${perm.quer}.` }), perm.desc ? ` ${perm.desc}` : ''),
    perm.preview ? el('pre', { text: perm.preview, tabIndex: 0 }) : null,
    cortado ? el('p', { class: 'oque', text: 'O pedido é maior do que cabe aqui e chegou cortado. Confira o resto no terminal antes de aceitar.' }) : null,
    el('div', { class: 'botoes' }, recusar, aceitar),
    abrirRecado,
    caixaRecado,
  );
}

// Pergunta que o Claude Code mostra no terminal de uma sessao aberta pelo
// celular (por exemplo, se voce confia na pasta): vira botoes.
function cartaoPergunta(conta, sessao) {
  // Um segundo toque iria para a tela seguinte. Se a pergunta continuar aberta, os botoes voltam.
  const responder = (pedido) => {
    const botoes = cartao.querySelectorAll('.respostas button');
    for (const b of botoes) b.disabled = true;
    mandar({ instance: sessao.id, ...pedido }, (erro) => {
      if (erro) avisar(erro);
      setTimeout(() => botoes.forEach((b) => (b.disabled = false)), erro ? 0 : 3000);
    });
  };
  const tecla = (k) => responder({ t: 'key', key: k });
  // "Type something": a resposta escrita vai junto com a opcao
  const escrita = (o) => {
    const texto = el('textarea', { rows: 2, 'aria-label': 'Sua resposta', placeholder: 'Escreva a resposta' });
    const caixa = el('div', { class: 'recado', hidden: true }, texto, el('button', { class: 'botao principal', type: 'button', text: 'Responder', onclick: () => (texto.value.trim() ? responder({ t: 'responder', tecla: o.tecla, texto: texto.value.trim() }) : texto.focus()) }));
    return [el('button', { class: 'botao', type: 'button', onclick: () => ((caixa.hidden = !caixa.hidden), caixa.hidden || texto.focus()) }, el('span', { class: 'numero', text: o.tecla }), el('span', { text: 'Escrever a resposta' })), caixa];
  };
  const cartao = el(
    'section',
    { class: 'pedido', 'aria-label': 'Pergunta do Claude Code' },
    el('h2', { text: `O Claude Code pergunta em ${nomeDaSessao(sessao)}` }),
    // A tela inteira acima das opcoes: se for um pedido de permissao, o comando aparece completo.
    sessao.pergunta.contexto
      ? el('pre', { text: sessao.pergunta.contexto, tabIndex: 0 })
      : sessao.pergunta.titulo ? el('p', { class: 'oque', text: sessao.pergunta.titulo }) : null,
    el(
      'div',
      { class: 'respostas' },
      sessao.pergunta.opcoes.flatMap((o) => {
        if (o.livre) return escrita(o);
        const b = el('button', { class: 'botao', type: 'button', onclick: o.confirmar ? null : () => tecla(o.tecla) }, el('span', { class: 'numero', text: o.tecla }), el('span', { text: o.rotulo }));
        // Permissao que vale para sempre pede um segundo toque.
        return o.confirmar ? duasVezes(b, o.rotulo, () => tecla(o.tecla)) : b;
      }),
    ),
    el(
      'div',
      { class: 'botoes' },
      el('button', { class: 'botao', type: 'button', onclick: () => tecla('esc') }, 'Cancelar'),
      el('button', { class: 'botao', type: 'button', onclick: () => (location.hash = `#/s/${encodeURIComponent(sessao.id)}/terminal`) }, 'Ver a tela'),
    ),
  );
  return cartao;
}

function cartaoLocal(conta, sessao) {
  return el(
    'section',
    { class: 'pedido local' },
    el('h2', { text: `${nomeDaSessao(sessao)} espera você ${sessao.hosted ? 'na tela da conversa' : sessao.origem === 'nuvem' || sessao.origem === 'cowork' ? 'na nuvem' : 'no computador'}` }),
    el('p', {
      class: 'oque',
      text: sessao.hosted
        ? 'O pedido está no terminal desta conversa.'
        : sessao.origem === 'nuvem' || sessao.origem === 'cowork'
          ? sessao.activity || 'Responda no site ou no app do Claude.'
        : sessao.localAsk?.tool
          ? `${sessao.localAsk.tool} ${sessao.localAsk.text || ''}`.trim()
          : 'Esse pedido não chegou ao celular. Responda na janela da conversa.',
    }),
    sessao.hosted && el('button', { class: 'botao principal', type: 'button', onclick: () => (location.hash = `#/s/${encodeURIComponent(sessao.id)}/terminal`) }, 'Responder no terminal'),
  );
}

// Atualiza uma lista de pedidos sem recriar os cartoes que ja estao na tela.
function sincronizarPedidos(caixa, itens) {
  const querem = new Map(itens.map((i) => [i.id, i]));
  for (const no of [...caixa.children]) if (!querem.has(no.dataset.id)) no.remove();
  const tem = new Set([...caixa.children].map((n) => n.dataset.id));
  for (const [id, i] of querem) {
    if (tem.has(id)) continue;
    const no = i.criar();
    no.dataset.id = id;
    caixa.append(no);
  }
}

function pedidosDe(sessoes) {
  const itens = [];
  const noComputador = []; // so da para responder la: ficam por ultimo
  for (const s of sessoes) {
    if (s.status === 'ended') continue;
    const conta = contaDe(s);
    for (const p of s.perms) itens.push({ id: p.id, criar: () => cartaoPedido(conta, s, p) });
    if (s.hosted && s.pergunta && !s.perms.length) {
      const id = `q:${s.id}:${JSON.stringify(s.pergunta)}`; // com o contexto: a mesma pergunta pode ser de outro comando
      itens.push({ id, criar: () => cartaoPergunta(conta, s) });
    } else if (!s.perms.length && s.status === 'waiting') noComputador.push({ id: `local-${s.id}:${s.localAsk?.at || ''}`, criar: () => cartaoLocal(conta, s) });
  }
  return [...itens, ...noComputador];
}

// ------------------------------------------------------------ cartao da equipe ("Todas as contas")
// As sessoes abertas juntas, uma por conta, dividindo a mesma tarefa, ficam num cartao so, acima das
// contas: o pato de cada conta anda na mesma pista, e embaixo dele vem o nome da conta e o que ele faz
// agora, sempre escrito. Trabalhando ele anda, pedindo pula com a exclamacao, parado respira e
// encerrado dorme. Tocar num pato abre a sessao dele.
function blocoEquipe() {
  const selo = el('span', { class: 'equipe-selo' }, el('i'), el('b'));
  // Uma linha so de apoio: quantos patos, a pasta e a tarefa, cortada com reticencias se nao couber.
  const tarefa = el('p', { class: 'equipe-tarefa' });
  const pista = el('div', { class: 'equipe-pista', role: 'list' });
  const resultado = resultadoDaEquipe();
  const raiz = el('section', { class: 'equipe' }, el('div', { class: 'equipe-cabeca' }, el('h2', { text: 'Equipe' }), selo), tarefa, pista, resultado.raiz);
  const colunas = new Map();

  // Uma coluna por pato: a pista dele, o nome da conta e o que ele faz agora.
  function coluna() {
    const p = bicho();
    const nome = el('b');
    const faz = el('span', { class: 'equipe-faz' });
    const botao = el(
      'button',
      { class: 'equipe-pato', type: 'button', role: 'listitem' },
      el('span', { class: 'equipe-trilha' }, p),
      el('span', { class: 'equipe-nome' }, el('i'), nome),
      faz,
    );
    let sessao = null;
    botao.addEventListener('click', () => sessao && (location.hash = `#/s/${encodeURIComponent(sessao.id)}`));
    return {
      raiz: botao,
      atualizar(s) {
        sessao = s;
        const c = contaDe(s);
        pintar(botao, c.cor);
        vestirPato(p, c.pato);
        p.definir(estadoDoPato(s));
        nome.textContent = c.nome;
        faz.textContent = fazNaEquipe(s);
        faz.classList.toggle('pede', precisa(s) && s.status !== 'ended');
        botao.setAttribute('aria-label', `${c.nome}: ${fazNaEquipe(s)}. Abrir a conversa.`);
      },
    };
  }

  return {
    raiz,
    atualizar(g) {
      // Isolada, cada sessao abre na copia dela: a pasta que a tela mostra e sempre a do projeto.
      const onde = pasta(g.sessoes[0]?.equipe?.principal || g.sessoes[0]?.cwd);
      tarefa.textContent = [plural(g.sessoes.length, 'pato', 'patos'), onde, g.sessoes[0] ? nomeDaSessao(g.sessoes[0]) : ''].filter(Boolean).join(', ');
      tarefa.hidden = !tarefa.textContent;
      const r = resumoDaEquipe(g.sessoes);
      selo.lastChild.textContent = r.texto;
      selo.dataset.como = r.como;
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
      resultado.atualizar(g);
    },
  };
}

// ------------------------------------------------------------ o que cada pato fez
// Com uma copia por pato (um worktree do git), cada conta trabalha no branch dela. Aqui vem, por pato, o
// branch, os commits a frente da base e as linhas somadas e tiradas, com "Juntar este" (merge na pasta
// principal) e "Limpar a equipe" no fim. Le so quando aberto: cada leitura roda git no computador.
// Sem copias, uma frase diz por que todos mexem nos mesmos arquivos.
const MOTIVO_SEM_COPIA = {
  'nao-git': 'A pasta não é um repositório git: os patos trabalham todos nos mesmos arquivos.',
  'sem-commits': 'O repositório ainda não tem nenhum commit: os patos trabalham todos nos mesmos arquivos.',
  desligado: 'As cópias foram desligadas ao abrir: os patos trabalham todos nos mesmos arquivos.',
  erro: 'Não deu para criar as cópias: os patos trabalham todos nos mesmos arquivos.',
};
function resultadoDaEquipe() {
  const nota = el('p', { class: 'equipe-nota', hidden: true });
  const seta = icone('caret-down', 18);
  const abrirBotao = el('button', { class: 'equipe-abrir', type: 'button', 'aria-expanded': 'false' }, icone('list-checks', 18), el('span', { class: 't', text: 'O que cada pato fez' }), seta);
  const corpo = el('div', { class: 'equipe-resultado', hidden: true, 'aria-live': 'polite' });
  const caixa = el('div', { class: 'equipe-resultado-caixa', hidden: true }, abrirBotao, corpo);
  let equipe = null;
  let aberto = false;
  let lendo = false;

  function ler() {
    if (!equipe || lendo) return;
    lendo = true;
    if (!corpo.firstChild) corpo.replaceChildren(el('p', { class: 'sem', text: 'Lendo os branches…' }));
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
      const juntar = el('button', { class: 'botao', type: 'button', disabled: !p.commits || !!p.juntado || !r.principalLimpa, text: p.juntado ? 'Juntado' : 'Juntar este' });
      juntar.addEventListener('click', () => {
        juntar.disabled = true;
        juntar.textContent = 'Juntando…';
        mandar({ t: 'equipeJuntar', equipe, conta: p.conta }, (erro, rr) => {
          if (erro) {
            juntar.disabled = false;
            juntar.textContent = 'Juntar este';
            return avisar(erro);
          }
          avisar(rr?.msg || `O trabalho de ${c.nome} foi juntado na pasta principal`);
          ler();
        });
      });
      const li = el(
        'li',
        null,
        el('span', { class: 't' }, el('span', { class: 'equipe-pato-nome' }, el('i'), el('b', { text: c.nome })), el('code', { text: p.branch }), el('span', { class: p.erro ? 'erro' : 'apoio', text: [feito, extra].filter(Boolean).join('. ') })),
        juntar,
      );
      li.style.setProperty('--cor', c.cor);
      return li;
    });
    const limpar = el('button', { class: 'botao perigo cheio', type: 'button' }, icone('trash', 18), 'Limpar a equipe');
    limpar.addEventListener('click', async () => {
      const ok = await confirmarNoCelular({
        titulo: 'Limpar a equipe?',
        texto: 'As cópias dos patos e os branches deles saem do computador. O que já foi juntado na pasta principal continua lá. As conversas da equipe precisam estar encerradas.',
        sim: 'Limpar a equipe',
        perigo: true,
      });
      if (!ok) return;
      mandar({ t: 'equipeLimpar', equipe }, (erro) => (erro ? avisar(erro) : (avisar('Cópias e branches da equipe removidos'), ler())));
    });
    corpo.replaceChildren(
      ...[
        r.principalLimpa ? null : el('p', { class: 'equipe-aviso' }, icone('warning-circle', 18), el('span', { text: 'A pasta principal tem mudanças sem commit. Faça um commit (ou guarde as mudanças) antes de juntar um pato.' })),
        el('ul', { class: 'equipe-patos' }, ...linhas),
        el('p', { class: 'sem', text: 'Juntar traz o branch do pato para a pasta principal com um merge. Limpar apaga as cópias e os branches, depois que as conversas terminam.' }),
        limpar,
        el('button', { class: 'botao quieto cheio', type: 'button', onclick: ler }, icone('arrows-clockwise', 18), 'Ler de novo'),
      ].filter(Boolean),
    );
  }

  abrirBotao.addEventListener('click', () => {
    aberto = !aberto;
    abrirBotao.setAttribute('aria-expanded', String(aberto));
    corpo.hidden = !aberto;
    if (aberto) ler();
  });

  return {
    raiz: el('div', { class: 'equipe-fim' }, nota, caixa),
    atualizar(g) {
      const eq = g.sessoes[0]?.equipe || {};
      equipe = eq.id || null;
      const isolada = !!eq.isolado;
      caixa.hidden = !isolada;
      nota.hidden = isolada || !eq.motivo;
      nota.textContent = MOTIVO_SEM_COPIA[eq.motivo] || '';
      // um pato terminou o turno: com o resultado aberto, le de novo (os commits podem ter mudado)
      const marca = g.sessoes.map((s) => s.status).join();
      if (aberto && caixa.dataset.marca && caixa.dataset.marca !== marca) ler();
      caixa.dataset.marca = marca;
    },
  };
}

// Mantem um cartao por equipe dentro da caixa, criando e tirando conforme elas abrem e fecham.
function sincronizarEquipes(caixa, blocos) {
  const times = equipesVivas();
  for (const g of times) {
    let b = blocos.get(g.id);
    if (!b) {
      b = blocoEquipe();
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
  return times;
}

// A equipe que acabou de ser aberta: a tela inicial traz o cartao dela para a vista uma vez.
let equipeFoco = null;

// ------------------------------------------------------------ tela inicial
function criarConta(conta) {
  const pista = bicho();
  const nome = el('h2');
  const estado = el('p', { class: 'estado' });
  const faixa = el('div', { class: 'faixa' }, el('div', { class: 'quem' }, nome, estado), pista);
  const medidores = {};
  const caixaMedidores = el('div');
  for (const [chave, rotulo] of [['five_hour', 'Limite de 5 horas'], ['seven_day', 'Limite da semana']]) {
    const valor = el('span', { class: 'valor' });
    const cels = el('div', { class: 'celulas', role: 'meter', 'aria-label': rotulo, 'aria-valuemin': '0', 'aria-valuemax': '100' });
    const quando = el('p', { class: 'quando' });
    const ritmoTxt = el('p', { class: 'quando ritmo', hidden: true });
    medidores[chave] = { valor, cels, quando, ritmo: ritmoTxt };
    caixaMedidores.append(el('div', { class: 'medidor' }, el('span', { class: 'rotulo', text: rotulo }), valor, cels, quando, ritmoTxt));
  }
  const gasto = el('p', { class: 'gasto' });
  const raiz = el('section', { class: 'conta', 'aria-label': conta.nome }, faixa, caixaMedidores, gasto);

  function medidor(chave, u, lidoEm, erro) {
    const m = medidores[chave];
    const t = agora();
    if (!u || typeof u.pct !== 'number') {
      m.ritmo.hidden = true;
      m.valor.className = 'valor sem';
      m.valor.textContent = 'sem leitura';
      celulas(m.cels, 20, 0);
      m.cels.removeAttribute('aria-valuenow');
      m.quando.textContent = erro === 'login' ? 'A conta saiu do login. Entre de novo nela para ver o limite.' : 'O número aparece depois da primeira resposta do Claude nesta conta.';
      return;
    }
    const pct = Math.round(u.pct);
    m.valor.className = 'valor';
    m.valor.replaceChildren(String(pct), el('small', { text: '%' }));
    celulas(m.cels, 20, Math.min(20, Math.ceil(u.pct / 5)), { quenteDe: 16 });
    m.cels.setAttribute('aria-valuenow', String(pct));
    let texto;
    if (u.resetsAt && u.resetsAt > t) {
      const resta = u.resetsAt - t;
      texto =
        chave === 'five_hour' || resta < 20 * 3600 * 1000
          ? `Reinicia às ${fHora.format(u.resetsAt)}, em ${falta(resta)}.`
          : `Reinicia ${fDia.format(u.resetsAt)} às ${fHora.format(u.resetsAt)}, em ${falta(resta)}.`;
    } else if (u.fresh) {
      const r = conta.lastReset?.win === chave ? ` às ${fHora.format(conta.lastReset.at)}` : '';
      texto = `Reiniciou${r}. A contagem recomeça no próximo uso.`;
    } else texto = 'Horário de reinício ainda não informado.';
    if (lidoEm && t - lidoEm > 5 * 60000 && !u.fresh) texto += ` Leitura de ${falta(t - lidoEm)} atrás.`;
    m.quando.textContent = texto;
    // No ritmo de agora: da ate reiniciar ou acaba antes, e a que horas.
    const r = ritmo(u, chave === 'five_hour' ? 5 * 3600e3 : 7 * 86400e3, t);
    m.ritmo.hidden = !r;
    m.ritmo.dataset.aperta = r?.acaba ? 'sim' : 'nao';
    if (r) m.ritmo.textContent = r.acaba ? `Nesse ritmo, acaba ${chave === 'five_hour' ? '' : `${fDia.format(r.acaba)} `}às ${fHora.format(r.acaba)}, antes de reiniciar.` : `Nesse ritmo, chega a ${r.chega}% e reinicia.`;
  }

  function atualizar(c) {
    conta = c;
    pintar(raiz, c.cor);
    nome.textContent = c.nome;
    const e = estadoDaConta(c);
    vestirPato(pista, c.pato);
    pista.definir(e.bicho);
    faixa.dataset.vida = e.vida;
    estado.textContent = e.texto;
    medidor('five_hour', c.usage?.five_hour, c.usage?.at, c.usage?.erro);
    medidor('seven_day', c.usage?.seven_day, c.usage?.at, c.usage?.erro);

    if (c.tokens) {
      const novos = c.tokens.in + c.tokens.cw + c.tokens.out;
      gasto.replaceChildren(
        el('b', { text: compacto.format(novos) }),
        ' de tokens nesta janela de 5 horas',
        c.tokens.cr ? `, mais ${compacto.format(c.tokens.cr)} relidos do cache` : '',
        '.',
      );
    }
    gasto.hidden = !c.tokens;

  }
  return { raiz, atualizar };
}

// ------------------------------------------------------------ uma sessao numa linha
// A mesma linha no Inicio e em Conversas: o nome, ha quanto tempo, o que faz agora (ou a ultima resposta)
// e, embaixo, a conta e a pasta.
const ORDEM_ESTADO = { waiting: 0, working: 1, error: 2, idle: 3 };
const abertasEmOrdem = () =>
  S.sessoes.filter((s) => s.status !== 'ended').sort((a, b) => (precisa(a) ? 0 : ORDEM_ESTADO[a.status] ?? 4) - (precisa(b) ? 0 : ORDEM_ESTADO[b.status] ?? 4) || (b.updatedAt || 0) - (a.updatedAt || 0));
function linhaSessao(s) {
  const conta = contaDe(s);
  const pede = precisa(s);
  const trabalha = !pede && s.status === 'working';
  const a = trabalha ? atividadeDe(s) : null;
  const t = trabalha ? turnoDe(s) : null;
  const agoraFaz = trabalha ? [a.titulo, a.detalhe].filter(Boolean).join(': ') : oQueFaz(s);
  // so o que ajuda a escolher a conversa: o resto esta dentro dela
  const onde = pasta(s.cwd);
  const b = el(
    'button',
    { class: 'linha-sessao', type: 'button', 'data-como': pede ? 'pede' : s.status, onclick: () => (location.hash = `#/s/${encodeURIComponent(s.id)}`) },
    el('span', { class: 'marca', 'data-s': pede ? 'waiting' : s.status }),
    el('span', { class: 'ls-nome', text: nomeDaSessao(s) }),
    el('span', { class: 'ls-quando', text: t ? falta(agora() - t.em) : haQuanto(s.updatedAt || s.startedAt) }),
    el('span', { class: 'ls-faz', text: agoraFaz }),
    el('span', { class: 'ls-onde' }, el('b', { text: conta.nome }), onde && onde !== nomeDaSessao(s) ? ` em ${onde}` : '', (s.ctx?.pct ?? 0) >= 80 ? `, contexto em ${Math.round(s.ctx.pct)}%` : ''),
  );
  pintar(b, conta.cor);
  return el('li', null, b);
}
// So refaz a lista quando algo visivel mudou, para nao perder um toque no meio.
function listaDeSessoes() {
  const raiz = el('ul', { class: 'linhas-sessao' });
  let marca = '';
  return {
    raiz,
    atualizar(ss) {
      const m = JSON.stringify(ss.map((s) => [s.id, s.status, precisa(s), nomeDaSessao(s), oQueFaz(s), s.tasks.map((t) => t.status), s.lines, Math.round(s.ctx?.pct ?? -1), s.model, Math.floor((agora() - (s.updatedAt || 0)) / 60000), s.turno?.em, contaDe(s).nome, contaDe(s).cor]));
      if (m === marca) return;
      marca = m;
      raiz.replaceChildren(...ss.map(linhaSessao));
    },
  };
}

// ------------------------------------------------------------ navegacao do pe da tela
const ABAS = [
  ['inicio', 'Início', 'house', ''],
  ['conversas', 'Conversas', 'chats-circle', '#/conversas'],
  ['uso', 'Uso', 'gauge', '#/uso'],
  ['computador', 'Computador', 'monitor', '#/computador'],
];
const navegacao = (() => {
  const botoes = new Map();
  const raiz = el(
    'nav',
    { class: 'navega', 'aria-label': 'Telas' },
    ABAS.map(([id, rotulo, ic, hash]) => {
      const b = el('button', { type: 'button', onclick: () => (location.hash = hash) }, el('span', { class: 'navega-ic' }, icone(ic, 24), el('i', { hidden: true })), el('span', { text: rotulo }));
      botoes.set(id, b);
      return b;
    }),
  );
  return {
    raiz,
    atualizar(aba) {
      raiz.hidden = !botoes.has(aba);
      const pedem = S.sessoes.filter(precisa).length;
      for (const [id, b] of botoes) {
        b.toggleAttribute('aria-current', id === aba);
        if (id === aba) b.setAttribute('aria-current', 'page');
        const selo = b.querySelector('i');
        const n = id === 'inicio' ? pedem : id === 'computador' && S.computador?.uso ? 1 : 0;
        selo.hidden = !n;
        selo.textContent = id === 'inicio' ? String(n) : '';
        b.setAttribute('aria-label', `${b.lastChild.textContent}${n ? (id === 'inicio' ? `, ${n === 1 ? '1 pedido' : `${n} pedidos`} esperando você` : ', em uso agora') : ''}`);
      }
    },
  };
})();

// ------------------------------------------------------------ conversas: abertas e guardadas
const ORIGEM_GUARDADA = { desktop: ['monitor', 'App Claude'], nuvem: ['cloud', 'Nuvem'], cowork: ['briefcase', 'Cowork'] };
const semAcento = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
function criarConversas() {
  let filtro = 'abertas'; // abertas | guardadas | nuvem
  let guardadas = null; // [{ conta, sid, titulo, mtime, cwd, origem... }] ou null enquanto le
  let mostrar = 40;
  const erros = [];
  const campo = el('input', { type: 'search', placeholder: 'Buscar por título, pasta ou conta', 'aria-label': 'Buscar conversas', enterKeyHint: 'search', autocomplete: 'off' });
  const chips = el('div', { class: 'opcoes', role: 'radiogroup', 'aria-label': 'Quais conversas' });
  const abertas = listaDeSessoes();
  const lista = el('div', { class: 'guardadas' });
  const nada = el('p', { class: 'vazio' });
  const aviso = el('p', { class: 'nota-leve', hidden: true });
  const raiz = el(
    'div',
    { class: 'pagina' },
    el('header', { class: 'barra' }, el('h1', { text: 'Conversas' }), el('div', { class: 'barra-acoes' }, el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Ler de novo', onclick: () => (ler(true), desenharTudo()) }, icone('arrows-clockwise', 22)), el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Abrir uma conversa nova', onclick: () => (location.hash = '#/nova/_') }, icone('plus', 24)))),
    el('div', { class: 'conversas' }, el('div', { class: 'busca-campo' }, icone('magnifying-glass', 20), campo), chips, aviso, abertas.raiz, lista, nada),
  );
  const daNuvem = (x) => x.origem === 'nuvem' || x.origem === 'cowork';
  const bate = (...textos) => {
    const q = semAcento(campo.value.trim());
    return !q || q.split(/\s+/).every((p) => semAcento(textos.join(' ')).includes(p));
  };
  // Uma leitura por conta; a primeira que chega ja aparece, sem esperar as outras.
  function ler(denovo) {
    guardadas = null;
    erros.length = 0;
    let faltam = S.contas.length;
    for (const c of S.contas) {
      mandar({ t: 'historico', account: c.id, atualizar: !!denovo }, (erro, r) => {
        faltam--;
        if (erro || r.nuvem?.erro) erros.push(`${c.nome}: ${erro || r.nuvem.erro}`);
        if (!erro) guardadas = [...(guardadas || []), ...r.itens.map((x) => ({ ...x, conta: c.id }))].sort((a, b) => b.mtime - a.mtime);
        if (!faltam) guardadas ||= [];
        desenharTudo();
      });
    }
  }
  const dia = (ts) => {
    const d = Math.floor((new Date(agora()).setHours(0, 0, 0, 0) - new Date(ts).setHours(0, 0, 0, 0)) / 86_400_000);
    return d <= 0 ? 'Hoje' : d === 1 ? 'Ontem' : d < 7 ? 'Últimos 7 dias' : d < 30 ? 'Últimos 30 dias' : 'Mais antigas';
  };
  function guardada(x) {
    const conta = contaDe({ account: x.conta });
    const [ic, origem] = ORIGEM_GUARDADA[x.origem] || ['chat-text', ''];
    const b = el(
      'button',
      {
        class: 'linha-guardada',
        type: 'button',
        onclick: () => {
          b.disabled = true;
          mandar({ t: 'abrirHistorico', account: x.conta, sid: x.sid }, (erro, r) => {
            b.disabled = false;
            if (erro) return avisar(erro);
            location.hash = `#/s/${encodeURIComponent(r.instance)}`;
          });
        },
      },
      icone(ic, 20),
      el('span', { class: 'ls-nome', text: x.titulo || 'Sem título' }),
      el('span', { class: 'ls-quando', text: haQuanto(x.mtime) }),
      el('span', { class: 'ls-onde' }, el('b', { text: conta.nome }), [x.repo || pasta(x.cwd) ? ` em ${x.repo || pasta(x.cwd)}` : '', origem ? `, ${origem}` : ''].join('')),
    );
    return el('li', null, b);
  }
  function desenharTudo() {
    const ss = abertasEmOrdem();
    const contagem = { abertas: ss.length, guardadas: guardadas?.filter((x) => !daNuvem(x)).length, nuvem: guardadas?.filter(daNuvem).length };
    chips.replaceChildren(
      ...[['abertas', 'Abertas'], ['guardadas', 'Guardadas'], ['nuvem', 'Nuvem']]
        .filter(([id]) => id !== 'nuvem' || contagem.nuvem || filtro === 'nuvem')
        .map(([id, rotulo]) =>
          el('button', { class: 'botao', type: 'button', role: 'radio', 'aria-checked': String(filtro === id), onclick: () => ((filtro = id), (mostrar = 40), desenharTudo(), id !== 'abertas' && chips.querySelector("[aria-checked='true']")?.focus()) }, rotulo, contagem[id] != null ? el('span', { class: 'n', text: String(contagem[id]) }) : null),
        ),
    );
    const soAbertas = filtro === 'abertas';
    abertas.raiz.hidden = !soAbertas;
    lista.hidden = soAbertas;
    aviso.hidden = soAbertas || !erros.length;
    aviso.textContent = erros.join(' ');
    if (soAbertas) {
      const achadas = ss.filter((s) => bate(nomeDaSessao(s), s.cwd, contaDe(s).nome, s.lastText));
      abertas.atualizar(achadas);
      nada.hidden = !!achadas.length;
      nada.textContent = ss.length ? 'Nenhuma conversa aberta com esse texto.' : 'Nenhuma conversa aberta agora. As antigas ficam em Guardadas.';
      return;
    }
    if (!guardadas) {
      nada.hidden = true;
      lista.replaceChildren(el('div', { class: 'conversa-esqueleto', 'aria-hidden': 'true' }, ...Array.from({ length: 7 }, (_, i) => el('i', { class: i % 2 ? 'ele curta' : 'ele' }))));
      return;
    }
    const achadas = guardadas.filter((x) => daNuvem(x) === (filtro === 'nuvem') && bate(x.titulo, x.cwd, x.repo, contaDe({ account: x.conta }).nome));
    const grupos = new Map();
    for (const x of achadas.slice(0, mostrar)) grupos.set(dia(x.mtime), [...(grupos.get(dia(x.mtime)) || []), x]);
    lista.replaceChildren(
      ...[...grupos].map(([titulo, xs]) => el('section', null, el('h2', { text: titulo }), el('ul', null, xs.map(guardada)))),
      ...(achadas.length > mostrar ? [el('button', { class: 'botao cheio', type: 'button', text: `Mostrar mais ${Math.min(40, achadas.length - mostrar)}`, onclick: () => ((mostrar += 40), desenharTudo()) })] : []),
    );
    nada.hidden = !!achadas.length;
    nada.textContent = campo.value.trim() ? 'Nada com esse texto.' : 'Nenhuma conversa guardada ainda.';
  }
  let espera = null;
  campo.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(desenharTudo, 120);
  });
  let leu = false;
  return {
    raiz,
    atualizar() {
      if (!S.pronto) return;
      if (!leu) (leu = true), ler();
      if (filtro === 'abertas' || !chips.firstChild) desenharTudo();
    },
  };
}

// ------------------------------------------------------------ uso das contas
function criarUso() {
  const contas = el('div');
  const porId = new Map();
  const gastadoras = el('ol', { class: 'gastadoras' });
  const blocoGasto = el('section', { class: 'uso-sessoes', hidden: true }, el('h2', { text: 'Conversas que mais gastaram' }), el('p', { class: 'nota-leve', text: 'Tokens novos de cada conversa aberta, sem contar o que foi relido do cache.' }), gastadoras);
  const raiz = el('div', { class: 'pagina' }, el('header', { class: 'barra' }, el('h1', { text: 'Uso' })), contas, blocoGasto);
  return {
    raiz,
    atualizar() {
      sincronizarContas(contas, porId);
      const novos = (s) => (s.tokens?.in || 0) + (s.tokens?.cw || 0) + (s.tokens?.out || 0);
      const ss = S.sessoes.filter((s) => s.status !== 'ended' && novos(s)).sort((a, b) => novos(b) - novos(a)).slice(0, 6);
      blocoGasto.hidden = !ss.length;
      const maior = ss.length ? novos(ss[0]) : 1;
      gastadoras.replaceChildren(
        ...ss.map((s) => {
          const barra = el('i');
          barra.style.setProperty('--parte', String(novos(s) / maior));
          const li = el('li', null, el('button', { type: 'button', onclick: () => (location.hash = `#/s/${encodeURIComponent(s.id)}`) }, el('span', { class: 'ls-nome', text: nomeDaSessao(s) }), el('b', { text: compacto.format(novos(s)) }), barra));
          pintar(li, contaDe(s).cor);
          return li;
        }),
      );
    },
  };
}
// Mantem um cartao por conta dentro da caixa.
function sincronizarContas(caixa, porId) {
  for (const c of S.contas) {
    let v = porId.get(c.id);
    if (!v) {
      v = criarConta(c);
      porId.set(c.id, v);
      caixa.append(v.raiz);
    }
    v.atualizar(c);
  }
  for (const [id, v] of porId) {
    if (S.contas.some((c) => c.id === id)) continue;
    v.raiz.remove();
    porId.delete(id);
  }
}

// ------------------------------------------------------------ detalhes de uma sessao
// Tudo o que o computador sabe dela, numa folha que sobe do pe da tela e continua viva enquanto aberta.
function folhaDeDetalhes(id) {
  const corpo = el('div', { class: 'detalhes' });
  const d = el('dialog', { class: 'folha', 'aria-label': 'Detalhes da conversa' }, el('div', { class: 'folha-alca', 'aria-hidden': 'true' }), el('h2', { text: 'Detalhes da conversa', tabIndex: -1, autofocus: true }), corpo);
  d.addEventListener('click', (ev) => ev.target === d && d.close());
  d.addEventListener('close', () => setTimeout(() => d.remove(), 260));
  let marca = '';
  const linha = (rotulo, valor, aoTocar) => (valor ? el('div', { class: 'det-linha' }, el('dt', { text: rotulo }), el('dd', null, valor.nodeType ? valor : String(valor), aoTocar || null)) : null);
  function atualizar(s) {
    if (!s || !d.isConnected) return;
    const minuto = Math.floor(agora() / 60000);
    const m = JSON.stringify([s.status, s.activity, s.model, s.effort, s.permMode, s.ctx, s.tokens, s.lines, s.tasks, s.turns, s.links, minuto]);
    if (m === marca) return;
    marca = m;
    const conta = contaDe(s);
    pintar(corpo, conta.cor);
    const tk = s.tokens || {};
    const partes = [['Relido do cache', tk.cr, 'var(--cor)'], ['Gravado no cache', tk.cw, 'color-mix(in srgb, var(--cor) 50%, var(--linha))'], ['Resposta', tk.out, 'var(--texto)'], ['Entrada nova', tk.in, 'var(--apoio)']].filter(([, v]) => v);
    const soma = partes.reduce((n, [, v]) => n + v, 0);
    const barra = el('div', { class: 'det-barra', 'aria-hidden': 'true' }, partes.map(([, v, cor]) => {
      const i = el('i');
      i.style.flexGrow = String(v / soma);
      i.style.background = cor;
      return i;
    }));
    const legenda = el('ul', { class: 'det-legenda' }, partes.map(([rotulo, v, cor]) => {
      const i = el('i');
      i.style.background = cor;
      return el('li', null, i, rotulo, el('b', { text: compacto.format(v) }));
    }));
    const ctx = s.ctx?.size ? s.ctx : null;
    const enchimento = el('i');
    if (ctx) enchimento.style.setProperty('--parte', String(Math.min(1, (ctx.pct || 0) / 100)));
    const feitas = s.tasks.filter((t) => t.status === 'completed').length;
    const copiar = s.cwd ? el('button', { class: 'det-copiar', type: 'button', 'aria-label': 'Copiar o caminho da pasta', onclick: (ev) => copiarTexto(s.cwd, ev.currentTarget) }, icone('copy', 17)) : null;
    corpo.replaceChildren(
      ...[
        ctx
          ? el('section', null, el('h3', { text: 'Contexto da conversa' }), el('p', { class: 'det-numero' }, el('b', { text: `${Math.round(ctx.pct || 0)}%` }), ` ${compacto.format(ctx.in)} de ${compacto.format(ctx.size)} tokens, cabem mais ${compacto.format(Math.max(0, ctx.size - ctx.in))}`), el('div', { class: 'det-ctx', 'data-alto': (ctx.pct || 0) >= 80 ? 'sim' : 'nao' }, enchimento), (ctx.pct || 0) >= 80 ? el('p', { class: 'nota-leve', text: 'Quase cheio. Em Controles, Compactar conversa libera espaço.' }) : null)
          : null,
        s.tasks.length ? el('section', null, el('h3', { text: `Tarefas: ${feitas} de ${s.tasks.length} feitas` }), el('ol', { class: 'det-tarefas' }, s.tasks.map((t) => el('li', { 'data-s': t.status }, icone(t.status === 'completed' ? 'check-circle' : t.status === 'in_progress' ? 'caret-right' : 'clock', 18), el('span', { text: t.subject }))))) : null,
        soma ? el('section', null, el('h3', { text: 'Tokens da conversa' }), barra, legenda) : null,
        el(
          'section',
          null,
          el('h3', { text: 'Sobre' }),
          el(
            'dl',
            null,
            linha('Agora', s.status === 'working' ? [atividadeDe(s).titulo, atividadeDe(s).detalhe].filter(Boolean).join(': ') : s.status === 'idle' ? 'Esperando sua mensagem' : oQueFaz(s)),
            linha('Conta', conta.nome),
            linha('Agente', agenteDaConta(conta).nome),
            linha('Modelo', nomeModelo(s.model)),
            linha('Esforço', ESFORCOS[s.effort] || s.effort),
            linha('Permissões', s.permMode && nomeDoModo(s.permMode)),
            linha('Pasta', s.cwd, copiar),
            linha('Aberta', s.startedAt && `${haQuanto(s.startedAt)}, às ${fHora.format(s.startedAt)}`),
            linha('Última atividade', s.updatedAt && haQuanto(s.updatedAt)),
            linha('Linhas mudadas', s.lines && (s.lines.add || s.lines.rem) ? `+${s.lines.add} −${s.lines.rem}` : ''),
            linha('Respostas', s.turns || ''),
            linha('Custo equivalente', s.cost ? `US$ ${s.cost.toFixed(2).replace('.', ',')} no preço da API` : ''),
          ),
        ),
        s.links?.length ? el('section', null, el('h3', { text: 'Links na tela' }), el('ul', { class: 'det-links' }, s.links.filter((u) => /^https?:\/\//.test(u)).slice(0, 8).map((u) => el('li', null, el('a', { href: u, target: '_blank', rel: 'noopener noreferrer', text: u }))))) : null,
      ].filter(Boolean),
    );
  }
  return {
    atualizar,
    fechar: () => d.open && d.close(),
    abrir() {
      document.body.append(d);
      marca = '';
      atualizar(sessaoPorId(id));
      d.showModal();
    },
  };
}

// A janela que segura a conta: a de 5 horas, ou a da semana quando e ela que acabou.
const apertado = (c) => (c.usage?.seven_day?.pct >= 100 ? c.usage.seven_day : c.usage?.five_hour);
function ateQuando(u, t) {
  if (u?.pct == null || !(u.resetsAt > t)) return u?.fresh ? 'reiniciou' : 'limite de 5 h';
  if (u.resetsAt - t > 20 * 3600000) return `volta ${fDia.format(u.resetsAt).replace('-feira', '')}`;
  return `${u.pct >= 100 ? 'volta às' : 'até'} ${fHora.format(u.resetsAt)}`;
}
// O que esta acontecendo, em poucas palavras, escrito no ceu da lagoa.
function manchete() {
  if (S.ligado === false) return 'Sem conexão';
  if (!S.pronto || !S.ligado) return 'Conectando';
  const contas = (f) => S.contas.filter((c) => vivas(c.id).some(f));
  const pedem = contas(precisa);
  const trabalham = contas((s) => s.status === 'working');
  if (pedem.length) return pedem.length === 1 ? `${pedem[0].nome} espera você` : `${pedem.length} contas esperam você`;
  if (trabalham.length) return trabalham.length === 1 ? `${trabalham[0].nome} está trabalhando` : `${trabalham.length} contas trabalhando`;
  return S.contas.some((c) => vivas(c.id).length) ? 'Tudo pronto' : 'Lagoa calma';
}

function criarInicio() {
  // A caixa do topo leva para a tela de abrir sessao, onde se escolhe a conta e a pasta.
  const saudacao = el('h2', { 'aria-live': 'polite' });
  const abrir = el('button', { class: 'comecar', type: 'button', 'aria-label': 'Abrir uma conversa nova', onclick: () => (location.hash = '#/nova/_') }, el('span', { text: 'O que vamos fazer?' }), el('i', null, icone('arrow-up', 20)));
  // A lagoa: uma comporta por conta, com o nivel da agua no que resta do limite; embaixo, os numeros (o toque abre o uso).
  const comportas = () => (S.contas.length ? S.contas.map((c) => ({ uso: apertado(c)?.pct || 0, estado: S.ligado ? estadoDaConta(c).bicho : 'dorme', pato: c.pato })) : [{ uso: 0, estado: 'dorme' }]);
  const agua = telaDePixels('lagoa', (g, w, h, t) => pintarLagoa(g, w, h, ceuDeAgora(), comportas(), t, 92, LOCAL.pato !== 'nenhum'), () => LOCAL.pato !== 'parado' && !semMovimento.matches);
  const placas = el('div', { class: 'placas' });
  const inicio = el('section', { class: 'boas-vindas', hidden: true }, abrir);
  const semLigacao = el(
    'div',
    { class: 'faixa-aviso', role: 'alert', hidden: true },
    el('b', { text: 'Sem conexão com o computador' }),
    'Confira se ele está ligado, com o duckV aberto, e se o Tailscale está ativo neste celular. O app continua tentando.',
  );
  const demo = el('div', { class: 'faixa-aviso neutra', hidden: true }, el('b', { text: 'Modo demonstração' }), 'As contas, as conversas e os números desta tela são de mentira.');
  // Sessoes que estavam abertas quando o duckV desligou: Retomar continua cada conversa; nada abre sozinho.
  const retomarTitulo = el('b');
  const retomarQuais = el('span');
  const retomarSim = el('button', { class: 'botao principal', type: 'button', text: 'Retomar' });
  const retomarNao = el('button', { class: 'botao quieto', type: 'button', text: 'Descartar' });
  const retomar = el('div', { class: 'faixa-aviso neutra retomar', 'aria-live': 'polite', hidden: true }, retomarTitulo, retomarQuais, el('div', { class: 'botoes' }, retomarNao, retomarSim));
  const retomarOcupado = (sim) => (retomarSim.disabled = retomarNao.disabled = sim);
  retomarSim.addEventListener('click', () => {
    retomarOcupado(true);
    mandar({ t: 'retomar' }, (erro, r) => {
      retomarOcupado(false);
      if (erro) return avisar(erro);
      const falhas = r.falhas?.length || 0;
      avisar(`${plural(r.instances.length, 'conversa retomada', 'conversas retomadas')}${falhas ? `. ${falhas === 1 ? 'Uma não pôde' : `${falhas} não puderam`} voltar: a conversa não está mais no histórico.` : ''}`);
    });
  });
  retomarNao.addEventListener('click', () => {
    retomarOcupado(true);
    mandar({ t: 'retomarDescartar' }, (erro) => (retomarOcupado(false), erro && avisar(erro)));
  });
  const pedidos = el('div', { class: 'pedidos' });
  const equipes = el('div', { class: 'equipes' });
  const blocosEquipe = new Map();
  // Em andamento: as que pedem voce primeiro, depois as que trabalham. O resto fica em Conversas.
  const lista = listaDeSessoes();
  const todas = el('button', { class: 'ligacao-texto', type: 'button', onclick: () => (location.hash = '#/conversas') });
  const vazio = el('p', { class: 'vazio' });
  const andamentoBloco = el('section', { class: 'bloco-inicio' }, el('div', { class: 'bloco-cab' }, el('h2', { text: 'Conversas abertas' }), todas), lista.raiz, vazio);
  let marcaPlacas = '';
  function desenharPlacas() {
    const t = agora();
    const m = JSON.stringify([S.contas.map((c) => [c.id, c.nome, c.usage, estadoDaConta(c).texto]), Math.floor(t / 60000)]);
    if (m === marcaPlacas) return;
    marcaPlacas = m;
    placas.parentElement.style.setProperty('--contas', String(Math.max(1, S.contas.length)));
    placas.replaceChildren(
      ...S.contas.map((c) => {
        const u = apertado(c);
        return el('button', { type: 'button', 'aria-description': estadoDaConta(c).texto, onclick: () => (location.hash = '#/uso') }, el('b', { text: c.nome }), el('span', { 'data-cheio': u?.pct >= 100 ? 'sim' : 'nao', text: u?.pct == null ? 'sem leitura' : `${Math.floor(u.pct)}% usado` }), el('small', { text: c.usage?.erro === 'login' ? 'saiu do login' : ateQuando(u, t) }));
      }),
    );
    agua.quadro();
  }
  const esqueleto = el('div', { 'aria-hidden': 'true' }, ...[0, 1].map(() => el('div', { class: 'esqueleto' }, el('i'), el('i'), el('i'))));
  const botaoAvisos = el('button', { class: 'botao quieto', type: 'button', onclick: ativarAvisos }, icone('bell', 18), 'Ativar avisos neste celular');
  const notaAvisos = el('p');
  const semTerminal = el('p', { hidden: true });
  const rodape = el('footer', { class: 'rodape' }, botaoAvisos, notaAvisos, semTerminal);
  const opcoes = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Opções', onclick: () => (location.hash = '#/opcoes') }, icone('gear-six', 24));
  const faixa = criarFaixaTela(() => (location.hash = '#/computador'));
  const raiz = el('div', null, el('header', { class: 'topo-lagoa' }, el('div', { class: 'lagoa-rola' }, el('div', null, agua.no, placas)), el('div', { class: 'topo-barra' }, el('h1', { text: 'duckV' }), opcoes), saudacao), faixa.raiz, semLigacao, pedidos, inicio, retomar, equipes, esqueleto, andamentoBloco, demo, rodape);
  // titulo em duas linhas: o ceu cresce com ele em vez de cobrir os patos
  new ResizeObserver(() => raiz.style.setProperty('--titulo', `${saudacao.offsetHeight}px`)).observe(saudacao);

  function avisos() {
    const pode = 'serviceWorker' in navigator && 'PushManager' in window && window.isSecureContext;
    // No iPhone, o Safari so manda avisos para o duckV adicionado a Tela de Inicio (iOS 16.4 ou mais novo).
    const iphoneNoSafari = /iPhone|iPad/.test(navigator.userAgent) && !navigator.standalone;
    if (iphoneNoSafari && window.isSecureContext) {
      botaoAvisos.hidden = true;
      notaAvisos.textContent = 'Para receber avisos no iPhone: toque em Compartilhar, depois em "Adicionar à Tela de Início", e abra o duckV pelo ícone novo.';
    } else if (!pode) {
      botaoAvisos.hidden = true;
      notaAvisos.textContent = 'Avisos com o app fechado só funcionam pelo endereço https do Tailscale.';
    } else if (Notification.permission === 'granted' && localStorage.getItem('avisos') === 'sim') {
      botaoAvisos.hidden = true;
      notaAvisos.textContent = '';
    } else if (Notification.permission === 'denied') {
      botaoAvisos.hidden = true;
      notaAvisos.textContent = 'Os avisos estão bloqueados. Libere as notificações deste site nas configurações do navegador.';
    } else {
      botaoAvisos.hidden = false;
      notaAvisos.textContent = 'Receba um aviso quando uma conta pedir permissão, terminar ou reiniciar o limite.';
    }
  }

  function atualizar() {
    semLigacao.hidden = S.ligado !== false;
    faixa.atualizar();
    demo.hidden = !S.demo;
    const rs = S.retomaveis || [];
    retomar.hidden = !rs.length;
    if (rs.length) {
      retomarTitulo.textContent = `${rs.length === 1 ? 'Uma conversa estava aberta' : `${rs.length} conversas estavam abertas`} quando o duckV desligou`;
      retomarQuais.textContent = `${rs.slice(0, 3).map((r) => `${r.name || pasta(r.cwd) || 'Conversa'} (${contaDe({ account: r.account }).nome})`).join(', ')}${rs.length > 3 ? ` e mais ${rs.length - 3}` : ''}. Retomar continua cada conversa de onde parou.`;
    }
    esqueleto.hidden = S.pronto;
    inicio.hidden = !S.pronto || !S.host.available;
    raiz.style.setProperty('--no-ceu', ceuDeAgora().texto);
    const dito = manchete();
    if (saudacao.textContent !== dito) saudacao.textContent = dito;
    rodape.hidden = !S.pronto;
    sincronizarPedidos(pedidos, pedidosDe(S.sessoes));
    // As equipes vem acima das contas, porque as sessoes delas chegam juntas e se leem juntas.
    sincronizarEquipes(equipes, blocosEquipe);
    // A equipe aberta agora chega um instante depois da resposta: quando o cartao dela existir, a vista vai nele.
    if (equipeFoco && blocosEquipe.has(equipeFoco)) {
      blocosEquipe.get(equipeFoco).raiz.scrollIntoView({ block: 'nearest', behavior: semMovimento.matches ? 'auto' : 'smooth' });
      equipeFoco = null;
    }
    const abertas = abertasEmOrdem();
    // quem ja tem um cartao la em cima nao se repete aqui
    const ss = abertas.filter((s) => !pedidosDe([s]).length);
    andamentoBloco.hidden = !S.pronto;
    lista.atualizar(ss.slice(0, 6));
    todas.textContent = abertas.length > 6 ? `Ver todas (${abertas.length})` : 'Ver todas';
    vazio.hidden = !!abertas.length;
    vazio.textContent = S.host.available ? 'Escreva acima o que precisa: o computador abre a conversa e o agente começa.' : 'Abra o atalho de uma conta no computador e a conversa aparece aqui.';
    desenharPlacas();
    avisos();
    semTerminal.hidden = !S.pronto || S.host.available;
    semTerminal.textContent = 'Abrir conversas pelo celular está desligado: o computador não conseguiu carregar o terminal virtual. Rode a instalação de novo.';
  }
  return { raiz, atualizar };
}

// ------------------------------------------------------------ tela do computador
function criarComputador() {
  const visor = criarTelaViva({ aoMandar: (id) => (location.hash = `#/s/${encodeURIComponent(id)}`) });
  const faixa = criarFaixaTela();
  const registro = registroDaTela();
  const dica = el('p', { class: 'apoio' });
  const fechado = el('div', { class: 'comp-fechado', hidden: true }, icone('monitor', 32), el('h2'), el('p', { class: 'apoio' }));
  const feito = el('details', { class: 'comp-registro' }, el('summary', { text: 'O que foi feito na tela' }), registro.raiz);
  const raiz = el(
    'div',
    { class: 'pagina comp' },
    el('header', { class: 'barra' }, el('h1', { text: 'Computador' })),
    faixa.raiz,
    visor.raiz,
    dica,
    fechado,
    feito,
  );
  let ligado = false;
  return {
    raiz,
    atualizar() {
      faixa.atualizar();
      visor.atualizar();
      registro.atualizar();
      const pode = podeVerTela();
      visor.raiz.hidden = dica.hidden = !pode;
      fechado.hidden = pode || !S.computador;
      if (!pode && S.computador) {
        fechado.children[1].textContent = S.computador.ok ? 'A tela está fechada para celulares' : 'Tela indisponível';
        fechado.children[2].textContent = S.computador.ok ? 'Para abrir, vá até o computador, clique em Computador na lateral do duckV e, na linha deste celular, escolha "Só ver" ou "Ver e controlar". Por segurança, só dá para mudar de lá.' : S.computador.motivo || 'Este computador não permite ver a tela.';
      }
      dica.textContent = podeMexerNaTela() ? 'Na imagem: toque para clicar, segure para o botão direito, deslize para rolar e use dois dedos para ampliar.' : 'Só ver está liberado. Use dois dedos para ampliar.';
      if (pode !== ligado) (ligado = pode) ? visor.ligar() : visor.desligar();
    },
    fechar: () => visor.desligar(),
  };
}

// ------------------------------------------------------------ tela da sessao
function criarMensagem(m, acoes = []) {
  if (m.role === 'sys') return el('div', { class: 'm sys', text: m.text });
  if (m.role === 'image' && /^[0-9a-f]{24}$/.test(m.img || '')) {
    const src = `/api/img/${m.img}`;
    return el('a', { class: `m imagem ${m.via === 'user' ? 'eu' : ''}`, href: src, target: '_blank', rel: 'noopener' }, el('img', { src, alt: 'Imagem da conversa', loading: 'lazy' }));
  }
  if (m.role === 'file') {
    const a = S.arquivos.find((x) => x.id === m.arq);
    return el('a', { class: 'm arquivo', href: a ? `/api/arquivo/${encodeURIComponent(a.id)}` : null, download: a?.nome || '' }, icone('paperclip', 20), el('span', null, el('b', { text: a?.nome || 'Arquivo que não está mais no computador' }), a ? tamanhoLegivel(a.tamanho) : '', m.text ? ` · ${m.text}` : ''));
  }
  if (m.role === 'user') {
    const { texto, itens } = anexosDoTexto(m.text);
    const balao = el('div', { class: 'balao' }, itens.length ? el('div', { class: 'anexos-msg' }, itens.map(anexoNaConversa)) : null, texto ? markdown(texto) : null);
    return comAcoes(el('div', { class: 'm user' }, balao), m, texto ? [['copy', 'Copiar', (b) => copiarTexto(texto, b)], ...acoes] : []);
  }
  return comAcoes(el('div', { class: 'm assistant' }, markdown(m.text)), m, [
    ['copy', 'Copiar', (b) => copiarTexto(m.text || '', b)],
    navigator.share ? ['share-network', 'Compartilhar', () => navigator.share({ text: m.text }).catch(() => {})] : null,
  ]);
}
// A linha de acoes aparece na ultima mensagem de cada lado; nas outras, com um toque nela.
function comAcoes(no, m, acoes) {
  if (!m.id || !acoes.length) return no;
  no.append(acoesDaMensagem(acoes));
  no.addEventListener('click', (ev) => {
    if (!ev.target.closest('a, button') && !String(getSelection())) no.classList.toggle('mostra-acoes');
  });
  return no;
}
const visiveis = (itens) => (LOCAL.ferramentas ? itens : itens.filter((m) => m.role !== 'tool'));

// ------------------------------------------------------------ anexos (o mesmo formato do app do computador)
function anexoNaConversa(a) {
  if (a.imagem) {
    const img = el('img', { src: a.url, alt: a.nome, loading: 'lazy' });
    img.addEventListener('error', () => img.replaceWith(el('span', { class: 'anexo-sumiu', text: `${a.nome} (não está mais no computador)` })), { once: true });
    return el('a', { class: 'anexo-miniatura', href: a.url, target: '_blank', rel: 'noopener', 'aria-label': `Abrir ${a.nome}` }, img);
  }
  return el('a', { class: 'anexo-cartao', href: a.url, download: a.nome }, icone('paperclip', 16), el('span', { text: a.nome }));
}
const tamanhoLegivel = (n) => (n < 1024 ? `${n} B` : n < 1024 * 1024 ? `${Math.round(n / 1024)} KB` : `${(n / 1024 / 1024).toFixed(1).replace('.', ',')} MB`);
const nomeDePrint = (tipo, n) => {
  const h = new Date();
  const p2 = (x) => String(x).padStart(2, '0');
  return `print-${p2(h.getHours())}${p2(h.getMinutes())}${p2(h.getSeconds())}${n ? `-${n}` : ''}.${tipo.split('/')[1].replace('jpeg', 'jpg')}`;
};
// Miniatura pequena feita no proprio aparelho (data: URL), antes mesmo de o arquivo subir.
async function miniatura(arquivo) {
  try {
    const bmp = await createImageBitmap(arquivo);
    const k = Math.min(1, 200 / Math.max(bmp.width, bmp.height));
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(bmp.width * k));
    c.height = Math.max(1, Math.round(bmp.height * k));
    c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
    bmp.close?.();
    return c.toDataURL('image/jpeg', 0.85);
  } catch {
    return null;
  }
}

const TECLAS = [
  // duas fileiras: quatro com nome e cinco com desenho (.teclas em style.css)
  ['esc', 'Esc'],
  ['shift-tab', 'Shift+Tab'],
  ['tab', 'Tab'],
  ['ctrl-c', 'Ctrl+C'],
  ['left', null, 'arrow-left', 'Seta para a esquerda'],
  ['up', null, 'arrow-up', 'Seta para cima'],
  ['down', null, 'arrow-down', 'Seta para baixo'],
  ['right', null, 'arrow-right', 'Seta para a direita'],
  ['enter', null, 'key-return', 'Enter'],
];

// Acoes que apagam ou encerram pedem um segundo toque em vez de abrir um dialogo.
function duasVezes(botao, texto, acao) {
  let armado = null;
  botao.addEventListener('click', () => {
    if (armado) {
      clearTimeout(armado);
      armado = null;
      botao.lastChild.textContent = texto;
      return acao();
    }
    botao.lastChild.textContent = 'Toque de novo para confirmar';
    armado = setTimeout(() => {
      armado = null;
      botao.lastChild.textContent = texto;
    }, 3500);
  });
  return botao;
}

// ------------------------------------------------------------ mudancas (o diff da pasta da sessao)
const numerosDoDiff = (f) =>
  el('span', { class: 'mud-num' }, el('span', { class: 'mais', 'data-zero': String(!f.somadas), text: `+${f.somadas}` }), el('span', { class: 'menos', 'data-zero': String(!f.tiradas), text: `−${f.tiradas}` }));

function vistaDeMudancas(id) {
  let dados = null;
  let carregando = false;
  let erro = '';
  const comentarios = new Map(); // "caminho|t|num" -> { caminho, t, num, x, texto }
  const fechados = new Set();
  const resumo = el('div', { class: 'mud-resumo', role: 'status', 'aria-live': 'polite' });
  const reler = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Ler as mudanças de novo', onclick: () => carregar() }, icone('arrows-clockwise', 22));
  const corpo = el('div', { class: 'mud-corpo' });
  const contagem = el('span', { class: 'mud-pronto' });
  const enviar = el('button', { class: 'botao principal', type: 'button' }, icone('paper-plane-right', 20), el('span'));
  const descartar = el('button', { class: 'botao quieto', type: 'button', text: 'Descartar', onclick: () => (comentarios.clear(), desenhar()) });
  const rodape = el('div', { class: 'mud-rodape', hidden: true }, contagem, el('div', { class: 'mud-rodape-acoes' }, descartar, enviar));
  const raiz = el('div', { class: 'painel mudancas' }, el('div', { class: 'mud-topo' }, resumo, reler), corpo, rodape);

  enviar.addEventListener('click', () => {
    const lista = [...comentarios.values()];
    if (!lista.length) return;
    enviar.disabled = true;
    mandar({ t: 'send', instance: id, text: lista.map(linhaDoComentario).join('\n\n') }, (e) => {
      enviar.disabled = false;
      avisar(e || 'Comentários enviados para a conversa');
      if (e) return;
      comentarios.clear();
      desenhar();
    });
  });

  function carregar() {
    if (carregando) return;
    carregando = true;
    erro = '';
    reler.disabled = true;
    if (!dados) desenhar();
    mandar({ t: 'diff', instance: id }, (e, r) => {
      carregando = false;
      if (e) erro = e;
      else dados = r;
      desenhar();
    });
  }
  const vazio = (ic, titulo, texto, acao) => el('div', { class: 'mud-vazio' }, icone(ic, 32), el('b', { text: titulo }), texto ? el('p', { text: texto }) : null, acao);

  function editor(chave, base, linhaNo, rascunho) {
    corpo.querySelector('.mud-comentar')?.remove();
    const atual = comentarios.get(chave);
    const campoId = `mud-c-${Math.random().toString(36).slice(2, 8)}`;
    const campo = el('textarea', { id: campoId, rows: 3, value: rascunho ?? atual?.texto ?? '' });
    const fechar = () => caixa.remove();
    const salvar = () => {
      const texto = campo.value.trim();
      if (texto) comentarios.set(chave, { ...base, texto });
      else comentarios.delete(chave);
      caixa.remove();
      desenhar();
    };
    const caixa = el(
      'div',
      { class: 'mud-comentar', 'data-chave': chave },
      el('label', { for: campoId, text: `Comentário sobre a linha ${base.num}` }),
      campo,
      el('div', { class: 'mud-comentar-acoes' }, el('button', { class: 'botao quieto', type: 'button', text: 'Cancelar', onclick: fechar }), el('button', { class: 'botao principal', type: 'button', text: atual ? 'Salvar' : 'Adicionar', onclick: salvar })),
    );
    linhaNo.after(caixa);
    if (rascunho == null) caixa.scrollIntoView({ block: 'nearest', behavior: semMovimento.matches ? 'auto' : 'smooth' });
    campo.focus({ preventScroll: true });
  }

  function linhaDoDiff(f, l) {
    const num = l.t === '-' ? l.a : l.n;
    const chave = `${f.caminho}|${l.t}|${num}`;
    const base = { caminho: f.caminho, t: l.t, num, x: l.x };
    const no = el(
      'button',
      { class: 'mud-linha', type: 'button', 'data-t': l.t, 'data-chave': chave, 'aria-label': `${l.t === '+' ? 'Somada' : l.t === '-' ? 'Tirada' : 'Linha'} ${num}: ${l.x.trim() || 'vazia'}. Comentar` },
      el('span', { class: 'n', text: num ?? '' }),
      el('span', { class: 's', 'aria-hidden': 'true', text: l.t === ' ' ? '' : l.t === '+' ? '+' : '−' }),
      el('code', { text: l.x || ' ' }),
    );
    no.addEventListener('click', () => editor(chave, base, no));
    no.reabrir = (texto) => editor(chave, base, no, texto);
    const feito = comentarios.get(chave);
    if (!feito) return [no];
    return [
      no,
      el(
        'div',
        { class: 'mud-comentario' },
        el('p', { text: feito.texto }),
        el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Editar este comentário', onclick: () => editor(chave, base, no) }, icone('pencil-simple', 20)),
        el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Tirar este comentário', onclick: () => (comentarios.delete(chave), desenhar()) }, icone('x', 20)),
      ),
    ];
  }

  function arquivo(f) {
    const fechado = fechados.has(f.caminho);
    const cab = el(
      'button',
      { class: 'mud-arquivo-cab', type: 'button', 'aria-expanded': String(!fechado) },
      icone(fechado ? 'caret-right' : 'caret-down', 18),
      el('span', { class: 'caminho', text: f.caminho }),
      ESTADO_ARQUIVO[f.estado] ? el('span', { class: 'mud-estado', text: ESTADO_ARQUIVO[f.estado] }) : null,
      numerosDoDiff(f),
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
      else conteudo = el('div', { class: 'mud-trechos' }, ...f.trechos.flatMap((h) => [el('div', { class: 'mud-cab', text: tituloDoTrecho(h.cab) }), ...h.linhas.flatMap((l) => linhaDoDiff(f, l))]));
    }
    return el('section', { class: 'mud-arquivo', 'data-caminho': f.caminho }, cab, conteudo);
  }

  function rodapeDe() {
    const n = comentarios.size;
    const s = S.sessoes.find((x) => x.id === id);
    rodape.hidden = !n;
    contagem.textContent = s && !s.canSend ? 'Esta conversa não recebe mensagens agora.' : plural(n, 'comentário pronto', 'comentários prontos');
    enviar.lastChild.textContent = n === 1 ? 'Enviar 1 comentário' : `Enviar ${n} comentários`;
    enviar.disabled = !s?.canSend;
  }

  function desenhar() {
    const rolagem = corpo.scrollTop;
    const aberto = corpo.querySelector('.mud-comentar');
    const escrevendo = aberto && { chave: aberto.dataset.chave, texto: aberto.querySelector('textarea').value };
    rodapeDe();
    reler.disabled = carregando;
    if (!dados) {
      resumo.textContent = carregando ? 'Lendo as mudanças' : '';
      const semRede = /Sem conexão/.test(erro);
      corpo.replaceChildren(
        erro
          ? vazio('warning', semRede ? 'Sem conexão com o computador' : 'Não deu para ler as mudanças', semRede ? 'Assim que o celular reconectar, tente de novo.' : erro, el('button', { class: 'botao', type: 'button', onclick: () => carregar() }, icone('arrows-clockwise', 20), 'Tentar de novo'))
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
    resumo.replaceChildren(el('b', { text: fs.length ? plural(fs.length, 'arquivo mudou', 'arquivos mudaram') : 'Nada mudou' }), fs.length ? numerosDoDiff(dados) : '');
    if (dados.erro) return corpo.replaceChildren(vazio('warning', 'O git não respondeu', dados.erro));
    if (!fs.length) return corpo.replaceChildren(vazio('check', 'Nada mudou desde o último commit', 'Quando o agente mexer em algum arquivo desta pasta, a mudança aparece aqui.'));
    const irPara = (f) => {
      fechados.delete(f.caminho);
      desenhar();
      [...corpo.querySelectorAll('.mud-arquivo')].find((x) => x.dataset.caminho === f.caminho)?.scrollIntoView({ block: 'start', behavior: semMovimento.matches ? 'auto' : 'smooth' });
    };
    const lista = el(
      'ul',
      { class: 'mud-lista', 'aria-label': 'Arquivos que mudaram' },
      fs.map((f) => el('li', null, el('button', { type: 'button', onclick: () => irPara(f) }, el('span', { class: 'caminho', text: f.caminho }), ESTADO_ARQUIVO[f.estado] ? el('span', { class: 'mud-estado', text: ESTADO_ARQUIVO[f.estado] }) : null, numerosDoDiff(f)))),
    );
    corpo.replaceChildren(...[lista, dados.grande ? el('p', { class: 'mud-aviso', text: 'O diff inteiro é grande demais: alguns arquivos aparecem só com os números.' }) : null, ...fs.map(arquivo)].filter(Boolean));
    corpo.scrollTop = rolagem;
    if (escrevendo) [...corpo.querySelectorAll('.mud-linha')].find((x) => x.dataset.chave === escrevendo.chave)?.reabrir(escrevendo.texto);
  }
  return {
    raiz,
    carregar,
    rodape: rodapeDe,
    get carregado() {
      return !!dados;
    },
  };
}

// ------------------------------------------------------------ busca na conversa
// O botao de lupa da sessao abre a barra: contador e anterior/proximo. Os achados ficam marcados com a
// Custom Highlight API onde o navegador tem; nos outros, o contador e a rolagem continuam valendo.
function buscaNaConversa(conversa) {
  const campo = el('input', { type: 'search', placeholder: 'Buscar na conversa', 'aria-label': 'Buscar na conversa', enterKeyHint: 'search', spellcheck: false });
  const contador = el('span', { class: 'busca-contador', role: 'status', 'aria-live': 'polite' });
  const anterior = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Achado anterior', onclick: () => ir(-1) }, icone('caret-up', 22));
  const proximo = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Próximo achado', onclick: () => ir(1) }, icone('caret-down', 22));
  const fechar = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Fechar a busca', onclick: () => obj.fechar() }, icone('x', 22));
  const raiz = el('div', { class: 'busca-conversa', role: 'search', hidden: true }, campo, contador, anterior, proximo, fechar);
  let achados = [];
  let atual = -1;
  const temApi = typeof CSS !== 'undefined' && 'highlights' in CSS && typeof Highlight === 'function';
  function procurar(manter) {
    const q = campo.value.trim().toLocaleLowerCase('pt-BR');
    const antes = achados[atual];
    achados = [];
    if (q) {
      const andar = document.createTreeWalker(conversa, NodeFilter.SHOW_TEXT);
      for (let no = andar.nextNode(); no; no = andar.nextNode()) {
        const pai = no.parentElement;
        if (!pai || pai.closest('button, .vazio')) continue;
        const t = no.data.toLocaleLowerCase('pt-BR');
        for (let i = t.indexOf(q); i >= 0; i = t.indexOf(q, i + q.length)) {
          const r = new Range();
          r.setStart(no, i);
          r.setEnd(no, i + q.length);
          achados.push(r);
        }
      }
    }
    const mesmo = manter && antes ? achados.findIndex((r) => r.startContainer === antes.startContainer && r.startOffset === antes.startOffset) : -1;
    atual = mesmo >= 0 ? mesmo : achados.length - 1;
    pintarAchados(mesmo < 0);
  }
  function pintarAchados(rolar) {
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
    pintarAchados(true);
  }
  let espera = null;
  campo.addEventListener('input', () => {
    clearTimeout(espera);
    espera = setTimeout(() => procurar(false), 120);
  });
  campo.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter') return ev.preventDefault(), ir(ev.shiftKey ? -1 : 1);
    if (ev.key === 'Escape') return ev.preventDefault(), obj.fechar();
  });
  const obj = {
    raiz,
    get aberta() {
      return !raiz.hidden;
    },
    abrir() {
      raiz.hidden = false;
      campo.focus();
      if (campo.value) procurar(false);
    },
    fechar() {
      raiz.hidden = true;
      achados = [];
      atual = -1;
      if (temApi) {
        CSS.highlights.delete('busca');
        CSS.highlights.delete('busca-atual');
      }
    },
    refazer() {
      if (!raiz.hidden && campo.value.trim()) procurar(true);
    },
  };
  return obj;
}

// O que ainda nao foi enviado em cada conversa: ir ate a tela do computador e voltar nao perde nada.
const naoEnviado = new Map(); // sessao -> { texto, anexos, tela }

function criarSessao(id, abaInicial) {
  const guardado = naoEnviado.get(id);
  let aba = abaInicial || 'conversa'; // conversa | mudancas | controles | terminal (a tela do terminal fica dentro de Controles)
  const titulo = el('h1');
  const onde = el('button', { class: 'onde', type: 'button', onclick: () => detalhes.abrir() }, el('span'), icone('caret-down', 14));

  // --- abas
  const botoesAba = {};
  const abas = el('div', { class: 'abas', role: 'tablist', 'aria-label': 'Partes da conversa' });
  for (const [chave, rotulo, ic] of [['conversa', 'Conversa', 'chat-text'], ['mudancas', 'Mudanças', 'git-diff'], ['controles', 'Controles', 'sliders-horizontal']]) {
    const b = el('button', { type: 'button', role: 'tab', id: `aba-${chave}`, 'aria-controls': 'painel-sessao', onclick: () => trocarAba(chave) }, icone(ic, 18), rotulo);
    botoesAba[chave] = b;
    abas.append(b);
  }

  // --- conversa
  // O que mais se olha, numa linha; o toque abre tudo o que o computador sabe da sessao.
  const fichas = el('span', { class: 'fichas' });
  const info = el('button', { class: 's-info', type: 'button', 'aria-label': 'Ver os detalhes da conversa', onclick: () => detalhes.abrir() }, fichas, icone('info', 20));
  const detalhes = folhaDeDetalhes(id);
  const conversa = el('div', { class: 'conversa', role: 'log', 'aria-label': 'Conversa', tabIndex: 0 });
  const mandarDeNovo = (texto) => {
    const respondeu = fim.mandou(texto);
    mandar({ t: 'send', instance: id, text: texto }, (erro) => {
      respondeu(erro);
      if (erro) (devolver(texto), avisar(erro));
    });
  };
  // "Mandar de novo", depois de um erro, repete a sua ultima mensagem
  const fim = fimDaConversa(conversa, { curto: true, reenviar: () => mandarDeNovo((S.conversa || []).filter((m) => m.role === 'user').at(-1)?.text || 'Continue de onde parou.') });
  const acoesDaSua = (m) =>
    sessao()?.canSend
      ? [
          ['pencil-simple', 'Editar e mandar de novo', () => ((campo.value = m.text), ajustarAltura(), campo.focus())],
          ['repeat', 'Mandar de novo', () => mandarDeNovo(m.text)],
        ]
      : [];
  const escritor = escritorDaConversa(fim, (m) => criarMensagem(m, acoesDaSua(m)));
  const busca = buscaNaConversa(conversa);
  const tela = telaNaConversa({
    classe: 'chip-tela',
    rotulos: ['Tela', 'Tela'],
    aberta: guardado?.tela,
    aoFoto: (a) => (anexos.length < 10 ? (anexos.push(a), desenharAnexos()) : (avisar('Até 10 anexos por mensagem.'), false)),
    aoExpandir: () => (location.hash = '#/computador'),
  });
  const painelConversa = el('div', { class: 'painel' }, el('div', null, info, tela.painel, busca.raiz), conversa);
  const botaoBusca = el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Buscar na conversa', onclick: () => (busca.aberta ? busca.fechar() : busca.abrir()) }, icone('magnifying-glass', 22));

  // --- mudancas: o diff da pasta, lido ao abrir a aba e de novo quando o agente termina um turno
  const mudancas = vistaDeMudancas(id);
  let statusAntes = null;

  // --- tela do terminal (recurso avancado, dentro de Controles)
  const pre = el('pre', { class: 'terminal', 'aria-label': 'Tela do terminal da conversa', role: 'img' });
  const cursor = el('div', { class: 'cursor', hidden: true });
  const caixaTerminal = el('div', { class: 'terminal-caixa' }, pre, cursor);
  const teclas = el(
    'div',
    { class: 'teclas', role: 'group', 'aria-label': 'Teclas do terminal' },
    TECLAS.map(([tecla, texto, ic, rotulo]) =>
      el('button', { class: 'botao', type: 'button', 'aria-label': rotulo || texto, onclick: () => mandar({ t: 'key', instance: id, key: tecla }, (erro) => erro && avisar(erro)) }, ic ? icone(ic, 18) : texto),
    ),
  );
  // o corretor trocaria comandos e codigos; o Enter do teclado manda, como num terminal
  const digitado = el('input', { type: 'text', class: 'campo-terminal', placeholder: 'Comando, código ou resposta', 'aria-label': 'Digitar no terminal', autocomplete: 'off', autocapitalize: 'off', enterKeyHint: 'send' });
  digitado.setAttribute('autocorrect', 'off');
  digitado.setAttribute('spellcheck', 'false');
  const digitar = (ev) => {
    ev.preventDefault();
    const text = digitado.value.trim();
    if (text) mandar({ t: 'digitar', instance: id, text }, (erro) => (erro ? avisar(erro) : (digitado.value = '')));
  };
  const painelTerminal = el('div', { class: 'painel do-terminal' }, caixaTerminal, teclas, el('form', { class: 'digitar-terminal', onsubmit: digitar }, digitado, el('button', { class: 'botao principal', type: 'submit', 'aria-label': 'Digitar e apertar Enter' }, icone('arrow-up', 20))));

  // --- controles
  const painelControles = el('div', { class: 'painel rola' });

  const corpo = el('div', { id: 'painel-sessao', role: 'tabpanel', class: 'corpo' });
  const pedidos = el('div', { class: 'pedidos' });
  const campo = el('textarea', { rows: 1, 'aria-label': 'Mensagem para o Claude' });
  campo.value = guardado?.texto || '';
  const enviar = el('button', { class: 'botao principal enviar', type: 'submit', 'aria-label': 'Enviar', onpointerdown: (ev) => ev.preventDefault(), onclick: () => enviar.dataset.modo === 'parar' && tecla('esc', 'Interrompido') }, icone('arrow-up', 20));
  const nota = el('p', { class: 'nota' });
  // O + junta o que nao precisa ficar a vista: anexar, comandos e mensagens prontas. O seletor abre Fotos, Camera ou Arquivos (no iPhone e no Android); colar uma imagem tambem anexa.
  const anexar = el('button', { class: 'botao anexar', type: 'button', 'aria-label': 'Anexar, comandos e mensagens prontas', onclick: () => folhaMais() }, icone('plus', 22));
  const escolherArquivo = el('input', { type: 'file', hidden: true, multiple: true });
  const prontos = el('div', { class: 'anexos-prontos', role: 'list', 'aria-label': 'Anexos desta mensagem', hidden: true });
  const sugestoes = el('ul', { class: 'sugestoes', role: 'listbox', 'aria-label': 'Arquivos da pasta', hidden: true });
  const trocarModelo = el('button', { class: 'chip-modelo', type: 'button', onclick: () => folhaDoModelo(sessao()) }, el('span'), icone('caret-down', 14));
  const form = el('form', { class: 'escrever' }, sugestoes, prontos, campo, el('div', { class: 'escrever-barra' }, anexar, trocarModelo, enviar), escolherArquivo);
  const filaMsgs = filaDeMensagens(id, { aoTirar: fim.tirouDaFila, verTerminal: () => trocarAba('terminal') });
  const baixo = el('div', { class: 's-baixo' }, pedidos, nota, filaMsgs.raiz, form);
  const raiz = el(
    'div',
    { class: 's-tela' },
    el('header', { class: 's-topo' }, el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Voltar para as contas', onclick: () => (location.hash = '') }, icone('arrow-left', 24)), el('div', null, titulo, onde), tela.botao, botaoBusca),
    abas,
    corpo,
    baixo,
  );

  const sessao = () => S.sessoes.find((x) => x.id === id);
  const textoVazio = (s) =>
    s?.hosted
      ? 'A conversa aparece aqui depois da sua primeira mensagem. Se o Claude Code perguntar algo ao abrir, a pergunta surge logo abaixo, com botões.'
      : 'As mensagens aparecem aqui assim que a conversa começar.';
  const enviarTexto = (texto, ok) => mandar({ t: 'send', instance: id, text: texto }, (erro) => avisar(erro || ok));
  // Modelo e esforco a um toque da caixa de mensagem, sem passar por Controles.
  function folhaDoModelo(s) {
    if (!s) return;
    // os outros agentes so trocam de modelo e de modo abrindo outra sessao
    const ag = agenteDaConta(contaDe(s));
    if (!s.hosted || ag.id !== 'claude') return detalhes.abrir();
    const atual = String(s.model || '').toLowerCase();
    const recado = el('p', { class: 'ajuda', role: 'status', text: s.status === 'working' ? 'Modelo e esforço mudam quando ele terminar esta tarefa.' : 'Vale para esta conversa, a partir da próxima mensagem.' });
    // A folha continua aberta: da para trocar modelo, esforco e modo numa ida so.
    const opcao = (texto, marcado, pedido, aviso) => {
      const b = el('button', { class: 'folha-opcao', type: 'button', role: 'radio' }, el('span', { class: 'folha-marca', 'aria-hidden': 'true' }), el('b', { text: texto }));
      const marcar = (sim) => (b.setAttribute('aria-checked', String(sim)), b.firstChild.replaceChildren(...(sim ? [icone('check', 20)] : [])));
      b.marcar = marcar;
      marcar(marcado);
      b.addEventListener('click', () => {
        const antes = [...b.parentElement.children].find((o) => o.getAttribute('aria-checked') === 'true');
        for (const o of b.parentElement.children) o.marcar(o === b);
        mandar({ instance: id, ...pedido }, (erro) => {
          recado.textContent = erro || aviso;
          if (erro) (marcar(false), antes?.marcar(true));
        });
      });
      return b;
    };
    const d = el(
      'dialog',
      { class: 'folha', 'aria-label': 'Modelo, esforço e permissões' },
      el('div', { class: 'folha-alca', 'aria-hidden': 'true' }),
      el('h2', { text: 'Modelo' }),
      recado,
      el('div', { class: 'folha-lista em-linha', role: 'radiogroup', 'aria-label': 'Modelo' }, S.host.models.map((m) => opcao(MODELOS[m] || m, atual.includes(m) && m !== 'opusplan', { t: 'send', text: `/model ${m}` }, `Modelo trocado para ${MODELOS[m] || m}`))),
      el('h2', { class: 'folha-outro', text: 'Esforço de raciocínio' }),
      el('div', { class: 'folha-lista em-linha', role: 'radiogroup', 'aria-label': 'Esforço de raciocínio' }, S.host.efforts.map((e) => opcao(ESFORCOS[e] || e, s.effort === e, { t: 'send', text: `/effort ${e}` }, `Esforço trocado para ${ESFORCOS[e] || e}`))),
      el('h2', { class: 'folha-outro', text: 'Permissões' }),
      el('div', { class: 'folha-lista em-linha', role: 'radiogroup', 'aria-label': 'Permissões' }, ag.modos.map((m) => opcao(m.rotulo, (s.permMode || 'default') === (m.id === 'manual' ? 'default' : m.id), { t: 'modo', mode: m.id }, `Permissões: ${m.rotulo}`))),
    );
    d.addEventListener('click', (ev) => ev.target === d && d.close());
    d.addEventListener('close', () => setTimeout(() => d.remove(), 260));
    document.body.append(d);
    d.showModal();
  }
  const pintarEnviar = () => {
    const tem = campo.value.trim() || anexos.some((a) => a.caminho);
    const s = sessao();
    modoDoEnviar(enviar, !tem && !!s?.hosted && s.status === 'working');
    enviar.disabled = !s?.canSend || (enviar.dataset.modo !== 'parar' && !tem);
  };
  const tecla = (k, ok) => mandar({ t: 'key', instance: id, key: k }, (erro) => (erro ? avisar(erro) : ok && avisar(ok)));

  const ajustarAltura = () => {
    const alto = vista?.height || window.innerHeight; // com o teclado aberto, menos linhas: sobra lugar para o pedido
    campo.style.height = 'auto';
    campo.style.height = `${Math.min(campo.scrollHeight, alto * (alto < 560 ? 0.24 : 0.34))}px`;
    pintarEnviar();
  };
  // "@" cita um arquivo da pasta da sessao: a lista aparece acima da caixa enquanto se digita.
  let pedidoArquivos = 0;
  let esperaArquivos = null;
  const citacao = () => {
    const antes = campo.value.slice(0, campo.selectionStart);
    const m = /(^|\s)@([^\s@]*)$/.exec(antes);
    return m ? { ini: antes.length - m[2].length - 1, q: m[2] } : null;
  };
  function citar(caminho) {
    const cit = citacao();
    if (!cit) return;
    const texto = `@${caminho} `;
    campo.value = campo.value.slice(0, cit.ini) + texto + campo.value.slice(campo.selectionStart);
    const pos = cit.ini + texto.length;
    campo.focus();
    campo.setSelectionRange(pos, pos);
    sugestoes.hidden = true;
    ajustarAltura();
  }
  // "/" no comeco da mensagem lista os comandos, as skills e os comandos personalizados desta sessao.
  let comandos = null;
  function sugerirComandos() {
    const q = /^\/(\S*)$/.exec(campo.value)?.[1];
    if (q == null) return false;
    if (!comandos) {
      comandos = []; // ja pediu
      mandar({ t: 'comandos', instance: id }, (erro, r) => {
        if (erro) return void (comandos = null); // tenta de novo na proxima letra
        comandos = (r.itens || []).filter((c) => !c.bloqueado);
        sugerirComandos();
      });
    }
    const itens = (comandos || []).filter((c) => semAcento(c.nome).includes(semAcento(q))).sort((a, b) => b.nome.startsWith(`/${q}`) - a.nome.startsWith(`/${q}`)).slice(0, 30);
    sugestoes.hidden = !itens.length;
    sugestoes.replaceChildren(
      ...itens.map((c) =>
        el('li', { role: 'option' }, el('button', { type: 'button', onpointerdown: (ev) => ev.preventDefault(), onclick: () => ((campo.value = `${c.nome} `), (sugestoes.hidden = true), campo.focus(), ajustarAltura()) }, el('b', { text: c.nome }), el('span', { text: c.desc || c.origem || '' }))),
      ),
    );
    return true;
  }
  const abrirComandos = () => {
    if (!campo.value.trim()) campo.value = '/';
    campo.focus();
    ajustarAltura();
    if (!sugerirComandos()) avisar('Os comandos vão no começo da mensagem.');
  };
  function folhaMais() {
    const opcao = (ic, texto, acao) => el('button', { class: 'folha-opcao', type: 'button', onclick: () => (d.close(), acao()) }, el('span', { class: 'folha-marca', 'aria-hidden': 'true' }, icone(ic, 20)), el('b', { text: texto }));
    const d = el(
      'dialog',
      { class: 'folha', 'aria-label': 'Anexar, comandos e mensagens prontas' },
      el('div', { class: 'folha-alca', 'aria-hidden': 'true' }),
      el('div', { class: 'folha-lista' }, opcao('paperclip', 'Foto ou arquivo', () => escolherArquivo.click()), opcao('terminal-window', 'Comandos do agente', abrirComandos)),
      S.prefs.rapidas.length ? el('h2', { class: 'folha-outro', text: 'Mensagens prontas' }) : null,
      S.prefs.rapidas.length ? el('p', { class: 'ajuda', text: 'Um toque envia.' }) : null,
      el('div', { class: 'folha-lista' }, S.prefs.rapidas.map((r) => opcao('arrow-up', r, () => mandarDeNovo(r)))),
    );
    d.addEventListener('click', (ev) => ev.target === d && d.close());
    d.addEventListener('close', () => setTimeout(() => d.remove(), 260));
    document.body.append(d);
    d.showModal();
  }
  function sugerirArquivos() {
    const cit = citacao();
    clearTimeout(esperaArquivos);
    if (sugerirComandos()) return;
    if (!cit) return void (sugestoes.hidden = true);
    esperaArquivos = setTimeout(() => {
      const n = ++pedidoArquivos;
      mandar({ t: 'arquivos', instance: id, q: cit.q }, (erro, r) => {
        if (n !== pedidoArquivos || !citacao()) return;
        const itens = erro ? [] : (r.itens || []).slice(0, 8);
        sugestoes.hidden = !itens.length;
        sugestoes.replaceChildren(
          ...itens.map((c) => {
            const corte = c.lastIndexOf('/');
            // pointerdown sem foco: a caixa de mensagem nao perde o teclado ao escolher
            return el(
              'li',
              { role: 'option' },
              el('button', { type: 'button', onpointerdown: (ev) => ev.preventDefault(), onclick: () => citar(c) }, el('b', { text: corte >= 0 ? c.slice(corte + 1) : c }), el('span', { text: corte >= 0 ? c.slice(0, corte) : 'na raiz da pasta' })),
            );
          }),
        );
      });
    }, 150);
  }
  // Historico: com a caixa vazia, as setas para cima e para baixo trazem o que voce ja mandou nesta sessao.
  let passoHistorico = -1;
  const historico = () => {
    const lista = [];
    for (const m of S.conversa || []) {
      const t = m.role === 'user' ? anexosDoTexto(m.text).texto.trim() : '';
      if (t && lista[lista.length - 1] !== t) lista.push(t);
    }
    return lista.reverse();
  };
  campo.addEventListener('input', () => {
    ajustarAltura();
    passoHistorico = -1;
    sugerirArquivos();
  });
  campo.addEventListener('blur', () => setTimeout(() => (sugestoes.hidden = true), 150));
  campo.addEventListener('keydown', (ev) => {
    if (ev.key === 'Enter' && (ev.ctrlKey || ev.metaKey)) form.requestSubmit();
    if (ev.key === 'Escape') sugestoes.hidden = true;
    if ((ev.key === 'ArrowUp' || ev.key === 'ArrowDown') && !ev.shiftKey && !ev.altKey && sugestoes.hidden) {
      const lista = historico();
      if (campo.value && !(passoHistorico >= 0 && campo.value === lista[passoHistorico])) return;
      const novo = Math.max(-1, Math.min(lista.length - 1, passoHistorico + (ev.key === 'ArrowUp' ? 1 : -1)));
      if (novo === passoHistorico) return;
      ev.preventDefault();
      passoHistorico = novo;
      campo.value = novo === -1 ? '' : lista[novo];
      ajustarAltura();
    }
  });
  // O computador recusou: o texto volta para a caixa, junto do que ja foi escrito depois. Com a tela fechada, fica guardado.
  function devolver(texto, vao = []) {
    const junto = (depois) => [texto, depois].filter(Boolean).join('\n\n');
    const g = naoEnviado.get(id);
    if (!raiz.isConnected && g) return naoEnviado.set(id, { ...g, texto: junto(g.texto), anexos: [...vao, ...g.anexos] });
    campo.value = junto(campo.value);
    anexos = [...vao, ...anexos];
    desenharAnexos();
    ajustarAltura();
  }
  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    if (anexos.some((a) => a.estado === 'enviando')) return avisar('Espere os anexos terminarem de subir.');
    const vao = anexos.filter((a) => a.caminho);
    // Os caminhos vao no fim, um por linha: o agente le os arquivos e a conversa mostra a miniatura.
    const texto = [campo.value.trim(), vao.map((a) => a.caminho).join('\n')].filter(Boolean).join('\n\n');
    if (!texto) return;
    // A mensagem aparece na conversa na hora. Se o computador recusar, ela volta para a caixa.
    const escrito = campo.value;
    const respondeu = fim.mandou(texto);
    campo.value = '';
    passoHistorico = -1;
    sugestoes.hidden = true;
    anexos = anexos.filter((a) => !vao.includes(a));
    desenharAnexos();
    ajustarAltura();
    mandar({ t: 'send', instance: id, text: texto }, (erro) => {
      respondeu(erro);
      if (erro) (devolver(escrito, vao), avisar(erro));
    });
  });

  // --- anexos: sobem na hora e aparecem como miniatura acima da caixa; o caminho so vai ao enviar
  const daTela = pegarFotoDaTela(id);
  let anexos = [...(guardado?.anexos || []), ...(daTela ? [daTela] : [])];
  function desenharAnexos() {
    pintarEnviar();
    prontos.hidden = !anexos.length;
    prontos.replaceChildren(
      ...anexos.map((a) => {
        const tirar = el('button', { class: 'anexo-tirar', type: 'button', 'aria-label': `Tirar ${a.nome}`, onclick: () => ((anexos = anexos.filter((x) => x !== a)), desenharAnexos()) }, icone('x', 16));
        const situacao = a.estado === 'enviando' ? 'Enviando…' : a.estado === 'erro' ? a.erro : tamanhoLegivel(a.tamanho);
        return a.previa
          ? el('div', { class: 'anexo-item imagem', role: 'listitem', 'data-estado': a.estado, 'aria-label': `${a.nome}, ${situacao}` }, el('img', { src: a.previa, alt: '' }), tirar)
          : el('div', { class: 'anexo-item arquivo', role: 'listitem', 'data-estado': a.estado }, icone('paperclip', 18), el('span', { class: 't' }, el('b', { text: a.nome }), el('span', { text: situacao })), tirar);
      }),
    );
  }
  desenharAnexos();
  async function anexarArquivos(arquivos, colado = false) {
    if (anexos.length + arquivos.length > 10) {
      avisar('Até 10 anexos por mensagem.');
      arquivos = arquivos.slice(0, Math.max(0, 10 - anexos.length));
    }
    await Promise.all(
      arquivos.map(async (f, i) => {
        if (f.size > 25 * 1024 * 1024) return avisar(`${f.name}: grande demais (máximo de 25 MB).`);
        const imagem = /^image\/(png|jpe?g|gif|webp|bmp)$/.test(f.type);
        const nome = colado && imagem ? nomeDePrint(f.type, arquivos.length > 1 ? i + 1 : 0) : f.name;
        const a = { nome, tamanho: f.size, previa: null, estado: 'enviando', caminho: null };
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
          Object.assign(a, { estado: 'pronto', caminho: j.caminho });
        } catch (e) {
          Object.assign(a, { estado: 'erro', erro: e.message === 'Failed to fetch' || e.message === 'Load failed' ? 'Sem conexão' : e.message });
          avisar(`Não consegui anexar ${nome}: ${a.erro}`);
        }
        if (anexos.includes(a)) desenharAnexos();
      }),
    );
  }
  escolherArquivo.addEventListener('change', () => {
    anexarArquivos([...escolherArquivo.files]);
    escolherArquivo.value = '';
  });
  campo.addEventListener('paste', (ev) => {
    const fs = [...(ev.clipboardData?.files || [])];
    if (fs.length) {
      ev.preventDefault();
      anexarArquivos(fs, true);
    }
  });

  // --- terminal: mede quantas colunas e linhas cabem e pede a tela nesse tamanho
  let medida = null;
  let pediuTela = false;
  function medir() {
    const sonda = el('span', { text: 'MMMMMMMMMMMMMMMMMMMM' });
    sonda.style.visibility = 'hidden';
    pre.append(sonda);
    const largo = sonda.offsetWidth;
    sonda.remove();
    if (!largo) return null;
    const estilo = getComputedStyle(pre);
    const lh = parseFloat(estilo.lineHeight) || 15.6;
    const px = parseFloat(estilo.paddingLeft);
    const py = parseFloat(estilo.paddingTop);
    const cw = largo / 20;
    return { cw, lh, px, py, cols: Math.floor((caixaTerminal.clientWidth - 2 * px) / cw), rows: Math.floor((caixaTerminal.clientHeight - 2 * py) / lh) };
  }
  function pedirTela() {
    const s = sessao();
    if (aba !== 'terminal' || !s?.hosted) return;
    medida = medir();
    if (!medida || medida.cols < 20) return;
    pediuTela = true;
    mandar({ t: 'term', instance: id, on: true, cols: medida.cols, rows: medida.rows });
  }
  let medirDepois = null;
  const observador = new ResizeObserver(() => {
    clearTimeout(medirDepois);
    medirDepois = setTimeout(pedirTela, 250);
  });
  observador.observe(caixaTerminal);

  function desenharTerminal() {
    const t = S.tela;
    if (!t || t.instance !== id) return;
    pre.textContent = t.lines.join('\n');
    if (medida) {
      cursor.hidden = false;
      cursor.style.width = `${medida.cw}px`;
      cursor.style.height = `${medida.lh}px`;
      cursor.style.left = `${medida.px + t.cx * medida.cw}px`;
      cursor.style.top = `${medida.py + t.cy * medida.lh}px`;
    }
  }

  function trocarAba(nova) {
    if (aba === 'terminal' && nova !== 'terminal' && pediuTela) {
      mandar({ t: 'term', instance: id, on: false });
      pediuTela = false;
    }
    aba = nova;
    history.replaceState(null, '', `#/s/${encodeURIComponent(id)}${aba === 'conversa' ? '' : `/${aba}`}`);
    atualizar();
    if (aba === 'terminal') document.fonts.ready.then(pedirTela);
    if (aba === 'conversa') fim.rolar();
    if (aba === 'mudancas') mudancas.carregar();
  }

  // --- controles
  let ultimoControle = '';
  const grupo = (tituloGrupo, ...filhos) => el('section', { class: 'grupo' }, el('h2', { text: tituloGrupo }), ...filhos);
  const escolha = (rotuloGrupo, opcoes, aoEscolher) =>
    el(
      'div',
      { class: 'opcoes', role: 'group', 'aria-label': rotuloGrupo },
      opcoes.map(([valor, rotulo, marcado]) => el('button', { class: 'botao', type: 'button', 'aria-pressed': marcado ? 'true' : 'false', text: rotulo, onclick: () => aoEscolher(valor, rotulo) })),
    );
  const ficheiro = (ic, rotulo, valor) => el('div', { class: 'leitura' }, icone(ic, 20), el('span', null, el('span', { class: 'rotulo', text: rotulo }), el('b', { text: valor })));

  function desenharControles(s, conta) {
    const marca = JSON.stringify([s.hosted, s.model, s.effort, s.permMode, s.rodape, s.status === 'ended', S.host.available]);
    if (marca === ultimoControle) return;
    ultimoControle = marca;
    const resumo = el(
      'div',
      { class: 'leituras' },
      ficheiro('cpu', 'Modelo', s.model || 'ainda não informado'),
      ficheiro('brain', 'Esforço', ESFORCOS[s.effort] || s.effort || 'padrão do modelo'),
      ficheiro('shield-check', 'Permissões', nomeDoModo(s.permMode)),
    );
    if (!s.hosted) {
      painelControles.replaceChildren(
        el(
          'div',
          { class: 'ajustes' },
          resumo,
          grupo(
            'Conversa aberta no computador',
            el('p', { class: 'ajuda', text: 'Daqui você conversa, usa as mensagens rápidas e responde pedidos de permissão. Para trocar modelo, esforço e modo, interromper ou encerrar pelo celular, abra a conversa por aqui.' }),
            S.host.available ? el('button', { class: 'botao principal', type: 'button', onclick: () => (location.hash = `#/nova/${encodeURIComponent(conta.id)}`) }, icone('plus', 18), `Nova conversa em ${conta.nome}`) : null,
          ),
        ),
      );
      return;
    }
    const ag = agenteDaConta(conta);
    const claude = ag.id === 'claude';
    const modeloAtual = String(s.model || '').toLowerCase();
    const encerrar = duasVezes(el('button', { class: 'botao bloco perigo', type: 'button' }, icone('power', 22), el('span', { text: 'Encerrar conversa' })), 'Encerrar conversa', () =>
      mandar({ t: 'stop', instance: id }, (erro) => avisar(erro || 'Conversa encerrada')),
    );
    const limpar = duasVezes(el('button', { class: 'botao bloco', type: 'button' }, icone('broom', 22), el('span', { text: 'Limpar conversa' })), 'Limpar conversa', () => enviarTexto('/clear', 'Conversa limpa'));
    painelControles.replaceChildren(
      el(
        'div',
        { class: 'ajustes' },
        resumo,
        grupo(
          'Ações',
          el(
            'div',
            { class: 'blocos' },
            el('button', { class: 'botao bloco', type: 'button', onclick: () => tecla('esc', 'Interrompido') }, icone('hand-palm', 22), el('span', { text: 'Interromper' })),
            el('button', { class: 'botao bloco', type: 'button', onclick: () => enviarTexto('/compact', 'Compactação pedida') }, icone('arrows-in-simple', 22), el('span', { text: 'Compactar conversa' })),
            limpar,
            encerrar,
          ),
          el('p', { class: 'ajuda', text: 'Interromper para só o que ele está fazendo agora. Compactar resume a conversa para sobrar espaço, sem perder o assunto. Limpar faz ele esquecer tudo. Encerrar fecha o agente; dá para continuar depois, no histórico.' }),
        ),
        !claude && grupo('Ajustes desta conversa', el('p', { class: 'ajuda', text: `Para trocar o modelo ou o modo do ${ag.curto}, abra uma conversa nova nesta conta.` })),
        claude && grupo(
          'Modelo',
          escolha(
            'Modelo',
            S.host.models.map((m) => [m, MODELOS[m] || m, modeloAtual.includes(m) && m !== 'opusplan']),
            (m, rotulo) => enviarTexto(`/model ${m}`, `Modelo trocado para ${rotulo}`),
          ),
        ),
        claude && grupo(
          'Esforço de raciocínio',
          escolha(
            'Esforço de raciocínio',
            S.host.efforts.map((e) => [e, ESFORCOS[e] || e, s.effort === e]),
            (e, rotulo) => enviarTexto(`/effort ${e}`, `Esforço trocado para ${rotulo}`),
          ),
        ),
        claude && grupo(
          'Permissões',
          escolha(
            'Permissões',
            ag.modos.map((m) => [m.id, m.rotulo, (s.permMode || 'default') === (m.id === 'manual' ? 'default' : m.id)]),
            (m, rotulo) => mandar({ t: 'modo', instance: id, mode: m }, (erro) => avisar(erro || `Permissões: ${rotulo}`)),
          ),
          s.rodape && el('p', { class: 'ajuda', text: `O Claude Code mostra agora: ${s.rodape}` }),
        ),
        grupo(
          'Avançado',
          el('p', { class: 'ajuda', text: 'A tela crua do Claude Code, com teclas. Serve para as raras perguntas que não viram botão.' }),
          el('button', { class: 'botao quieto', type: 'button', onclick: () => trocarAba('terminal') }, icone('terminal-window', 18), 'Ver a tela do terminal'),
        ),
      ),
    );
  }

  function atualizar() {
    const s = sessao();
    const painel = aba === 'terminal' ? painelTerminal : aba === 'controles' ? painelControles : aba === 'mudancas' ? mudancas.raiz : painelConversa;
    if (corpo.firstChild !== painel) corpo.replaceChildren(painel);
    const abaMarcada = aba === 'terminal' ? 'controles' : aba;
    corpo.setAttribute('aria-labelledby', `aba-${abaMarcada}`);
    for (const [chave, b] of Object.entries(botoesAba)) {
      b.setAttribute('aria-selected', chave === abaMarcada ? 'true' : 'false');
      b.tabIndex = chave === abaMarcada ? 0 : -1;
    }
    if (!s) {
      titulo.textContent = S.pronto ? 'Conversa encerrada' : 'Carregando';
      onde.hidden = true;
      abas.hidden = true;
      corpo.replaceChildren(el('div', { class: 'conversa' }, el('p', { class: 'vazio', text: S.pronto ? 'Essa conversa não está mais aberta no computador.' : 'Buscando a conversa no computador.' })));
      baixo.hidden = true;
      tela.atualizar(false, false);
      return;
    }
    const conta = contaDe(s);
    abas.hidden = false;
    pintar(raiz, conta.cor);
    titulo.textContent = nomeDaSessao(s);
    onde.hidden = false;
    onde.firstChild.textContent = [conta.nome, pasta(s.cwd)].filter((x) => x && x !== nomeDaSessao(s)).join(', ');
    onde.setAttribute('aria-label', `${onde.textContent}. Ver os detalhes da conversa`);
    const viva = s.status !== 'ended';
    if (aba === 'terminal' && !s.hosted) return trocarAba('controles');

    fim.atualizar(s);
    detalhes.atualizar(s);
    // so o que pede atencao: tarefas em andamento e contexto perto do fim. O resto abre no nome da sessao.
    const feitas = s.tasks.filter((t) => t.status === 'completed').length;
    const partes = [
      (s.ctx?.pct ?? 0) >= 80 ? ['gauge', `${Math.round(s.ctx.pct)}% do contexto`, true] : null,
      feitas < s.tasks.length ? ['list-checks', `${feitas} de ${s.tasks.length} tarefas`] : null,
    ].filter(Boolean);
    info.hidden = !partes.length;
    fichas.replaceChildren(...partes.map(([ic, texto, aperta]) => el('span', { 'data-aperta': aperta ? 'sim' : 'nao' }, icone(ic, 16), texto)));
    trocarModelo.firstChild.textContent = [nomeModelo(s.model) || 'Modelo', ESFORCOS[s.effort], s.hosted && (s.permMode || 'default') !== 'default' && agenteDaConta(conta).modos.find((m) => m.id === s.permMode)?.rotulo].filter(Boolean).join(', ');
    trocarModelo.setAttribute('aria-label', `Modelo, esforço e permissões: ${trocarModelo.textContent}`);

    if (aba === 'controles') desenharControles(s, conta);
    else ultimoControle = '';

    const semNada = conversa.querySelector(':scope > .vazio');
    if (semNada) semNada.textContent = textoVazio(s);

    sincronizarPedidos(pedidos, pedidosDe([s]));
    tela.atualizar(aba === 'conversa' && s.status !== 'ended', s.canSend && s.status !== 'ended');
    filaMsgs.desenhar(s);
    if (aba !== 'conversa') filaMsgs.raiz.hidden = true;
    botaoBusca.hidden = aba !== 'conversa';
    // O agente terminou um turno: a aba Mudancas le o diff de novo (e, fora dela, ao abrir).
    const terminouTurno = (statusAntes === 'working' || statusAntes === 'waiting') && s.status !== 'working' && s.status !== 'waiting';
    statusAntes = s.status;
    if (aba === 'mudancas') {
      if (terminouTurno || !mudancas.carregado) mudancas.carregar();
      else mudancas.rodape();
    }
    baixo.hidden = false;
    form.hidden = !viva || aba !== 'conversa';
    campo.disabled = anexar.disabled = !s.canSend;
    pintarEnviar();
    campo.placeholder = !s.canSend ? 'Só leitura' : s.status === 'working' ? 'Próxima mensagem' : `Mensagem para ${agenteDaConta(conta).curto || 'o agente'}`;
    nota.textContent = !viva ? 'Conversa encerrada.' : s.canSend ? '' : 'Esta conversa não recebe mensagens do celular. Abra-a pelo atalho da conta, com o duckV ligado.';
    nota.hidden = !nota.textContent || aba !== 'conversa';
  }

  function desenharConversa(tudo, novas) {
    if (tudo) {
      const itens = visiveis(S.conversa || []);
      escritor.zerar();
      if (itens.length) for (const m of itens.slice(-600)) escritor.por(m, false);
      else fim.por(S.conversa ? el('p', { class: 'vazio', text: textoVazio(sessao()) }) : esqueletoDaConversa());
      fim.chegou(S.conversa || [], true);
      busca.refazer();
      return;
    }
    const itens = visiveis(novas);
    if (itens.length) conversa.querySelector(':scope > .vazio, :scope > .conversa-esqueleto')?.remove();
    for (const m of itens) escritor.por(m, true);
    fim.chegou(novas, false);
    busca.refazer();
  }

  return {
    raiz,
    id,
    atualizar,
    conversa: desenharConversa,
    terminal: desenharTerminal,
    religou: () => aba === 'terminal' && pedirTela(),
    montada: () => {
      ajustarAltura();
      if (aba === 'terminal') document.fonts.ready.then(pedirTela);
    },
    fechar: () => {
      naoEnviado.set(id, { texto: campo.value, anexos: anexos.filter((a) => a.caminho), tela: tela.aberta() });
      tela.desligar();
      fim.fechar();
      detalhes.fechar();
      observador.disconnect();
      if (pediuTela) mandar({ t: 'term', instance: id, on: false });
    },
  };
}

// ------------------------------------------------------------ nova sessao
// "Todas as contas" no lugar de uma conta: a equipe abre uma sessao por conta na mesma pasta.
const TODAS = 'equipe';

function criarNova(contaInicial) {
  let contaId = S.contas.some((c) => c.id === contaInicial) ? contaInicial : contaInicial === TODAS ? TODAS : null;
  const ehTime = () => contaId === TODAS;
  const opcoesConta = el('div', { class: 'opcoes', role: 'radiogroup', 'aria-label': 'Conta' });
  const caminho = el('input', { id: 'nova-pasta', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: 'C:\\projetos\\meu-projeto' });
  const erroPasta = el('p', { class: 'erro', role: 'alert', hidden: true });
  const recentes = el('div', { class: 'recentes' });
  const navegador = el('div', { class: 'navegador', hidden: true });
  const nome = el('input', { id: 'nova-nome', type: 'text', autocomplete: 'off', maxLength: 50 });
  const tarefa = el('textarea', { id: 'nova-tarefa', rows: 4, maxLength: 8000, placeholder: 'Ex.: corrija o teste que está falhando e abra um pull request' });
  const erroTarefa = el('p', { class: 'erro', role: 'alert', hidden: true });
  const ajudaEquipe = el('p', { class: 'ajuda' });
  const modelo = folhaSeletor({ id: 'nova-modelo', rotulo: 'Modelo' });
  const esforco = folhaSeletor({ id: 'nova-esforco', rotulo: 'Esforço', opcoes: [{ v: '', t: 'Padrão do modelo' }] });
  const modo = folhaSeletor({ id: 'nova-modo', rotulo: 'Permissões' });
  const ajudaModo = el('p', { class: 'ajuda' });
  const erroGeral = el('p', { class: 'erro', role: 'alert', hidden: true });
  const abrir = el('button', { class: 'botao principal cheio', type: 'submit', text: 'Começar' });

  const campoDe = (rotulo, alvo, ...resto) => el('div', { class: 'campo' }, el('label', { for: alvo.id, text: rotulo }), alvo, ...resto);
  const campoConta = el('div', { class: 'campo' }, el('span', { class: 'rotulo', text: 'Conta' }), opcoesConta, ajudaEquipe);
  const campoTarefa = campoDe('O que a equipe deve fazer', tarefa, erroTarefa);
  // Uma copia por pato (um worktree do git): cada conta no seu branch, e você junta o melhor no fim.
  let isolar = true;
  const campoCopia = el(
    'label',
    { class: 'marcar campo-copia' },
    caixaMarcar(true, (v) => (isolar = v), 'Uma cópia por pato'),
    el('span', { class: 't' }, el('b', { text: 'Uma cópia por pato' }), el('span', { class: 'ajuda', text: 'Num repositório git, cada conta trabalha no seu branch, numa cópia da pasta, e você junta o melhor depois. Sem git, todas usam a mesma pasta.' })),
  );
  const campoNome = campoDe('Nome da conversa (opcional)', nome);
  const camposDaConta = [campoDe('Modelo', modelo), campoDe('Esforço de raciocínio', esforco), campoDe('Modo de permissão', modo, ajudaModo)];
  const form = el(
    'form',
    { class: 'formulario', noValidate: true },
    campoConta,
    campoDe(
      'Pasta do projeto',
      caminho,
      erroPasta,
      el('button', { class: 'botao quieto', type: 'button', onclick: () => navegar(caminho.value.trim() || S.host.home) }, icone('folder', 18), 'Procurar no computador'),
      navegador,
      recentes,
    ),
    campoTarefa,
    campoCopia,
    campoNome,
    ...camposDaConta,
    el('div', { class: 'campo' }, erroGeral, abrir),
  );
  const raiz = el(
    'div',
    null,
    el(
      'header',
      { class: 's-topo' },
      el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Voltar para as contas', onclick: () => (location.hash = '') }, icone('arrow-left', 24)),
      el('div', null, el('h1', { text: 'Nova conversa' }), el('p', { class: 'onde', text: 'Abre no computador, você comanda daqui.' })),
      el('span'),
    ),
    form,
  );

  modo.addEventListener('change', () => (ajudaModo.textContent = MODOS[modo.value]?.[1] || ''));

  function navegar(dir) {
    mandar({ t: 'ls', path: dir }, (erro, r) => {
      if (erro) {
        navegador.hidden = false;
        navegador.replaceChildren(el('p', { class: 'sem', text: erro }));
        return;
      }
      caminho.value = r.path;
      erroPasta.hidden = true;
      navegador.hidden = false;
      const lista = el(
        'ul',
        null,
        r.parent ? el('li', null, el('button', { type: 'button', onclick: () => navegar(r.parent) }, icone('arrow-elbow-left-up', 18), 'Subir uma pasta')) : null,
        r.dirs.map((d) => el('li', null, el('button', { type: 'button', onclick: () => navegar(r.path + (r.path.endsWith(S.host.sep) ? '' : S.host.sep) + d) }, icone('folder', 18), d))),
      );
      const partes = [el('p', { class: 'onde-estou', text: r.path }), lista];
      if (!r.dirs.length) partes.push(el('p', { class: 'sem', text: 'Esta pasta não tem subpastas. Ela já está escolhida no campo acima.' }));
      navegador.replaceChildren(...partes);
    });
  }

  const nomeDaConta = (id) => S.contas.find((c) => c.id === id)?.nome || id;

  form.addEventListener('submit', (ev) => {
    ev.preventDefault();
    erroGeral.hidden = true;
    erroTarefa.hidden = true;
    const cwd = caminho.value.trim();
    if (!cwd) {
      erroPasta.textContent = 'Escolha a pasta do projeto.';
      erroPasta.hidden = false;
      caminho.focus();
      return;
    }
    // "Todas as contas": o computador abre uma sessao por conta e manda o briefing de equipe em cada uma.
    if (ehTime()) {
      const texto = tarefa.value.trim();
      if (texto.length < 3) {
        erroTarefa.textContent = 'Escreva o que a equipe deve fazer.';
        erroTarefa.hidden = false;
        tarefa.focus();
        return;
      }
      abrir.disabled = true;
      abrir.textContent = 'Abrindo as contas';
      mandar({ t: 'equipe', cwd, texto, isolar }, (erro, r) => {
        abrir.disabled = false;
        rotularBotao();
        if (erro) {
          erroGeral.textContent = erro;
          erroGeral.hidden = false;
          return;
        }
        const abertas = (r.instances || []).length;
        const falhas = r.falhas || [];
        const onde = r.isolamento?.isolado ? 'cada uma no seu branch' : 'na mesma pasta';
        avisar(
          falhas.length
            ? `${plural(abertas, 'conta abriu', 'contas abriram')}. Fora: ${falhas.map((f) => `${nomeDaConta(f.conta)} (${f.erro})`).join('; ')}`
            : `${plural(abertas, 'conta trabalhando', 'contas trabalhando')}, ${onde}`,
        );
        // Volta para o inicio, onde o cartao da equipe mostra os patos das contas juntos.
        equipeFoco = r.equipe || null;
        location.hash = '';
      });
      return;
    }
    abrir.disabled = true;
    abrir.textContent = 'Abrindo';
    const cols = Math.max(40, Math.floor((Math.min(window.innerWidth, 560) - 32) / 7.2));
    mandar({ t: 'start', account: contaId, cwd, name: nome.value.trim(), model: modelo.value, effort: esforco.value || null, mode: modo.value, cols, rows: 30 }, (erro, r) => {
      abrir.disabled = false;
      abrir.textContent = 'Começar';
      if (erro) {
        erroGeral.textContent = erro;
        erroGeral.hidden = false;
        return;
      }
      location.hash = `#/s/${encodeURIComponent(r.instance)}`;
    });
  });

  // Preenche o formulario com o jeito de comecar que a conta tem nas Opcoes.
  function aplicarPadroes() {
    const p = S.contas.find((c) => c.id === contaId)?.padroes || {};
    if (p.model) modelo.value = p.model;
    esforco.value = p.effort || '';
    if (p.mode) modo.value = p.mode;
    ajudaModo.textContent = MODOS[modo.value]?.[1] || '';
    if (p.cwd && !caminho.value.trim()) caminho.value = p.cwd;
  }

  // O botao diz quantas contas entram quando a escolha e a equipe.
  function rotularBotao() {
    abrir.textContent = ehTime() ? `Abrir com ${contasDaEquipe().length} contas` : 'Começar';
  }

  // Na equipe, a tarefa e obrigatoria e cada conta abre com os padroes dela: nome, modelo, esforco e
  // modo saem de cena.
  function mostrarCampos() {
    const time = ehTime();
    campoTarefa.hidden = !time;
    campoCopia.hidden = !time;
    campoNome.hidden = time;
    for (const c of camposDaConta) c.hidden = time;
    const nomes = contasDaEquipe().map((c) => c.nome);
    ajudaEquipe.hidden = !time;
    ajudaEquipe.textContent = time
      ? `${nomes.length > 1 ? `${nomes.slice(0, -1).join(', ')} e ${nomes.at(-1)}` : nomes.join('')} abrem uma conversa cada, nesta pasta do computador, e dividem a tarefa entre si. A divisão fica num arquivo da pasta, e cada conta começa com os padrões dela.`
      : '';
    if (!abrir.textContent.startsWith('Abrindo')) rotularBotao();
  }

  let preenchido = false;
  function atualizar() {
    if (!S.pronto) return;
    const time = contasDaEquipe();
    if (ehTime() && time.length < 2) contaId = null;
    if (!contaId) contaId = S.contas.find((c) => c.id === contaInicial)?.id || S.contas[0]?.id;
    opcoesConta.replaceChildren(
      ...S.contas.map((c) =>
        el('button', {
          class: 'botao',
          type: 'button',
          role: 'radio',
          'aria-checked': c.id === contaId ? 'true' : 'false',
          text: c.nome,
          onclick: () => {
            contaId = c.id;
            aplicarPadroes();
            mostrarCampos();
            atualizar();
          },
        }),
      ),
      // "Todas as contas" so aparece com duas contas ou mais, com os patinhos delas juntos.
      ...(time.length >= 2
        ? [el(
            'button',
            {
              class: 'botao chip-equipe',
              type: 'button',
              role: 'radio',
              'aria-checked': ehTime() ? 'true' : 'false',
              onclick: () => {
                contaId = TODAS;
                mostrarCampos();
                atualizar();
              },
            },
            el('span', { class: 'patos-equipe' }, ...time.slice(0, 4).map((c) => miniPato('parado', c.cor))),
            'Todas as contas',
          )]
        : []),
    );
    if (!preenchido) {
      preenchido = true;
      modelo.definirOpcoes(S.host.models.map((m) => ({ v: m, t: MODELOS[m] || m })));
      esforco.definirOpcoes([{ v: '', t: 'Padrão do modelo' }, ...S.host.efforts.map((e) => ({ v: e, t: ESFORCOS[e] || e }))]);
      modo.definirOpcoes(S.host.modes.map((m) => ({ v: m, t: MODOS[m]?.[0] || m, apoio: MODOS[m]?.[1] || '' })));
      aplicarPadroes();
      recentes.replaceChildren(
        ...(S.host.folders.length ? [el('p', { class: 'ajuda', text: 'Pastas usadas há pouco' })] : []),
        ...S.host.folders.slice(0, 6).map((f) =>
          el('button', {
            type: 'button',
            text: f,
            onclick: () => {
              caminho.value = f;
              erroPasta.hidden = true;
              navegador.hidden = true;
            },
          }),
        ),
      );
    }
    mostrarCampos();
    abrir.disabled = !S.host.available || abrir.textContent.startsWith('Abrindo');
    if (!S.host.available) {
      erroGeral.textContent = 'O computador não conseguiu carregar o terminal virtual, então não dá para abrir conversas por aqui. Rode a instalação de novo.';
      erroGeral.hidden = false;
    }
  }
  return { raiz, atualizar, id: `nova:${contaInicial}` };
}

// ------------------------------------------------------------ opcoes
const CORES = [
  ['#ffb22e', 'Âmbar'],
  ['#ff7a1a', 'Laranja'],
  ['#c4420a', 'Queimado'],
  ['#ff9e6d', 'Pêssego'],
  ['#e8a32c', 'Mel'],
  ['#f26b4e', 'Coral'],
  ['#b5651d', 'Caramelo'],
  ['#8a3b12', 'Tijolo'],
];

function criarOpcoes() {
  const corpo = el('div', { class: 'formulario' });
  const raiz = el(
    'div',
    null,
    el(
      'header',
      { class: 's-topo' },
      el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Voltar para as contas', onclick: () => (location.hash = '') }, icone('arrow-left', 24)),
      el('div', null, el('h1', { text: 'Opções' }), el('p', { class: 'onde', text: 'Aparência, contas, avisos e mensagens rápidas.' })),
      el('span'),
    ),
    corpo,
  );
  const salvar = (msg) => mandar({ t: 'prefs', ...msg }, (erro) => avisar(erro || 'Salvo'));
  const grupo = (titulo, ...filhos) => el('section', { class: 'grupo' }, el('h2', { text: titulo }), ...filhos);

  // Um grupo de botoes em que so um fica marcado.
  function escolhaUnica(rotulo, opcoes, atual, aoEscolher) {
    const caixa = el('div', { class: 'opcoes', role: 'radiogroup', 'aria-label': rotulo });
    const pintarEscolha = (valor) => {
      for (const b of caixa.children) b.setAttribute('aria-checked', b.dataset.valor === String(valor) ? 'true' : 'false');
    };
    for (const [valor, texto] of opcoes) {
      caixa.append(
        el('button', {
          class: 'botao',
          type: 'button',
          role: 'radio',
          'data-valor': String(valor),
          text: texto,
          onclick: () => {
            pintarEscolha(valor);
            aoEscolher(valor);
          },
        }),
      );
    }
    pintarEscolha(atual);
    return el('div', { class: 'campo' }, el('span', { class: 'rotulo', text: rotulo }), caixa);
  }
  function caixinha(texto, marcado, aoMudar) {
    return el('label', { class: 'marcar' }, caixaMarcar(marcado, aoMudar, texto), el('span', { text: texto }));
  }
  function seletor(idCampo, rotulo, opcoes, atual, aoMudar) {
    const sel = folhaSeletor({ id: idCampo, rotulo, opcoes, valor: atual ?? '', aoMudar });
    return el('div', { class: 'campo' }, el('label', { for: idCampo, text: rotulo }), sel);
  }

  function blocoConta(c) {
    const p = c.padroes || {};
    const nome = el('input', { id: `op-nome-${c.id}`, type: 'text', value: c.nome, maxLength: 30, autocomplete: 'off' });
    nome.addEventListener('change', () => salvar({ op: 'conta', id: c.id, nome: nome.value }));
    const cores = el('div', { class: 'amostras', role: 'radiogroup', 'aria-label': 'Cor da conta' });
    for (const [hex, rotulo] of CORES) {
      const b = el('button', {
        type: 'button',
        role: 'radio',
        class: 'amostra',
        'aria-label': rotulo,
        'aria-checked': hex === c.cor.toLowerCase() ? 'true' : 'false',
        onclick: () => {
          for (const o of cores.children) o.setAttribute('aria-checked', o === b ? 'true' : 'false');
          salvar({ op: 'conta', id: c.id, cor: hex });
        },
      });
      b.style.setProperty('--cor', hex);
      cores.append(b);
    }
    const pastaPadrao = el('input', { id: `op-pasta-${c.id}`, type: 'text', value: p.cwd || '', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, placeholder: 'C:\\projetos\\meu-projeto' });
    pastaPadrao.addEventListener('change', () => salvar({ op: 'conta', id: c.id, padroes: { cwd: pastaPadrao.value } }));
    const resumo = el('summary', null, el('i', { class: 'amostra pequena' }), el('span', { text: c.nome }), icone('caret-right', 18));
    resumo.firstChild.style.setProperty('--cor', c.cor);
    return el(
      'details',
      { class: 'dobra' },
      resumo,
      el(
        'div',
        { class: 'dobra-corpo' },
        el('div', { class: 'campo' }, el('label', { for: nome.id, text: 'Nome' }), nome),
        el('div', { class: 'campo' }, el('span', { class: 'rotulo', text: 'Cor' }), cores),
        el('p', { class: 'ajuda', text: 'Ao abrir uma conversa desta conta pelo celular, começar com:' }),
        seletor(`op-modelo-${c.id}`, 'Modelo', S.host.models.map((m) => [m, MODELOS[m] || m]), p.model || 'default', (v) => salvar({ op: 'conta', id: c.id, padroes: { model: v } })),
        seletor(`op-esforco-${c.id}`, 'Esforço de raciocínio', [['', 'Padrão do modelo'], ...S.host.efforts.map((e) => [e, ESFORCOS[e] || e])], p.effort || '', (v) => salvar({ op: 'conta', id: c.id, padroes: { effort: v || null } })),
        seletor(`op-modo-${c.id}`, 'Modo de permissão', S.host.modes.map((m) => [m, MODOS[m]?.[0] || m]), p.mode || 'manual', (v) => salvar({ op: 'conta', id: c.id, padroes: { mode: v } })),
        el('div', { class: 'campo' }, el('label', { for: pastaPadrao.id, text: 'Pasta do projeto' }), pastaPadrao),
        c.email && !c.padrao
          ? el('div', { class: 'campo' }, el('p', { class: 'ajuda', text: `Conectada como ${c.email}.` }), el('button', { class: 'botao perigo', type: 'button', onclick: () => sairDaContaCelular(c) }, icone('sign-out', 18), 'Sair desta conta'))
          : null,
      ),
    );
  }
  // Sair do login: a conta e as conversas ficam; as sessoes abertas pelo duckV nesta conta fecham antes.
  async function sairDaContaCelular(c) {
    const abertas = S.sessoes.filter((s) => s.account === c.id && s.status !== 'ended' && !s.login);
    if (abertas.some((s) => !s.hosted)) {
      return confirmarNoCelular({ titulo: 'Feche as janelas desta conta antes', texto: 'Uma conversa desta conta roda numa janela de terminal do computador. Feche essa janela e tente de novo.', sim: 'Entendi' });
    }
    const ok = await confirmarNoCelular({
      titulo: `Sair de ${c.nome}?`,
      texto: `O login de ${c.email} sai do computador${abertas.length ? ' e as conversas abertas nela fecham' : ''}. A conta e as conversas continuam: para usar de novo, é só entrar.`,
      sim: 'Sair da conta',
      perigo: true,
    });
    if (!ok) return;
    for (const s of abertas) mandar({ t: 'stop', instance: s.id });
    for (let i = 0; i < 40 && S.sessoes.some((s) => s.account === c.id && s.hosted && s.status !== 'ended' && !s.login); i++) await new Promise((r) => setTimeout(r, 250));
    mandar({ t: 'conta', op: 'sair', id: c.id }, (erro) => avisar(erro || `Você saiu de ${c.nome}`));
  }

  let lista = [];
  const caixaRapidas = el('ul', { class: 'lista-rapidas' });
  function desenharRapidas() {
    caixaRapidas.replaceChildren(
      ...lista.map((texto, i) =>
        el(
          'li',
          null,
          el('span', { text: texto }),
          el(
            'button',
            {
              class: 'so-icone',
              type: 'button',
              'aria-label': `Remover: ${texto}`,
              onclick: () => {
                lista = lista.filter((_, n) => n !== i);
                desenharRapidas();
                salvar({ op: 'rapidas', lista });
              },
            },
            icone('trash', 20),
          ),
        ),
      ),
    );
    if (!lista.length) caixaRapidas.append(el('li', { class: 'sem', text: 'Nenhuma mensagem rápida. Adicione uma abaixo.' }));
  }

  let montado = false;
  function atualizar() {
    if (montado || !S.pronto) return;
    montado = true;
    lista = [...S.prefs.rapidas];
    desenharRapidas();
    const nova = el('input', { id: 'op-nova-rapida', type: 'text', maxLength: 200, autocomplete: 'off', placeholder: 'Rode o lint e corrija o que aparecer.' });
    const adicionar = el('button', { class: 'botao', type: 'submit' }, icone('plus', 18), 'Adicionar');
    const formRapida = el('form', { class: 'campo', noValidate: true }, el('label', { for: nova.id, text: 'Nova mensagem rápida' }), nova, adicionar);
    formRapida.addEventListener('submit', (ev) => {
      ev.preventDefault();
      const t = nova.value.trim();
      if (!t) return nova.focus();
      if (lista.length >= 12) return avisar('O limite é de 12 mensagens rápidas.');
      lista = [...lista, t];
      nova.value = '';
      desenharRapidas();
      salvar({ op: 'rapidas', lista });
    });
    const a = S.prefs.avisos;
    const ligadas = (S.automacoes || []).filter((x) => x.ativa).length;
    const desparear = duasVezes(el('button', { class: 'botao perigo', type: 'button' }, icone('sign-out', 18), el('span', { text: 'Desparear este celular' })), 'Desparear este celular', async () => {
      await fetch('/api/desparear', { method: 'POST', credentials: 'same-origin' }).catch(() => {});
      S.pareado = false;
      ws?.close();
      desenhar();
    });
    corpo.replaceChildren(
      grupo(
        'Aparência neste celular',
        escolhaUnica('Tema', [['sistema', 'Igual ao do celular'], ['claro', 'Claro'], ['escuro', 'Escuro']], LOCAL.tema, (v) => guardarLocal('tema', v)),
        escolhaUnica('Cores', [['claude', 'Claude'], ['lagoa', 'Lagoa']], LOCAL.cores, (v) => guardarLocal('cores', v)),
        escolhaUnica('Tamanho do texto', [['normal', 'Normal'], ['grande', 'Grande'], ['maior', 'Maior']], LOCAL.texto, (v) => guardarLocal('texto', v)),
        escolhaUnica('Pato', [['animado', 'Animado, com gracinhas'], ['calmo', 'Sem gracinhas'], ['parado', 'Parado'], ['nenhum', 'Sem pato']], LOCAL.pato, (v) => guardarLocal('pato', v)),
        caixinha('Mostrar na conversa as ferramentas que o Claude usa', LOCAL.ferramentas, (v) => guardarLocal('ferramentas', v)),
      ),
      grupo('Contas', el('p', { class: 'ajuda', text: 'Nome, cor e como cada conta começa uma conversa aberta pelo celular.' }), ...S.contas.map(blocoConta)),
      grupo(
        'Automações',
        el('p', { class: 'ajuda', text: ligadas ? `${plural(ligadas, 'automação ligada', 'automações ligadas')} de ${S.automacoes.length}. Na hora marcada, o computador abre uma conversa sozinho.` : 'Na hora marcada, o computador abre uma conversa sozinho com a primeira mensagem que você escrever.' }),
        el('button', { class: 'botao cheio', type: 'button', onclick: () => (location.hash = '#/automacoes') }, icone('clock-counter-clockwise', 18), S.automacoes.length ? 'Ver as automações' : 'Criar uma automação'),
      ),
      grupo(
        'Avisos',
        el('p', { class: 'ajuda', text: 'Valem para todos os celulares pareados que ativaram os avisos.' }),
        caixinha('Avisar só no celular, sem mostrar nada no computador', a.soCelular, (v) => salvar({ op: 'avisos', soCelular: v })),
        caixinha('Esconder do computador as conversas que você usar pelo celular. Elas voltam a aparecer lá quando você desligar', a.particular, (v) => salvar({ op: 'avisos', particular: v })),
        caixinha('Quando uma conta pedir permissão', a.perm, (v) => salvar({ op: 'avisos', perm: v })),
        caixinha('Quando uma conversa terminar a vez', a.fim, (v) => salvar({ op: 'avisos', fim: v })),
        caixinha('Quando um limite reiniciar', a.reset, (v) => salvar({ op: 'avisos', reset: v })),
        seletor('op-limiar', 'Avisar do reinício só se o uso tiver passado de', [[50, '50%'], [80, '80%'], [95, '95%']], a.limiar, (v) => salvar({ op: 'avisos', limiar: Number(v) })),
      ),
      grupo('Mensagens rápidas', el('p', { class: 'ajuda', text: 'Aparecem como botões acima da caixa de mensagem de cada conversa.' }), caixaRapidas, formRapida),
      grupo('Este celular', el('p', { class: 'ajuda', text: 'Desparear apaga o acesso deste celular. Para voltar, aponte a câmera para o código na janela do duckV.' }), desparear),
      window.duckvTrocarTela
        ? grupo(
            'Versão da tela',
            el('p', { class: 'ajuda', text: 'Num tablet ou computador, a versão para computador mostra as contas na lateral e várias conversas lado a lado.' }),
            el('button', { class: 'botao', type: 'button', onclick: () => window.duckvTrocarTela('computador') }, icone('desktop', 18), 'Usar a versão para computador'),
          )
        : null,
    );
  }
  return { raiz, atualizar, id: 'opcoes' };
}

// ------------------------------------------------------------ automacoes agendadas
const TIPOS_QUANDO = [['diario', 'Todo dia'], ['dias-uteis', 'Dias úteis'], ['semanal', 'Uma vez por semana'], ['cron', 'Cron']];
const fDiaCurto = new Intl.DateTimeFormat('pt-BR', { weekday: 'short', day: 'numeric', month: 'short' });
// "hoje às 08:30", "amanhã às 08:30" ou "sex., 23 de out. às 08:30"
function quandoRelativo(ts) {
  if (!ts) return '';
  const d = new Date(ts);
  const hoje = new Date(agora());
  const dias = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - new Date(hoje.getFullYear(), hoje.getMonth(), hoje.getDate())) / 86400000);
  const dia = dias === 0 ? 'hoje' : dias === 1 ? 'amanhã' : dias === -1 ? 'ontem' : fDiaCurto.format(d);
  return `${dia} às ${fHora.format(d)}`;
}

// A lista: nome, quando, próxima e última execução. Tocar numa abre a tela dela.
function criarAutomacoesTela() {
  const lista = el('div', { class: 'automacoes' });
  const raiz = el(
    'div',
    null,
    el(
      'header',
      { class: 's-topo' },
      el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Voltar para as Opções', onclick: () => (location.hash = '#/opcoes') }, icone('arrow-left', 24)),
      el('div', null, el('h1', { text: 'Automações' }), el('p', { class: 'onde', text: 'O computador abre a conversa na hora marcada.' })),
      el('span'),
    ),
    el('div', { class: 'formulario' }, lista),
  );
  let marca = '';
  function atualizar() {
    if (!S.pronto) return;
    const itens = S.automacoes || [];
    const m = JSON.stringify([itens, S.contas.map((c) => [c.id, c.nome]), Math.floor(agora() / 60000)]);
    if (m === marca) return;
    marca = m;
    const nova = el('button', { class: 'botao principal cheio', type: 'button', onclick: () => (location.hash = '#/automacoes/nova') }, icone('plus', 18), 'Nova automação');
    if (!itens.length) {
      lista.replaceChildren(
        el(
          'div',
          { class: 'grupo' },
          el('p', { class: 'ajuda', text: 'Nenhuma automação ainda. Por exemplo: todo dia às 8h, rodar os testes e corrigir o que falhar; ou toda sexta, revisar o que mudou na semana.' }),
          nova,
        ),
      );
      return;
    }
    lista.replaceChildren(
      el(
        'ul',
        { class: 'lista-automacoes' },
        ...itens.map((a) => {
          const conta = a.conta ? S.contas.find((c) => c.id === a.conta) : null;
          const proxima = a.ativa ? (a.proxima ? `Próxima: ${quandoRelativo(a.proxima)}` : 'Sem próxima hora possível') : 'Pausada';
          return el(
            'li',
            { class: a.ativa ? '' : 'pausada' },
            el(
              'button',
              { class: 'automacao', type: 'button', onclick: () => (location.hash = `#/automacoes/${encodeURIComponent(a.id)}`) },
              el('span', { class: 'automacao-ic' }, icone('clock-counter-clockwise', 20)),
              el(
                'span',
                { class: 't' },
                el('b', { text: a.nome }),
                el('span', { class: 'apoio', text: `${a.quandoTexto}, ${conta ? conta.nome : 'conta automática'}, ${pasta(a.pasta) || a.pasta}` }),
                el('span', { class: 'automacao-proxima', text: proxima }),
                el('span', { class: `automacao-ultima${a.ultima?.erro ? ' erro' : ''}`, text: a.ultima ? textoDaExecucao(a.ultima) : 'Ainda não rodou' }),
              ),
              icone('caret-right', 18),
            ),
          );
        }),
      ),
      nova,
    );
  }
  return { raiz, atualizar, id: 'automacoes' };
}

// A tela de uma automação: os campos, as ações e o histórico. `id` nulo é uma automação nova.
// A tela nasce vazia e se monta quando o estado do computador chega, com as contas e as pastas dele.
function criarAutomacao(id) {
  const atual = () => (id ? (S.automacoes || []).find((x) => x.id === id) : null);
  const titulo = el('h1', { text: id ? 'Automação' : 'Nova automação' });
  const apoio = el('p', { class: 'onde', text: 'O computador abre a conversa na hora marcada.' });
  const corpo = el('div');
  const raiz = el(
    'div',
    null,
    el(
      'header',
      { class: 's-topo' },
      el('button', { class: 'so-icone', type: 'button', 'aria-label': 'Voltar para as automações', onclick: () => (location.hash = '#/automacoes') }, icone('arrow-left', 24)),
      el('div', null, titulo, apoio),
      el('span'),
    ),
    corpo,
  );

  let montado = false;
  let campos = null;

  function montar(a) {
    const q = a?.quando || { tipo: 'dias-uteis', hora: '09:00' };
    let tipo = q.tipo;
    const nome = el('input', { id: 'aut-nome', type: 'text', maxLength: 60, autocomplete: 'off', value: a?.nome || '', placeholder: 'Ex.: Testes da manhã' });
    const hora = el('input', { id: 'aut-hora', type: 'time', value: q.hora || '09:00' });
    const dia = folhaSeletor({ id: 'aut-dia', rotulo: 'Dia da semana', opcoes: DIAS_SEMANA.map((t, i) => ({ v: String(i), t })), valor: String(q.dia ?? 1) });
    const cron = el('input', { id: 'aut-cron', type: 'text', spellcheck: false, autocomplete: 'off', autocapitalize: 'off', class: 'mono', value: q.cron || '', placeholder: '30 8 * * 1-5' });
    const conta = folhaSeletor({
      id: 'aut-conta',
      rotulo: 'Conta',
      opcoes: [{ v: '', t: 'Automática', apoio: 'A de mais limite livre na hora' }, ...S.contas.filter((c) => c.instalado !== false).map((c) => ({ v: c.id, t: c.nome }))],
      valor: a?.conta || '',
    });
    const caminho = el('input', { id: 'aut-pasta', type: 'text', autocomplete: 'off', autocapitalize: 'off', spellcheck: false, value: a?.pasta || S.host.folders[0] || '', placeholder: S.host.home || '' });
    const texto = el('textarea', { id: 'aut-texto', rows: 4, maxLength: 8000, placeholder: 'Ex.: Rode os testes e corrija o que estiver falhando. No fim, resuma o que mudou.' });
    texto.value = a?.texto || '';
    const erros = {};
    const erroDe = (campo) => (erros[campo] = el('p', { class: 'erro', role: 'alert', hidden: true }));
    const recentes = el(
      'div',
      { class: 'recentes' },
      ...(S.host.folders.length ? [el('p', { class: 'ajuda', text: 'Pastas usadas há pouco' })] : []),
      ...S.host.folders.slice(0, 4).map((f) => el('button', { type: 'button', text: f, onclick: () => ((caminho.value = f), (erros.pasta.hidden = true)) })),
    );
    const campoDe = (rotulo, alvo, ...resto) => el('div', { class: 'campo' }, el('label', { for: alvo.id, text: rotulo }), alvo, ...resto);
    const tipos = el('div', { class: 'opcoes', role: 'radiogroup', 'aria-label': 'Quando' });
    const campoHora = campoDe('Hora', hora);
    const campoDia = el('div', { class: 'campo' }, el('label', { for: 'aut-dia', text: 'Dia da semana' }), dia);
    const campoCron = campoDe('Expressão cron', cron, el('p', { class: 'ajuda', text: 'Minuto, hora, dia do mês, mês e dia da semana. Ex.: 30 8 * * 1-5 (8:30 de segunda a sexta).' }));
    function desenharTipo() {
      for (const b of tipos.children) b.setAttribute('aria-checked', b.dataset.valor === tipo ? 'true' : 'false');
      campoHora.hidden = tipo === 'cron';
      campoDia.hidden = tipo !== 'semanal';
      campoCron.hidden = tipo !== 'cron';
    }
    tipos.replaceChildren(
      ...TIPOS_QUANDO.map(([v, t]) =>
        el('button', {
          class: 'botao',
          type: 'button',
          role: 'radio',
          'data-valor': v,
          text: t,
          onclick: () => {
            tipo = v;
            desenharTipo();
          },
        }),
      ),
    );

    const salvar = el('button', { class: 'botao principal cheio', type: 'submit', text: a ? 'Salvar' : 'Criar automação' });
    const form = el(
      'form',
      { class: 'campos', noValidate: true },
      campoDe('Nome', nome, erroDe('nome')),
      el('div', { class: 'campo' }, el('span', { class: 'rotulo', text: 'Quando' }), tipos, erroDe('quando')),
      campoHora,
      campoDia,
      campoCron,
      el('div', { class: 'campo' }, el('label', { for: 'aut-conta', text: 'Conta' }), conta, erroDe('conta')),
      campoDe('Pasta do projeto', caminho, recentes, erroDe('pasta')),
      campoDe('Primeira mensagem da conversa', texto, erroDe('texto')),
      el('div', { class: 'campo' }, salvar),
    );

    // As ações e o histórico só existem depois que a automação existe.
    const acoes = el('div', { class: 'grupo acoes-automacao', hidden: !a });
    const historico = el('ul', { class: 'automacao-historico' });
    const caixaHistorico = el('section', { class: 'grupo', hidden: !a }, el('h2', { text: 'Últimas execuções' }), historico);

    function lerHistorico() {
      if (!id) return;
      historico.replaceChildren(el('li', { class: 'sem', text: 'Carregando…' }));
      mandar({ t: 'automacaoHistorico', id }, (erro, r) => {
        if (erro) return historico.replaceChildren(el('li', { class: 'sem erro', text: erro }));
        const h = r.historico || [];
        historico.replaceChildren(
          ...(h.length
            ? h.map((x) =>
                el(
                  'li',
                  { class: x.erro ? 'erro' : x.perdida ? 'perdida' : '' },
                  icone(x.erro ? 'warning-circle' : x.perdida ? 'clock-counter-clockwise' : 'check-circle', 18),
                  el('span', { text: textoDaExecucao(x) }),
                ),
              )
            : [el('li', { class: 'sem', text: 'Ainda não rodou nenhuma vez.' })]),
        );
      });
    }

    function desenharAcoes() {
      const x = atual();
      if (!x) return;
      const rodar = el('button', { class: 'botao cheio', type: 'button' }, icone('lightning', 18), 'Rodar agora');
      rodar.addEventListener('click', () => {
        rodar.disabled = true;
        mandar({ t: 'automacaoRodar', id }, (erro, r) => {
          rodar.disabled = false;
          if (erro) return avisar(erro);
          avisar(`${x.nome}: conversa aberta`);
          lerHistorico();
          if (r.instance) location.hash = `#/s/${encodeURIComponent(r.instance)}`;
        });
      });
      const pausar = el('button', { class: 'botao cheio', type: 'button' }, icone(x.ativa ? 'hand-palm' : 'check', 18), x.ativa ? 'Pausar' : 'Voltar a contar');
      pausar.addEventListener('click', () => {
        pausar.disabled = true;
        mandar({ t: 'automacaoPausar', id, ativa: !x.ativa }, (erro, r) => {
          pausar.disabled = false;
          if (erro) return avisar(erro);
          avisar(r.automacao?.ativa ? `Ligada. Próxima: ${quandoRelativo(r.automacao.proxima)}` : 'Automação pausada');
        });
      });
      const apagar = el('button', { class: 'botao perigo cheio', type: 'button' }, icone('trash', 18), 'Apagar automação');
      apagar.addEventListener('click', async () => {
        const ok = await confirmarNoCelular({ titulo: `Apagar ${x.nome}?`, texto: 'A automação e o histórico dela saem do computador. As conversas que ela já abriu continuam.', sim: 'Apagar', perigo: true });
        if (!ok) return;
        mandar({ t: 'automacaoApagar', id }, (erro) => {
          if (erro) return avisar(erro);
          avisar(`${x.nome} apagada`);
          location.hash = '#/automacoes';
        });
      });
      acoes.replaceChildren(rodar, pausar, apagar);
    }

    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      for (const e of Object.values(erros)) e.hidden = true;
      const quando = tipo === 'cron' ? { tipo, cron: cron.value.trim() } : { tipo, hora: hora.value.trim(), ...(tipo === 'semanal' ? { dia: Number(dia.value) } : {}) };
      const automacao = { nome: nome.value.trim(), quando, conta: conta.value || null, pasta: caminho.value.trim(), texto: texto.value.trim(), ativa: atual() ? atual().ativa : true };
      salvar.disabled = true;
      mandar(id ? { t: 'automacaoEditar', id, automacao } : { t: 'automacaoCriar', automacao }, (erro, r) => {
        salvar.disabled = false;
        if (erro) {
          const alvo = erros[r?.campo] || erros.quando;
          Object.assign(alvo, { hidden: false, textContent: erro });
          return alvo.scrollIntoView({ block: 'nearest' });
        }
        if (id) {
          avisar('Automação salva');
          return lerHistorico();
        }
        avisar(`Automação criada. Próxima: ${quandoRelativo(r.automacao?.proxima)}`);
        location.hash = `#/automacoes/${encodeURIComponent(r.automacao.id)}`;
      });
    });

    desenharTipo();
    desenharAcoes();
    lerHistorico();
    corpo.replaceChildren(el('div', { class: 'formulario' }, form, acoes, caixaHistorico));
    campos = { desenharAcoes };
  }

  return {
    raiz,
    atualizar() {
      if (!S.pronto) return;
      const a = atual();
      // Automação que não existe mais (apagada noutro aparelho, ou endereço errado).
      if (id && !a) {
        if (montado && campos) return; // acabou de ser apagada daqui: a tela já está saindo
        titulo.textContent = 'Automação não encontrada';
        apoio.textContent = 'Ela pode ter sido apagada em outro aparelho.';
        corpo.replaceChildren(
          el('div', { class: 'formulario' }, el('p', { class: 'ajuda', text: 'Esta automação não está mais no computador.' }), el('button', { class: 'botao cheio', type: 'button', onclick: () => (location.hash = '#/automacoes'), text: 'Ver as automações' })),
        );
        montado = true;
        return;
      }
      if (!montado) {
        montado = true;
        montar(a);
      }
      if (!a) return;
      titulo.textContent = a.nome;
      apoio.textContent = a.ativa ? a.quandoTexto : `${a.quandoTexto}, pausada`;
      campos?.desenharAcoes();
    },
    id: `automacao:${id || 'nova'}`,
  };
}

// ------------------------------------------------------------ avisos (push)
async function ativarAvisos() {
  try {
    const perm = await Notification.requestPermission();
    if (perm !== 'granted') return desenhar();
    const reg = await navigator.serviceWorker.ready;
    const { key } = await (await fetch('/api/push/key', { credentials: 'same-origin' })).json();
    const bytes = Uint8Array.from(atob(key.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
    const sub = (await reg.pushManager.getSubscription()) || (await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: bytes }));
    const r = await fetch('/api/push/subscribe', {
      method: 'POST',
      credentials: 'same-origin',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(sub),
    });
    if (!r.ok) throw new Error('recusado');
    localStorage.setItem('avisos', 'sim');
    avisar('Avisos ativados');
  } catch {
    avisar('Não consegui ativar os avisos. Tente de novo.');
  }
  desenhar();
}

// ------------------------------------------------------------ desenho geral
const tela = document.getElementById('tela');
let telaAtual = null;
let chaveAtual = '';

function rota() {
  const h = location.hash;
  let m = /^#\/s\/([^/]+)(?:\/(terminal|controles|ajustes|mudancas))?$/.exec(h);
  try {
    if (m) return { tipo: 'sessao', id: decodeURIComponent(m[1]), aba: m[2] === 'ajustes' ? 'controles' : m[2] || 'conversa' };
    if (h === '#/opcoes') return { tipo: 'opcoes' };
    if (h === '#/computador') return { tipo: 'computador' };
    if (h === '#/conversas') return { tipo: 'conversas' };
    if (h === '#/uso') return { tipo: 'uso' };
    if (h === '#/automacoes') return { tipo: 'automacoes' };
    m = /^#\/automacoes\/([^/]+)$/.exec(h);
    if (m) return { tipo: 'automacao', id: m[1] === 'nova' ? null : decodeURIComponent(m[1]) };
    m = /^#\/nova\/([^/]+)$/.exec(h);
    if (m) return { tipo: 'nova', conta: decodeURIComponent(m[1]) };
  } catch {
    /* endereco invalido: cai no inicio */
  }
  return { tipo: 'inicio' };
}

function desenhar() {
  if (!S.pareado) {
    telaAtual?.fechar?.();
    telaAtual = null;
    chaveAtual = '';
    tela.replaceChildren(
      el(
        'div',
        { class: 'inteira' },
        el('h1', { text: 'Este aparelho ainda não foi conectado' }),
        el('p', { text: 'No computador, abra o duckV na tela Celulares e aponte a câmera para o código. No iPhone, use o app Câmera: o código abre aqui no Safari.' }),
        el('p', { text: 'Depois, o computador pede os 4 números que aparecem nesta tela.' }),
      ),
    );
    return;
  }
  const r = rota();
  const chave = r.tipo === 'sessao' ? `s:${r.id}` : r.tipo === 'nova' ? `n:${r.conta}` : r.tipo === 'automacao' ? `a:${r.id || 'nova'}` : r.tipo;
  if (chave !== chaveAtual) {
    telaAtual?.fechar?.();
    if (S.aberta) mandar({ t: 'close' });
    S.aberta = null;
    S.conversa = null;
    S.tela = null;
    chaveAtual = chave;
    const TELAS = {
      sessao: () => criarSessao(r.id, r.aba),
      nova: () => criarNova(r.conta),
      opcoes: criarOpcoes,
      computador: criarComputador,
      conversas: criarConversas,
      uso: criarUso,
      automacoes: criarAutomacoesTela,
      automacao: () => criarAutomacao(r.id),
      inicio: criarInicio,
    };
    telaAtual = TELAS[r.tipo]();
    tela.replaceChildren(telaAtual.raiz, navegacao.raiz);
    navegacao.atualizar(r.tipo);
    if (r.tipo === 'sessao') {
      S.aberta = r.id;
      telaAtual.conversa(true);
      mandar({ t: 'open', instance: r.id });
    } else window.scrollTo(0, 0);
    telaAtual.atualizar();
    telaAtual.montada?.();
    return;
  }
  navegacao.atualizar(r.tipo);
  telaAtual.atualizar();
}

// O teclado do celular cobre a pagina sem mudar o tamanho dela: a tela encolhe para o que sobrou, e a caixa de
// mensagem e o botao de enviar ficam logo acima dele.
const vista = window.visualViewport;
vista?.addEventListener('resize', () => {
  if (vista.scale > 1.01) return; // zoom com os dedos nao e teclado
  const coberto = window.innerHeight - vista.height > 100;
  if (coberto) document.documentElement.style.setProperty('--alto', `${vista.height}px`);
  else document.documentElement.style.removeProperty('--alto');
  if (coberto && S.aberta) window.scrollTo(0, 0);
});

window.addEventListener('hashchange', desenhar);
setInterval(desenhar, 20000); // mantem as contagens regressivas em dia

if ('serviceWorker' in navigator && window.isSecureContext) {
  navigator.serviceWorker.register('/sw.js').catch(() => {});
}

desenhar();
ligar();
