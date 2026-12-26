// Texto da conversa (markdown simples, sem HTML), usado pela pagina do celular e pela janela do computador.
// Tudo vira elemento ou texto: nada do que o agente escreve e lido como HTML.
/* global el, icone */
'use strict';

function inline(texto) {
  const partes = [];
  const re = /(`[^`\n]+`|\*\*[^*\n]+\*\*|\[[^\]\n]+\]\((https?:\/\/[^)\s]+)\))/g;
  let ultimo = 0;
  let m;
  while ((m = re.exec(texto))) {
    if (m.index > ultimo) partes.push(texto.slice(ultimo, m.index));
    const t = m[0];
    if (t.startsWith('`')) partes.push(el('code', { text: t.slice(1, -1) }));
    else if (t.startsWith('**')) partes.push(el('b', { text: t.slice(2, -2) }));
    else partes.push(el('a', { href: m[2], target: '_blank', rel: 'noopener noreferrer', text: t.slice(1, t.indexOf(']')) }));
    ultimo = m.index + t.length;
  }
  if (ultimo < texto.length) partes.push(texto.slice(ultimo));
  return partes;
}
function markdown(texto) {
  const raiz = el('div', { class: 'md' });
  const linhas = String(texto || '').replace(/\r\n?/g, '\n').split('\n');
  let i = 0;
  while (i < linhas.length) {
    const l = linhas[i];
    if (/^```/.test(l)) {
      const lingua = l.replace(/^```/, '').trim().split(/\s/)[0];
      const corpo = [];
      i++;
      while (i < linhas.length && !/^```/.test(linhas[i])) corpo.push(linhas[i++]);
      i++;
      raiz.append(blocoDeCodigo(lingua, corpo.join('\n')));
      continue;
    }
    if (!l.trim()) {
      i++;
      continue;
    }
    const h = /^(#{1,6})\s+(.*)$/.exec(l);
    if (h) {
      raiz.append(el(h[1].length <= 2 ? 'h3' : 'h4', null, inline(h[2])));
      i++;
      continue;
    }
    if (/^\s*(---|\*\*\*)\s*$/.test(l)) {
      raiz.append(el('hr'));
      i++;
      continue;
    }
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?\s*:?-{2,}/.test(linhas[i + 1] || '')) {
      const celulas = (s) => s.trim().replace(/^\||\|$/g, '').split('|').map((c) => c.trim());
      const cab = celulas(l);
      i += 2;
      const corpo = [];
      while (i < linhas.length && /^\s*\|.*\|\s*$/.test(linhas[i])) corpo.push(celulas(linhas[i++]));
      raiz.append(el('table', null, el('thead', null, el('tr', null, cab.map((c) => el('th', null, inline(c))))), el('tbody', null, corpo.map((r) => el('tr', null, r.map((c) => el('td', null, inline(c))))))));
      continue;
    }
    if (/^\s*>/.test(l)) {
      const q = [];
      while (i < linhas.length && /^\s*>/.test(linhas[i])) q.push(linhas[i++].replace(/^\s*>\s?/, ''));
      raiz.append(el('blockquote', null, inline(q.join(' '))));
      continue;
    }
    const lista = /^\s*([-*+]|\d+[.)])\s+/;
    if (lista.test(l)) {
      const ordenada = /^\s*\d/.test(l);
      const itens = [];
      while (i < linhas.length && lista.test(linhas[i])) itens.push(linhas[i++].replace(lista, ''));
      raiz.append(el(ordenada ? 'ol' : 'ul', null, itens.map((t) => el('li', null, inline(t)))));
      continue;
    }
    const par = [];
    while (i < linhas.length && linhas[i].trim() && !/^```|^#{1,6}\s|^\s*>|^\s*\|/.test(linhas[i]) && !lista.test(linhas[i])) par.push(linhas[i++]);
    if (!par.length) par.push(linhas[i++]);
    raiz.append(el('p', null, inline(par.join('\n'))));
  }
  return raiz;
}
// Bloco de codigo com a linguagem no cabecalho e o botao de copiar ao lado, como nos apps de agentes.
function blocoDeCodigo(lingua, codigo) {
  const copiar = el('button', { class: 'codigo-copiar', type: 'button', title: 'Copiar o código' }, icone('copy', 14), el('span', { text: 'Copiar' }));
  copiar.addEventListener('click', () =>
    navigator.clipboard.writeText(codigo).then(() => {
      copiar.dataset.ok = 'sim';
      copiar.lastChild.textContent = 'Copiado';
      setTimeout(() => {
        delete copiar.dataset.ok;
        copiar.lastChild.textContent = 'Copiar';
      }, 1600);
    }),
  );
  return el('figure', { class: 'codigo' }, el('figcaption', null, el('span', { text: lingua || 'código' }), copiar), el('pre', { tabIndex: 0 }, el('code', { text: codigo })));
}
