// O fim da conversa, igual na pagina do celular e na janela do computador: a mensagem que ainda esta a
// caminho, a espera da resposta (o que o agente faz agora, ha quanto tempo e quanto ja andou), o balanco
// de quando ele termina, o botao que volta para o fim, as acoes do agente juntas num bloco so e a fila de
// mensagens em cima da caixa.
// el, icone, S, agora, avisar, mandar e criarMensagem sao da pagina que carrega este arquivo; o resto vem de comum.js.
/* global el, icone, S, agora, avisar, mandar, criarMensagem, compacto, plural, fHora, precisa, semMovimento, anexosDoTexto, sessaoPorId */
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
// O que o agente fez, em portugues; ferramenta que nao esta aqui aparece com o proprio nome.
const FEZ = { Bash: 'Rodou', PowerShell: 'Rodou', Read: 'Leu', Write: 'Escreveu', Edit: 'Editou', MultiEdit: 'Editou', NotebookEdit: 'Editou', Grep: 'Procurou', Glob: 'Procurou', WebSearch: 'Pesquisou', WebFetch: 'Abriu a página', Task: 'Ajudante', Agent: 'Ajudante', TodoWrite: 'Tarefas', TaskCreate: 'Nova tarefa', TaskUpdate: 'Tarefa', AskUserQuestion: 'Perguntou' };
const nomeFerramenta = (nome = '') => (Object.hasOwn(FEZ, nome) ? FEZ[nome] : nome.startsWith('mcp__') ? nome.split('__').slice(1).join(': ') : nome);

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
// "3 ações, 1,2 mil tokens": o quanto o turno ja andou.
const andamento = (t) => [t.acoes ? plural(t.acoes, 'ação', 'ações') : '', t.tokens >= 100 ? `${compacto.format(t.tokens)} tokens` : ''].filter(Boolean);
// O tempo so vale para as sessoes que o computador acompanha desde o comeco do turno.
const turnoDe = (s) => (s.turno && s.origem !== 'nuvem' && s.origem !== 'cowork' ? s.turno : null);

// ------------------------------------------------------------ fim da conversa
// O historico muda a mensagem: tabulacao vira espaco, o caminho de uma imagem vira "[Image #1]".
const semForma = (t) => anexosDoTexto(t).texto.replace(/\[Image #\d+\]/g, ' ').replace(/\s+/g, ' ').trim();
const ESPERA_ECO = 20_000; // fora da fila e sem aparecer na conversa por este tempo: o "Enviando" sai

// Uso: const fim = fimDaConversa(conversa, { reenviar }); fim.por(no) no lugar de conversa.append(no).
// curto (celular): so o tempo, sem acoes nem tokens; e o pedido, que tem cartao logo abaixo, nao se repete aqui.
function fimDaConversa(conversa, { reenviar, curto = false }) {
  const conta = (t) => (curto ? [] : andamento(t));
  // O que voce mandou e a conversa ainda nao mostra: { texto, em, aceita, fila (id na fila), saiu, no }.
  // Na fila ela aparece na lista da fila; aqui so depois de sair de la ("saiu") e ate a conversa mostrar.
  const pendentes = [];
  const aCaminho = () => pendentes.find((p) => !p.no.hidden);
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
    const p = aCaminho();
    const rodando = sessao?.status === 'working' || p;
    if (!caixa.isConnected || !rodando) return pararRelogio();
    const desde = t && !t.fim ? t.em : p?.saiu || p?.em;
    const passou = desde ? agora() - desde : 0;
    relogio.textContent = desde && passou >= 1000 ? [duracao(passou), ...(t && !t.fim ? conta(t) : [])].join(', ') : '';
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
    // sem a ligacao nada disto e de agora: "trabalhando" ficaria contando sozinho
    if (S.ligado === false) return { como: 'erro', titulo: 'Sem conexão com o computador', detalhe: 'Reconectando. O que você escrever fica guardado.' };
    if (precisa(s)) return { como: 'pede', titulo: 'Esperando você responder', detalhe: s.canSend || s.perms.length ? 'O pedido está logo abaixo.' : 'Responda na janela da conversa, no computador.' };
    if (s.status === 'error') return { como: 'erro', titulo: 'A resposta parou no meio', detalhe: s.activity || 'O agente terminou com erro.', tentar: s.canSend };
    if (s.status === 'working') {
      const a = s.activity === 'Recebendo sua mensagem' ? { titulo: 'Mensagem entregue', detalhe: '' } : atividadeDe(s);
      return { como: 'trabalha', ...a };
    }
    if (aCaminho()) return { como: 'trabalha', titulo: 'Enviando', detalhe: '' };
    const t = turnoDe(s);
    if (t?.fim && (t.acoes || t.tokens >= 100)) return { como: 'fim', titulo: `Trabalhou por ${[duracao(t.fim - t.em), ...conta(t)].join(', ')}`, detalhe: '' };
    return null;
  }
  function desenhar() {
    const e = estado();
    espera.hidden = !e || (curto && e.como === 'pede' && !!(sessao.canSend || sessao.perms.length));
    caixa.classList.toggle('vazia', !e && !aCaminho());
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
    if (!pendentes.includes(p)) return;
    pendentes.splice(pendentes.indexOf(p), 1);
    clearTimeout(p.relogio);
    p.no.remove();
    caminho.hidden = !aCaminho();
  }

  // Uma mensagem de verdade chegou: e a que estava a caminho? So vale a que veio depois do envio, para um
  // texto igual, mandado antes, nao passar por ela.
  function conferir(m) {
    if (m.role === 'user') {
      const t = semForma(m.text);
      const veioDepois = pendentes.filter((p) => (!p.fila || p.saiu) && !(m.ts < p.em - 1500));
      const igual = veioDepois.find((p) => p.texto === t);
      // o Claude Code junta numa so as que chegam coladas
      const juntas = igual ? [igual] : veioDepois.filter((p) => p.texto && ` ${t} `.includes(` ${p.texto} `));
      if (!juntas.length) return tirar(pendentes.find((p) => p.saiu && m.ts > p.saiu));
      // as mandadas antes destas ja passaram
      for (const p of pendentes.slice(0, pendentes.indexOf(juntas[0]))) if (p.saiu) tirar(p);
      juntas.forEach(tirar);
    } else if (m.role === 'assistant' || m.role === 'tool') {
      // o agente ja responde: ela foi lida, mesmo que a conversa nao a mostre
      for (const p of [...pendentes]) if (p.saiu && m.ts > p.saiu) tirar(p);
    }
  }

  return {
    por: (no) => conversa.insertBefore(no, caixa),
    ultimo: () => caixa.previousElementSibling,
    limpar: () => conversa.replaceChildren(caixa, flutua),
    rolar,
    // Aparece na hora em que voce envia, antes de o computador confirmar. Um /comando nao vira mensagem.
    // Devolve a funcao que recebe a resposta do computador: (erro) => ...
    mandou(texto) {
      if (texto.startsWith('/')) return () => {};
      const p = { bruto: texto, texto: semForma(texto), em: agora(), aceita: false, fila: null, saiu: 0, no: el('div', { class: 'caminho-item' }, criarMensagem({ role: 'user', text: texto })) };
      pendentes.push(p);
      caminho.append(p.no);
      caminho.hidden = false;
      desenhar();
      noFim = true;
      rolar(true);
      return (erro) => {
        p.aceita = true;
        if (erro) (tirar(p), desenhar());
      };
    },
    // Voce tirou da fila: nao foi enviada, nao volta como "Enviando".
    tirouDaFila(idFila) {
      tirar(pendentes.find((p) => p.fila === idFila));
    },
    // Chegaram mensagens de verdade: a que estava a caminho sai do rodape e entra na conversa.
    chegou(itens, tudo) {
      for (const m of itens) if (pendentes.length) conferir(m);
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
      const livres = [...(s?.fila || [])];
      for (const p of pendentes) {
        if (!p.aceita) continue;
        const i = livres.findIndex((x) => (p.fila ? x.id === p.fila : semForma(x.texto) === p.texto));
        if (i >= 0) {
          const [x] = livres.splice(i, 1);
          if (x.texto !== p.bruto) p.no.replaceChildren(criarMensagem({ role: 'user', text: x.texto })); // editada na fila
          Object.assign(p, { fila: x.id, bruto: x.texto, texto: semForma(x.texto), saiu: 0 });
          clearTimeout(p.relogio);
          p.no.hidden = true;
        } else if (!p.saiu) {
          p.saiu = agora();
          p.no.hidden = false;
          p.relogio = setTimeout(() => (tirar(p), desenhar()), ESPERA_ECO);
        }
      }
      caminho.hidden = !aCaminho();
      desenhar();
    },
    fechar() {
      pararRelogio();
      for (const p of pendentes) clearTimeout(p.relogio);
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

// ------------------------------------------------------------ mensagens na fila
// Enquanto o agente trabalha, o que voce manda espera no computador: uma linha por mensagem acima da caixa,
// com mandar agora, editar e tirar. Elas saem sozinhas quando o turno acaba. Com mais de duas, ou com um
// pedido aberto, o resto fica atras de "Mais N na fila": a caixa de mensagem nunca sai da tela.
function filaDeMensagens(id, { aoTirar, verTerminal, enterSalva }) {
  const titulo = el('p', { class: 'fila-titulo' });
  const aviso = el('button', { class: 'fila-aviso', type: 'button', onclick: verTerminal }, icone('warning-circle', 18), el('span'));
  const lista = el('div', { class: 'fila-lista', role: 'list', 'aria-label': 'Mensagens na fila' });
  const mais = el('button', { class: 'fila-mais', type: 'button', onclick: () => ((aberta = !aberta), redesenhar()) }, el('span'), icone('caret-down', 16));
  const raiz = el('div', { class: 'fila-msgs', hidden: true }, titulo, aviso, lista, mais);
  const nos = new Map(); // chave -> no: a linha que nao mudou fica onde esta, e quem edita nao perde o texto
  let editando = null;
  let aberta = false;
  const redesenhar = () => desenhar(sessaoPorId(id));
  const editar = (qual) => {
    editando = qual;
    redesenhar();
    lista.querySelector('textarea')?.focus(); // ja, dentro do toque: senao o iPhone nao abre o teclado
  };
  const pedir = (t, item, pronto) => mandar({ t, instance: id, id: item.id }, pronto);

  function formulario(item) {
    const campoId = `fila-${id}-${item.id}`;
    const campo = el('textarea', { id: campoId, rows: 2, value: item.texto });
    const salvar = () => {
      const text = campo.value.trim();
      if (!text) return avisar('A mensagem ficou vazia. Para desistir dela, use Tirar da fila.');
      mandar({ t: 'filaEditar', instance: id, id: item.id, text }, (erro) => (erro ? avisar(erro) : editar(null)));
    };
    campo.addEventListener('keydown', (ev) => {
      if (ev.key === 'Escape') return ev.preventDefault(), editar(null);
      if (enterSalva && ev.key === 'Enter' && !ev.shiftKey && !ev.isComposing) return ev.preventDefault(), salvar();
    });
    return el(
      'div',
      { class: 'na-fila editando', role: 'listitem' },
      el('label', { for: campoId, text: 'Editar a mensagem na fila' }),
      campo,
      el('div', { class: 'na-fila-acoes' }, el('button', { class: 'fila-bt', type: 'button', text: 'Cancelar', onclick: () => editar(null) }), el('button', { class: 'fila-bt salvar', type: 'button', text: 'Salvar', onclick: salvar })),
    );
  }
  function linha(item) {
    const { texto, itens } = anexosDoTexto(item.texto);
    const ja = el('button', { class: 'fila-bt', type: 'button', title: 'Interrompe o agente e manda esta mensagem', 'aria-label': 'Enviar agora' }, icone('arrow-up', 16), 'Agora');
    ja.addEventListener('click', () => {
      ja.disabled = true;
      pedir('filaAgora', item, (erro) => ((ja.disabled = false), avisar(erro || 'Enviando agora')));
    });
    return el(
      'div',
      { class: 'na-fila', role: 'listitem' },
      el('p', { text: [texto, ...itens.map((a) => a.nome)].filter(Boolean).join(' ') }),
      ja,
      el('button', { class: 'fila-bt', type: 'button', title: 'Editar', 'aria-label': 'Editar a mensagem na fila', onclick: () => editar(item.id) }, icone('pencil-simple', 18)),
      el('button', { class: 'fila-bt', type: 'button', title: 'Tirar da fila', 'aria-label': 'Tirar da fila', onclick: () => pedir('filaTirar', item, (erro) => (erro || aoTirar(item.id), avisar(erro || 'Tirada da fila'))) }, icone('x', 18)),
    );
  }
  function desenhar(s) {
    const itens = s?.fila || [];
    if (editando && !itens.some((x) => x.id === editando)) {
      editando = null;
      avisar('Essa mensagem já saiu da fila.');
    }
    raiz.hidden = !itens.length;
    if (!itens.length) aberta = false;
    const pede = !!s && precisa(s);
    const cabem = aberta ? itens.length : pede && itens.length > 1 ? 0 : itens.length > 2 ? 2 : itens.length;
    const mostra = itens.filter((x, i) => i < cabem || x.id === editando);
    titulo.textContent = s?.status === 'working' ? 'Na fila, vai quando o agente terminar' : 'Na fila';
    titulo.hidden = pede || !!s?.filaAviso;
    aviso.hidden = !s?.filaAviso;
    aviso.lastChild.textContent = s?.filaAviso || '';
    const escondidas = itens.length - mostra.length;
    mais.hidden = !escondidas && !(aberta && itens.length > 2);
    mais.firstChild.textContent = !escondidas ? 'Mostrar menos' : mostra.length ? `Mais ${escondidas} na fila` : `${plural(escondidas, 'mensagem', 'mensagens')} na fila`;
    mais.setAttribute('aria-expanded', String(aberta));
    const querem = mostra.map((x) => [x.id === editando ? `${x.id}:editando` : `${x.id}:${x.texto}`, x]);
    for (const [k, no] of nos) if (!querem.some(([q]) => q === k)) (no.remove(), nos.delete(k));
    querem.forEach(([k, x], i) => {
      if (!nos.has(k)) nos.set(k, x.id === editando ? formulario(x) : linha(x));
      if (lista.children[i] !== nos.get(k)) lista.insertBefore(nos.get(k), lista.children[i] || null);
    });
  }
  return { raiz, desenhar };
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
