// Filtro do que o celular digita numa sessao: o que mexe em permissoes ou roda no computador fica so la.
// Texto que comeca com ! vira comando no terminal do computador sem pedir permissao, e alguns comandos
// de barra mudam as permissoes; por isso so passam os comandos de barra da lista de cada agente e as
// skills e comandos personalizados instalados, menos os que liberam o terminal sozinhos (ver comandos.mjs).
// Devolve a mensagem de recusa, ou null quando o texto pode seguir.
export function textoPerigoso(text, ag, extras = []) {
  // o terminal descarta os caracteres de controle: na frente de um ! eles esconderiam o comando do filtro
  const t = text.replace(/[\x00-\x1f\x7f-\x9f\u200b-\u200f\u2060\ufeff]/g, ' ').trimStart();
  if (t.startsWith('!')) return `Comandos com ! rodam no computador sem pedir permissão, então não valem pelo celular. Peça ao ${ag.curto} em texto comum.`;
  if (!t.startsWith('/')) return null;
  const nome = '/' + t.slice(1).split(/\s/)[0].toLowerCase();
  if (ag.comandos.some(([n]) => n === nome)) return null;
  const extra = extras.find((x) => x.nome.toLowerCase() === nome);
  if (extra) return extra.bloqueado;
  return `O comando ${nome} não vale pelo celular. Digite / para ver os que valem; os outros mexem em permissões ou no computador e ficam lá.`;
}

// O que um pedido de permissao quer fazer, em portugues; ferramenta que nao esta aqui aparece com o proprio nome.
const QUER = { Bash: 'rodar um comando', PowerShell: 'rodar um comando', Read: 'ler um arquivo', Write: 'escrever um arquivo', Edit: 'editar um arquivo', MultiEdit: 'editar um arquivo', NotebookEdit: 'editar um arquivo', WebSearch: 'pesquisar na internet', WebFetch: 'abrir uma página', Task: 'chamar um ajudante', Agent: 'chamar um ajudante' };
export const querFazer = (nome) => (Object.hasOwn(QUER, nome) ? QUER[nome] : `usar ${nome}`);

// O que a ferramenta vai receber, para ler antes de aceitar: o comando puro e os outros campos com nome.
// Nenhum campo some. Linhas em branco saem, para nao empurrar parte do comando para fora da vista. O que nao e JSON
// inteiro (cortado) fica como veio.
export function previaLegivel(texto) {
  let o;
  try {
    o = JSON.parse(texto);
  } catch {
    return texto;
  }
  if (!o || typeof o !== 'object' || Array.isArray(o) || !Object.keys(o).length) return texto;
  const linhas = (v) => (typeof v === 'string' ? v : JSON.stringify(v)).replace(/\n\s*\n/g, '\n');
  return Object.entries(o)
    .sort(([a], [b]) => (b === 'command') - (a === 'command'))
    .map(([k, v]) => (k === 'command' ? linhas(v) : `${k}: ${linhas(v).replace(/\n/g, '\n  ')}`))
    .join('\n');
}
