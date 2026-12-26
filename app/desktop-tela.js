'use strict';
// Selo por cima de tudo enquanto um agente usa a tela. Quem manda o texto e recebe o "Parar" e o app
// (main.cjs), que fala direto com o servidor: funciona mesmo com a janela do duckV fechada.
document.getElementById('parar').addEventListener('click', () => window.duckvApp?.telaParar());
window.duckvApp?.aoMudarTela((texto) => (document.getElementById('quem').textContent = texto));
