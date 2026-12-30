// Tela do computador: o ajudante que captura e comanda (agent/tela.cs), a liberacao por sessao e o
// registro do que foi feito.
//
// Regras de seguranca que moram aqui (o resto esta no "Guarda" do tela.cs):
//  - nenhum agente ve ou toca na tela sem uma liberacao dada pela pessoa, para uma sessao, por tempo limitado;
//  - a liberacao vive so na memoria: desligar o duckV acaba com ela;
//  - se a pessoa mexe na tela pelo duckV, o agente para ate ela devolver o controle;
//  - nem as fotos nem o texto digitado vao para o disco ou para o registro.
import { execFile, spawn } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

export const MINUTOS = 30;
const MAX_ACOES = 20;
const CABECALHO = 36; // hash (16) + tela (5 + 5) + imagem (5 + 5)

// Tamanho da foto que cada familia de modelo le sem encolher de novo: assim a coordenada que o modelo ve e a
// que o mouse recebe. Os modelos de alta resolucao leem ate 4784 blocos de 28 px; os outros, 1568.
// O lado maior fica em 1920 (e nao 2576) porque pedidos com muitas imagens tem teto de 2000 px.
export function limiteDaFoto(modelo) {
  const m = String(modelo || '').toLowerCase();
  const alta = /fable|mythos/.test(m) || /(opus|sonnet)[ -]?5/.test(m) || /opus[ -]?4[.-][7-9]/.test(m) || /^(opus|best|default|opusplan)$/.test(m);
  return alta ? { lado: 1920, tokens: 4784 } : { lado: 1568, tokens: 1568 };
}

const inteiro = (v) => (Number.isFinite(Number(v)) && v !== null && v !== '' && typeof v !== 'boolean' ? Number(v) : null);
const TECLA_OK = /^[a-z0-9]{1,12}(\+[a-z0-9]{1,12}){0,3}$/i;
// Os nomes em ingles tambem valem: os modelos aprendem as teclas assim.
const APELIDOS = { return: 'enter', escape: 'esc', space: 'espaco', del: 'delete', up: 'cima', down: 'baixo', left: 'esquerda', right: 'direita', control: 'ctrl', super: 'win', cmd: 'win', meta: 'win', page_up: 'pageup', page_down: 'pagedown' };
export const normalizarTecla = (t) =>
  String(t || '')
    .trim()
    .toLowerCase()
    .split('+')
    .map((x) => APELIDOS[x.trim()] || x.trim())
    .join('+');

/**
 * Traduz uma acao do agente para a ordem do ajudante. `foto` e a ultima foto que ele viu: as coordenadas
 * vem em pixels dela e saem em pixels da tela. Devolve { ordem, resumo } ou { erro }.
 */
export function traduzir(a, foto) {
  const ponto = (kx, ky) => {
    const x = inteiro(a[kx]);
    const y = inteiro(a[ky]);
    if (!foto) return { erro: 'Use ver_tela antes: as coordenadas são as da última foto.' };
    if (x === null || y === null) return { erro: `Faltam as coordenadas ${kx} e ${ky}.` };
    if (x < 0 || y < 0 || x > foto.iw || y > foto.ih) return { erro: `(${x}, ${y}) está fora da foto, que tem ${foto.iw}x${foto.ih}.` };
    return { x: Math.min(foto.w - 1, Math.floor(((x + 0.5) * foto.w) / foto.iw)), y: Math.min(foto.h - 1, Math.floor(((y + 0.5) * foto.h) / foto.ih)), cru: `${Math.round(x)}, ${Math.round(y)}` };
  };
  const mon = foto?.mon ?? 0;
  switch (a?.acao) {
    case 'clicar': {
      const p = ponto('x', 'y');
      if (p.erro) return p;
      const botao = { direito: 'd', meio: 'm' }[a.botao] || 'e';
      const vezes = Math.max(1, Math.min(3, inteiro(a.vezes) || 1));
      return { ordem: `L ${mon} ${botao} ${p.x} ${p.y} ${vezes}`, resumo: `${vezes > 1 ? 'Clicou duas vezes' : botao === 'd' ? 'Clicou com o botão direito' : 'Clicou'} em (${p.cru})` };
    }
    case 'mover': {
      const p = ponto('x', 'y');
      return p.erro ? p : { ordem: `M ${mon} ${p.x} ${p.y}`, resumo: `Moveu o mouse para (${p.cru})` };
    }
    case 'arrastar': {
      const p = ponto('x', 'y');
      const q = ponto('x2', 'y2');
      if (p.erro || q.erro) return p.erro ? p : q;
      return { ordem: `A ${mon} ${p.x} ${p.y} ${q.x} ${q.y}`, resumo: `Arrastou de (${p.cru}) para (${q.cru})` };
    }
    case 'rolar': {
      const p = ponto('x', 'y');
      if (p.erro) return p;
      const n = Math.max(1, Math.min(20, Math.abs(Math.trunc(inteiro(a.passos) || 3))));
      const [dy, dx] = { cima: [n, 0], baixo: [-n, 0], direita: [0, n], esquerda: [0, -n] }[a.direcao || 'baixo'] || [];
      if (dy === undefined) return { erro: 'Direção inválida: use cima, baixo, esquerda ou direita.' };
      return { ordem: `W ${mon} ${p.x} ${p.y} ${dy} ${dx}`, resumo: `Rolou para ${a.direcao || 'baixo'}` };
    }
    case 'digitar': {
      if (typeof a.texto !== 'string' || !a.texto) return { erro: 'Falta o texto.' };
      if (a.texto.length > 4000) return { erro: 'Texto longo demais (máximo de 4000 caracteres).' };
      return { ordem: `T ${Buffer.from(a.texto, 'utf8').toString('base64')}`, resumo: `Digitou ${a.texto.length} ${a.texto.length === 1 ? 'caractere' : 'caracteres'}` };
    }
    case 'tecla': {
      const t = normalizarTecla(a.tecla);
      return TECLA_OK.test(t) ? { ordem: `K ${t}`, resumo: `Apertou ${t}` } : { erro: 'Tecla inválida. Exemplos: enter, ctrl+s, alt+tab, f5.' };
    }
    case 'focar':
      return /^\d{1,19}$/.test(String(a.janela ?? '')) ? { ordem: `G ${a.janela}`, resumo: 'Trocou de janela' } : { erro: 'Janela inválida: use o número que a ferramenta janelas mostra.' };
    default:
      return { erro: `Ação desconhecida: ${String(a?.acao).slice(0, 40)}.` };
  }
}

const dormir = (ms) => new Promise((r) => setTimeout(r, ms));

export function criarTela({ raiz, dados, aoMudar = () => {}, ajudante = null }) {
  const suportada = !!ajudante || process.platform === 'win32';
  let proc = null;
  let ligando = null;
  let buf = [];
  let tamanho = 0;
  let fila = [];
  let motivo = suportada ? null : 'O controle da tela por enquanto só funciona no Windows.';

  // ------------------------------------------------------------ o ajudante

  // Compila o tela.cs na primeira vez (e de novo quando ele muda) com o compilador que ja vem no Windows.
  async function executavel() {
    if (ajudante) return [process.execPath, [ajudante]];
    const fonte = path.join(raiz, 'agent', 'tela.cs');
    const marca = crypto.createHash('sha256').update(fs.readFileSync(fonte)).digest('hex').slice(0, 12);
    const pasta = path.join(dados, 'tela');
    const exe = path.join(pasta, `tela-${marca}.exe`);
    if (!fs.existsSync(exe)) {
      const net = path.join(process.env.WINDIR || 'C:\\Windows', 'Microsoft.NET');
      const csc = ['Framework64', 'Framework'].map((f) => path.join(net, f, 'v4.0.30319', 'csc.exe')).find((f) => fs.existsSync(f));
      if (!csc) throw new Error('O Windows deste computador não tem o .NET Framework 4, que o controle da tela usa.');
      fs.rmSync(pasta, { recursive: true, force: true }); // versoes antigas do ajudante
      fs.mkdirSync(pasta, { recursive: true });
      const novo = path.join(pasta, `novo-${process.pid}.exe`);
      await new Promise((sim, nao) =>
        execFile(csc, ['/nologo', '/codepage:65001', '/target:winexe', '/optimize+', `/out:${novo}`, fonte], { windowsHide: true, timeout: 60_000 }, (e, so) => (e ? nao(new Error(`Não consegui preparar o controle da tela: ${String(so || e.message).trim().slice(0, 300)}`)) : sim())),
      );
      fs.renameSync(novo, exe);
    }
    return [exe, []];
  }

  function ligar() {
    if (proc) return Promise.resolve();
    if (!suportada) return Promise.reject(new Error(motivo));
    return (ligando ||= (async () => {
      const [bin, args] = await executavel();
      const p = spawn(bin, args, { stdio: ['pipe', 'pipe', 'ignore'], windowsHide: true });
      const caiu = () => {
        if (proc !== p) return;
        proc = null;
        buf = [];
        tamanho = 0;
        for (const f of fila.splice(0)) f.nao(new Error('O ajudante de tela parou. Tente de novo.'));
      };
      p.on('error', caiu);
      p.on('exit', caiu);
      p.stdin.on('error', () => {});
      p.stdout.on('data', (d) => (buf.push(d), (tamanho += d.length), ler()));
      proc = p;
      motivo = null;
    })()
      .catch((e) => {
        motivo = e.message;
        aoMudar();
        throw e;
      })
      .finally(() => (ligando = null)));
  }
  function ler() {
    for (;;) {
      if (tamanho < 5) return;
      if (buf[0].length < 5) buf = [Buffer.concat(buf)];
      const n = buf[0].readUInt32BE(1);
      if (tamanho < 5 + n) return;
      const tudo = buf.length > 1 ? Buffer.concat(buf) : buf[0];
      const tipo = String.fromCharCode(tudo[0]);
      const corpo = tudo.subarray(5, 5 + n);
      const resto = tudo.subarray(5 + n);
      buf = resto.length ? [resto] : [];
      tamanho = resto.length;
      const f = fila.shift();
      if (tipo === 'E') f?.nao(new Error(corpo.toString('utf8')));
      else f?.sim({ tipo, corpo });
    }
  }
  async function ordem(linha) {
    await ligar();
    if (fila.length > 200) throw new Error('A tela está ocupada. Tente de novo.');
    return new Promise((sim, nao) => {
      fila.push({ sim, nao });
      proc.stdin.write(`${linha}\n`);
    });
  }
  function lerFoto(r, mon) {
    if (r.tipo !== 'J') return null;
    const c = r.corpo.subarray(0, CABECALHO).toString('ascii');
    const n = (i) => Number(c.slice(16 + i * 5, 21 + i * 5));
    return { mon, hash: c.slice(0, 16), w: n(0), h: n(1), iw: n(2), ih: n(3), jpg: r.corpo.subarray(CABECALHO) };
  }
  const tabela = async (cmd) => (await ordem(cmd)).corpo.toString('utf8').split('\n').filter(Boolean).map((l) => l.split('\t'));
  const janelas = async (agente) => (await tabela(agente ? '@J' : 'J')).map(([id, programa, estado, ...t]) => ({ id, programa, estado, titulo: t.join(' ').slice(0, 200) }));
  const monitores = async () => (await tabela('N')).map(([w, h, p]) => ({ w: Number(w), h: Number(h), principal: !!p }));

  // ------------------------------------------------------------ liberacao e registro

  let uso = null; // { sessao, conta, desde, ate, pausada, fazendo, foto }
  let prazo = null;
  const registro = [];
  function anotar(quem, texto, erro = false) {
    registro.unshift({ em: Date.now(), quem, texto, ...(erro ? { erro: true } : {}) });
    registro.length = Math.min(registro.length, 60);
    aoMudar();
  }
  const ativa = (sessao) => !!uso && uso.sessao === sessao && uso.ate > Date.now();
  function parar(texto = 'Controle da tela encerrado') {
    if (!uso) return false;
    clearTimeout(prazo);
    uso = null;
    anotar('duckV', texto);
    return true;
  }
  function liberar(sessao, conta, minutos = MINUTOS) {
    const mesma = uso?.sessao === sessao ? uso : null;
    uso = { sessao, conta, desde: mesma?.desde || Date.now(), ate: Date.now() + minutos * 60_000, pausada: false, fazendo: '', foto: mesma?.foto || null };
    clearTimeout(prazo);
    prazo = setTimeout(() => parar('O tempo liberado acabou'), minutos * 60_000);
    prazo.unref();
    anotar('duckV', `Tela liberada por ${minutos} minutos`);
  }
  function pausar(sim) {
    if (!uso || uso.pausada === sim) return;
    uso.pausada = sim;
    if (!sim) uso.pedido = null;
    anotar('Você', sim ? 'Assumiu o controle' : 'Devolveu o controle');
  }

  // ------------------------------------------------------------ a pessoa (celular ou outro computador)

  const MAX_COLAR = 100_000;
  let ultimaPessoa = { w: 0, h: 0 };
  async function quadro({ mon = 0, lado = 1280, qualidade = 60, hash = '' }) {
    const r = await ordem(`F ${mon} ${lado} 99999 ${qualidade} ${hash}`.trim());
    const f = lerFoto(r, mon);
    if (f) ultimaPessoa = f;
    return f;
  }
  /** Mouse e teclado da pessoa. x e y vem de 0 a 1, porque cada aparelho ve a tela num tamanho. */
  async function daPessoa(a, quem) {
    // Estas duas so a pessoa faz: nao passam pelo traduzir, que tambem atende os agentes.
    if (a?.acao === 'colar') {
      if (typeof a.texto !== 'string' || !a.texto) throw new Error('Falta o texto.');
      if (a.texto.length > MAX_COLAR) throw new Error('Texto longo demais para colar (máximo de 100 mil caracteres).');
      pausar(true);
      return void (await ordem(`C ${Buffer.from(a.texto, 'utf8').toString('base64')}`));
    }
    if (a?.acao === 'bloquear') {
      await ordem('X');
      parar('O computador foi bloqueado');
      return anotar(quem, 'Bloqueou o computador');
    }
    const mon = Math.max(0, Math.min(7, Math.trunc(inteiro(a?.mon) || 0)));
    if (!ultimaPessoa.w || ultimaPessoa.mon !== mon) await quadro({ mon, lado: 320, qualidade: 30 });
    const t = traduzir({ ...a, ...Object.fromEntries(['x', 'y', 'x2', 'y2'].filter((k) => inteiro(a?.[k]) !== null).map((k) => [k, Math.min(1, Math.max(0, Number(a[k]))) * (ultimaPessoa[k[0] === 'x' ? 'w' : 'h'] - 1)])) }, { ...ultimaPessoa, iw: ultimaPessoa.w, ih: ultimaPessoa.h });
    if (t.erro) throw new Error(t.erro);
    pausar(true);
    await ordem(t.ordem);
  }

  // ------------------------------------------------------------ o agente

  /**
   * Executa uma lista de acoes de uma sessao liberada. Devolve { linhas, foto, dados, erro }.
   * Para na primeira que falhar, e tambem se a liberacao cair ou a pessoa assumir no meio.
   */
  async function doAgente(sessao, acoes, { modelo, comFoto = true, quem = 'Agente' } = {}) {
    if (!Array.isArray(acoes) || !acoes.length || acoes.length > MAX_ACOES) return { erro: `Mande de 1 a ${MAX_ACOES} ações.`, linhas: [] };
    const lim = limiteDaFoto(modelo);
    const linhas = [];
    const minha = uso;
    let foto = null;
    let mexeu = false;
    let erro = null;
    for (const [i, a] of acoes.entries()) {
      if (uso !== minha || !ativa(sessao)) erro = 'A pessoa encerrou o controle da tela.';
      else if (uso.pausada) erro = 'A pessoa assumiu o controle da tela.';
      if (erro) {
        linhas.push(`${acoes.length - i} de ${acoes.length} ações não foram executadas.`);
        break;
      }
      try {
        if (a?.acao === 'ver') {
          const mon = Math.max(0, Math.min(7, Math.trunc(inteiro(a.monitor) || 1) - 1));
          foto = lerFoto(await ordem(`@F ${mon} ${lim.lado} ${lim.tokens} 85`), mon);
          minha.foto = { ...foto, jpg: null };
          mexeu = false;
          anotar(quem, 'Olhou a tela');
        } else if (a?.acao === 'ampliar') {
          const f = minha.foto;
          const v = ['x0', 'y0', 'x1', 'y1'].map((k) => inteiro(a[k]));
          if (!f) throw new Error('Use ver_tela antes: a área é medida na última foto.');
          if (v.includes(null) || v[2] <= v[0] || v[3] <= v[1]) throw new Error('Área inválida: x0,y0 é o canto de cima à esquerda e x1,y1 o de baixo à direita.');
          const px = v.map((n, k) => Math.round((n * (k % 2 ? f.h : f.w)) / (k % 2 ? f.ih : f.iw)));
          foto = { ...lerFoto(await ordem(`@Z ${f.mon} ${px.join(' ')} ${lim.lado} ${lim.tokens} 90`), f.mon), recorte: true };
          mexeu = false;
          anotar(quem, 'Ampliou uma parte da tela');
        } else if (a?.acao === 'esperar') {
          const s = Math.max(0.2, Math.min(20, inteiro(a.segundos) || 1));
          await dormir(s * 1000);
          mexeu = true;
          linhas.push(`Esperou ${s} s.`);
        } else {
          const t = traduzir(a, minha.foto);
          if (t.erro) throw new Error(t.erro);
          minha.fazendo = t.resumo;
          await ordem(`@${t.ordem}`);
          mexeu = true;
          linhas.push(`${t.resumo}.`);
          anotar(quem, t.resumo);
          if (i < acoes.length - 1) await dormir(180);
        }
      } catch (e) {
        erro = e.message.charAt(0).toUpperCase() + e.message.slice(1);
        anotar(quem, `Não conseguiu: ${e.message}`, true);
        if (i < acoes.length - 1) linhas.push(`${acoes.length - 1 - i} de ${acoes.length} ações não foram executadas porque uma anterior falhou.`);
        break;
      }
    }
    // Termina com uma foto do resultado, para o agente conferir sem outro pedido.
    if (comFoto && mexeu && uso === minha && ativa(sessao) && !minha.pausada) {
      await dormir(600);
      try {
        const mon = minha.foto?.mon ?? 0;
        foto = lerFoto(await ordem(`@F ${mon} ${lim.lado} ${lim.tokens} 85`), mon);
        minha.foto = { ...foto, jpg: null };
      } catch (e) {
        linhas.push(`Não deu para fotografar o resultado: ${e.message}.`);
      }
    }
    if (minha) minha.fazendo = '';
    return { linhas, foto, erro };
  }

  return {
    ordem,
    quadro,
    janelas,
    monitores,
    daPessoa,
    doAgente,
    liberar,
    parar,
    pausar,
    ativa,
    anotar,
    acordado: (sim) => proc && ordem(`P ${sim ? 3 : 0}`).catch(() => {}),
    get uso() {
      return uso;
    },
    fechar: () => proc?.kill(),
    publico: () => ({
      ok: suportada && !motivo,
      motivo,
      uso: uso && { sessao: uso.sessao, conta: uso.conta, desde: uso.desde, ate: uso.ate, pausada: uso.pausada, pedido: uso.pedido || null, fazendo: uso.fazendo },
      registro: registro.slice(0, 40),
    }),
  };
}
