// O fim da conversa, igual na pagina do celular e na janela do computador: a mensagem que ainda esta a
// caminho, a espera da resposta (o que o agente faz agora, ha quanto tempo e quanto ja andou), o balanco
// de quando ele termina, o botao que volta para o fim e as acoes do agente juntas num bloco so.
// el, icone, S, agora e avisar sao da pagina que carrega este arquivo; o resto vem de comum.js.
/* global el, icone, S, agora, avisar, compacto, plural, fHora, precisa, semMovimento */
'use strict';

const fData = new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'short' });
const ICONE_FERRAMENTA = (nome = '') =>
  /^(Bash|PowerShell|BashOutput|KillShell|Monitor)$/.test(nome) ? 'terminal-window'
    : /^(Edit|MultiEdit|Write|NotebookEdit)$/.test(nome) ? 'pencil-simple'
      : /^(Read|NotebookRead)$/.test(nome) ? 'file-text'
        : /^(Grep|Glob|LS|ToolSearch)$/.test(nome) ? 'magnifying-glass'
          : /^(TodoWrite|TaskCreate|TaskUpdate|TaskList)$/.test(nome) ? 'list-checks'
            : /^(WebFetch|WebSearch)$/.test(nome) || nome.startsWith('mcp__') ? 'globe'
              : /^(Task|Agent|Skill|Workflow)$/.test(nome) ? 'sparkle'
                : 'wrench';
const nomeFerramenta = (nome = '') => (nome.startsWith('mcp__') ? nome.split('__').slice(1).join(' · ') : nome);

// "12 s", "3 min 4 s", "1 h 20 min": o tempo de um turno, do jeito que se le em voz alta.
function duracao(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  if (s < 60) return `${s} s`;
  const m = Math.floor(s / 60);
  if (m < 60) return s % 60 ? `${m} min ${s % 60} s` : `${m} min`;
  return m % 60 ? `${Math.floor(m / 60)} h ${m % 60} min` : `${Math.floor(m / 60)} h`;
}
// "agora", "há 5 min", "há 3 h", "ontem" ou a data: quando algo aconteceu, para as listas.
function haQuanto(ts) {
  const m = Math.floor((agora() - ts) / 60000);
  if (m < 1) return 'agora';
  if (m < 60) return `há ${m} min`;
  if (m < 24 * 60) return `há ${Math.floor(m / 60)} h`;
  return m < 48 * 60 ? 'ontem' : fData.format(ts);
}

// ------------------------------------------------------------ o que o agente faz agora
// O servidor manda "Bash: Roda os testes"; na tela vira "Rodando um comando" e, embaixo, "Roda os testes".
const FAZENDO = [
  [/^(Bash|PowerShell)$/, 'Rodando um comando'],
  [/^(BashOutput|Monitor)$/, 'Acompanhando um comando'],
  [/^(Edit|MultiEdit|NotebookEdit)$/, 'Editando'],
  [/^Write$/, 'Escrevendo um arquivo'],
  [/^(Read|NotebookRead)$/, 'Lendo'],
  [/^(Grep|Glob|LS|ToolSearch)$/, 'Procurando'],
  [/^(TodoWrite|TaskCreate|TaskUpdate|TaskList)$/, 'Organizando as tarefas'],
  [/^WebSearch$/, 'Pesquisando na internet'],
  [/^WebFetch$/, 'Lendo uma página'],
  [/^(Task|Agent|Workflow)$/, 'Trabalhando com ajudantes'],
  [/^Skill$/, 'Usando uma skill'],
  [/^painel/, 'Usando o computador'],
];
function atividadeDe(s) {
  const a = String(s.activity || '').trim();
  const [, nome = a, detalhe = ''] = /^([^:\s][^:]{0,60}): ([\s\S]*)$/.exec(a) || [];
  const verbo = FAZENDO.find(([re]) => re.test(nome))?.[1];
  if (verbo) return { titulo: verbo, detalhe };
  if (/^[A-Z][A-Za-z]+$/.test(nome) && detalhe) return { titulo: `Usando ${nome}`, detalhe };
  return { titulo: a || 'Trabalhando', detalhe: '' };
}
// "3 ações · 1,2 mil tokens": o quanto o turno ja andou.
const andamento = (t) => [t.acoes ? plural(t.acoes, 'ação', 'ações') : '', t.tokens >= 100 ? `${compacto.format(t.tokens)} tokens` : ''].filter(Boolean);
// O tempo so vale para as sessoes que o computador acompanha desde o comeco do turno.
const turnoDe = (s) => (s.turno && s.origem !== 'nuvem' && s.origem !== 'cowork' ? s.turno : null);

// ------------------------------------------------------------ fim da conversa
// Uso: const fim = fimDaConversa(conversa, { reenviar }); fim.por(no) no lugar de conversa.append(no).
function fimDaConversa(conversa, { reenviar }) {
  const pendentes = []; // o que voce mandou e a conversa ainda nao mostra: { texto, em, no }
  const titulo = el('span', { class: 'espera-titulo' });
  const relogio = el('span', { class: 'espera-tempo' });
  const detalhe = el('span', { class: 'espera-detalhe' });
  const tentar = el('button', { class: 'espera-botao', type: 'button', hidden: true, onclick: () => reenviar?.() }, icone('arrows-clockwise', 16), 'Mandar de novo');
  const marca = el('span', { class: 'espera-marca', 'aria-hidden': 'true' });
  const espera = el('div', { class: 'espera', hidden: true }, marca, el('div', { class: 'espera-t' }, el('p', null, titulo, relogio), detalhe), tentar);
  const caminho = el('div', { class: 'a-caminho', hidden: true });
  // O relogio anda sozinho e nao pode falar a cada segundo: quem usa leitor de tela ouve so as mudancas.
  const fala = el('p', { class: 'so-leitor', role: 'status' });
  const caixa = el('div', { class: 'fim-conversa', 'aria-live': 'off' }, caminho, espera);
  const novas = el('span', { class: 'ir-fim-n', hidden: true });
  const botao = el('button', { class: 'ir-fim', type: 'button', 'aria-label': 'Ir para o fim da conversa', onclick: () => rolar(true) }, icone('arrow-down', 18), novas);
  const flutua = el('div', { class: 'ir-fim-caixa', 'data-longe': 'nao' }, botao);
  conversa.append(caixa, flutua);
  conversa.after(fala);

  let sessao = null;
  let contador = null;
  let noFim = true;
  let chegaram = 0;
  let marcaAtual = '';
  const rolar = (suave) => conversa.scrollTo({ top: conversa.scrollHeight, behavior: suave && !semMovimento.matches ? 'smooth' : 'auto' });
  const segurar = () => noFim && rolar(false);
  const lerPosicao = () => {
    noFim = conversa.scrollHeight - conversa.scrollTop - conversa.clientHeight < 96;
    flutua.dataset.longe = noFim ? 'nao' : 'sim';
    botao.tabIndex = noFim ? -1 : 0;
    if (noFim) (chegaram = 0), (novas.hidden = true);
  };
  conversa.addEventListener('scroll', lerPosicao, { passive: true });
  // A caixa de mensagem cresce, um pedido aparece, o teclado abre: quem estava no fim continua no fim.
  const tamanho = new ResizeObserver(segurar);
  tamanho.observe(conversa);
  tamanho.observe(caixa);

  function desenharMarca(qual) {
    if (marca.dataset.como === qual) return;
    marca.dataset.como = qual;
    marca.replaceChildren(icone(qual === 'erro' ? 'warning-circle' : qual === 'pede' ? 'hand-palm' : qual === 'fim' ? 'check' : 'asterisk', qual === 'fim' ? 16 : 22));
  }
  function bater() {
    const t = sessao && turnoDe(sessao);
    const rodando = sessao?.status === 'working' || pendentes.length;
    if (!caixa.isConnected || !rodando) return pararRelogio();
    const desde = t && !t.fim ? t.em : pendentes[0]?.em;
    const passou = desde ? agora() - desde : 0;
    relogio.textContent = desde && passou >= 1000 ? [duracao(passou), ...(t && !t.fim ? andamento(t) : [])].join(' · ') : '';
    if (!detalhe.dataset.fixo) {
      const longo = passou > 40_000 && sessao?.status === 'working';
      detalhe.textContent = longo ? 'Esta está demorando mais. Pode fazer outra coisa enquanto isso.' : '';
      detalhe.hidden = !longo;
    }
  }
  function pararRelogio() {
    clearInterval(contador);
    contador = null;
  }
  // Um estado por vez: a caminho, trabalhando, esperando voce, erro, ou o balanco do que acabou de fazer.
  function estado() {
    const s = sessao;
    if (!s || s.status === 'ended') return null;
    if (precisa(s)) return { como: 'pede', titulo: 'Esperando você responder', detalhe: s.canSend || s.perms.length ? 'O pedido está logo abaixo.' : 'Responda na janela da sessão, no computador.' };
    if (s.status === 'error') return { como: 'erro', titulo: 'A resposta parou no meio', detalhe: s.activity || 'O agente terminou com erro.', tentar: s.canSend };
    if (s.status === 'working') {
      const a = s.activity === 'Recebendo sua mensagem' ? { titulo: 'Mensagem entregue', detalhe: '' } : atividadeDe(s);
      return { como: 'trabalha', ...a };
    }
    if (pendentes.length) return { como: 'trabalha', titulo: 'Enviando', detalhe: '' };
    const t = turnoDe(s);
    if (t?.fim && (t.acoes || t.tokens >= 100)) return { como: 'fim', titulo: `Trabalhou por ${[duracao(t.fim - t.em), ...andamento(t)].join(' · ')}`, detalhe: '' };
    return null;
  }
  function desenhar() {
    const e = estado();
    espera.hidden = !e;
    caixa.classList.toggle('vazia', !e && !pendentes.length);
    if (!e) return pararRelogio();
    espera.dataset.como = e.como;
    desenharMarca(e.como);
    if (titulo.textContent !== e.titulo) {
      titulo.textContent = e.titulo;
      if (e.como === 'trabalha' && !semMovimento.matches) titulo.animate([{ opacity: 0, transform: 'translateY(4px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' });
    }
    detalhe.dataset.fixo = e.detalhe ? 'sim' : '';
    detalhe.textContent = e.detalhe;
    detalhe.hidden = !e.detalhe;
    tentar.hidden = !e.tentar;
    if (e.como !== 'trabalha') (relogio.textContent = ''), pararRelogio();
    else {
      bater();
      contador ||= setInterval(bater, 1000);
    }
    // para o leitor de tela: so quando muda de estado, nunca a cada ferramenta
    const m = e.como;
    if (m !== marcaAtual) {
      if (marcaAtual) fala.textContent = m === 'trabalha' ? 'O agente está trabalhando' : e.titulo;
      marcaAtual = m;
    }
  }
  function tirar(p) {
    pendentes.splice(pendentes.indexOf(p), 1);
    p.no.remove();
    caminho.hidden = !pendentes.length;
  }

  return {
    por: (no) => conversa.insertBefore(no, caixa),
    ultimo: () => caixa.previousElementSibling,
    limpar: () => conversa.replaceChildren(caixa, flutua),
    rolar,
    // Aparece na hora em que voce envia, antes de o computador confirmar. Um /comando nao vira mensagem.
    mandou(texto, no) {
      if (texto.startsWith('/')) return null;
      const p = { texto: texto.trim(), em: agora(), no: el('div', { class: 'caminho-item' }, no) };
      pendentes.push(p);
      caminho.append(p.no);
      caminho.hidden = false;
      desenhar();
      noFim = true;
      rolar(true);
      return () => pendentes.includes(p) && (tirar(p), desenhar());
    },
    // Chegaram mensagens de verdade: a que estava a caminho sai do rodape e entra na conversa.
    chegou(itens, tudo) {
      for (const m of itens) {
        if (m.role !== 'user' || (tudo && !pendentes.length)) continue;
        const p = pendentes.find((x) => x.texto === String(m.text || '').trim()) || (tudo ? null : pendentes[0]);
        if (p) tirar(p);
      }
      if (!tudo && !noFim) {
        chegaram += itens.filter((m) => m.role === 'assistant').length;
        novas.hidden = !chegaram;
        novas.textContent = chegaram === 1 ? '1 nova' : `${chegaram} novas`;
      }
      desenhar();
      if (tudo) rolar(false);
      else if (noFim) rolar(true);
    },
    atualizar(s) {
      sessao = s;
      const naFila = new Set((s?.fila || []).map((x) => x.texto.trim()));
      for (const p of [...pendentes]) {
        // foi para a fila, ou o agente ja respondeu sem que ela aparecesse: nao fica pendurada
        if (naFila.has(p.texto) || (s?.status === 'idle' && agora() - p.em > 15_000)) tirar(p);
      }
      desenhar();
    },
    fechar() {
      pararRelogio();
      tamanho.disconnect();
    },
  };
}

// Enquanto a conversa nao chega do computador: linhas no lugar das mensagens, no mesmo desenho delas.
const esqueletoDaConversa = () =>
  el('div', { class: 'conversa-esqueleto', 'aria-hidden': 'true' }, ...['eu', 'ele', 'ele', 'ele curta', 'eu curta', 'ele', 'ele curta'].map((c) => el('i', { class: c })));

// O botao da caixa: com o agente trabalhando e nada escrito, ele para; com texto, envia (e entra na fila).
function modoDoEnviar(botao, parar) {
  if (botao.dataset.modo === (parar ? 'parar' : 'enviar')) return;
  botao.dataset.modo = parar ? 'parar' : 'enviar';
  botao.type = parar ? 'button' : 'submit'; // Enter com a caixa vazia nunca interrompe
  botao.setAttribute('aria-label', parar ? 'Interromper o agente' : 'Enviar');
  botao.replaceChildren(icone(parar ? 'stop' : 'arrow-up', 20));
}

// ------------------------------------------------------------ mensagens
// Copiar, editar, mandar de novo: uma linha discreta embaixo da mensagem.
const acoesDaMensagem = (acoes) =>
  el('div', { class: 'm-acoes' }, ...acoes.filter(Boolean).map(([ic, rotulo, fazer]) => el('button', { type: 'button', 'aria-label': rotulo, onclick: (ev) => (ev.stopPropagation(), fazer(ev.currentTarget)) }, icone(ic, 17))));
async function copiarTexto(texto, botao) {
  try {
    await navigator.clipboard.writeText(texto);
  } catch {
    return avisar('Não consegui copiar. Selecione o texto e copie à mão.');
  }
  botao.replaceChildren(icone('check', 17));
  botao.dataset.ok = '';
  setTimeout(() => (botao.replaceChildren(icone('copy', 17)), delete botao.dataset.ok), 1600);
}

// Uma linha de atividade: icone da ferramenta, nome e o que ela fez.
const linhaAtividade = (m) => el('li', null, icone(ICONE_FERRAMENTA(m.tool), 15), el('b', { text: nomeFerramenta(m.tool) }), el('span', { text: m.text || '' }));
// Ferramentas seguidas viram um bloco so de "atividade", que abre com um clique.
function grupoAtividade(primeira) {
  const resumo = el('span', { class: 'resumo' });
  const qtd = el('b');
  const ic = el('span', { class: 'ic' });
  const cab = el('button', { class: 'atividade-cab', type: 'button', 'aria-expanded': 'false' }, ic, qtd, resumo, icone('caret-down', 14));
  const lista = el('ol', { class: 'atividade-lista' });
  const g = el('div', { class: 'm atividade', 'data-aberto': 'nao' }, cab, el('div', { class: 'atividade-corpo' }, lista));
  cab.addEventListener('click', () => {
    const abrir = g.dataset.aberto !== 'sim';
    g.dataset.aberto = abrir ? 'sim' : 'nao';
    cab.setAttribute('aria-expanded', String(abrir));
  });
  g.somar = (m) => {
    lista.append(linhaAtividade(m));
    const n = lista.childElementCount;
    ic.replaceChildren(icone(ICONE_FERRAMENTA(m.tool), 15));
    qtd.textContent = n > 1 ? `${n} ações` : nomeFerramenta(m.tool);
    resumo.textContent = n > 1 ? `${nomeFerramenta(m.tool)} ${m.text || ''}`.trim() : m.text || '';
    g.dataset.ultima = m.tool || '';
  };
  g.somar(primeira);
  return g;
}
// Separador de horario quando a conversa ficou parada um tempo (ou mudou de dia).
function marcaDeTempo(ts) {
  const d = new Date(ts);
  const hoje = new Date(agora());
  const ontem = new Date(hoje);
  ontem.setDate(hoje.getDate() - 1);
  const dia = d.toDateString() === hoje.toDateString() ? 'Hoje' : d.toDateString() === ontem.toDateString() ? 'Ontem' : fData.format(d);
  return el('div', { class: 'quando', role: 'separator' }, el('span', { text: `${dia}, ${fHora.format(d)}` }));
}
// Poe as mensagens na conversa, em ordem: horario depois de uma pausa e ferramentas seguidas num bloco.
function escritorDaConversa(fim, criarMensagem) {
  let ultimoTs = 0;
  const entrar = (no) => {
    if (semMovimento.matches) return;
    no.classList.add('entra-msg');
    no.addEventListener('animationend', () => no.classList.remove('entra-msg'), { once: true });
  };
  return {
    zerar: () => (fim.limpar(), (ultimoTs = 0)),
    por(m, animar) {
      if (m.ts && (!ultimoTs || m.ts - ultimoTs > 30 * 60_000 || new Date(m.ts).toDateString() !== new Date(ultimoTs).toDateString())) fim.por(marcaDeTempo(m.ts));
      if (m.ts) ultimoTs = m.ts;
      const ultimo = fim.ultimo();
      if (m.role === 'tool' && ultimo?.classList.contains('atividade')) return ultimo.somar(m);
      const no = m.role === 'tool' ? grupoAtividade(m) : criarMensagem(m);
      fim.por(no);
      if (animar) entrar(no);
    },
  };
}
