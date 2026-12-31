// Leitura do historico (.jsonl) que o Claude Code grava para cada sessao.
import fs from 'node:fs';
import path from 'node:path';

// Le o historico inteiro ao abrir (conversas longas inclusive); so um arquivo gigante comeca pelo final.
// Teto de 64 MB por historico; acima disso, carregar em pedacos sob demanda.
const MAX_INITIAL = 64 * 1024 * 1024;

// Le apenas o que foi acrescentado ao arquivo desde a ultima leitura.
export class Tail {
  constructor(file) {
    this.file = file;
    this.pos = 0;
    this.rest = Buffer.alloc(0);
    this.first = true;
  }

  read() {
    let st;
    try {
      st = fs.statSync(this.file);
    } catch {
      return [];
    }
    if (st.size < this.pos) {
      this.pos = 0;
      this.rest = Buffer.alloc(0);
    }
    if (st.size === this.pos) return [];
    let start = this.pos;
    let dropFirstLine = false;
    if (this.first && st.size > MAX_INITIAL) {
      start = st.size - MAX_INITIAL;
      dropFirstLine = true;
    }
    const buf = Buffer.alloc(st.size - start);
    let fd;
    try {
      fd = fs.openSync(this.file, 'r');
      fs.readSync(fd, buf, 0, buf.length, start);
    } catch {
      return [];
    } finally {
      if (fd !== undefined) fs.closeSync(fd);
    }
    this.pos = st.size;
    this.first = false;
    const all = this.rest.length ? Buffer.concat([this.rest, buf]) : buf;
    const lastNl = all.lastIndexOf(0x0a);
    if (lastNl < 0) {
      this.rest = all;
      return [];
    }
    this.rest = Buffer.from(all.subarray(lastNl + 1)); // copia: a fatia seguraria na memoria tudo o que foi lido
    const lines = all.subarray(0, lastNl).toString('utf8').split('\n');
    if (dropFirstLine) lines.shift();
    const out = [];
    for (const line of lines) {
      if (!line.trim()) continue;
      try {
        const e = JSON.parse(line);
        if (e && typeof e === 'object') out.push(e);
      } catch {
        /* linha incompleta ou corrompida */
      }
    }
    return out;
  }
}

const clip = (s, n) => {
  s = String(s ?? '');
  return s.length > n ? `${s.slice(0, n - 1)}…` : s;
};
const base = (p) => String(p || '').split(/[\\/]/).filter(Boolean).pop() || '';

// Resumo curto de uma chamada de ferramenta, para mostrar no celular.
// As ferramentas de tela do duckV aparecem na conversa como "Tela", com o que foi feito. O texto digitado fica de fora.
const DA_TELA = {
  ver_tela: () => 'Olhou a tela',
  ampliar: () => 'Ampliou uma parte',
  clicar: (i) => `Clicou em (${Math.round(i.x)}, ${Math.round(i.y)})`,
  mover_mouse: () => 'Moveu o mouse',
  arrastar: () => 'Arrastou',
  rolar: (i) => `Rolou para ${i.direcao || 'baixo'}`,
  digitar: () => 'Digitou um texto',
  tecla: (i) => `Apertou ${i.tecla}`,
  esperar: () => 'Esperou',
  janelas: () => 'Listou as janelas',
  focar_janela: () => 'Trocou de janela',
  varias_acoes: (i) => `${Array.isArray(i.acoes) ? i.acoes.length : 0} ações seguidas`,
  pedir_pessoa: (i) => `Pediu você: ${i.motivo || ''}`,
  largar_tela: () => 'Terminou de usar a tela',
};
const daTela = (name) => (/^mcp__painel__/.test(String(name)) && Object.hasOwn(DA_TELA, name.slice(13)) ? DA_TELA[name.slice(13)] : null);
export const nomeFerramenta = (name) => (daTela(name) ? 'Tela' : name);

export function toolSummary(name, input) {
  const resumo = daTela(name);
  if (resumo) return clip(resumo(input && typeof input === 'object' ? input : {}), 200);
  const i = input && typeof input === 'object' ? input : {};
  switch (name) {
    case 'Bash':
    case 'PowerShell':
      return clip(i.description || i.command || '', 140);
    case 'Read':
    case 'Edit':
    case 'Write':
    case 'NotebookEdit':
      return base(i.file_path || i.notebook_path);
    case 'Glob':
    case 'Grep':
      return clip(i.pattern || '', 80);
    case 'WebFetch':
      return clip(i.url || '', 100);
    case 'WebSearch':
      return clip(i.query || '', 100);
    case 'Agent':
    case 'Task':
      return clip(i.description || '', 100);
    case 'TaskCreate':
      return clip(i.subject || '', 100);
    case 'TaskUpdate':
      return i.status ? `#${i.taskId} → ${i.status}` : `#${i.taskId}`;
    case 'TodoWrite':
      return Array.isArray(i.todos) ? `${i.todos.length} itens` : '';
    case 'Skill':
      return clip(i.skill || '', 60);
    case 'AskUserQuestion':
      return clip((Array.isArray(i.questions) ? i.questions : []).map((q) => q?.question).filter(Boolean).join(' · '), 200);
    default: {
      const first = Object.values(i).find((v) => typeof v === 'string' && v);
      return clip(first || '', 100);
    }
  }
}

// Blocos <abre>...</fecha> percorridos uma vez so. Uma expressao como /<a>[\s\S]*?<\/a>/g volta a
// ler o texto ate o fim a cada <a> sem fechamento: um arquivo hostil lido pelo agente travava o
// servidor por minutos. Aqui cada abertura usa o proximo fechamento ja achado.
// troca(meio, abertura) devolve o que entra no lugar do bloco; null mantem o bloco como estava.
function blocos(t, abre, fecha, troca) {
  let saida = '', pos = 0, proxFecha = -1;
  for (;;) {
    const i = t.indexOf(abre, pos);
    if (i < 0) break;
    const fimAbre = abre.endsWith('"') ? t.indexOf('">', i + abre.length) + 2 : i + abre.length;
    if (fimAbre < 2) break;
    if (proxFecha < fimAbre) proxFecha = t.indexOf(fecha, fimAbre);
    if (proxFecha < 0) break; // nenhum fechamento daqui em diante: nada mais a trocar
    const fimFecha = fecha.endsWith('"') ? t.indexOf('>', proxFecha + fecha.length) + 1 : proxFecha + fecha.length;
    if (fimFecha < 1) break;
    const novo = troca(t.slice(fimAbre, proxFecha), t.slice(i, fimAbre), t.slice(proxFecha, fimFecha));
    if (novo === null) {
      saida += t.slice(pos, fimAbre);
      pos = fimAbre;
      continue;
    }
    saida += t.slice(pos, i) + novo;
    pos = fimFecha;
  }
  return saida + t.slice(pos);
}
// Conteudo do primeiro <tag>...</tag>, sem expressao regular (mesmo motivo de blocos()).
function primeiro(t, tag) {
  const i = t.indexOf(`<${tag}>`);
  if (i < 0) return null;
  const j = t.indexOf(`</${tag}>`, i + tag.length + 2);
  return j < 0 ? null : t.slice(i + tag.length + 2, j);
}

// Texto digitado pelo usuario, sem os blocos internos que o Claude Code injeta.
export function cleanUserText(raw) {
  let t = String(raw ?? '');
  if (t.includes('<channel source=')) return null; // mensagens do celular: o servidor ja registrou
  t = blocos(t, '<system-reminder>', '</system-reminder>', () => '');
  // Texto longo chega como colado e o Claude Code o embrulha; o celular procura o texto como foi enviado.
  // So vale o par com o mesmo id: <pasted_content id="a">...</pasted_content id="a">.
  t = blocos(t, '<pasted_content id="', '</pasted_content id="', (meio, abertura, fechamento) =>
    abertura.slice(19) === fechamento.slice(20) ? meio.replace(/^\n/, '').replace(/\n$/, '') : null,
  );
  const cmd = primeiro(t, 'command-name');
  if (cmd !== null) {
    const args = primeiro(t, 'command-args');
    return `${cmd.trim()} ${args !== null ? args.trim() : ''}`.trim();
  }
  if (/^\s*<(local-command|bash-|task-notification|user-prompt-submit-hook|command-message)/.test(t)) return null;
  if (/^\s*\[Request interrupted/.test(t)) return 'Interrompido no computador';
  t = t.trim();
  return t || null;
}

function usageOf(u) {
  if (!u || typeof u !== 'object') return null;
  return {
    in: Number(u.input_tokens) || 0,
    out: Number(u.output_tokens) || 0,
    cw: Number(u.cache_creation_input_tokens) || 0,
    cr: Number(u.cache_read_input_tokens) || 0,
  };
}

// Imagem guardada no historico (colada por voce, aberta pelo Claude ou devolvida por uma ferramenta).
const TIPOS_IMG = /^image\/(png|jpeg|gif|webp)$/;
function imagem(b) {
  const s = b?.type === 'image' ? b.source : null;
  if (s?.type !== 'base64' || !TIPOS_IMG.test(s.media_type) || typeof s.data !== 'string' || s.data.length > 20_000_000) return null;
  return { media: s.media_type, data: s.data };
}

// Converte uma linha do historico em itens exibiveis e efeitos colaterais.
// Retorna { items: [...], usage: {id, ...} | null, tools: [...], results: [...] }
export function parseEntry(e) {
  const out = { items: [], usage: null, tools: [], results: [] };
  if (!e || typeof e !== 'object') return out;
  // Mensagem que chegou com o Claude trabalhando: entra no meio da tarefa e fica registrada assim,
  // nao como mensagem comum. Sem isto, o celular a mostraria "a caminho" para sempre.
  if (e.type === 'attachment' && e.attachment?.type === 'queued_command' && !e.isSidechain) {
    const p = e.attachment.prompt;
    const text = cleanUserText(typeof p === 'string' ? p : Array.isArray(p) ? p.filter((b) => b?.type === 'text').map((b) => b.text).join('\n') : '');
    if (text) out.items.push({ id: `${e.uuid}:0`, role: 'user', text: clip(text, 8000), ts: Date.parse(e.timestamp) || Date.now() });
    return out;
  }
  // Comandos que o Claude Code resolve sozinho (/model, /login...) ficam numa linha de sistema. Sem isto o
  // celular esperaria para sempre o comando aparecer na conversa.
  if (e.type === 'system' && e.subtype === 'local_command' && !e.isSidechain && String(e.content).includes('<command-name>')) {
    const text = cleanUserText(e.content);
    if (text) out.items.push({ id: `${e.uuid}:0`, role: 'user', text: clip(text, 8000), ts: Date.parse(e.timestamp) || Date.now() });
    return out;
  }
  const msg = e.message;
  if (!msg || typeof msg !== 'object') return out;
  const ts = Date.parse(e.timestamp) || Date.now();
  const side = !!e.isSidechain;

  if (e.type === 'assistant') {
    const u = usageOf(msg.usage);
    if (u && msg.id) out.usage = { id: msg.id, ts, ...u };
    if (side) return out;
    const blocks = Array.isArray(msg.content) ? msg.content : [];
    blocks.forEach((b, idx) => {
      if (b?.type === 'text' && b.text?.trim()) {
        out.items.push({ id: `${e.uuid}:${idx}`, role: 'assistant', text: clip(b.text.trim(), 8000), ts });
      } else if (b?.type === 'tool_use') {
        out.tools.push({ id: b.id, name: b.name, input: b.input });
        out.items.push({
          id: `${e.uuid}:${idx}`,
          role: 'tool',
          tool: nomeFerramenta(b.name),
          text: toolSummary(b.name, b.input),
          ts,
        });
      }
    });
    return out;
  }

  if (e.type === 'user') {
    if (side) return out;
    const c = msg.content;
    // O turno foi interrompido (Esc, ou "Nao" num pedido do terminal): o Claude Code nao manda Stop nesse caso.
    const bruto = typeof c === 'string' ? [c] : Array.isArray(c) ? c.filter((b) => b?.type === 'text').map((b) => b.text) : [];
    if (bruto.some((t) => /^\s*\[Request interrupted/.test(t))) out.interrompido = ts;
    if (typeof c === 'string') {
      if (e.isMeta) return out;
      const text = cleanUserText(c);
      if (text) out.items.push({ id: `${e.uuid}:0`, role: 'user', text: clip(text, 8000), ts });
      return out;
    }
    if (Array.isArray(c)) {
      c.forEach((b, idx) => {
        if (b?.type === 'text' && !e.isMeta) {
          const text = cleanUserText(b.text);
          if (text) out.items.push({ id: `${e.uuid}:${idx}`, role: 'user', text: clip(text, 8000), ts });
        } else if (b?.type === 'image') {
          const img = imagem(b);
          if (img) out.items.push({ id: `${e.uuid}:${idx}`, role: 'image', via: 'user', ts, ...img });
        } else if (b?.type === 'tool_result') {
          let text = '';
          if (typeof b.content === 'string') text = b.content;
          else if (Array.isArray(b.content)) {
            text = b.content.map((x) => x?.text || '').join('\n');
            b.content.forEach((x, n) => {
              const img = imagem(x);
              if (img) out.items.push({ id: `${e.uuid}:${idx}:${n}`, role: 'image', via: 'tool', ts, ...img });
            });
          }
          out.results.push({ id: b.tool_use_id, error: !!b.is_error, text: clip(text, 400) });
        }
      });
    }
  }
  return out;
}

// Mantem a lista de tarefas a partir das ferramentas TodoWrite / TaskCreate / TaskUpdate.
export class TaskTracker {
  constructor() {
    this.list = [];
    this.pendingCreate = new Map(); // tool_use_id -> tarefa aguardando numero
    this.seq = 0;
  }

  onTool(t) {
    const i = t.input && typeof t.input === 'object' ? t.input : {};
    if (t.name === 'TodoWrite' && Array.isArray(i.todos)) {
      this.list = i.todos.map((x, n) => ({
        id: String(n + 1),
        subject: clip(x.content || x.activeForm || '', 160),
        status: x.status || 'pending',
      }));
      return true;
    }
    if (t.name === 'TaskCreate') {
      const task = { id: String(++this.seq), subject: clip(i.subject || '', 160), status: 'pending' };
      this.list.push(task);
      this.pendingCreate.set(t.id, task);
      return true;
    }
    if (t.name === 'TaskUpdate' && i.taskId != null) {
      const task = this.list.find((x) => x.id === String(i.taskId));
      if (!task) return false;
      if (i.status === 'deleted') this.list = this.list.filter((x) => x !== task);
      else {
        if (i.status) task.status = i.status;
        if (i.subject) task.subject = clip(i.subject, 160);
      }
      return true;
    }
    return false;
  }

  onResult(r) {
    const task = this.pendingCreate.get(r.id);
    if (!task) return false;
    this.pendingCreate.delete(r.id);
    const m = /Task #(\d+)/.exec(r.text || '');
    if (m) {
      task.id = m[1];
      this.seq = Math.max(this.seq, Number(m[1]));
    }
    return true;
  }
}

function walk(dir, out, depth = 0) {
  let entries;
  try {
    entries = fs.readdirSync(dir, { withFileTypes: true });
  } catch {
    return;
  }
  for (const ent of entries) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (depth < 5) walk(full, out, depth + 1);
    } else if (ent.name.endsWith('.jsonl')) {
      try {
        const st = fs.statSync(full);
        out.push({ full, mtimeMs: st.mtimeMs, size: st.size });
      } catch {
        /* arquivo sumiu */
      }
    }
  }
}

// O mesmo, sem parar o servidor: centenas de pastas levam meio segundo.
async function andar(dir, out = [], depth = 0) {
  for (const ent of await fs.promises.readdir(dir, { withFileTypes: true }).catch(() => [])) {
    const full = path.join(dir, ent.name);
    if (ent.isDirectory()) {
      if (depth < 5) await andar(full, out, depth + 1);
    } else if (ent.name.endsWith('.jsonl')) {
      const st = await fs.promises.stat(full).catch(() => null);
      if (st) out.push({ full, mtimeMs: st.mtimeMs, size: st.size });
    }
  }
  return out;
}

// Os historicos de uma pasta. A lista inteira se refaz ao fundo a cada 20 segundos; entre uma e outra, so os arquivos
// mexidos nas ultimas horas sao conferidos. Uma conversa nova do duckV entra na hora, por conhecerHistorico.
const listas = new Map();
const RECENTE = 6 * 3600 * 1000;
export function historicosDe(dir) {
  const agora = Date.now();
  let l = listas.get(dir);
  if (!l) {
    listas.set(dir, (l = { refeita: agora, conferida: agora, files: [], andando: false }));
    walk(dir, l.files);
    return l.files;
  }
  if (agora - l.refeita > 20_000 && !l.andando) {
    l.andando = true;
    andar(dir).then((files) => Object.assign(l, { files, refeita: Date.now(), conferida: Date.now(), andando: false }));
  }
  if (agora - l.conferida > 2000) {
    l.conferida = agora;
    for (const f of l.files) if (agora - f.mtimeMs < RECENTE) conferir(f);
  }
  return l.files;
}
function conferir(f) {
  try {
    const st = fs.statSync(f.full);
    f.mtimeMs = st.mtimeMs;
    f.size = st.size;
  } catch {
    f.mtimeMs = 0; // sumiu
  }
  return f;
}
export function conhecerHistorico(file) {
  for (const [dir, l] of listas) if (file.startsWith(dir + path.sep) && !l.files.some((f) => f.full === file)) l.files.push(conferir({ full: file, mtimeMs: 0, size: 0 }));
}

const BLOCO = 4 * 1024 * 1024;

// Onde comecar a ler um historico para achar tudo desde `sinceMs`: volta do fim, espiando a hora de um pedaco a cada
// bloco. O arquivo so cresce no fim, em ordem de hora; uma conversa pode passar de 1 GB.
function inicioDaJanela(fd, size, sinceMs) {
  const espia = Buffer.alloc(256 * 1024);
  for (let pos = size - BLOCO; pos > 0; pos -= BLOCO) {
    const n = fs.readSync(fd, espia, 0, espia.length, pos);
    // a mais recente do pedaco: um registro pode citar horas antigas dentro dele
    const horas = [...espia.toString('latin1', 0, n).matchAll(/"timestamp":"(\d{4}-[^"]{10,30})"/g)].map((m) => Date.parse(m[1]) || Infinity);
    if (horas.length && Math.max(...horas) < sinceMs) return pos;
  }
  return 0;
}

// Le de c.pos ate `size`, em blocos, e anota em c.rows o uso de cada resposta. A linha ainda sem fim fica para a proxima.
function lerUso(fd, size, c) {
  const buf = Buffer.alloc(BLOCO);
  let resto = [];
  let pos = c.pos;
  while (pos < size) {
    const n = fs.readSync(fd, buf, 0, Math.min(BLOCO, size - pos), pos);
    if (!n) break;
    let de = 0;
    for (let nl = buf.indexOf(10); nl >= 0 && nl < n; nl = buf.indexOf(10, de)) {
      const pedaco = buf.subarray(de, nl);
      const linha = resto.length ? Buffer.concat([...resto, pedaco]) : pedaco;
      resto = [];
      de = nl + 1;
      c.pos = pos + de;
      if (!linha.includes('"usage"')) continue;
      try {
        const e = JSON.parse(linha.toString('utf8'));
        const u = e.type === 'assistant' && e.message?.id && usageOf(e.message.usage);
        if (u) c.rows.set(e.message.id, [Date.parse(e.timestamp) || 0, u.in, u.out, u.cw, u.cr]);
      } catch {
        /* linha cortada no comeco da janela, ou corrompida */
      }
    }
    if (de < n) resto.push(Buffer.from(buf.subarray(de, n)));
    pos += n;
  }
}

// Soma os tokens gastos por uma conta desde `sinceMs`, lendo os historicos da pasta da conta. `cache` (Map) guarda ate
// onde cada arquivo foi lido: depois da primeira vez, so o que foi acrescentado e lido. `aceita(arquivo)` filtra.
export function scanWindowTokens(accountDir, sinceMs, cache, aceita) {
  let files = historicosDe(path.join(accountDir, 'projects')).filter((f) => f.mtimeMs >= sinceMs);
  if (aceita) files = files.filter((f) => aceita(f.full));
  const seen = new Set();
  const total = { in: 0, out: 0, cw: 0, cr: 0, msgs: 0 };
  const alive = new Set();
  for (const f of files) {
    alive.add(f.full);
    let c = cache.get(f.full);
    if (!c || c.mtimeMs !== f.mtimeMs || c.size !== f.size || sinceMs < c.desde) {
      let fd;
      try {
        fd = fs.openSync(f.full, 'r');
        // arquivo novo, reescrito menor, ou janela que passou a comecar antes: le de novo desde o comeco dela
        if (!c || f.size < c.pos || sinceMs < c.desde) c = { pos: inicioDaJanela(fd, f.size, sinceMs), desde: sinceMs, rows: new Map() };
        lerUso(fd, f.size, c);
      } catch {
        continue;
      } finally {
        if (fd !== undefined) fs.closeSync(fd);
      }
      c.mtimeMs = f.mtimeMs;
      c.size = f.size;
      cache.set(f.full, c);
    }
    for (const [id, r] of c.rows) {
      if (r[0] < sinceMs || seen.has(id)) continue;
      seen.add(id);
      total.in += r[1];
      total.out += r[2];
      total.cw += r[3];
      total.cr += r[4];
      total.msgs += 1;
    }
  }
  for (const key of cache.keys()) if (!alive.has(key)) cache.delete(key);
  return total;
}
