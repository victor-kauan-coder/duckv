// Tela do computador: a imagem ao vivo com toque, teclado e janelas, a faixa que avisa quando um agente
// esta usando a tela e o centro de controle. O mesmo codigo serve a pagina do celular e a janela do
// computador; el, icone, S, mandar, avisar, agora e nomeDaSessao sao da pagina que carrega este arquivo.
/* global el, icone, S, mandar, avisar, agora, nomeDaSessao */
'use strict';

const pedirTela = (obj) => new Promise((ok) => mandar(obj, (erro, r) => (erro && avisar(erro), ok(erro ? null : r || {}))));
const podeVerTela = () => !!S.computador?.ok && (S.computador.maquina || S.computador.celular !== 'nao');
const podeMexerNaTela = () => !!S.computador?.ok && (S.computador.maquina || S.computador.celular === 'controlar');
const quemUsaATela = (uso) => {
  const s = S.sessoes.find((x) => x.id === uso.sessao);
  return s ? nomeDaSessao(s) : 'Uma conversa';
};
const faltaDaTela = (uso) => `${Math.max(1, Math.ceil((uso.ate - agora()) / 60000))} min`;

// ------------------------------------------------------------ faixa: um agente esta usando a tela
// Fica no topo de qualquer lugar do app enquanto durar, sempre com o botao de parar.
function criarFaixaTela(aoAbrir) {
  const titulo = el('b');
  const apoio = el('span');
  const parar = el('button', { class: 'tv-botao tv-forte', type: 'button', onclick: () => pedirTela({ t: 'telaParar' }) }, icone('stop-circle', 18), 'Parar');
  const devolver = el('button', { class: 'tv-botao', type: 'button', onclick: () => pedirTela({ t: 'telaDevolver' }) }, 'Devolver ao agente');
  const mais = el('button', { class: 'tv-botao', type: 'button', onclick: async () => (await pedirTela({ t: 'telaMais' })) && avisar('Mais 30 minutos de tela') }, 'Mais 30 min');
  const ver = el('button', { class: 'tv-botao', type: 'button', onclick: () => aoAbrir?.() }, 'Ver a tela');
  const raiz = el('section', { class: 'tv-faixa', 'aria-label': 'Uso da tela', hidden: true }, el('span', { class: 'tv-faixa-ic' }, icone('cursor-click', 20)), el('div', { class: 'tv-faixa-t', role: 'status' }, titulo, apoio), el('div', { class: 'tv-faixa-b' }, devolver, mais, ver, parar));
  return {
    raiz,
    atualizar() {
      const uso = S.computador?.uso;
      raiz.hidden = !uso;
      if (!uso) return;
      const nome = quemUsaATela(uso);
      const falta = uso.ate - agora();
      raiz.dataset.pede = uso.pedido ? 'sim' : 'nao';
      titulo.textContent = uso.pedido ? `${nome} precisa de você na tela` : uso.pausada ? `Você assumiu a tela de ${nome}` : `${nome} está usando a tela`;
      apoio.textContent = uso.pedido || (uso.pausada ? 'O agente espera até você devolver.' : `${uso.fazendo ? `${uso.fazendo}. ` : ''}Termina em ${faltaDaTela(uso)}.`);
      devolver.hidden = !uso.pausada;
      mais.hidden = uso.pausada || falta > 10 * 60000;
      ver.hidden = !aoAbrir || S.computador.maquina || !podeVerTela();
    },
  };
}

// ------------------------------------------------------------ imagem ao vivo
const TECLAS_DA_TELA = { Enter: 'enter', Backspace: 'backspace', Tab: 'tab', Escape: 'esc', Delete: 'delete', Home: 'home', End: 'end', PageUp: 'pageup', PageDown: 'pagedown', ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' };

// Digitar ao vivo: o que falta fazer no computador para o texto de la ficar igual ao daqui (o mesmo do Controle.kt).
function edicao(antes, depois) {
  const [a, d] = [[...antes], [...depois]];
  let n = 0;
  while (n < a.length && n < d.length && a[n] === d[n]) n++;
  return { apagar: a.length - n, escrever: d.slice(n).join('') };
}
const ANCORA = '\u200B'; // invisivel no comeco do campo: sem ele, apagar com o campo vazio nao chegaria ate aqui

// Fotos da tela escolhidas para uma sessao: a caixa de mensagem dela pega daqui ao aparecer.
const fotosDaTela = new Map(); // sessao -> { caminho, url }
const fotoComoAnexo = (f) => ({ nome: 'Foto da tela', tamanho: 0, imagem: true, previa: f.url, estado: 'pronto', caminho: f.caminho, url: f.url });
function pegarFotoDaTela(id) {
  const f = fotosDaTela.get(id);
  if (!f) return null;
  fotosDaTela.delete(id);
  return fotoComoAnexo(f);
}
/** Fotografa a tela. No proprio computador, a janela do duckV fica de fora: a foto mostra o que esta atras dela. */
async function fotografarTela(mon = 0) {
  const deFora = S.computador?.maquina ? window.duckvApp?.foraDaFoto : null;
  await deFora?.(true);
  try {
    const r = await pedirTela({ t: 'telaFoto', mon });
    return r?.url ? r : null;
  } finally {
    deFora?.(false);
  }
}

/**
 * Devolve { raiz, ligar, desligar, atualizar }. `aoMandar(sessao)` abre a sessao que vai receber a foto.
 * Dentro de uma conversa, `noChat` { mostrar, expandir } troca a barra completa por esses dois botoes.
 */
function criarTelaViva({ aoMandar, noChat } = {}) {
  const pintura = el('canvas', { width: 1280, height: 720 });
  const marca = el('i', { class: 'tv-toque', 'aria-hidden': 'true' });
  const lente = el('div', { class: 'tv-lente' }, pintura, marca);
  const aviso = el('div', { class: 'tv-aviso', role: 'status' });
  const palco = el('div', { class: 'tv-palco', role: 'img', 'aria-label': 'Tela do computador ao vivo' }, lente, aviso);
  const ctx = pintura.getContext('2d');
  let vez = 0; // cada ligar() ganha um numero; o laco antigo ve que mudou e para
  let hash = '';
  let mon = 0;
  let corte = null;
  let modoArrastar = false;

  const dizer = (texto, acao) => {
    aviso.hidden = !texto;
    aviso.replaceChildren(...(texto ? [el('p', { text: texto }), ...(acao ? [acao] : [])] : []));
  };
  const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

  async function laco(meu) {
    let falhas = 0;
    while (meu === vez) {
      if (document.hidden || !raiz.isConnected) {
        await dormir(400);
        continue;
      }
      // a foto acompanha o tamanho e a ampliacao: nada de 1920 px numa tela de 400
      const lado = Math.max(960, Math.min(2560, Math.ceil((palco.clientWidth * (devicePixelRatio || 1) * Math.min(zoom, 2)) / 320) * 320));
      corte = new AbortController();
      const prazo = setTimeout(() => corte.abort(), 15000);
      try {
        const r = await fetch(`/api/tela?mon=${mon}&lado=${lado}&h=${hash}`, { credentials: 'same-origin', cache: 'no-store', signal: corte.signal });
        if (meu !== vez) return;
        if (r.status === 200) {
          const img = await createImageBitmap(await r.blob());
          if (meu !== vez) return img.close();
          if (pintura.width !== img.width || pintura.height !== img.height) {
            pintura.width = img.width;
            pintura.height = img.height;
            palco.style.aspectRatio = `${img.width} / ${img.height}`;
            palco.style.setProperty('--prop', img.width / img.height);
          }
          ctx.drawImage(img, 0, 0);
          img.close();
          hash = r.headers.get('X-Hash') || '';
          falhas = 0;
          dizer('');
        } else if (r.status !== 204) {
          const e = await r.json().catch(() => ({}));
          if (r.status === 403 || r.status === 401) return dizer(e.erro || 'Este aparelho não pode ver a tela.');
          throw new Error(e.erro || 'O computador não mandou a imagem.');
        }
      } catch (e) {
        if (meu !== vez) return;
        hash = '';
        if (++falhas > 1) dizer(e.name === 'AbortError' || e instanceof TypeError ? 'Sem imagem do computador. Tentando de novo.' : e.message);
        await dormir(Math.min(4000, 500 * falhas));
      } finally {
        clearTimeout(prazo);
      }
    }
  }

  // ---- ampliar com dois dedos, ou com Ctrl e a roda
  let zoom = 1;
  let dx = 0;
  let dy = 0;
  const encaixar = () => {
    const w = palco.clientWidth;
    const h = palco.clientHeight;
    zoom = Math.max(1, Math.min(5, zoom));
    dx = Math.min(0, Math.max(w - w * zoom, dx));
    dy = Math.min(0, Math.max(h - h * zoom, dy));
    lente.style.transform = `translate(${dx}px, ${dy}px) scale(${zoom})`;
    palco.dataset.zoom = zoom > 1 ? 'sim' : 'nao';
    inteira.hidden = zoom === 1;
  };
  const ampliar = (fator, cx, cy) => {
    const r = palco.getBoundingClientRect();
    const antes = zoom;
    zoom = Math.max(1, Math.min(5, zoom * fator));
    dx = cx - r.left - ((cx - r.left - dx) * zoom) / antes;
    dy = cy - r.top - ((cy - r.top - dy) * zoom) / antes;
    encaixar();
  };

  // ---- mexer
  const ponto = (ev) => {
    const r = pintura.getBoundingClientRect();
    return { x: Math.min(1, Math.max(0, (ev.clientX - r.left) / r.width)), y: Math.min(1, Math.max(0, (ev.clientY - r.top) / r.height)) };
  };
  // No proprio computador a imagem e so para ver: clicar nela levaria o mouse da pessoa para outro lugar.
  const podeMexer = () => podeMexerNaTela() && !S.computador.maquina;
  const agir = (a) => mandar({ t: 'telaAcao', a: { ...a, mon } }, (erro) => erro && avisar(erro));
  function clicar(ev, extra) {
    if (S.computador?.maquina) return noChat?.ampliar();
    if (!podeMexer()) return avisar('Só ver está liberado. Para tocar, mude no computador para "Ver e controlar".');
    const p = ponto(ev);
    marca.style.left = `${p.x * 100}%`;
    marca.style.top = `${p.y * 100}%`;
    marca.style.scale = String(1 / zoom);
    marca.getAnimations().forEach((x) => x.cancel());
    marca.animate([{ opacity: 0.9, transform: 'translate(-50%, -50%) scale(0.4)' }, { opacity: 0, transform: 'translate(-50%, -50%) scale(1.4)' }], { duration: 420, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    Object.assign(mouse, p);
    recomecar();
    agir({ acao: 'clicar', ...p, ...extra });
  }
  const dedos = new Map();
  let gesto = null;
  palco.addEventListener('contextmenu', (ev) => ev.preventDefault());
  palco.addEventListener('pointerdown', (ev) => {
    if (ev.target.closest('.tv-aviso')) return;
    palco.setPointerCapture(ev.pointerId);
    dedos.set(ev.pointerId, ev);
    clearTimeout(gesto?.longo);
    if (dedos.size === 2) {
      const [a, b] = [...dedos.values()];
      gesto = { tipo: 'pinca', dist: Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY), cx: (a.clientX + b.clientX) / 2, cy: (a.clientY + b.clientY) / 2 };
      return;
    }
    if (dedos.size > 2) return;
    gesto = { tipo: 'toque', ev, ux: ev.clientX, uy: ev.clientY, resto: 0 };
    if (ev.pointerType !== 'mouse')
      gesto.longo = setTimeout(() => {
        if (gesto?.tipo !== 'toque') return;
        gesto.tipo = 'feito';
        navigator.vibrate?.(12);
        clicar(ev, { botao: 'direito' });
      }, 520);
  });
  palco.addEventListener('pointermove', (ev) => {
    if (!dedos.has(ev.pointerId) || !gesto) return;
    dedos.set(ev.pointerId, ev);
    if (gesto.tipo === 'pinca') {
      if (dedos.size < 2) return;
      const [a, b] = [...dedos.values()];
      const dist = Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY);
      const cx = (a.clientX + b.clientX) / 2;
      const cy = (a.clientY + b.clientY) / 2;
      dx += cx - gesto.cx;
      dy += cy - gesto.cy;
      ampliar(dist / (gesto.dist || 1), cx, cy);
      Object.assign(gesto, { dist, cx, cy });
      return;
    }
    if (gesto.tipo === 'toque' && Math.hypot(ev.clientX - gesto.ev.clientX, ev.clientY - gesto.ev.clientY) > 9) {
      clearTimeout(gesto.longo);
      gesto.tipo = modoArrastar || ev.pointerType === 'mouse' ? 'arrasto' : zoom > 1 ? 'mover' : 'rolar';
    }
    if (gesto.tipo === 'mover') {
      dx += ev.clientX - gesto.ux;
      dy += ev.clientY - gesto.uy;
      encaixar();
    } else if (gesto.tipo === 'rolar' && podeMexer()) {
      gesto.resto += ev.clientY - gesto.uy;
      const passos = Math.trunc(gesto.resto / 26);
      if (passos) {
        gesto.resto -= passos * 26;
        agir({ acao: 'rolar', ...ponto(gesto.ev), direcao: passos > 0 ? 'cima' : 'baixo', passos: Math.abs(passos) });
      }
    }
    gesto.ux = ev.clientX;
    gesto.uy = ev.clientY;
  });
  const soltar = (ev) => {
    if (!dedos.delete(ev.pointerId) || !gesto) return;
    clearTimeout(gesto.longo);
    if (ev.type === 'pointerup' && gesto.tipo === 'toque') {
      // no toque duplo vao dois cliques seguidos, e o proprio Windows junta os dois pelo tempo
      clicar(ev, ev.button === 2 ? { botao: 'direito' } : ev.button === 1 ? { botao: 'meio' } : {});
    } else if (ev.type === 'pointerup' && gesto.tipo === 'arrasto' && podeMexer()) {
      const a = ponto(gesto.ev);
      const b = ponto(ev);
      agir({ acao: 'arrastar', ...a, x2: b.x, y2: b.y });
      desligarArrastar();
    }
    if (!dedos.size) gesto = null;
  };
  palco.addEventListener('pointerup', soltar);
  palco.addEventListener('pointercancel', soltar);
  let roda = 0;
  let rodaEm = 0;
  palco.addEventListener(
    'wheel',
    (ev) => {
      ev.preventDefault();
      if (ev.ctrlKey) return ampliar(ev.deltaY < 0 ? 1.15 : 1 / 1.15, ev.clientX, ev.clientY);
      if (!podeMexer()) return;
      roda += ev.deltaY;
      if (Math.abs(roda) < 40 || ev.timeStamp - rodaEm < 60) return;
      rodaEm = ev.timeStamp;
      agir({ acao: 'rolar', ...ponto(ev), direcao: roda < 0 ? 'cima' : 'baixo', passos: Math.max(1, Math.min(10, Math.round(Math.abs(roda) / 60))) });
      roda = 0;
    },
    { passive: false },
  );

  // ---- barra de ferramentas
  const ferramenta = (ic, rotulo, aoTocar, extra = {}) => el('button', { class: 'tv-ferramenta', type: 'button', onclick: aoTocar, ...extra }, icone(ic, 22), el('span', { text: rotulo }));
  const inteira = ferramenta('monitor', 'Tela inteira', () => ((zoom = 1), encaixar()), { hidden: true });
  const bTeclado = ferramenta('keyboard', 'Teclado', () => abrirGaveta('teclado'), { 'aria-expanded': 'false' });
  const bJanelas = ferramenta('app-window', 'Janelas', () => abrirGaveta('janelas'), { 'aria-expanded': 'false' });
  const desligarArrastar = () => ((modoArrastar = false), bArrastar.setAttribute('aria-pressed', 'false'));
  const bArrastar = ferramenta('hand-palm', 'Arrastar', () => {
    modoArrastar = !modoArrastar;
    bArrastar.setAttribute('aria-pressed', String(modoArrastar));
    if (modoArrastar) avisar('Deslize o dedo para arrastar no computador');
  }, { 'aria-pressed': 'false' });
  const bFoto = ferramenta('camera', 'Enviar foto', async () => {
    bFoto.disabled = true;
    const r = await fotografarTela(mon);
    bFoto.disabled = false;
    if (!r) return;
    const vivas = S.sessoes.filter((s) => s.status !== 'ended' && s.hosted);
    destinos.replaceChildren(
      el('img', { class: 'tv-foto', src: r.url, alt: 'Foto da tela que vai ser enviada' }),
      el('p', { class: 'tv-nota', text: vivas.length ? 'Escolha a conversa. A foto entra na mensagem e só vai quando você enviar.' : 'Nenhuma conversa aberta para receber a foto. Abra uma e tente de novo.' }),
      ...vivas.map((s) =>
        el('button', { class: 'tv-janela', type: 'button', onclick: () => (fotosDaTela.set(s.id, r), abrirGaveta(null), aoMandar(s.id)) }, icone('chat-text', 20), el('span', null, el('b', { text: nomeDaSessao(s) }), el('span', { text: S.contas.find((c) => c.id === s.account)?.nome || '' }))),
      ),
    );
    if (gavetas.foto.hidden) abrirGaveta('foto');
  });
  let armado = 0;
  const bBloquear = ferramenta('lock-simple', 'Bloquear', () => {
    if (Date.now() - armado > 4000) {
      armado = Date.now();
      bBloquear.lastChild.textContent = 'Confirmar';
      bBloquear.dataset.armado = 'sim';
      setTimeout(desarmar, 4000);
      return;
    }
    desarmar();
    mandar({ t: 'telaAcao', a: { acao: 'bloquear' } }, (erro) => avisar(erro || 'Computador bloqueado. Para voltar, só com a senha, no computador.'));
  });
  const desarmar = () => ((armado = 0), (bBloquear.lastChild.textContent = 'Bloquear'), delete bBloquear.dataset.armado);
  const bMostrar = noChat && el('button', { class: 'tv-botao tv-forte', type: 'button', onclick: () => noChat.mostrar(bMostrar, mon) }, icone('camera', 18), 'Mostrar ao agente');
  const bExpandir = noChat && ferramenta('sliders-horizontal', 'Mais controles', () => (S.computador?.maquina ? noChat.ampliar() : noChat.expandir()));
  const barra = noChat
    ? el('div', { class: 'tv-barra', role: 'toolbar', 'aria-label': 'Ferramentas da tela' }, bMostrar, inteira, bExpandir)
    : el('div', { class: 'tv-barra', role: 'toolbar', 'aria-label': 'Ferramentas da tela' }, bTeclado, bJanelas, bArrastar, aoMandar ? bFoto : null, inteira, bBloquear);

  // ---- teclado ao vivo: cada letra vai na hora, e apagar aqui apaga la. O campo guarda so o trecho que esta
  // sendo escrito: Enter, setas, atalhos e cliques comecam outro, porque o cursor do computador saiu do lugar.
  const campo = el('input', { class: 'tv-campo', type: 'text', 'aria-label': 'Digite: vai direto para o computador', autocomplete: 'off', autocapitalize: 'off', autocorrect: 'off', spellcheck: false, enterKeyHint: 'send', value: ANCORA });
  let escrito = '';
  const recomecar = () => ((escrito = ''), (campo.value = ANCORA));
  const presas = new Map(); // ctrl, alt, shift ou win -> travada
  const apertar = (t) => agir({ acao: 'tecla', tecla: t });
  function teclar(t) {
    apertar([...['ctrl', 'alt', 'shift', 'win'].filter((m) => presas.has(m)), t].join('+'));
    for (const [m, travada] of presas) if (!travada) presas.delete(m);
    marcarPresas();
    recomecar();
  }
  const escrever = (texto) => agir({ acao: texto.length > 200 ? 'colar' : 'digitar', texto });
  campo.addEventListener('input', () => {
    const novo = campo.value.replaceAll(ANCORA, '');
    const e = edicao(escrito, novo);
    if (presas.size && e.escrever) return /[a-z0-9]$/i.test(novo) ? teclar(novo.at(-1).toLowerCase()) : recomecar();
    if (!escrito && !novo) return campo.value.includes(ANCORA) ? undefined : teclar('backspace');
    for (let i = 0; i < e.apagar; i++) apertar('backspace');
    if (e.escrever) escrever(e.escrever);
    escrito = novo;
    if (novo.length > 48 && novo.endsWith(' ')) recomecar(); // trecho novo: uma correcao nunca apaga demais
    else if (!campo.value.includes(ANCORA)) campo.value = ANCORA + novo;
  });
  const olho = el('button', { class: 'tv-ic', type: 'button', 'aria-label': 'Esconder o texto', 'aria-pressed': 'false', onclick: () => {
    const esconder = campo.type === 'text';
    campo.type = esconder ? 'password' : 'text';
    olho.setAttribute('aria-pressed', String(esconder));
  } }, icone('eye', 20));
  const formTexto = el('form', { class: 'tv-escrever' }, el('label', { class: 'tv-rotulo' }, el('span', { text: 'Digite: vai direto para o computador' }), campo), olho);
  formTexto.addEventListener('submit', (ev) => (ev.preventDefault(), teclar('enter')));
  // Uma tecla nao tira o foco do campo (o teclado do celular continua aberto); com `repete`, segurar repete.
  function tecla(rotulo, fazer, { ic, repete, comRotulo = !ic, ...extra } = {}) {
    const b = el('button', { class: 'tv-tecla', type: 'button', 'aria-label': comRotulo ? null : rotulo, ...extra }, ic ? icone(ic, 18) : null, comRotulo ? rotulo : null);
    let espera = 0;
    let repetiu = false;
    const parar = () => clearTimeout(espera);
    b.addEventListener('mousedown', (ev) => ev.preventDefault());
    b.addEventListener('contextmenu', (ev) => ev.preventDefault());
    if (repete) {
      const outra = () => (fazer(), (repetiu = true), (espera = setTimeout(outra, 70)));
      b.addEventListener('pointerdown', () => ((repetiu = false), parar(), (espera = setTimeout(outra, 400))));
      for (const fim of ['pointerup', 'pointercancel', 'pointerleave']) b.addEventListener(fim, parar);
    }
    b.addEventListener('click', () => (repetiu ? (repetiu = false) : fazer()));
    return b;
  }
  // um toque vale para a proxima tecla, dois toques prendem, o terceiro solta
  const modificadores = [['Ctrl', 'ctrl'], ['Alt', 'alt'], ['Shift', 'shift'], ['Win', 'win']].map(([rotulo, m]) => {
    const b = tecla(rotulo, () => {
      if (!presas.has(m)) presas.set(m, false);
      else if (!presas.get(m)) presas.set(m, true);
      else presas.delete(m);
      marcarPresas();
    }, { 'aria-pressed': 'false' });
    b.dataset.m = m;
    return b;
  });
  function marcarPresas() {
    for (const b of modificadores) {
      b.setAttribute('aria-pressed', String(presas.has(b.dataset.m)));
      b.dataset.travada = presas.get(b.dataset.m) ? 'sim' : 'nao';
    }
  }
  const direta = (rotulo, t, extra) => tecla(rotulo, () => teclar(t), extra);
  const teclas = el('div', { class: 'tv-teclas', role: 'group', 'aria-label': 'Teclas' }, direta('Apagar', 'backspace', { ic: 'backspace', repete: true }), direta('Enter', 'enter'), direta('Esc', 'esc'), direta('Tab', 'tab'), modificadores,
    direta('Seta para a esquerda', 'left', { ic: 'arrow-left', repete: true }), direta('Seta para cima', 'up', { ic: 'arrow-up', repete: true }), direta('Seta para baixo', 'down', { ic: 'arrow-down', repete: true }), direta('Seta para a direita', 'right', { ic: 'arrow-right', repete: true }),
    direta('Delete', 'delete', { repete: true }), direta('Home', 'home'), direta('End', 'end'));
  const colarDaqui = navigator.clipboard?.readText && tecla('Colar deste aparelho', async () => {
    const texto = await navigator.clipboard.readText().catch(() => '');
    if (!texto) return avisar('Não consegui ler o que está copiado aqui.');
    agir({ acao: 'colar', texto });
    recomecar();
  });
  const atalhos = el('div', { class: 'tv-teclas', role: 'group', 'aria-label': 'Atalhos' }, colarDaqui || null,
    [['Selecionar tudo', 'ctrl+a'], ['Copiar', 'ctrl+c'], ['Colar', 'ctrl+v'], ['Recortar', 'ctrl+x'], ['Desfazer', 'ctrl+z'], ['Refazer', 'ctrl+y'], ['Apagar palavra', 'ctrl+backspace'], ['Salvar', 'ctrl+s'], ['Localizar', 'ctrl+f'], ['Trocar de janela', 'alt+tab'], ['Área de trabalho', 'win+d'], ['Recarregar', 'f5'], ['Tela cheia', 'f11']].map(([rotulo, t]) => tecla(rotulo, () => (apertar(t), recomecar()))));

  // ---- mousepad (so em tela de toque): o ponteiro anda o quanto o dedo anda, e o clique cai onde ele esta
  const mouse = { x: 0.5, y: 0.5 };
  const seta = el('i', { class: 'tv-seta', 'aria-hidden': 'true', hidden: true });
  lente.append(seta);
  let setaT = 0;
  let moveuEm = 0;
  let arrastoDe = null;
  const limitar = (v) => Math.min(1, Math.max(0, v));
  function moverMouse(px, py) {
    mouse.x = limitar(mouse.x + (px * 1.5) / (palco.clientWidth * zoom));
    mouse.y = limitar(mouse.y + (py * 1.5) / (palco.clientHeight * zoom));
    Object.assign(seta.style, { left: `${mouse.x * 100}%`, top: `${mouse.y * 100}%`, scale: String(1 / zoom) });
    seta.hidden = false;
    clearTimeout(setaT);
    setaT = setTimeout(() => (seta.hidden = true), 1200); // a imagem do computador ja alcancou
    if (zoom > 1) {
      // ampliada, a imagem acompanha o ponteiro
      const dentro = (v, lado) => Math.min(lado * 0.85, Math.max(lado * 0.15, v)) - v;
      dx += dentro(dx + mouse.x * palco.clientWidth * zoom, palco.clientWidth);
      dy += dentro(dy + mouse.y * palco.clientHeight * zoom, palco.clientHeight);
      encaixar();
    }
    if (arrastoDe || Date.now() - moveuEm < 50) return;
    moveuEm = Date.now();
    agir({ acao: 'mover', ...mouse });
  }
  const clicarNoMouse = (direito) => (recomecar(), agir({ acao: 'clicar', ...mouse, ...(direito ? { botao: 'direito' } : {}) }));
  const soltarArrasto = () => {
    agir({ acao: 'arrastar', ...arrastoDe, x2: mouse.x, y2: mouse.y });
    arrastoDe = null;
    desligarArrastar();
  };
  const area = el('div', { class: 'tv-pad', role: 'img', 'aria-label': 'Mousepad: deslize para mover o ponteiro, toque para clicar' }, el('p', null, 'Deslize para mover o mouse', el('br'), 'Toque para clicar, dois dedos para rolar'));
  const pad = el('div', { class: 'tv-mouse', hidden: true }, area, el('div', { class: 'tv-cliques' }, el('button', { class: 'tv-tecla', type: 'button', onclick: () => clicarNoMouse(false) }, 'Clicar'), el('button', { class: 'tv-tecla', type: 'button', 'aria-label': 'Clicar com o botão direito', onclick: () => clicarNoMouse(true) }, 'Direito')));
  const noPad = new Map();
  let g = null;
  let toqueEm = 0;
  area.addEventListener('contextmenu', (ev) => ev.preventDefault());
  // sem isto o navegador trata o deslizar como rolagem lancada e engole o toque seguinte em qualquer botao
  for (const x of [area, palco]) x.addEventListener('touchstart', (ev) => ev.target.closest('.tv-aviso') || ev.preventDefault(), { passive: false });
  area.addEventListener('pointerdown', (ev) => {
    area.setPointerCapture(ev.pointerId);
    noPad.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (noPad.size > 1) {
      clearTimeout(g?.longo);
      if (g) g.dois = true;
      return;
    }
    const duplo = ev.timeStamp - toqueEm < 300;
    g = { tipo: 'toque', duplo, dois: false, x: ev.clientX, y: ev.clientY, resto: 0 };
    g.longo = setTimeout(() => {
      navigator.vibrate?.(12);
      if (duplo) ((g.tipo = 'arrasto'), (arrastoDe = { ...mouse }));
      else ((g.tipo = 'feito'), clicarNoMouse(true));
    }, 480);
  });
  area.addEventListener('pointermove', (ev) => {
    const antes = noPad.get(ev.pointerId);
    if (!antes || !g) return;
    const [px, py] = [ev.clientX - antes.x, ev.clientY - antes.y];
    noPad.set(ev.pointerId, { x: ev.clientX, y: ev.clientY });
    if (g.dois) {
      if (g.tipo === 'arrasto' || noPad.size < 2) return;
      g.resto += py / 2;
      if (Math.abs(g.resto) > 9) g.tipo = 'rolar';
      const passos = g.tipo === 'rolar' ? Math.trunc(g.resto / 22) : 0;
      if (!passos) return;
      g.resto -= passos * 22;
      return agir({ acao: 'rolar', ...mouse, direcao: passos > 0 ? 'cima' : 'baixo', passos: Math.abs(passos) });
    }
    if (g.tipo === 'toque') {
      if (Math.hypot(ev.clientX - g.x, ev.clientY - g.y) <= 9) return;
      clearTimeout(g.longo);
      g.tipo = g.duplo || modoArrastar ? 'arrasto' : 'mover';
      if (g.tipo === 'arrasto') arrastoDe = { ...mouse };
    }
    if (g.tipo === 'mover' || g.tipo === 'arrasto') moverMouse(px, py);
  });
  const largar = (ev) => {
    if (!noPad.delete(ev.pointerId) || noPad.size || !g) return;
    clearTimeout(g.longo);
    if (ev.type === 'pointerup' && g.tipo === 'toque') {
      clicarNoMouse(g.dois);
      toqueEm = g.dois ? 0 : ev.timeStamp;
    } else if (g.tipo === 'arrasto') ev.type === 'pointerup' ? soltarArrasto() : (arrastoDe = null);
    else if (g.tipo === 'mover') agir({ acao: 'mover', ...mouse });
    g = null;
  };
  area.addEventListener('pointerup', largar);
  area.addEventListener('pointercancel', largar);

  // teclado de verdade: com a imagem em foco, o que se digita vai direto
  let fila = '';
  let filaT = 0;
  const soltarFila = () => {
    clearTimeout(filaT);
    if (fila) agir({ acao: 'digitar', texto: fila });
    fila = '';
  };
  palco.addEventListener('keydown', (ev) => {
    if (!podeMexer() || ev.isComposing) return;
    // Shift+Esc devolve o foco ao app: sem isso, quem navega por teclado ficaria preso na imagem
    if (ev.key === 'Escape' && ev.shiftKey) return palco.blur();
    const mod = ev.ctrlKey || ev.altKey || ev.metaKey;
    const nome = TECLAS_DA_TELA[ev.key] || (/^F\d{1,2}$/.test(ev.key) || (mod && ev.key.length === 1) ? ev.key.toLowerCase() : null);
    if (!nome && ev.key.length !== 1) return;
    ev.preventDefault();
    ev.stopPropagation();
    if (nome) {
      soltarFila();
      return agir({ acao: 'tecla', tecla: [ev.ctrlKey && 'ctrl', ev.altKey && 'alt', ev.metaKey && 'win', ev.shiftKey && 'shift', nome].filter(Boolean).join('+') });
    }
    fila += ev.key;
    clearTimeout(filaT);
    filaT = setTimeout(soltarFila, 90);
  });

  // ---- janelas e monitores
  const lista = el('div', { class: 'tv-janelas' });
  const destinos = el('div', { class: 'tv-janelas' });
  async function carregarJanelas() {
    lista.replaceChildren(el('p', { class: 'tv-nota', text: 'Buscando as janelas abertas' }));
    const r = await pedirTela({ t: 'telaJanelas' });
    if (!r?.janelas) return lista.replaceChildren(el('p', { class: 'tv-nota', text: 'Não consegui listar as janelas.' }));
    lista.replaceChildren(
      ...(r.monitores?.length > 1
        ? [el('div', { class: 'tv-monitores', role: 'group', 'aria-label': 'Monitor' }, r.monitores.map((m, i) => el('button', { class: 'tv-tecla', type: 'button', 'aria-pressed': String(i === mon), onclick: () => ((mon = i), (hash = ''), (zoom = 1), encaixar(), corte?.abort(), carregarJanelas()) }, `Monitor ${i + 1}${m.principal ? ', principal' : ''}`)))]
        : []),
      ...r.janelas.map((j) =>
        el('button', { class: 'tv-janela', type: 'button', disabled: !podeMexerNaTela(), onclick: () => (agir({ acao: 'focar', janela: j.id }), abrirGaveta(null)) }, icone('app-window', 20), el('span', null, el('b', { text: j.titulo }), el('span', { text: j.programa + (j.estado === 'frente' ? ', na frente' : j.estado === 'minimizada' ? ', minimizada' : '') }))),
      ),
      ...(r.janelas.length ? [] : [el('p', { class: 'tv-nota', text: 'Nenhuma janela aberta.' })]),
    );
  }
  const gavetas = { teclado: el('div', { class: 'tv-gaveta', hidden: true }, formTexto, teclas, atalhos), janelas: el('div', { class: 'tv-gaveta', hidden: true }, lista), foto: el('div', { class: 'tv-gaveta', hidden: true }, destinos) };
  const botoes = { teclado: bTeclado, janelas: bJanelas, foto: bFoto };
  function focarNoCampo() {
    campo.focus();
    // digitando, a imagem aproxima de onde foi o ultimo clique
    if (toque.matches && zoom === 1 && (mouse.x !== 0.5 || mouse.y !== 0.5)) {
      zoom = 2;
      dx = palco.clientWidth * (0.5 - mouse.x * 2);
      dy = palco.clientHeight * (0.5 - mouse.y * 2);
      encaixar();
    }
  }
  const toque = matchMedia('(pointer: coarse)');
  const mostrarPad = () => (pad.hidden = !!noChat || !podeMexer() || !toque.matches || Object.values(gavetas).some((x) => !x.hidden));
  function abrirGaveta(qual) {
    for (const [k, g] of Object.entries(gavetas)) {
      const abre = k === qual && g.hidden;
      g.hidden = !abre;
      botoes[k].setAttribute('aria-expanded', String(abre));
      if (abre && k === 'janelas') carregarJanelas();
      if (abre && k === 'teclado') focarNoCampo();
    }
    mostrarPad();
  }

  const raiz = el('div', { class: 'tv' }, palco, barra, ...Object.values(gavetas), pad);
  return {
    raiz,
    ligar() {
      hash = '';
      dizer('Abrindo a tela do computador');
      laco(++vez);
    },
    desligar() {
      vez++;
      corte?.abort();
      soltarFila();
    },
    atualizar(podeEnviar = true) {
      const mexe = podeMexer();
      // no proprio computador nao ha o que controlar: o botao aumenta e diminui a previa do canto
      if (bExpandir && S.computador?.maquina) bExpandir.lastChild.textContent = noChat.grande() ? 'Diminuir' : 'Ampliar';
      if (bMostrar) bMostrar.hidden = !podeEnviar;
      bTeclado.hidden = bArrastar.hidden = bBloquear.hidden = !mexe;
      if (!mexe) gavetas.teclado.hidden = true;
      mostrarPad();
      if (mexe) palco.tabIndex = 0;
      else palco.removeAttribute('tabindex');
    },
  };
}

// ------------------------------------------------------------ a tela dentro de uma conversa
// O botao fica no topo da conversa. Um toque abre a previa ali mesmo, outro poe a foto na mensagem. A foto so vai para o agente quando a mensagem for enviada.
function telaNaConversa({ classe, rotulos = ['Ver tela', 'Fechar tela'], aoFoto, aoExpandir, aberta = false }) {
  const rotulo = el('span');
  const botao = el('button', { class: classe, type: 'button', onclick: () => ((aberta = !aberta), atualizar(...ultimo)) }, icone('monitor', 18), rotulo);
  const fechado = el('p', { class: 'tv-nota' });
  const visor = criarTelaViva({ noChat: { mostrar, expandir: aoExpandir, ampliar: () => (painel.classList.toggle('grande'), atualizar(...ultimo)), grande: () => painel.classList.contains('grande') } });
  const painel = el('section', { class: 'tv-chat', 'aria-label': 'Tela do computador', hidden: true }, visor.raiz, fechado);
  let ligada = false;
  let ultimo = [true, true];
  async function mostrar(b, mon) {
    b.disabled = true;
    const f = await fotografarTela(mon);
    b.disabled = false;
    if (f && aoFoto(fotoComoAnexo(f)) !== false) avisar('A foto da tela está na mensagem. Ela só vai quando você enviar.');
  }
  function atualizar(naConversa, podeEnviar) {
    ultimo = [naConversa, podeEnviar];
    const c = S.computador;
    const mostra = aberta && naConversa && !!c?.ok;
    const pode = mostra && podeVerTela();
    botao.hidden = !c?.ok || !naConversa;
    rotulo.textContent = rotulos[aberta ? 1 : 0];
    botao.title = aberta ? 'Fechar a tela do computador' : 'Ver a tela do computador';
    botao.setAttribute('aria-label', botao.title);
    botao.setAttribute('aria-expanded', String(mostra));
    painel.hidden = !mostra;
    visor.raiz.hidden = !pode;
    fechado.hidden = pode;
    fechado.textContent = 'A tela está fechada para outros aparelhos. No computador, abra Computador no duckV e escolha "Só ver" ou "Ver e controlar". Depois disso, basta um toque aqui.';
    visor.atualizar(podeEnviar);
    if (pode !== ligada) (ligada = pode) ? visor.ligar() : visor.desligar();
  }
  return { botao, painel, atualizar, aberta: () => aberta, desligar: () => ((ligada = false), visor.desligar()) };
}

// ------------------------------------------------------------ o que foi feito
function registroDaTela() {
  const lista = el('ol', { class: 'tv-registro' });
  let marcado = '';
  return {
    raiz: lista,
    atualizar(n = 40) {
      const itens = (S.computador?.registro || []).slice(0, n);
      const nova = JSON.stringify(itens);
      if (nova === marcado) return;
      marcado = nova;
      lista.replaceChildren(
        ...itens.map((r) => el('li', { class: r.erro ? 'erro' : null }, el('time', { text: new Date(r.em).toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' }) }), el('b', { text: r.quem }), el('span', { text: r.texto }))),
        ...(itens.length ? [] : [el('li', { class: 'tv-nota', text: 'Nada ainda. Cada ação de um agente na tela aparece aqui.' })]),
      );
    },
  };
}
