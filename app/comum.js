// O que a pagina do celular e a janela do computador tem em comum: textos, datas, o desenho do pato e os
// anexos. Carrega antes de app.js e desktop.js, que dividem estas funcoes. S e da pagina que carrega.
/* global S */
'use strict';

const SVG = 'http://www.w3.org/2000/svg';
function falta(ms) {
  const m = Math.max(1, Math.ceil(ms / 60000));
  if (m < 60) return `${m} min`;
  const h = Math.floor(m / 60);
  if (h < 24) return m % 60 ? `${h} h ${m % 60} min` : `${h} h`;
  const d = Math.floor(h / 24);
  return h % 24 ? `${d} d ${h % 24} h` : `${d} d`;
}
const compacto = new Intl.NumberFormat('pt-BR', { notation: 'compact', maximumFractionDigits: 1 });
const fHora = new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' });
const fDia = new Intl.DateTimeFormat('pt-BR', { weekday: 'long' });
const pasta = (p) => String(p || '').split(/[\\/]/).filter(Boolean).pop() || '';
const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
// Pato em pixels, desenhado para este app. Letras: O/B contorno e penas da
// cabeca, o/b contorno e penas do corpo, T/t rabo, w asa, k bico de cima,
// q bico de baixo, e olho, f e g os dois pes.
const SPRITE = [
  '.........OOOO...',
  '........OBBBBO..',
  '........OBBeBkkk',
  '........OBBBBqq.',
  '.T......obbbo...',
  'TtT...oobbbbo...',
  'Tttooobbbbbbbo..',
  'obbbbwwwbbbbbo..',
  '.obbbbwwwbbbo...',
  '..obbbbbbbbo....',
  '...oooooooo.....',
  '.....f...g......',
  '....ff..gg......',
];
// Tipos de patinho: cada conta escolhe o seu, e a cor da conta vem junto. Os mesmos do app Android.
const TIPOS_PATO = [
  { id: 'classico', nome: 'Clássico', sobre: 'Branquinho, bico amarelo', penas: '#fff6ee', asa: '#e6d3bf', bico: '#ffd84a', pe: '#ff9a3d', cor: '#ff7a1a' },
  { id: 'borracha', nome: 'De borracha', sobre: 'O da banheira', penas: '#ffd23f', asa: '#f2b705', bico: '#ff8a00', pe: '#ff8a00', cor: '#f2a900' },
  { id: 'marreco', nome: 'Marreco', sobre: 'Cabeça verde de lago', penas: '#d9c7a8', asa: '#8c6e4e', bico: '#e8c547', pe: '#f28c28', cor: '#2b8a6e', cabeca: '#2e7d4f' },
  { id: 'pessego', nome: 'Pêssego', sobre: 'Rosado e fofo', penas: '#ffdccb', asa: '#f7b79a', bico: '#ff8a65', pe: '#ff8a65', cor: '#f26b4e' },
  { id: 'chocolate', nome: 'Chocolate', sobre: 'Marrom de quintal', penas: '#9a6644', asa: '#6b4226', bico: '#f2b24c', pe: '#e07b39', cor: '#b5651d' },
  { id: 'mar', nome: 'Do mar', sobre: 'Penas cinza-azuladas', penas: '#e6eef5', asa: '#9ec3dd', bico: '#ffc94a', pe: '#6fa8dc', cor: '#3d8bfd' },
  { id: 'noturno', nome: 'Noturno', sobre: 'Plumagem de madrugada', penas: '#4a4152', asa: '#6e6279', bico: '#ffb347', pe: '#ffb347', cor: '#7e57c2', contorno: '#15111a' },
  { id: 'rosa', nome: 'Rosa', sobre: 'Para quem gosta de cor', penas: '#ffc9df', asa: '#f48fb1', bico: '#ffd84a', pe: '#f06292', cor: '#e0569a' },
];
const tipoPato = (id) => TIPOS_PATO.find((t) => t.id === id) || TIPOS_PATO[0];
// Cada conta escolhe o seu tipo, e a cor da conta vem junto. O pato e pintado pelas
// variaveis --pato-* no proprio elemento, entao o pato da caixa de mensagem e o da conta sao o mesmo.
function vestirPato(no, id) {
  const t = tipoPato(id);
  if (!no || no.dataset.tipo === t.id) return;
  no.dataset.tipo = t.id;
  no.style.setProperty('--pato-penas', t.penas);
  no.style.setProperty('--pato-asa', t.asa);
  no.style.setProperty('--pato-bico', t.bico);
  no.style.setProperty('--pato-pe', t.pe);
  no.style.setProperty('--pato-cabeca', t.cabeca || t.penas);
  if (t.contorno) no.style.setProperty('--pato-contorno-claro', t.contorno);
  else no.style.removeProperty('--pato-contorno-claro');
}
// grupo de cada letra: [parte que se move, classe de cor]
const PARTES = {
  O: ['cabeca', 'contorno'], B: ['cabeca', 'penas'], e: ['cabeca', 'olho'], k: ['cabeca', 'bico'], q: ['cabeca', 'queixo'],
  o: ['tronco', 'contorno'], b: ['tronco', 'penas'], w: ['tronco', 'asa'],
  T: ['rabo', 'contorno'], t: ['rabo', 'penas'], f: ['pes', 'pe pe-a'], g: ['pes', 'pe pe-b'],
};
// De vez em quando o pato faz uma gracinha sozinho. Cada estado tem as suas.
const TRUQUES = {
  parado: ['grasna', 'bate', 'rabo', 'pisca', 'cisca', 'olha', 'pulinho'],
  trabalha: ['grasna', 'bate', 'rabo', 'pisca', 'pulinho'],
  festa: ['grasna', 'bate'],
  dorme: ['espia', 'rabo'],
  pede: [],
  cansado: [],
};
const DURACAO = { grasna: 900, bate: 800, rabo: 800, pisca: 320, cisca: 1300, olha: 1200, pulinho: 480, espia: 1100 };
const semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)');
// Parada esperando voce: um pedido de permissao, uma pergunta ou a janela do computador.
const precisa = (s) => s.status !== 'ended' && (s.status === 'waiting' || s.perms.length > 0 || (s.hosted && !!s.pergunta));
const sessaoPorId = (id) => S.sessoes.find((s) => s.id === id);
const vivas = (contaId) => S.sessoes.filter((s) => s.account === contaId && s.status !== 'ended');
const nomeDaSessao = (s) => s.name || pasta(s.cwd) || 'Conversa';
const estadoDoPato = (s) => (s.status === 'ended' ? 'dorme' : precisa(s) ? 'pede' : s.status === 'working' ? 'trabalha' : 'parado');
const agenteDaConta = (c) => S.host.agentes?.find((a) => a.id === (c?.agente || 'claude')) || { id: 'claude', nome: 'Claude Code', curto: 'Claude', cor: '#d97757', modelos: [], esforcos: [], modos: [] };
// "claude-opus-5-5" vira "Opus 5.5"; os nomes curtos e os dos outros agentes ficam como vieram.
const nomeModelo = (m) => String(m || '').replace(/^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?(?:\[.*\])?$/, (_, n, a, b) => `${n[0].toUpperCase()}${n.slice(1)} ${a}${b ? `.${b}` : ''}`);
// Onde o limite vai parar no ritmo de agora: { acaba: quando chega a 100% } se for antes de reiniciar, ou
// { chega: quantos % } na hora de reiniciar. Com pouco tempo de janela ainda nao da para dizer: null.
function ritmo(u, janela, t) {
  if (typeof u?.pct !== 'number' || !u.resetsAt || u.resetsAt <= t || u.pct >= 100) return null;
  const passou = t - (u.resetsAt - janela);
  if (passou < janela * 0.08 || u.pct < 3) return null;
  const porMs = u.pct / passou;
  const acaba = t + (100 - u.pct) / porMs;
  return acaba < u.resetsAt ? { acaba } : { chega: Math.min(99, Math.round(u.pct + porMs * (u.resetsAt - t))) };
}
const ESFORCOS = { low: 'Baixo', medium: 'Médio', high: 'Alto', xhigh: 'Extra alto', max: 'Máximo' };
// Caminhos da pasta data/anexos dentro de uma mensagem saem do texto e viram miniatura ou cartao.
const RE_ANEXO_LINHA = /^[ \t]*"?((?:[A-Za-z]:)?[^\n"]*?[\\/]anexos[\\/](\d{4}-\d{2}-\d{2}-[0-9a-f]{8})[\\/]([\p{L}\p{N}._-]{1,80}))"?[ \t]*$/gmu;
const RE_ANEXO_SOLTO = /(?:[A-Za-z]:)?[^\s"'`]*[\\/]anexos[\\/](\d{4}-\d{2}-\d{2}-[0-9a-f]{8})[\\/]([\p{L}\p{N}._-]{1,80})/gu;
function anexosDoTexto(texto) {
  const itens = [];
  const add = (pasta, nome) => itens.push({ url: `/api/anexo/${pasta}/${encodeURIComponent(nome)}`, nome, imagem: /\.(png|jpe?g|gif|webp|bmp)$/i.test(nome) });
  let t = String(texto || '').replace(RE_ANEXO_LINHA, (_, _c, pasta, nome) => (add(pasta, nome), ''));
  t = t.replace(RE_ANEXO_SOLTO, (_, pasta, nome) => (add(pasta, nome), ''));
  return { texto: t.replace(/[ \t]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim(), itens };
}
// "@@ -12,7 +12,9 @@ function x" vira "Linhas 12 a 20, function x" (as de depois; num arquivo apagado, as de antes).
function tituloDoTrecho(cab) {
  const m = /^@@ -(\d+)(?:,(\d+))? \+(\d+)(?:,(\d+))? @@ ?(.*)$/.exec(cab);
  if (!m) return cab;
  const [ini, qtd] = Number(m[4] ?? 1) ? [Number(m[3]), Number(m[4] ?? 1)] : [Number(m[1]), Number(m[2] ?? 1)];
  const faixa = qtd > 1 ? `Linhas ${ini} a ${ini + qtd - 1}` : `Linha ${ini}`;
  return m[5] ? `${faixa}, ${m[5].trim()}` : faixa;
}
function textoDaExecucao(x) {
  if (!x) return '';
  if (x.perdida) return `Perdida ${quandoRelativo(x.marcada || x.em)}: o computador estava desligado`;
  if (x.erro) return `Não abriu ${quandoRelativo(x.em)}: ${x.erro}`;
  const conta = x.conta ? S.contas.find((c) => c.id === x.conta)?.nome : null;
  return `Abriu a conversa ${quandoRelativo(x.em)}${conta ? ` em ${conta}` : ''}${x.manual ? ' (rodada à mão)' : ''}`;
}
// A aba "Mudancas" da sessao: a lista de arquivos com as linhas somadas e tiradas e, abaixo, o diff de
// cada um. Tocar numa linha abre um campo de comentario; os comentarios juntados vao para a sessao numa
// mensagem so, pela mesma rota das mensagens (que passa pelo filtro do computador).
const ESTADO_ARQUIVO = { novo: 'Novo', apagado: 'Apagado', renomeado: 'Renomeado' };
const linhaDoComentario = (c) => `No arquivo ${c.caminho}, linha ${c.num} (${c.t === ' ' ? '' : `${c.t} `}"${c.x.trim().slice(0, 200)}"): ${c.texto}`;
// Na hora marcada, o computador abre uma sessao (conta, pasta) com a primeira mensagem escrita aqui.
// Todo dia, nos dias uteis, uma vez por semana ou por uma expressao cron. Nada roda atrasado: com o
// computador desligado na hora, a execucao entra no historico como perdida e a proxima e a de amanha.
const DIAS_SEMANA = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
