// Sessoes abertas pelo celular: o Claude Code roda dentro de um terminal
// virtual mantido pelo servidor. Assim o celular consegue digitar comandos
// (/model, /effort...), apertar teclas e ver a tela, como se estivesse no
// teclado do computador.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

let pty = null;
let Terminal = null;
let loadError = null;
// O node-pty so vem pronto para Linux com glibc. Com musl (Alpine) ele ate carrega, mas derruba o
// processo inteiro ao abrir um terminal: melhor nem tentar e avisar no app.
const musl = process.platform === 'linux' && !process.report?.getReport?.()?.header?.glibcVersionRuntime;
try {
  if (musl) throw new Error('este Linux usa musl (Alpine e parecidos); as sessoes pelo celular precisam de um Linux com glibc, como Ubuntu, Debian ou Fedora');
  const m = await import('@lydell/node-pty');
  pty = m.spawn ? m : m.default;
  const x = await import('@xterm/headless');
  Terminal = x.Terminal || x.default?.Terminal;
  if (!pty?.spawn || !Terminal) throw new Error('biblioteca de terminal incompleta');
} catch (e) {
  loadError = e?.message || String(e);
  pty = null;
}

export const hostedAvailable = () => !!pty;
export const hostedError = () => loadError;

export const MODELS = ['default', 'best', 'fable', 'opus', 'sonnet', 'haiku', 'opusplan'];
export const EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
// De proposito, o modo que pula todas as permissoes nao pode ser ligado pelo celular.
export const MODES = ['manual', 'acceptEdits', 'plan', 'auto'];

const KEYS = {
  enter: '\r',
  esc: '\x1b',
  tab: '\t',
  'shift-tab': '\x1b[Z',
  'ctrl-c': '\x03',
  backspace: '\x7f',
  'ctrl-u': '\x15',
  space: ' ',
};
const ARROWS = { up: 'A', down: 'B', right: 'C', left: 'D' };

const cleanText = (t) => String(t).replace(/\r\n?/g, '\n').replace(/[\x00-\x08\x0b-\x1f\x7f]/g, '');

// As pastas onde o celular pode abrir sessoes: a pasta pessoal, as listadas em
// "pastasPermitidas" (data/config.json) e as que ja tiveram sessao aberta no computador.
export function folderAllowed(dir, extraRoots = [], known = []) {
  let real;
  try {
    real = fs.realpathSync(dir);
    if (!fs.statSync(real).isDirectory()) return null;
  } catch {
    return null;
  }
  const norm = (p) => {
    let r = path.resolve(p);
    try {
      r = fs.realpathSync(r);
    } catch {
      /* usa o caminho como veio */
    }
    return process.platform === 'win32' ? r.toLowerCase() : r;
  };
  const target = norm(real);
  const inside = (root) => {
    const r = norm(root);
    return target === r || target.startsWith(r.endsWith(path.sep) ? r : r + path.sep);
  };
  if ([os.homedir(), ...extraRoots].some(inside)) return real;
  if (known.some((k) => norm(k) === target)) return real;
  return null;
}

export function listFolders(dir) {
  try {
    return fs
      .readdirSync(dir, { withFileTypes: true })
      .filter((e) => e.isDirectory() && !e.name.startsWith('.') && !e.name.startsWith('$') && e.name !== 'node_modules')
      .map((e) => e.name)
      .sort((a, b) => a.localeCompare(b))
      .slice(0, 300);
  } catch {
    return [];
  }
}

const BOX = /[\u2500-\u257f\u2580-\u259f]/g;
const limpa = (l) => String(l || '').replace(BOX, ' ').replace(/\s+$/, '');

// Menu numerado do Claude Code ("❯ 1. Yes" / "  2. No"). So vale quando uma das linhas
// tem o marcador de selecao, para nao confundir com listas no texto.
function menuNumerado(ls, fim) {
  const opcao = /^\s*([❯›>▶●]\s*)?(\d)[.)]\s+(\S.*)$/;
  for (let i = fim; i >= Math.max(0, fim - 24); i--) {
    if (!opcao.test(ls[i])) continue;
    // sobe ate o inicio do bloco de opcoes (linhas de descricao indentadas sao toleradas)
    const opcoes = [];
    let marcado = false;
    let j = i;
    let topo = i;
    let detalhe = [];
    while (j >= 0) {
      const m = opcao.exec(ls[j]);
      if (m) {
        const o = { tecla: m[2], rotulo: m[3].trim().slice(0, 120) };
        // As linhas indentadas logo abaixo explicam a opcao (perguntas do AskUserQuestion).
        if (detalhe.length) o.detalhe = detalhe.join(' ').replace(/\s+/g, ' ').trim().slice(0, 240);
        // "Type something." e parecidas: a resposta e escrita, nao escolhida.
        if (/^(type something|other|outro|digite)/i.test(o.rotulo)) o.livre = true;
        opcoes.unshift(o);
        detalhe = [];
        if (m[1]) marcado = true;
        topo = j;
      } else if (/^\s{3,}\S/.test(ls[j])) detalhe.unshift(ls[j].trim());
      else if (ls[j].trim()) break;
      else if (!ls[j].trim() && j < topo - 1) break;
      j--;
    }
    const emOrdem = opcoes.every((o, n) => Number(o.tecla) === n + 1);
    if (opcoes.length < 2 || opcoes.length > 9 || !marcado || !emOrdem) return null;
    return { opcoes, topo };
  }
  return null;
}

// Menu sem numeros ("❯ No, exit" / "  Yes, I trust this folder"), com "Enter to confirm"
// logo abaixo. Escolhe-se com as setas; `selecionada` diz onde o marcador esta agora.
function menuSemNumero(ls, fim) {
  for (let i = fim; i >= Math.max(0, fim - 24); i--) {
    const m = /^\s*❯\s+(\S.*)$/.exec(ls[i]);
    if (!m) continue;
    const col = ls[i].lastIndexOf(m[1]);
    // opcoes irmas: o texto comeca na mesma coluna e antes dela so ha espaco
    const irma = (l) => l != null && l.length > col && l[col] !== ' ' && !l.slice(0, col).trim();
    let topo = i;
    let base = i;
    while (topo > 0 && irma(ls[topo - 1])) topo--;
    while (base < ls.length - 1 && irma(ls[base + 1])) base++;
    if (base === topo || base - topo > 8) return null;
    if (!/Enter to confirm|Esc to cancel/i.test(ls.slice(base + 1, base + 4).join(' '))) return null;
    const opcoes = [];
    for (let k = topo; k <= base; k++) opcoes.push({ tecla: String(opcoes.length + 1), rotulo: (k === i ? m[1] : ls[k].slice(col)).trim().slice(0, 120) });
    return { opcoes, topo, menu: true, selecionada: i - topo };
  }
  return null;
}

// Pergunta de sim ou nao no fim da tela, como a do Cline: Approve tool "editor" {...} [y/N]
function simNao(ls, fim) {
  for (let i = fim; i >= Math.max(0, fim - 3); i--) {
    if (!/\[y\/N\]\s*$/i.test(ls[i])) continue;
    let ini = i;
    while (ini > 0 && ls[ini - 1].trim() && i - ini < 12) ini--;
    const titulo = /Approve tool "([^"]+)"/.exec(ls.slice(ini, i + 1).join(' '));
    return {
      titulo: titulo ? `Aprovar a ferramenta ${titulo[1]}?` : ls[i].replace(/\[y\/N\]\s*$/i, '').trim().slice(0, 300),
      opcoes: [
        { tecla: 'y', rotulo: 'Sim, pode' },
        { tecla: 'n', rotulo: 'Não' },
      ],
      contexto: ls.slice(Math.max(0, ini - 20), i + 1).join('\n').trim().slice(-4000),
      simNao: true,
    };
  }
  return null;
}

// Procura, na parte de baixo da tela, uma pergunta do agente para o app oferecer como botoes.
export function readPrompt(lines) {
  const ls = lines.map(limpa);
  let fim = ls.length - 1;
  while (fim >= 0 && !ls[fim].trim()) fim--;
  const sn = simNao(ls, fim);
  if (sn) return sn;
  const achado = menuNumerado(ls, fim) || menuSemNumero(ls, fim);
  if (!achado) return null;
  const { opcoes, topo } = achado;
  const titulo = [];
  let vazias = 0;
  for (let k = topo - 1; k >= 0 && titulo.length < 3; k--) {
    const t = ls[k].trim();
    if (!t) {
      if (titulo.length && ++vazias > 1) break;
      continue;
    }
    titulo.unshift(t);
  }
  // Tudo o que a tela mostra acima das opcoes: num pedido de permissao que caiu no
  // terminal, o comando inteiro tem de aparecer no celular antes do botao de aceitar.
  let ini = Math.max(0, topo - 40);
  while (ini < topo && !ls[ini].trim()) ini++;
  const contexto = ls.slice(ini, topo).join('\n').replace(/\n{3,}/g, '\n\n').trimEnd().slice(-4000);
  // Opcoes que deixam uma permissao valendo para sempre pedem um segundo toque.
  for (const o of opcoes) if (/don.?t ask again|always|allow all|sempre/i.test(o.rotulo)) o.confirmar = true;
  const p = { titulo: titulo.join(' ').slice(0, 300), opcoes, contexto };
  if (achado.menu) Object.assign(p, { menu: true, selecionada: achado.selecionada });
  return p;
}

// A linha do rodape em que o Claude Code mostra o modo de permissao ativo.
export function readFooter(lines) {
  // numa conversa curta o texto fica no alto da tela: o rodape e o fim do texto, nao o fim da janela
  let fim = lines.length - 1;
  while (fim >= 0 && !lines[fim].trim()) fim--;
  for (let i = fim; i > Math.max(-1, fim - 12); i--) {
    const t = limpa(lines[i]).trim();
    if (/shift\s*\+\s*tab/i.test(t) || /\bmode\b.*\bon\b/i.test(t)) return t.slice(0, 140);
  }
  return '';
}

// Abre o Claude Code no terminal virtual. `opts`: cwd, env, model, effort, mode,
// name, cols, rows, command (para testes), onScreen(snapshot), onExit(code),
// ocupado() (o agente esta no meio de um turno) e onFila(itens) (a fila de mensagens mudou).
// O link que o Claude Code entrega ao navegador: ao autorizar, a pagina volta sozinha para uma porta local dele.
export function lerRetorno(texto) {
  const m = /https:\/\/(?:[a-z]+\.)?claude\.(?:com|ai)\/[^\s"'<>]+/.exec(String(texto || ''));
  if (!m) return null;
  try {
    const p = new URL(m[0]).searchParams;
    const volta = new URL(p.get('redirect_uri'));
    const estado = p.get('state');
    const porta = Number(volta.port);
    if (volta.protocol !== 'http:' || volta.hostname !== 'localhost' || volta.pathname !== '/callback' || porta < 1024 || !estado) return null;
    return { url: m[0], porta, estado };
  } catch {
    return null;
  }
}
// "claude auth login" numa pasta de conta, sem janela. Devolve o link que ele mostra (termina num codigo para colar) e,
// quando da, o link direto (sem codigo). No lugar do navegador vai um ajudante, que so anota o link direto.
export function loginConta(dir) {
  if (!pty) throw new Error(`Terminal virtual indisponivel neste computador: ${loadError}`);
  const win = process.platform === 'win32';
  const ajuda = fs.mkdtempSync(path.join(os.tmpdir(), 'duckv-entrar-'));
  const nota = path.join(ajuda, 'link.txt');
  const anota = path.join(ajuda, win ? 'anota.cmd' : 'anota.sh');
  fs.writeFileSync(anota, win ? '@>"%~dp0link.txt" echo %*\r\n' : '#!/bin/sh\nprintf "%s\\n" "$1" > "$(dirname "$0")/link.txt"\n', { mode: 0o700 });
  const proc = pty.spawn(win ? process.env.ComSpec || 'cmd.exe' : 'claude', win ? ['/d', '/c', 'claude', 'auth', 'login'] : ['auth', 'login'], {
    name: 'xterm-256color',
    cols: 400,
    rows: 30,
    cwd: dir,
    env: { ...process.env, CLAUDE_CONFIG_DIR: dir, BROWSER: anota, NoDefaultCurrentDirectoryInExePath: '1' },
  });
  let saida = '';
  let fim = null;
  const terminou = new Promise((r) => proc.onExit(({ exitCode }) => r((fim = exitCode))));
  terminou.then(() => fs.rm(ajuda, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 }, () => {}));
  const espera = () => Promise.race([terminou, new Promise((ok) => setTimeout(() => ok('tempo'), 30000))]).then((r) => r === 0);
  let retorno = null;
  const url = new Promise((resolve, reject) => {
    const d = proc.onData((t) => {
      saida = (saida + t).slice(-20000);
      const m = /https:\/\/[a-z.]*claude\.(?:com|ai)\/[^\s\x07\x1b"'<>]*oauth\/authorize\?[^\s\x07\x1b"'<>]+/.exec(saida);
      if (m) {
        d.dispose();
        resolve(m[0]);
      }
    });
    terminou.then(() => reject(new Error('O Claude Code fechou antes de mostrar o link de entrada. ' + saida.replace(/\x1b\[[0-9;?]*[a-zA-Z]|\x1b\][^\x07]*\x07/g, '').trim().slice(-300))));
    setTimeout(() => reject(new Error('O Claude Code não mostrou o link de entrada.')), 30000);
  });
  return {
    url,
    // sem a nota em 3 s (um Claude Code antigo, por exemplo), fica so o caminho do codigo
    async direto() {
      for (let i = 0; i < 30 && fim === null && !retorno; i++) {
        try {
          const t = fs.readFileSync(nota, 'utf8');
          if (t.endsWith('\n')) retorno = lerRetorno(t);
        } catch {
          /* ainda nao anotou */
        }
        if (!retorno) await new Promise((ok) => setTimeout(ok, 100));
      }
      return retorno && { url: retorno.url, porta: retorno.porta };
    },
    async codigo(c) {
      if (fim !== null) return false;
      proc.write(`${c}\r`);
      return espera();
    },
    // o celular recebeu a volta da pagina no lugar do Claude Code: entrega a ele
    async volta(code, state) {
      if (fim !== null || !retorno || state !== retorno.estado) return false;
      const r = await fetch(`http://localhost:${retorno.porta}/callback?${new URLSearchParams({ code, state })}`, { redirect: 'manual', signal: AbortSignal.timeout(30000) }).catch(() => null);
      return !!r && r.status < 400 && espera();
    },
    terminou,
    fechar: () => {
      try {
        proc.kill();
      } catch {
        /* ja fechou */
      }
    },
  };
}

export function startHosted(opts) {
  if (!pty) throw new Error(`Terminal virtual indisponivel neste computador: ${loadError}`);
  const cols = Math.max(40, Math.min(160, opts.cols || 60));
  const rows = Math.max(16, Math.min(60, opts.rows || 32));

  // Programa e argumentos vem montados pelo adaptador do agente (hub/agentes.mjs).
  const bin = opts.bin || 'claude';
  const args = opts.args || [];

  const custom = opts.command; // [programa, ...argumentos], usado nos testes e em instalacoes fora do padrao
  let file;
  let argv;
  if (custom?.length) {
    file = custom[0];
    argv = [...custom.slice(1), ...args];
  } else if (process.platform === 'win32') {
    // cmd.exe encontra tanto o .exe quanto o .cmd instalado pelo npm.
    file = process.env.ComSpec || 'cmd.exe';
    // Sem /s: como o comando nao comeca com aspas, o cmd preserva as aspas dos argumentos.
    argv = ['/d', '/c', bin, ...args];
  } else {
    file = bin;
    argv = args;
  }

  const term = new Terminal({ cols, rows, scrollback: 400, allowProposedApi: true });
  const proc = pty.spawn(file, argv, {
    name: 'xterm-256color',
    cols,
    rows,
    cwd: opts.cwd,
    // NoDefaultCurrentDirectoryInExePath: o cmd.exe nao executa um claude.cmd plantado na pasta do projeto.
    env: { ...process.env, ...opts.env, TERM: 'xterm-256color', COLORTERM: 'truecolor', NoDefaultCurrentDirectoryInExePath: '1' },
  });

  let alive = true;
  let timer = null;
  let last = '';

  function snapshot() {
    const buf = term.buffer.active;
    const lines = [];
    for (let y = 0; y < term.rows; y++) {
      const line = buf.getLine(buf.viewportY + y);
      lines.push(line ? line.translateToString(true) : '');
    }
    return { lines, cx: buf.cursorX, cy: buf.cursorY, cols: term.cols, rows: term.rows };
  }
  // Links que aparecem na tela (o de login, por exemplo). Linhas quebradas pelo terminal sao juntadas
  // antes, porque um link longo ocupa varias linhas de uma tela estreita.
  function links() {
    const buf = term.buffer.active;
    const juntas = [];
    for (let y = Math.max(0, buf.length - 200); y < buf.length; y++) {
      const l = buf.getLine(y);
      if (!l) continue;
      const s = l.translateToString(true);
      if (l.isWrapped && juntas.length) juntas[juntas.length - 1] += s;
      else juntas.push(s);
    }
    const achados = [];
    for (const s of juntas) {
      for (const m of s.matchAll(/https?:\/\/[^\s"'<>│┃]+/g)) {
        const u = m[0].replace(/[.,;)]+$/, '');
        if (!achados.includes(u)) achados.push(u);
      }
    }
    return achados.slice(-3);
  }
  function emit() {
    timer = null;
    const snap = snapshot();
    const sig = `${snap.cols}x${snap.rows}:${snap.cx},${snap.cy}:${snap.lines.join('\n')}`;
    if (sig === last) return;
    last = sig;
    opts.onScreen?.({ ...snap, links: links() });
  }
  const schedule = () => {
    if (!timer) timer = setTimeout(emit, 120);
  };

  proc.onData((d) => {
    term.write(d, schedule);
    // A saida crua, com as cores, para o terminal de verdade da janela do notebook.
    opts.onRaw?.(d);
  });
  // O terminal virtual responde as perguntas que o programa faz ao terminal (tamanho, cores...).
  term.onData((d) => alive && proc.write(d));
  proc.onExit(({ exitCode }) => {
    alive = false;
    clearTimeout(timer);
    emit();
    opts.onExit?.(exitCode);
    term.dispose();
  });

  const write = (data) => {
    if (alive) proc.write(data);
  };
  // No Windows o terminal (ConPTY) segura um Esc sozinho esperando o resto de uma sequencia;
  // mandado como tecla do Windows (win32-input-mode: aperta e solta), ele chega na hora.
  const apertarEsc = () => write(process.platform === 'win32' && !opts.command ? '\x1b[27;1;27;1;0;1_\x1b[27;1;27;0;0;1_' : KEYS.esc);

  // Mensagens do celular esperam a caixa de mensagem do Claude Code aparecer na tela:
  // uma linha que comeca com o marcador de entrada e nao e opcao numerada de menu.
  // Com o agente no meio de um turno (opts.ocupado), esperam tambem o turno acabar: ate la o app
  // mostra cada uma como "Na fila", para editar ou tirar.
  const fila = [];
  let seqFila = 0;
  const filaMudou = () => opts.onFila?.(fila.map(({ id, texto }) => ({ id, texto })));
  let digitando = false;
  // Mensagem esperando a caixa ha muito tempo: avisa uma vez, com o que a tela mostra, em vez de esperar calada.
  let esperaDesde = 0;
  let avisouEspera = false;
  const CAIXA = opts.caixa || /^\s*[❯>][\s ](?!\d[.)]\s)/;
  // Os paineis dos comandos (/cost, /effort, /tasks...) ocupam o lugar da caixa, embaixo de uma linha de ▔. As falas
  // antigas acima deles, e a opcao marcada dentro deles, tambem comecam com o marcador: abaixo dessa linha so vale
  // a que tem a regua da caixa logo acima. Sem isto o texto seria digitado dentro do painel.
  const PAINEL = /^\s*▔{10,}/;
  // A caixa e a ultima linha com o marcador; as de cima sao mensagens ja enviadas. -1 quando ela nao esta na tela.
  const linhaDaCaixa = (ls) => {
    const i = ls.findLastIndex((l) => CAIXA.test(l));
    const p = ls.findLastIndex((l) => PAINEL.test(l));
    return p < 0 || (i > p && /─{10,}/.test(ls[i - 1])) ? i : -1;
  };
  // Com um menu aberto (confiar na pasta, permissao...) nao e caixa de mensagem: o Enter escolheria uma opcao.
  const pronto = () => {
    const ls = snapshot().lines;
    return linhaDaCaixa(ls) >= 0 && !readPrompt(ls);
  };
  // O ultimo comando de barra digitado daqui, enquanto o painel dele puder estar aberto. Quem manda outra coisa ja
  // terminou de ver: o duckV fecha com Esc. Menos o /login, que espera um codigo, e as perguntas com opcoes.
  let comando = null;
  let escs = 0;
  const painelParaFechar = () => {
    const ls = snapshot().lines;
    return comando && !/^\/login\b/i.test(comando) && escs < 3 && ls.some((l) => PAINEL.test(l)) && !readPrompt(ls);
  };
  let esperando = null;
  // Depois de uma mensagem, a proxima espera o aviso de que o turno comecou (o gancho leva um instante):
  // sem esta folga, a fila inteira seria digitada de uma vez.
  let folgaAte = 0;
  function esvaziar() {
    if (digitando || !fila.length || !alive) return;
    if (Date.now() < folgaAte) {
      clearTimeout(esperando);
      esperando = setTimeout(esvaziar, folgaAte - Date.now() + 20);
      return;
    }
    if (opts.ocupado?.()) {
      // O turno acabar chama soltar(); a volta de tempo e so por garantia.
      esperaDesde = 0;
      clearTimeout(esperando);
      esperando = setTimeout(esvaziar, 1000);
      return;
    }
    if (!pronto()) {
      if (painelParaFechar()) {
        escs++;
        apertarEsc();
        return void setTimeout(esvaziar, 400);
      }
      esperaDesde ||= Date.now();
      if (!avisouEspera && Date.now() - esperaDesde > 12000) {
        avisouEspera = true;
        const tela = snapshot().lines.map((l) => l.trim()).filter(Boolean);
        opts.onEspera?.(fila.length, tela.slice(-6));
      }
      return void setTimeout(esvaziar, 300);
    }
    esperaDesde = 0;
    avisouEspera = false;
    const t = fila.shift().texto;
    filaMudou();
    digitarNaCaixa(t);
  }
  // Com a caixa na tela: limpa, escreve, aperta Enter e confere se saiu.
  function digitarNaCaixa(t) {
    digitando = true;
    comando = t.startsWith('/') ? t : null;
    escs = 0;
    // Limpa a caixa antes: depois de Interromper, o Claude Code devolve a ultima mensagem para ela. Cada Ctrl+U
    // apaga uma linha; na caixa vazia, os que sobram nao fazem nada.
    write('\x15'.repeat(40));
    if (!t.includes('\n') && t.length <= 400) write(t);
    else if (term.modes.bracketedPasteMode) write(`\x1b[200~${t}\x1b[201~`);
    else write(t.replace(/\n/g, ' '));
    // Enter so depois que o texto aparecer na caixa (ou 2 s, o que vier antes).
    const inicio = t.replace(/\s+/g, ' ').slice(0, 12);
    const t0 = Date.now();
    // A mensagem ainda esta na caixa de entrada (e nao so na conversa, acima dela)?
    const naCaixa = () => {
      const ls = snapshot().lines;
      // Com um menu ou painel aberto, um Enter a mais escolheria uma opcao: nao repete.
      if (readPrompt(ls)) return false;
      const i = linhaDaCaixa(ls);
      return i >= 0 && ls.slice(i, i + 6).join(' ').replace(/\s+/g, ' ').includes(inicio);
    };
    let tentativas = 0;
    const enter = () => {
      // Mesma normalizacao do inicio: texto de varias linhas aparece quebrado na tela.
      const tela = snapshot().lines.join(' ').replace(/\s+/g, ' ');
      if (Date.now() - t0 < 2000 && !tela.includes(inicio) && !tela.includes('[Pasted')) return void setTimeout(enter, 100);
      write('\r');
      // Texto longo chega como "colado" e o Claude Code as vezes ignora o Enter logo depois: confere e repete.
      setTimeout(() => {
        if (alive && ++tentativas < 6 && naCaixa()) return enter();
        digitando = false;
        folgaAte = Date.now() + (comando ? 800 : 2000); // o painel de um comando tambem leva um instante para abrir
        esvaziar();
      }, 700);
    };
    setTimeout(enter, 150);
  }

  return {
    pid: proc.pid,
    alive: () => alive,
    snapshot,
    resize(c, r) {
      if (!alive || !Number.isFinite(c) || !Number.isFinite(r)) return;
      c = Math.max(40, Math.min(240, Math.round(c)));
      r = Math.max(12, Math.min(90, Math.round(r)));
      if (c === term.cols && r === term.rows) return;
      term.resize(c, r);
      proc.resize(c, r);
      schedule();
    },
    key(name) {
      if (ARROWS[name]) return write(`\x1b${term.modes.applicationCursorKeysMode ? 'O' : '['}${ARROWS[name]}`), true;
      if (name === 'esc') return apertarEsc(), true;
      if (KEYS[name]) return write(KEYS[name]), true;
      // Pergunta de sim ou nao: a letra e o Enter.
      if (/^[yn]$/.test(name) && readPrompt(snapshot().lines)?.simNao) return write(name), setTimeout(() => write('\r'), 120), true;
      // Botao de um menu sem numeros: anda com as setas ate a opcao e confirma.
      const menu = /^[1-9]$/.test(name) ? readPrompt(snapshot().lines) : null;
      if (menu?.menu) {
        const passos = Number(name) - 1 - menu.selecionada;
        const seta = `\x1b${term.modes.applicationCursorKeysMode ? 'O' : '['}${passos > 0 ? 'B' : 'A'}`;
        write(seta.repeat(Math.abs(passos)));
        setTimeout(() => write('\r'), 150);
        return true;
      }
      if (/^[a-z0-9]$/i.test(name)) return write(name), true;
      return false;
    },
    // Troca o modo de permissao como no teclado: Shift+Tab ate o rodape mostrar o modo pedido.
    // Resolve com o modo em que parou, ou null se o rodape nunca mostrou o pedido.
    async modo(alvo) {
      const atual = () => {
        // so o rodape: a conversa na tela pode citar esses nomes
        const t = readFooter(snapshot().lines);
        if (/bypass permissions on/i.test(t)) return 'bypassPermissions';
        if (/accept edits on/i.test(t)) return 'acceptEdits';
        if (/plan mode on/i.test(t)) return 'plan';
        if (/auto mode on/i.test(t)) return 'auto';
        return 'manual';
      };
      // No meio de um redesenho o rodape some por um instante: so vale o que duas leituras seguidas mostram.
      const firme = async () => {
        let a = atual();
        for (let n = 0; n < 10 && alive; n++) {
          await new Promise((r) => setTimeout(r, 120));
          const b = atual();
          if (a === b) break;
          a = b;
        }
        return a;
      };
      // Aperta e espera o rodape mudar: num computador ocupado, apertar de novo cedo demais pula o modo pedido.
      const passar = async (antes) => {
        write(KEYS['shift-tab']);
        const ate = Date.now() + 1500;
        let agora = antes;
        while (alive && agora === antes && Date.now() < ate) agora = await firme();
        return agora;
      };
      // recem-aberta, a sessao ainda nao le o teclado: as teclas chegariam todas juntas depois
      const limite = Date.now() + 20_000;
      while (alive && !pronto() && !readPrompt(snapshot().lines) && Date.now() < limite) await new Promise((r) => setTimeout(r, 200));
      if (!pronto()) return null;
      let agora = await firme();
      for (let i = 0; i < 6 && alive && agora !== alvo; i++) {
        // num pedido de permissao aberto, Shift+Tab aceita o pedido em vez de trocar o modo
        if (readPrompt(snapshot().lines)) return null;
        agora = await passar(agora);
        // pular todas as permissoes nunca fica ligado por causa do celular, nem de passagem
        if (agora === 'bypassPermissions') agora = await passar(agora);
      }
      return agora === alvo && !readPrompt(snapshot().lines) ? alvo : null;
    },
    // Digita um texto e aperta Enter, como o usuario faria no teclado.
    // Resposta escrita para uma pergunta do Claude: escolhe a opcao de escrever, digita e confirma.
    responder(tecla, texto) {
      const t = cleanText(texto).replace(/\s+/g, ' ').trim().slice(0, 2000);
      if (!/^[1-9]$/.test(tecla) || !t) return false;
      write(tecla);
      setTimeout(() => write(t), 300);
      setTimeout(() => write('\r'), 300 + 250 + Math.min(1500, t.length * 2));
      return true;
    },
    // Campo da tela do terminal. Com a caixa de mensagem na tela, entra nela, conferido como as mensagens da conversa;
    // fora dela (codigo de login, busca de um painel), digita onde o cursor estiver e aperta Enter.
    digitar(texto) {
      const t = cleanText(texto).replace(/\n/g, ' ').trim().slice(0, 4000);
      if (!t) return false;
      if (pronto() && !digitando) return digitarNaCaixa(t), true;
      // um comando nunca e resposta de painel: espera a caixa voltar, na frente da fila
      if (digitando || t.startsWith('/')) {
        fila.unshift({ id: `f${++seqFila}`, texto: t });
        filaMudou();
        esvaziar();
        return true;
      }
      write(t);
      setTimeout(() => write('\r'), 200 + Math.min(1500, t.length * 2));
      return true;
    },
    // Espera a caixa de mensagem existir: logo ao abrir (ou enquanto o Claude Code se atualiza)
    // o texto digitado se perderia.
    send(text) {
      const t = cleanText(text).trim();
      if (!t) return false;
      fila.push({ id: `f${++seqFila}`, texto: t });
      filaMudou();
      esvaziar();
      return true;
    },
    pendentes: () => fila.length,
    fila: () => fila.map(({ id, texto }) => ({ id, texto })),
    // Troca o texto de uma mensagem que ainda espera na fila. Falso se ela ja foi digitada.
    editarFila(id, texto) {
      const item = fila.find((x) => x.id === id);
      const t = cleanText(texto).trim();
      if (!item || !t) return false;
      item.texto = t;
      filaMudou();
      return true;
    },
    // Passa uma mensagem para a frente da fila. Falso se ela ja foi digitada.
    adiantar(id) {
      const i = fila.findIndex((x) => x.id === id);
      if (i < 0) return false;
      fila.unshift(...fila.splice(i, 1));
      folgaAte = 0;
      filaMudou();
      return true;
    },
    // A caixa de mensagem esta na tela, sem pergunta aberta (o agente pode estar trabalhando).
    caixaAberta: () => alive && pronto(),
    // A caixa esta na tela e o agente nao esta no meio de nada.
    livre: () => alive && pronto() && !snapshot().lines.some((l) => /\besc\b.{0,4}(to )?(interrupt|cancel|stop)/i.test(l)),
    tirarDaFila(id) {
      const i = fila.findIndex((x) => x.id === id);
      if (i < 0) return false;
      fila.splice(i, 1);
      filaMudou();
      return true;
    },
    // O turno acabou: o que esperava na fila segue para a caixa de mensagem.
    soltar() {
      clearTimeout(esperando);
      esvaziar();
    },
    // A tela de agora como texto, com a posicao do cursor: o ponto de partida de um terminal que acabou de abrir.
    tela() {
      const s = snapshot();
      // sem avisar que o programa aceita colagem em bloco, cada quebra de linha colada viraria um Enter
      return `${term.modes.bracketedPasteMode ? '\x1b[?2004h' : ''}\x1b[0m\x1b[2J\x1b[H${s.lines.join('\r\n')}\x1b[${s.cy + 1};${s.cx + 1}H`;
    },
    // Faz o programa redesenhar a tela inteira (com as cores): no tamanho pedido ou com um empurrao de tamanho.
    redesenhar(c, r) {
      if (!alive) return;
      const cols = c >= 40 ? c : term.cols;
      const rows = r >= 12 ? r : term.rows;
      if (cols !== term.cols || rows !== term.rows) return this.resize(cols, rows);
      proc.resize(cols - 1, rows);
      setTimeout(() => {
        try {
          if (alive) proc.resize(cols, rows);
        } catch {
          /* o programa acabou de sair */
        }
      }, 60);
    },
    // Teclas cruas do terminal da janela do notebook.
    escrever(data) {
      write(String(data));
    },
    // Tira da fila o que ainda nao foi digitado (o celular desistiu de mandar).
    desistir() {
      const n = fila.length;
      fila.length = 0;
      esperaDesde = 0;
      avisouEspera = false;
      if (n) filaMudou();
      return n;
    },
    kill() {
      if (!alive) return;
      try {
        proc.kill();
      } catch {
        /* ja terminou */
      }
    },
  };
}
