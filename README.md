<div align="center">

<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/imagens/logo-escuro.svg">
  <img src="docs/imagens/logo-claro.svg" alt="duckV" width="320">
</picture>

**Acompanhe e comande, pelo celular, seus agentes de código: Claude Code, Codex, Gemini CLI, OpenCode e Cline.**

[![Baixar o app](https://img.shields.io/badge/baixar-duckV.apk-ff7a1a?logo=android&logoColor=white)](https://github.com/victor-kauan-coder/duckv/releases/latest)
![Android](https://img.shields.io/badge/celular-Android%208%2B-3ddc84?logo=android&logoColor=white)
![Computador](https://img.shields.io/badge/computador-Windows%20%7C%20Linux%20%7C%20macOS-0078d4)
[![Testes](https://github.com/victor-kauan-coder/duckv/actions/workflows/ci.yml/badge.svg)](https://github.com/victor-kauan-coder/duckv/actions/workflows/ci.yml)
![Node.js](https://img.shields.io/badge/Node.js-22%2B-5fa04e?logo=nodedotjs&logoColor=white)

[Começar](#começar-em-3-passos) · [Telas](#telas) · [Como funciona](#como-funciona) · [Segurança](#segurança) · [Problemas comuns](#problemas-comuns)

<img src="docs/imagens/vitrine.png" alt="Pedido de permissão, conversa com fila e tema escuro do duckV" width="900">

</div>

---

O **duckV** junta num app só os agentes de código que rodam no seu computador, com quantas contas você quiser de cada um: [Claude Code](https://claude.com/claude-code), [Codex](https://github.com/openai/codex), [Gemini CLI](https://github.com/google-gemini/gemini-cli), [OpenCode](https://opencode.ai) e [Cline](https://cline.bot). Do celular você vê o que cada conversa está fazendo, quanto do limite já gastou, responde pedidos de permissão, conversa, anexa arquivos e abre conversas novas no computador, sem trocar de login e sem estar na frente da máquina.

> [!NOTE]
> Ferramenta pessoal e **não oficial**, sem ligação com Anthropic, OpenAI, Google, OpenCode ou Cline. Os nomes dos agentes são marcas dos seus donos; os ícones em pixels do app são desenhos próprios.

## Sumário

- [Destaques](#destaques)
- [Agentes](#agentes)
- [Começar em 3 passos](#começar-em-3-passos)
- [No computador: app ou terminal](#no-computador-app-ou-terminal)
- [No navegador: Mac, iPhone e outros computadores](#no-navegador-mac-iphone-e-outros-computadores)
- [O que você precisa](#o-que-você-precisa)
- [Telas](#telas)
- [Uso no dia a dia](#uso-no-dia-a-dia)
- [Tela do computador](#tela-do-computador)
- [Automações](#automações)
- [Contas](#contas)
- [Como funciona](#como-funciona)
- [Segurança](#segurança)
- [Acesso de qualquer lugar](#acesso-de-qualquer-lugar)
- [Depois de reiniciar o computador](#depois-de-reiniciar-o-computador)
- [Opções](#opções)
- [O pato](#o-pato)
- [O que os números significam](#o-que-os-números-significam)
- [Limites conhecidos](#limites-conhecidos)
- [Problemas comuns](#problemas-comuns)
- [Para desenvolvedores](#para-desenvolvedores)
- [Desinstalar](#desinstalar)

## Destaques

| | |
|---|---|
| **Vários agentes, várias contas** | Claude Code, Codex, Gemini CLI, OpenCode e Cline lado a lado. Cada conta mostra o ícone e o nome do agente, em todas as telas. |
| **Todas as contas num lugar** | Uma tela por conta, com o limite de 5 horas e o da semana em tempo real (Claude Code e Codex). |
| **Conversa completa** | Mensagens, tabelas, blocos de código, imagens, lista de tarefas e as ferramentas que o agente usa. |
| **Tela do computador ao vivo** | Veja a tela do computador pelo app e, se você liberar, clique e digite nela. Os agentes também podem usar a tela, sempre com a sua permissão, por tempo limitado. |
| **Espera com informação** | Enquanto o agente trabalha, a conversa diz o que ele faz agora, há quanto tempo, quantas ações e quantos tokens. Um botão na caixa para a resposta. |
| **Contexto à vista** | Um anel ao lado da caixa de mensagem mostra quanto da memória da conversa já foi usado, com o detalhe a um toque. |
| **Permissões no bolso** | Aceite, recuse ou recuse dizendo o que fazer no lugar. Direto na notificação, mesmo com o app fechado. |
| **Abrir conversas pelo celular** | Escolha conta, pasta, modelo, esforço e modo de permissão; a conversa roda no computador e você comanda pelo app. |
| **Todas as contas na mesma tarefa** | Uma tarefa, uma conversa por conta: num repositório git cada pato ganha uma cópia da pasta e um branch só dele, e no fim você vê o que cada um fez e junta o melhor. Aparecem juntos num bloco, na mesma pista. |
| **Automações agendadas** | Uma hora marcada e uma primeira mensagem: o duckV abre a conversa sozinho. Todo dia, nos dias úteis, uma vez por semana ou por cron. Com o computador desligado na hora, a execução fica como perdida, nunca atrasada. |
| **Conversas do Claude desktop** | Todas as conversas de cada conta, inclusive as feitas no app Claude desktop, para acompanhar ou continuar. |
| **Nuvem e Cowork** | As conversas do Claude Code na nuvem (claude.ai/code) e as tarefas do Cowork aparecem junto das outras, para ler, com o que cada uma pede e um atalho para responder no claude.ai. |
| **Anexos** | Mande arquivos do celular para o agente ler. |
| **Mensagens de voz** | Toque no microfone e fale: o celular transcreve ao vivo, você revisa ou envia direto, e a mensagem aparece com o selo de voz. |
| **Arquivos do computador** | Peça ao agente "manda esse arquivo para o meu celular" (ou rode `node tools\enviar.mjs arquivo`): ele aparece no app, com aviso, para baixar em Downloads/duckV, abrir ou compartilhar. |
| **Comandos e skills ao digitar /** | Digite `/` na conversa e aparecem os comandos do agente e as skills e comandos personalizados do computador, com descrição; tocar completa o nome. |
| **Responder pela notificação** | Quando uma conversa termina, responda direto na notificação, como no WhatsApp, sem abrir o app. |
| **Atualização pelo app** | Quando sai uma versão nova, o computador a traz do GitHub (pelas Releases deste repositório), confere o SHA-256 e o app mostra o que mudou e instala com um toque. Também em Opções > Procurar atualização. |
| **Pareamento verificado** | O QR sozinho não dá acesso: os 4 números do celular precisam ser digitados no computador. |
| **Instalação em um clique** | O instalador cuida do que faltar e faz o login das contas. |
| **Um pato por conta** | Ele mostra, em pixels, se a conta trabalha, espera, dorme ou precisa de você. |

## Agentes

Cada conta do duckV usa um agente. Você escolhe o agente ao adicionar a conta, e o app mostra o ícone dele no seletor de contas, no cartão da conta, na tela de abrir conversa e no topo de cada conversa.

<div align="center">
<img src="docs/imagens/12-nova-conta.png" alt="Escolha do agente ao adicionar uma conta" width="260">
</div>

| | Claude Code | Codex | Gemini CLI | OpenCode | Cline |
|---|:---:|:---:|:---:|:---:|:---:|
| Nova conversa pelo celular | ✓ | ✓ | ✓ | ✓ | ✓ |
| Conversa e tokens no app | ✓ | ✓ | ✓ | ✓ ¹ | ✓ |
| Perguntas e permissões como botões | ✓ | ✓ | ✓ | pela tela do terminal | ✓ |
| Entrar na conta pelo celular | ✓ | ✓ | ✓ | ✓ | ✓ |
| Limite de 5 horas e da semana | ✓ | ✓ | — | — | — |
| Conversas antigas e continuar | ✓ | ✓ | ✓ | ✓ | ✓ |
| Conversa aberta no computador, ao vivo | ✓ ² | — | — | — | — |

¹ Precisa do Node.js 22.13 ou mais novo no computador (o OpenCode guarda as conversas num banco SQLite).
² Pelo canal do Claude Code. Nos outros agentes, as conversas abertas no computador aparecem depois em **Todas as conversas**, e dá para continuá-las pelo celular.

**Como entrar em cada agente pelo celular:** toque em **Entrar nesta conta**. No Claude Code, a página do Claude abre numa folha por cima do duckV: você autoriza, ela fecha sozinha e a conta entra, sem código para copiar (se a página não voltar, sobra a opção **Entrar com código**). Os outros abrem a própria tela de login do agente: os links viram botões que abrem no navegador do celular, os menus viram botões e há um campo para colar códigos. O Codex mostra um código de dispositivo; o Gemini CLI, um link do Google e um campo para o código; o OpenCode e o Cline, a lista de provedores (o OpenCode funciona até sem login, com os modelos gratuitos dele).

**O que o duckV garante em cada agente**, sempre, nas conversas abertas pelo celular:

| Agente | Regra aplicada |
|---|---|
| Claude Code | Sem o modo que pula todas as permissões. |
| Codex | Sempre pede aprovação (`-a on-request`) e roda em sandbox: edita só a pasta do projeto ou só lê. Nunca o modo sem sandbox. |
| Gemini CLI | Sem o modo `yolo`: pergunta sempre, aceita só edições ou só planeja. |
| OpenCode | Tudo pede permissão, exceto ler; nada fora da pasta do projeto; compartilhar conversas na internet desligado. |
| Cline | A aprovação automática, que vem ligada por padrão no Cline, é sempre desligada. |

Os comandos de barra que mudam permissões (`/permissions`, `/approvals`, `/yolo`, `/share`…) e os comandos com `!` não passam pelo celular; cada agente tem a sua lista de comandos liberados. Skills e comandos personalizados instalados no computador também passam, menos os que liberam o terminal sozinhos (`allowed-tools` com Bash ou `` !`comando` `` no texto): esses aparecem na lista, marcados, e só rodam no computador.

## Começar em 3 passos

**1. No computador.** O jeito mais rápido é um comando só, que baixa o duckV para a pasta `duckv` da sua pasta pessoal e instala tudo sem perguntas:

| Sistema | Cole no terminal |
|---|---|
| Linux e macOS | `curl -fsSL https://raw.githubusercontent.com/victor-kauan-coder/duckv/main/instalar-rapido.sh \| sh` |
| Windows 10 ou 11 (PowerShell) | `irm https://raw.githubusercontent.com/victor-kauan-coder/duckv/main/instalar-rapido.ps1 \| iex` |

Ele traz o Node.js se faltar (no Linux e no macOS, uma cópia só para o duckV, sem `sudo`, conferida pelo SHA-256; no Windows, pelo winget), instala o Claude Code, prepara as contas e os atalhos e liga o duckV. O login das contas fica para o celular, no botão **Entrar nesta conta**, e o Tailscale você instala quando quiser usar fora de casa. Rodar o mesmo comando de novo atualiza o duckV sem mexer nas contas. Para outra pasta, use `DUCKV_PASTA=/outra/pasta` (no Windows, `$env:DUCKV_PASTA = 'D:\duckv'` antes do comando); para responder as perguntas uma a uma, `DUCKV_PERGUNTAR=1`.

Se preferir o caminho com perguntas, baixe esta pasta (botão **Code › Download ZIP**, ou `git clone`) e rode o instalador do seu sistema, respondendo com S ou N:

| Sistema | Como instalar |
|---|---|
| Windows 10 ou 11 | Dois cliques em **`instalar.cmd`** |
| Linux | No terminal, dentro da pasta: `sh instalar.sh` |
| macOS | No Terminal, dentro da pasta: `sh instalar.sh` |

O instalador:

- instala o que faltar: Claude Code e, se você quiser, o Tailscale (no Windows, também o Node.js; no Linux e no macOS ele explica como instalar o Node.js, se faltar);
- prepara uma pasta separada para cada conta e liga cada uma ao duckV;
- abre o navegador para você entrar em cada conta Claude;
- cria o atalho **duckV** (área de trabalho no Windows; menu de aplicativos e área de trabalho no Linux; `duckV.command` na Mesa do macOS) e, se você quiser, faz ele ligar junto com o computador;
- liga o duckV.

**2. No celular (Android).** Instale o **`duckV.apk`** da [página de versões](https://github.com/victor-kauan-coder/duckv/releases/latest) (o Android pede para permitir "instalar apps desconhecidos"). Para usar fora de casa, instale também o app **Tailscale** e entre com a mesma conta do computador. No duckV, toque em **Escanear código** e aponte para o código da janela do duckV.

**3. Confirme no computador.** O celular mostra 4 números. Digite-os na janela do duckV e aperte Enter. Pronto.

<div align="center">
<img src="docs/imagens/01-boas-vindas.png" alt="Tela de boas-vindas" width="260">
&nbsp;&nbsp;
<img src="docs/imagens/02-pareamento.png" alt="Os 4 números do pareamento" width="260">
</div>

> [!TIP]
> Pulou o login de alguma conta? Entre depois pelo próprio celular: o cartão da conta mostra **Entrar nesta conta**.

### Mais de um celular, mais de um computador

- **Outro celular no mesmo computador:** instale o app nele e repita os passos 2 e 3. O código do QR muda depois de cada um. Em **Celulares**, na janela do duckV, aparecem todos: quem está ligado agora, quando cada um foi visto, o nome (que dá para mudar) e **Desconectar**.
- **Outro computador no mesmo celular:** instale o duckV nele, com o Tailscale na mesma conta. No app, toque no **nome do computador**, no alto do início, e em **Conectar outro computador**. Dali em diante, o mesmo toque troca de um para o outro. Todos ficam ligados: se um que não está na tela pedir você, o aviso chega do mesmo jeito, com o nome dele. É do app Android; no navegador, cada computador tem o próprio endereço.

## No computador: app ou terminal

O duckV também tem uma janela própria para o computador (Windows e Linux), para comandar todas as contas e conversas sem a janela preta do terminal. No Mac (e em qualquer outro computador), a mesma tela abre no navegador: veja [No navegador](#no-navegador-mac-iphone-e-outros-computadores). O terminal continua funcionando do mesmo jeito: use o que preferir.

<div align="center">
<img src="docs/imagens/13-app-computador.png" alt="App do duckV no computador: contas e conversas na lateral, conversa e terminal lado a lado" width="900">
</div>

| | App (janela própria) | Terminal |
|---|---|---|
| Como abrir | Atalho **duckV App**, ou `abrir-app.cmd` / `./abrir-app.sh` | Atalho **duckV**, ou `iniciar-duckv.cmd` / `./iniciar-duckv.sh` |
| Conectar celular | QR na tela **Celulares**; os 4 números são digitados na janela | QR na janela do terminal; os 4 números são digitados nela |
| Abrir uma conta | **Nova conversa** (escolha "Aqui no duckV" ou "Terminal do sistema") | Atalho da conta: `conta1.cmd`, `conta2.sh`… |

O que o app faz:

- **Todas as contas na lateral**, cada uma com o pato, o agente, o limite de 5 horas e as conversas abertas. Clique numa conversa para abrir; **Ctrl+clique** abre ao lado; também dá para arrastar uma conversa até um painel.
- **Painéis lado a lado**: um, dois, três ou quatro (Ctrl+1 a Ctrl+5). Cada painel mostra a **Conversa** (mensagens, pedidos, mensagens rápidas, `/` com os comandos, `@` com os arquivos e anexos arrastados), as **Mudanças** (o que o agente mudou na pasta, linha por linha) ou o **Terminal** de verdade da conversa, com cores, para digitar como no teclado. Em painéis estreitos as três abas ficam só com o ícone.
- **Precisa de você** (Ctrl+J): os pedidos de permissão e as perguntas de todas as contas numa fila só, do mais antigo para o mais novo; **A** aceita e **R** recusa o primeiro.
- **Aviso no canto da tela**: com a janela fora de foco ou fechada na bandeja, o pedido aparece num cartão por cima das outras janelas, com **Aceitar**, **Recusar** e **Abrir**. Ele não rouba o foco de quem está digitando. Prefere o computador quieto? Ligue **Opções › Avisar só no celular**.
- **Conta automática**: em Nova conversa, "Automática" escolhe a conta com mais limite livre.
- **Busca rápida** (Ctrl+K): conversas, terminais, contas e comandos.
- **Buscar na conversa** (Ctrl+F no painel em foco): marca o texto achado, com contador ("2 de 5"), **Enter** para o próximo, **Shift+Enter** para o anterior e **Esc** para fechar.
- **Barra de status** com o uso de cada conta; um clique mostra os limites e os horários de reinício.
- Fechar a janela deixa o duckV ligado na **bandeja**, perto do relógio; para desligar, use **Sair** no menu dela.
- **Controles próprios, no tema do duckV**: menus suspensos, interruptores, confirmações e dicas ao parar o mouse são desenhados pelo app (nada do visual cinza padrão do navegador), com o mesmo teclado dos controles do sistema: setas, Enter, Esc e digitar o começo de uma opção para pular até ela.
- **Movimento na troca de telas**: a tela nova surge com um leve deslize, painéis entram crescendo e saem encolhendo, diálogos sobem e descem. Com "reduzir movimento" ligado no sistema, a troca é direta.
- **Barra lateral recolhível**: o botão no topo dela (ou **Ctrl+B**) recolhe; com ela recolhida, o mesmo botão aparece no topo da área principal para trazer de volta.
- **Abertura rápida** (**Ctrl+Alt+Espaço**, de qualquer programa): veja abaixo.

<div align="center">
<img src="docs/imagens/14-aviso-computador.png" alt="Aviso no canto da tela com Aceitar, Recusar e Abrir" width="400">
</div>

### Abertura rápida (Ctrl+Alt+Espaço)

Com o app ligado (mesmo escondido na bandeja), **Ctrl+Alt+Espaço** abre um popup no meio da tela, por cima de qualquer programa:

1. **O que a conversa deve fazer?** Escreva a primeira mensagem (opcional) ou deixe em branco.
2. **Conta**: Automática (a de mais limite livre), uma das contas (com o pato e o uso de 5 horas) ou **Todas**, em que cada conta abre uma conversa na mesma pasta e elas dividem a tarefa.
3. **Pasta**: a pasta padrão da conta e as recentes.
4. **Enter** abre a conversa na janela do duckV. Embaixo ficam as conversas já abertas daquela conta: **↓** e **Enter** pulam para uma delas.

**Ctrl+1** a **Ctrl+9** trocam a conta, **Esc** ou um clique fora fecha, e **Mais opções** abre a Nova conversa completa já com a conta (ou **Todas as contas**), a pasta e o texto escrito: é só ajustar modelo, esforço, permissões ou nuvem e abrir. O texto vira a **Primeira mensagem** (ou a tarefa da nuvem, ou a das contas, conforme a escolha ali). O mesmo popup abre pelo menu da bandeja e pelo comando `abrir-app.cmd --rapido` (no Linux, `./abrir-app.sh --rapido` ou `duckv --rapido` no app instalado): com o duckV desligado, ele liga escondido e mostra só o popup. Se outro programa já usar Ctrl+Alt+Espaço, ou no Linux sem o portal de atalhos do sistema, crie um atalho de teclado do sistema para esse comando.

<div align="center">
<img src="docs/imagens/15-abertura-rapida.png" alt="Abertura rápida: campo da primeira mensagem, contas com o pato e o uso, pastas recentes e as conversas abertas" width="640">
</div>

> [!NOTE]
> O app precisa do Node.js 22 ou mais novo no computador (o mesmo do duckV). Na primeira vez, ele baixa o Electron (cerca de 100 MB) para a pasta `desktop`. Se o duckV já estiver ligado num terminal, o app avisa e não derruba aquela janela: feche o terminal para usar o app, ou continue pelo terminal.

## No navegador: Mac, iPhone e outros computadores

O duckV também abre no navegador, sem instalar nada. Ele escolhe sozinho a tela certa: num computador (tela larga, com mouse ou trackpad) aparece a **mesma tela do app do computador**, com contas na lateral e painéis; num celular aparece a **versão para celular**. Dá para trocar a qualquer momento em **Opções › Versão da tela**.

| Onde | Como abrir |
|---|---|
| **iPhone** | No computador do duckV, abra **Celulares** e aponte o app **Câmera** do iPhone para o código. O link abre no Safari, que mostra 4 números: digite-os no computador. Depois, toque em **Compartilhar › Adicionar à Tela de Início** para ter o ícone do duckV. |
| **Mac com o duckV instalado nele** | Dois cliques em **duckV.command** (na Mesa) ou `./abrir-web.sh`. O duckV liga no Terminal e abre a tela dele no navegador; na primeira vez, digite no Terminal os 4 números que o navegador mostrar. |
| **Mac ou outro computador acessando o duckV de outra máquina** | No computador do duckV, abra **Celulares › Copiar link para um navegador** e abra o link no navegador do outro computador (pelo Tailscale). Ele mostra 4 números para digitar no computador do duckV. |
| **Windows ou Linux, no navegador em vez do app** | `abrir-web.cmd` (Windows) ou `./abrir-web.sh` (Linux). |

- **Como app**: no iPhone, "Adicionar à Tela de Início" abre o duckV em tela cheia, com ícone próprio; no Chrome e no Edge do computador, use **Instalar duckV** (no menu do navegador); no Safari do Mac, **Arquivo › Adicionar ao Dock**.
- **Avisos no iPhone**: o iOS só manda notificações de sites para um app **adicionado à Tela de Início** (iOS 16.4 ou mais novo) e aberto por **HTTPS** (ligue os certificados HTTPS no painel do Tailscale). Os botões Aceitar e Recusar na própria notificação existem só no app Android; no iPhone, o toque no aviso abre o pedido.
- **Todas as contas no navegador**: em **Nova conversa**, o chip **Todas as contas** (com os patinhos das contas) abre uma conversa por conta na mesma pasta, com a tarefa obrigatória; no início, o cartão **Equipe** traz os patos das contas na mesma pista, o nome de cada conta e o que ela faz agora, e um toque no pato abre a conversa dele.
- **O que o navegador não faz**: o terminal de verdade das conversas, o pareamento de outros aparelhos e as janelas de terminal do sistema ficam só no app do computador (a chave dele nunca sai do computador).
- **Depois de parear**, abrir o link de novo leva direto para a tela do duckV, sem pedir os números outra vez. O código do link continua valendo para o próximo aparelho.

## O que você precisa

| Onde | O quê |
|---|---|
| Computador | Windows 10 ou 11, Linux (x64 ou ARM64, com glibc: Ubuntu, Debian, Fedora, Arch…) ou macOS (Intel ou Apple Silicon). Node.js 22 ou mais novo; no Windows o instalador usa o **winget**, que já vem no sistema. |
| Celular | Android 8 ou mais novo. |
| Contas | Uma ou mais contas de cada agente que for usar. O Claude Code e o Codex usam a assinatura (Pro, Max, Team ou Plus); o Gemini CLI, uma conta Google; o OpenCode funciona até sem conta. |
| Fora de casa | Uma conta do [Tailscale](https://tailscale.com), gratuita para uso pessoal. O duckV já traz o programa. |

A instalação não mexe nos seus agentes de sempre: as contas do duckV vivem em pastas próprias dentro da sua pasta pessoal (`.claude-contas` para o Claude Code e `.duckv-contas` para os outros; no Windows, `C:\Users\voce\.claude-contas\`). Seus logins atuais, o app Claude desktop e as configurações de cada agente continuam como estão.

<details>
<summary><b>Instalação manual</b></summary>

1. Instale o [Node.js](https://nodejs.org) 22 ou mais novo e o Claude Code (`npm install -g @anthropic-ai/claude-code`, ou no Linux e no macOS `curl -fsSL https://claude.ai/install.sh | bash`).
2. Rode `npm install` e `node setup.mjs` (é o que `instalar.cmd` e `instalar.sh` fazem; `node setup.mjs --rapido` instala sem perguntas).
3. Entre em cada conta: `conta1.cmd` (Windows) ou `./conta1.sh` (Linux e macOS) e `/login`, ou `claude auth login` com `CLAUDE_CONFIG_DIR` apontando para a pasta da conta.
4. Abra `iniciar-duckv.cmd` ou `./iniciar-duckv.sh` (ou `npm start`).

No Linux, para o duckV se publicar no Tailscale sem `sudo`, rode uma vez `sudo tailscale set --operator=$USER`.

</details>

## Telas

<table>
<tr>
<td align="center" width="33%"><img src="docs/imagens/03-inicio.png" alt="Tela inicial" width="250"><br><b>Início</b><br><sub>Uma lagoa com uma comporta por conta: a água é o que resta do limite de 5 horas. Embaixo, o que precisa de você e as conversas.</sub></td>
<td align="center" width="33%"><img src="docs/imagens/04-contas.png" alt="Seletor de contas" width="250"><br><b>Contas e agentes</b><br><sub>Cada conta com o ícone do seu agente. O ponto vermelho avisa quem precisa de você.</sub></td>
<td align="center" width="33%"><img src="docs/imagens/07-permissao.png" alt="Pedido de permissão" width="250"><br><b>Permissões</b><br><sub>O comando inteiro, com aceitar, recusar ou recusar dizendo o que fazer.</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/imagens/05-conversa.png" alt="Conversa" width="250"><br><b>Conversa</b><br><sub>O que o agente faz agora, a fila de mensagens e a caixa de chat sempre livre para a próxima.</sub></td>
<td align="center"><img src="docs/imagens/08-nova-sessao.png" alt="Nova conversa" width="250"><br><b>Nova conversa</b><br><sub>Conta, o agente que vai abrir, pasta do projeto e nome.</sub></td>
<td align="center"><img src="docs/imagens/09-modelo.png" alt="Modelo e esforço" width="250"><br><b>Modelo e esforço</b><br><sub>As opções de cada agente (aqui, o Codex).</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/imagens/06-controles.png" alt="Controles" width="250"><br><b>Controles</b><br><sub>Modelo, esforço, modo de permissão, interromper, compactar e encerrar.</sub></td>
<td align="center"><img src="docs/imagens/10-opcoes.png" alt="Opções" width="250"><br><b>Opções</b><br><sub>Tema, cores, pato, avisos, contas e mensagens rápidas.</sub></td>
<td align="center"><img src="docs/imagens/11-inicio-escuro.png" alt="Tema escuro" width="250"><br><b>Tema escuro</b><br><sub>Segue o celular, ou escolha nas Opções.</sub></td>
</tr>
<tr>
<td align="center"><img src="docs/imagens/16-automacoes.png" alt="Automações" width="250"><br><b>Automações</b><br><sub>A hora marcada, a próxima execução e como foi a última.</sub></td>
<td align="center"><img src="docs/imagens/17-equipe-resultado.png" alt="O que cada pato fez" width="250"><br><b>O que cada pato fez</b><br><sub>Com uma cópia por pato: o branch, os commits e as linhas de cada um, com juntar e limpar.</sub></td>
<td></td>
</tr>
</table>

<sub>Capturas feitas no modo demonstração: contas, conversas e números de mentira.</sub>

## Uso no dia a dia

### Abrir uma conversa pelo celular

Toque em **Nova conversa**, escolha a conta (o selo mostra qual agente vai abrir), a pasta do projeto, o modelo, o esforço e o modo de permissão. As opções são as do agente daquela conta. A conversa roda no computador, dentro do duckV, e você comanda tudo pelo app:

- **Conversa:** escreva, toque numa mensagem rápida ou anexe arquivos pelo clipe. Comandos também valem, como `/model opus` ou `/compact`.
- **Perguntas do agente** (incluindo "você confia nesta pasta?") aparecem como botões, e dá para escrever uma resposta própria quando a pergunta permite.
- **Controles:** interromper, compactar, limpar e encerrar. No Claude Code, também trocar modelo, esforço e permissões no meio da conversa. O mesmo painel abre na conversa, no botão ao lado de **Ver a tela** (na página web, no nome do modelo). No app, **Rápido**, **Dia a dia** e **A fundo** trocam modelo e esforço de uma vez.
- **Tela do terminal:** a tela crua do agente, com Esc, **Shift+Tab**, Tab, Ctrl+C, setas e Enter sempre à vista, os links tocáveis e um campo para digitar (o Enter do teclado manda). O que você digita entra inteiro na caixa do agente, sem grudar num rascunho; se um comando deixou um painel aberto (`/cost`, `/effort`…), o próximo comando ou mensagem fecha o painel e entra. Serve para o que não virar botão.

Se você já escrever a tarefa na hora de abrir, ela é mandada sozinha assim que o agente mostrar a caixa de mensagem, e dá nome à conversa.

**Conversa rápida, de qualquer lugar do celular** (app 2.21). Uma folha abre por cima do app que estiver na tela, já com o teclado: escreva o que a conversa deve fazer (opcional, vira a primeira mensagem), escolha a conta (**Automática** pega a de mais limite livre, a mesma regra do computador) e a pasta, e toque em **Nova conversa**. Embaixo ficam as conversas vivas da conta escolhida, as que pedem você primeiro, e **Mais opções** leva à tela completa já com a conta, a pasta e o texto, para só ajustar modelo, esforço, permissões ou nuvem. Lá, em **Neste computador**, o texto fica no campo **Primeira mensagem** (opcional); em **Na nuvem** ou **Todas as contas**, vira a tarefa. A folha lembra a última conta. Três caminhos até ela:

- **Configurações rápidas:** edite os blocos da barra de notificações e arraste o bloco **duckV**. Ele mostra quantas conversas pedem você.
- **Atalho do ícone:** toque longo no ícone do duckV, **Nova conversa**.
- **Widget:** toque longo na tela inicial, **Widgets**, **duckV**. No Android 12 ou mais novo ele segue as cores do sistema.

Sem o computador, a folha mostra as conversas da nuvem que o duckV viu por último e o botão **Nova conversa na nuvem**.

**Todas as contas (equipe).** Na folha rápida ou em **Nova conversa**, o chip **Todas as contas** abre uma conversa por conta, na mesma pasta, que dividem a mesma tarefa (o campo da tarefa vira obrigatório e o botão mostra quantas contas entram). Entram as contas instaladas, com login e com limite sobrando. No início aparece o cartão **Equipe**: os patos de cada conta andam juntos numa pista (trabalhando anda, pedindo pula, parado respira, terminou dorme), com o nome da conta e o que ela faz embaixo. Tocar num pato abre a conversa dele.

### Todas as contas na mesma tarefa

Na escolha da conta existe também **Todas as contas**: o duckV abre uma conversa em cada conta instalada, todas na mesma pasta, e cada uma começa por um briefing de equipe que diz quantos patos são, qual é o dele, quais são os outros e que todos trabalham ali ao mesmo tempo. As conversas não se falam: a divisão do trabalho é combinada no arquivo `.duckv/equipe-<id>.md` da pasta, que o duckV cria antes de abrir as conversas, já com a tarefa, a lista dos patos e as seções **Divisão**, **Quem pegou o quê** e **Feito** para preencher (um arquivo que já exista não é tocado). O pato 1 propõe a divisão por partes e arquivos; se ele não abrir, propõe o pato de menor número que abriu. Os outros pegam a sua parte e cada um anota ali o que pegou e o que já terminou.

Na barra lateral e na Visão geral essas conversas aparecem juntas num bloco **Equipe**, com o pato de cada conta na mesma pista, o nome da conta e o que ele faz agora embaixo; um clique no pato abre a conversa dele e **Abrir lado a lado** põe a equipe toda em painéis. O duckV mantém no máximo 8 conversas abertas por ele, então a equipe inteira precisa caber nesse limite.

#### Uma cópia por pato

Numa pasta que é um repositório git, o interruptor **Uma cópia por pato** (ligado por padrão, no computador, no celular e na página web) dá a cada conta uma cópia da pasta e um branch só dela: o duckV cria um `git worktree` por pato em `<repositório>/.duckv/worktrees/<equipe>-<conta>`, no branch `duckv/<equipe>-<conta>`, a partir do commit em que o repositório está agora. Cada conversa abre na cópia dela, então dois patos nunca escrevem no mesmo arquivo ao mesmo tempo. A pasta `.duckv/` inteira entra no `.git/info/exclude` do repositório (o seu `.gitignore` não é tocado), e o arquivo da divisão continua um só, na pasta principal: o briefing de cada pato diz o caminho dele e em que branch aquele pato trabalha.

Numa pasta que não é um repositório git, num repositório ainda sem nenhum commit, ou com o interruptor desligado, tudo continua como antes: todas as contas na mesma pasta. A interface diz qual desses casos é.

#### Comparar e juntar

Com as cópias ligadas, o bloco **Equipe** ganha **O que cada pato fez**: por pato, o branch, quantos commits ele está à frente do ponto de partida e as linhas somadas e tiradas ("3 commits, +120 −14"), mais os arquivos ainda sem commit na cópia dele.

- **Juntar este** traz o branch daquele pato para a pasta principal com `git merge --no-ff`. Se a pasta principal tiver mudanças sem commit, o botão fica desligado e o duckV explica por quê; se o merge der conflito, ele desfaz o merge e diz quais arquivos bateram de frente, para você resolver no terminal.
- **Limpar a equipe** tira as cópias e os branches daquela equipe (pergunta antes). As conversas da equipe precisam estar encerradas, porque as pastas delas vão sair. O que já foi juntado na pasta principal continua lá.

No computador, **O que cada pato fez** abre no mesmo bloco da equipe e relê sozinho quando um pato termina a vez. Ali também fica **Comparar lado a lado**: uma coluna por pato com os arquivos que ele mexeu e quantas linhas em cada um; o arquivo que mais de um pato mexeu aparece marcado nas duas colunas, que é onde o segundo merge pode dar conflito.

### Abrir uma conversa no computador

Abra o atalho da conta (`conta1.cmd`, `conta2.cmd`…) e informe a pasta do projeto, ou arraste a pasta para cima do atalho. O atalho abre o agente da conta, com a pasta dela e as mesmas regras de segurança. No Claude Code aparece um aviso sobre "development channels": escolha **I am using this for local development**. O aviso aparece toda vez, porque o canal do duckV usa um recurso do Claude Code que ainda está em prévia.

Pelo celular você acompanha tudo, conversa e responde permissões.

> [!WARNING]
> Organizações **Team** e **Enterprise** podem desligar esse canal. Nesse caso o Claude Code ignora as mensagens do celular, e o app avisa em até 30 segundos. Para conversar pelo celular com essas contas, abra a conversa **pelo celular**, que funciona em qualquer plano.

### Conversas antigas

Em **Todas as conversas** ficam todas as conversas de cada conta, com o título que o agente deu. Nas contas do Claude Code entram também as feitas no app **Claude desktop**, separadas pela conta de cada uma. Toque numa conversa para ler o histórico inteiro e continue de onde parou com **Continuar pelo celular**, sempre com o login da conta certa (feche a conversa no desktop antes, para as duas não escreverem juntas).

### Nuvem e Cowork

Nas contas do Claude Code, o duckV também mostra as conversas que rodam **na nuvem da Anthropic** (as abertas em claude.ai/code ou no "Code" do app Claude) e as tarefas do **Cowork**. As que estão trabalhando, esperando você ou mexidas nas últimas horas aparecem na lista de conversas com o selo **Nuvem** ou **Cowork**; todas ficam em **Todas as conversas**, com um filtro por origem (Computador, App Claude, Nuvem, Cowork).

Para **criar** uma conversa na nuvem, use **Nova conversa › Onde roda › Na nuvem** (no celular ou no computador): escolha a conta, o **repositório do GitHub** e escreva a tarefa. A lista traz os seus repositórios (pelo GitHub CLI, `gh`, do computador), com os que já estão no computador primeiro. Para entrar no GitHub, toque em **Entrar no GitHub** ali mesmo ou em **Opções › GitHub**: o duckV mostra um código de 8 letras e o botão que abre `github.com/login/device`; autorize (pelo celular ou pelo computador) e a lista aparece sozinha. O login fica no GitHub CLI do computador, guardado no cofre do sistema; o token nunca passa pelo duckV nem vai para o celular. Nas Opções também dá para trocar de conta ou sair. Se o repositório não estiver no computador, o duckV baixa uma cópia leve (só a última versão) em `data/repos`, sem mexer nas suas pastas. Depois roda `claude --cloud` com o login daquela conta, e a conversa aparece na lista na hora. Ela continua trabalhando mesmo com o computador desligado. Para isso o repositório precisa estar liberado para o Claude no GitHub (o app do Claude no GitHub, como no claude.ai/code).

Depois de criadas, essas conversas são **só para ler** pelo duckV (a Anthropic ainda não libera conectar o Claude Code a uma conversa da nuvem que já existe): a conversa inteira aparece, com as ferramentas e as imagens, e quando uma delas para esperando você, ela entra em **Precisa de você** com o botão **Responder no claude.ai** (as do Cowork se respondem no app Claude do computador). O duckV lê tudo com o login que o Claude Code já guarda na pasta de cada conta; nada é criado, mudado ou apagado na nuvem. As conversas do próprio computador que aparecem na nuvem pelo Controle Remoto ficam de fora, para não aparecerem duas vezes.

Para conferir o que a Anthropic deixa o duckV ler em cada conta: `node tools/sondar.mjs` (mostra só os códigos de resposta e os nomes dos campos, nunca o conteúdo).

### Ver o site e os arquivos no celular

Quando o agente sobe um site no computador (`http://localhost:5173`, por exemplo) ou cria um arquivo, toque no endereço ou no nome dele na conversa do app Android. O botão com um **olho**, no topo, lista tudo o que há para ver.

- **Sites em `localhost`**: funcionam como no computador, com login, formulários, atualização ao vivo e API em outra porta. A ligação passa pelo duckV e só existe com a prévia aberta. Só abrem portas que apareceram naquela conversa. Servidor local em `https` ainda não abre.
- **Arquivos da pasta do projeto**: páginas HTML, imagens, vídeos, PDF e Markdown. No PDF, um toque aproxima. Arquivo fora da pasta do projeto não abre: peça ao agente para enviar ao celular.

### Anexos e imagens

- **Colar um print**: no app do computador e no navegador, **Ctrl+V** (ou **⌘V**) com uma imagem copiada anexa a imagem. No app Android, quando há uma imagem copiada, aparece o botão **Colar imagem copiada** acima do campo (e a opção **Colar** no clipe).
- **Prévia antes de enviar**: cada anexo aparece como miniatura (imagem) ou etiqueta com nome e tamanho (outro arquivo) acima da caixa de mensagem, com um **X** para tirar. Prints colados ganham um nome com a hora, como `print-142305.png`.
- **Clipe e arrastar**: o clipe abre o seletor de arquivos (no celular: Câmera, Galeria/Fotos ou Arquivos); no computador, também dá para arrastar arquivos até a caixa. Até 10 por mensagem, 25 MB cada.
- **Na conversa**: o arquivo sobe para a pasta `data/anexos` do duckV no computador e o caminho vai no fim da mensagem, um por linha, para o agente ler. A conversa **não mostra o caminho**: mostra a miniatura (um clique amplia) ou um cartão para baixar o arquivo. Vale igual no computador, no navegador e no Android.
- Imagens que o agente abriu ou gerou também aparecem no chat e abrem em tela cheia.

### Ver o que o agente mudou

A aba **Mudanças** (no computador, ao lado de Conversa e Terminal; no celular e na página web, entre Conversa e Controles) mostra o diff da pasta da conversa: o que mudou desde o último commit (`git diff` contra o `HEAD`) mais os arquivos novos ainda fora do git. Em cima vem a lista de arquivos com as linhas somadas (**+**) e tiradas (**−**); um toque leva ao arquivo. Embaixo, os trechos de cada arquivo, com o número da linha, o **+** ou **−** escrito e um fundo leve nas cores do tema. A aba lê de novo sozinha quando o agente termina um turno (e no botão de recarregar).

- **Comentar uma linha**: toque (ou clique) na linha, escreva e toque em **Adicionar**. Dá para juntar vários comentários e mandar todos de uma vez em **Enviar 3 comentários**. Cada um chega à conversa assim: `No arquivo src/frete.js, linha 5 (+ "if (total >= GRATIS_ACIMA) return 0;"): use a constante no teste também`. A mensagem vai pela mesma rota das outras, com o mesmo filtro.
- Pasta fora de um repositório git: a aba diz isso. Arquivo binário ou diff gigante aparece só como "mudou, grande demais para mostrar", com os números.
- O diff é sempre o da pasta da própria conversa, decidida pelo computador; o app não escolhe pasta.

### Na caixa de mensagem: fila, histórico e @

- **Mensagens na fila**: enquanto o agente trabalha numa conversa aberta pelo duckV, o que você manda espera no computador e aparece como cartão **Na fila** acima da caixa, com **Editar** e **Tirar da fila**. Quando o turno acaba, elas seguem sozinhas, na ordem. Interromper (Esc) também solta a fila.
- **Histórico**: com a caixa vazia, **↑** e **↓** trazem o que você já mandou naquela conversa (no computador e na página web). No Android, o botão de relógio ao lado do clipe abre a lista.
- **@ para citar arquivos**: digite `@` e o começo do nome; a lista mostra os arquivos da pasta da conversa (os do git, ou uma listagem limitada fora dele, sem `node_modules`). Escolher insere `@caminho/do/arquivo`.
- **Buscar na conversa**: Ctrl+F no computador; no Android e na página web, a lupa no topo da conversa.

### Pedidos de permissão

Aparecem no topo da conta e como notificação, com o comando inteiro e três saídas: **aceitar**, **recusar** ou **recusar dizendo ao agente o que fazer no lugar**. Nas conversas abertas no computador, o pedido aparece também na janela, e vale a primeira resposta.

**Na própria notificação do Android** (app 2.13): os botões **Aceitar** e **Recusar** respondem sem abrir o app, inclusive comandos de várias linhas, desde que o comando caiba inteiro na notificação (até 15 linhas e 900 letras); comando maior só se aceita dentro do app, vendo tudo. As perguntas das conversas (menus numerados do agente) viram até 3 botões na notificação. Responder exige desbloquear o celular. A notificação de fim de tarefa tem **Responder**, para escrever ali mesmo.

## Tela do computador

Só no Windows, por enquanto. A tela **Computador** (na barra lateral do app do computador e nas telas do celular) mostra o que está na tela da máquina, ao vivo.

**Pelo celular.** Vem desligado. No app do computador, em **Computador**, escolha o que cada celular pode: **não vê**, **só ver** ou **ver e controlar**.

- **Mousepad:** abaixo da imagem, como o de um notebook. Deslize para mover o ponteiro, toque para clicar, segure ou toque com dois dedos para o botão direito, deslize com dois dedos para rolar, e dê um toque duplo segurando para arrastar. Tocar direto na imagem também clica.
- **Teclado:** cada letra vai para o computador na hora, e apagar no celular apaga lá. Segure Apagar, Delete ou uma seta para repetir. Ctrl, Alt, Shift e Win valem para a próxima tecla; um segundo toque deixa presa.
- **Atalhos prontos:** copiar, colar, desfazer, selecionar tudo, trocar de janela e outros. **Colar do celular** (na web, **Colar deste aparelho**) cola no computador o que está copiado no aparelho, e troca o que estava copiado no computador.

**Dentro da conversa.** No topo da conversa há o botão **Ver tela** (no celular, **Tela**): um toque abre a prévia ao vivo ali mesmo, outro fecha. **Mostrar ao agente** põe uma foto dela na mensagem, que só vai quando você enviar. No próprio computador a prévia fica no canto, um clique nela amplia, e a imagem é só para ver; a foto sai sem a janela do duckV na frente (no app do computador 1.4 ou mais novo). As mensagens prontas ficam no **+** do celular e no raio do computador.

**Pelos agentes.** As conversas do Claude Code ligadas ao duckV ganham ferramentas para ver a tela, ampliar uma área, clicar, arrastar, rolar, digitar, apertar teclas e trocar de janela. Na primeira vez, o agente diz para que precisa e você decide, no computador ou no celular:

- a liberação vale para **uma conversa**, por **30 minutos**, e some se o duckV desligar;
- uma faixa mostra que a tela está em uso, com **Encerrar** à mão. Se você mexer na tela pelo duckV, o agente para até você devolver o controle;
- o agente não digita em terminais, editores de código nem no menu Iniciar: comandos continuam passando pela aprovação de sempre;
- cada ação entra na lista **O que foi feito**. As fotos e o texto digitado não são gravados em disco.

> [!IMPORTANT]
> Com a tela liberada, o agente vê tudo o que estiver aberto nela. Feche o que for particular antes, e não deixe páginas de banco ou de senhas à vista.

## Automações

Uma automação é uma hora marcada mais uma primeira mensagem: na hora, o duckV abre uma conversa sozinho, naquela pasta e naquela conta, e manda a mensagem como se você a tivesse digitado. Serve para o que se repete, como rodar os testes toda manhã ou revisar a semana toda sexta.

A tela **Automações** fica na barra lateral do app do computador, perto de Opções, e no celular (e na página web) em **Opções › Automações**. Cada automação tem:

| Campo | O que é |
|---|---|
| Nome | Como ela aparece na lista. |
| Quando | **Todo dia**, **Dias úteis** ou **Uma vez por semana** com uma hora, ou uma **expressão cron** de 5 campos (minuto, hora, dia do mês, mês, dia da semana) para horários mais finos. A hora é sempre a do computador. |
| Conta | Uma conta fixa ou **Automática** (a de mais limite livre na hora, a mesma regra da Abertura rápida). |
| Pasta | A pasta do projeto, pelas mesmas regras de pasta permitida das conversas. |
| Primeira mensagem | O que a conversa recebe assim que abre. |
| Ligada ou pausada | Pausada, ela continua na lista sem contar as horas. |

A lista mostra, por automação, quando ela roda, a **próxima execução** ("amanhã às 08:00") e como foi a **última** ("Abriu a conversa hoje às 08:00 em Trabalho"). Cada uma tem **Rodar agora** (abre a conversa na hora, sem mexer na próxima), **Editar**, **Histórico** (as últimas 30 execuções, com a conversa que abriu ou o motivo de não ter aberto) e **Apagar**.

**Nada roda atrasado.** Se o computador estava desligado ou dormindo na hora marcada, a execução entra no histórico como **perdida** e a automação espera a próxima hora: ligar o computador de manhã não dispara de uma vez tudo o que estava marcado para a noite. Uma expressão cron inválida é recusada dizendo em qual dos 5 campos está o erro e o que ele aceita; uma pasta que sumiu entre criar e rodar vira um erro no histórico, não uma conversa na pasta errada.

As automações ficam em `data/automacoes.json` e valem enquanto o duckV estiver ligado (com o modo serviço, isso é o tempo todo). O limite é de 40 automações.

## Contas

- **Adicionar uma conta:** no seletor de contas, toque em **Adicionar conta** e escolha o agente. O duckV cria a pasta, o atalho (e o canal, no Claude Code) e já abre a entrada na conta pelo celular.
- **Entrar numa conta pelo celular:** toque em **Entrar nesta conta** (veja [Agentes](#agentes)). O duckV nunca vê sua senha.
- **Agente não instalado:** o cartão da conta avisa. Rode o instalador de novo ou instale com `npm install -g` o pacote do agente.
- **Sair de uma conta (logout):** no app do computador, no **⋯** ao lado da conta (na barra lateral ou no cartão da Visão geral) ou em **Opções › Contas › Sair desta conta**; no Android e no navegador do celular, em **Opções › Contas**. O duckV roda o comando de sair do próprio agente (`claude auth logout`, `codex logout`) e apaga o que sobrar do login **só dentro da pasta daquela conta** (no Gemini CLI, no OpenCode e no Cline, que não têm comando de sair, apaga os arquivos de login). A conta, as conversas e as opções continuam: para usar de novo, é só **Entrar nesta conta**. As conversas abertas pelo duckV naquela conta fecham antes (o app pergunta); conversas abertas numa janela de terminal precisam ser fechadas por lá. A conta "de sempre" do computador (sem pasta própria) não sai por aqui: use `/logout` no agente.
- **Trocar de login:** **Sair desta conta** e depois **Entrar nesta conta** com o outro login, ou direto **Entrar com outro login** no menu ⋯.
- **Encerrar todas as conversas de uma conta:** no menu **⋯** da conta.
- **Remover conta:** tira a conta da lista e apaga o atalho dela; o login e as conversas ficam na pasta, no computador.
- **Nome, cor e pato:** nas Opções, em Contas. Contas sem nome próprio aparecem com o começo do e-mail.

## Como funciona

```mermaid
flowchart LR
    subgraph PC["Computador"]
        direction TB
        CC1["Claude Code"] -- "ganchos e canal" --> HUB
        HUB["duckV<br/>(servidor local)"] -- "terminal virtual" --> CC3["Conversas abertas pelo celular<br/>Claude · Codex · Gemini · OpenCode · Cline"]
        HIST[("Conversas que cada<br/>agente grava")] -. "leitura" .-> HUB
        HUB -. "uso das contas" .-> API["Anthropic"]
    end
    HUB <== "Tailscale<br/>(rede privada criptografada)" ==> APP["App duckV<br/>no celular"]
```

- O **servidor do duckV** (`hub/`) roda no computador e só aceita conexões do próprio computador ou da sua rede do Tailscale.
- Cada conta tem uma **pasta de configuração própria** do Claude Code, com ganchos (`agent/hook.mjs`) e linha de status (`agent/statusline.mjs`) que avisam o duckV do que acontece, e um **canal** (`agent/channel.mjs`) que leva as mensagens do celular para dentro da conversa.
- **Conversas abertas pelo celular** rodam num terminal virtual dentro do duckV, com qualquer agente. As perguntas viram botões porque o duckV lê a tela desse terminal.
- Cada agente tem um **adaptador** (`hub/agentes.mjs`) que diz como abri-lo, o que o celular pode escolher (sempre de listas fechadas, nunca flags livres), como saber quem está logado e como ler as conversas que ele grava: arquivos JSONL no Claude Code, no Codex e no Gemini CLI, arquivos JSON no Cline e um banco SQLite no OpenCode.
- O **uso das contas** do Claude Code vem da mesma consulta que o `/usage` faz; o do Codex, dos limites que ele grava junto das conversas.

## Segurança

O duckV comanda o seu computador, então a segurança foi pensada em camadas:

**Pareamento verificado**
- O QR só abre um pedido. Para liberar o aparelho, você digita na janela do computador os **4 números que aparecem só no celular**. Um código vazado (num print, por exemplo) não basta para entrar.
- O código do QR muda a cada vez que o duckV liga e **depois de cada pareamento**. Outros pedidos feitos com o mesmo código são recusados, e três números errados derrubam todos os pedidos abertos.
- Cada celular recebe uma chave própria. No computador fica só um resumo dela, então nem uma conversa do Claude lendo a pasta `data` consegue se passar pelo seu celular. No Android, a chave fica cifrada com o cofre do aparelho (Keystore) e fora de backups.
- Dois pedidos abertos ao mesmo tempo nunca mostram os mesmos 4 números: digitar os do seu celular não libera outro.

**Vários celulares e vários computadores**
- **O computador desconecta qualquer aparelho**, em **Celulares › Aparelhos conectados**: um só ou **todos**. O corte vale na hora, mesmo com o celular aberto: a ligação cai, a tela ao vivo para e nada do que ele mandar depois é feito. **Desconectar todos** também troca o código do QR. Um celular não desconecta, não renomeia e não recebe a lista dos outros. Sem a janela do app, `node hub/server.mjs --novo-token` desconecta todos.
- **Ver e controlar a tela é liberado por aparelho.** Um celular novo começa sem ver a tela.
- **Um computador nunca recebe a chave de outro.** No app, cada notificação leva o computador dela, e Aceitar ou Responder só vai para ele. Trocar de computador refaz as telas do zero.
- Se dois aparelhos respondem ao mesmo pedido, vale o primeiro, e a conversa diz de qual aparelho veio a resposta.
- Desconectar pelo celular com o computador desligado apaga a chave no celular, mas não nele: o app avisa, e você tira o aparelho da lista do computador depois.

**Rede**
- Nada fica exposto na internet aberta: o duckV só atende o próprio computador e a sua rede privada do Tailscale.
- Ele só responde a pedidos endereçados ao próprio computador (`localhost`, um IP ou o nome dele no Tailscale). Assim, um site aberto no seu navegador não consegue usar DNS rebinding para conversar com o duckV.

**App do computador**
- A janela entra com uma chave criada a cada abertura e entregue ao servidor pelo canal entre os dois processos: ela nunca vai para o disco, para a linha de comando nem para variáveis de ambiente, e só vale em conexões do próprio computador (pelo Tailscale ela é recusada).
- Só o app pode ver e digitar no terminal de verdade das conversas, responder o pareamento, desconectar celulares e abrir janelas de terminal. Um celular pareado que tente esses pedidos é ignorado, e a saída crua do terminal nunca vai para ele.
- A janela roda isolada (sem Node.js, com sandbox), só navega no próprio duckV e só abre links `https` fora dele, no navegador do sistema. Ela só recebe as permissões de avisos e de área de transferência.

**O que o celular pode fazer**
- Não dá para abrir conversa em modos que pulam as permissões (veja as regras de cada agente em [Agentes](#agentes)), nem mandar comandos com `!` ou comandos de barra fora da lista do agente. No Claude Code valem `/model`, `/effort`, `/compact`, `/clear`, `/login`, `/status`, `/cost`, `/usage`, `/context`, `/help`, `/init`, `/resume`, `/rename`, `/review`, `/btw`, `/recap`, `/plan`, `/goal`, `/diff`, `/tasks`, `/skills` e `/autocompact`, além das skills e comandos personalizados que não liberam o terminal sozinhos.
- O texto digitado na tela do terminal passa pelo mesmo filtro, e também o texto de uma mensagem editada na fila.
- A aba Mudanças e a lista do `@` rodam o `git` com argumentos separados (nada montado num texto de comando) e só na pasta da própria conversa: um pedido com outra pasta é recusado.
- Conversas só abrem dentro da sua pasta pessoal, em pastas que já tiveram conversa no computador, ou nas listadas em `pastasPermitidas` no arquivo `data/config.json`. Exemplo: `"pastasPermitidas": ["D:\\projetos"]`.
- Aceitar um pedido ou responder uma conversa pela notificação exige desbloquear o celular. "Não perguntar de novo" pede um segundo toque.
- Anexos vão só para aparelhos pareados, com até 25 MB cada, para a pasta `data/anexos`. A miniatura volta por uma rota que só aceita nomes no formato que o próprio duckV cria, dentro dessa pasta (nada de `../`), só para aparelhos pareados; imagem comum abre como imagem e qualquer outro arquivo (inclusive SVG e HTML) só baixa, nunca abre como página.
- Sair de uma conta só mexe dentro da pasta daquela conta: os comandos de sair vêm do adaptador do agente (nada digitado no celular entra neles) e os arquivos apagados são conferidos para estarem dentro da pasta.
- Prévias e arquivos do projeto só abrem pelo app Android, nunca como página no navegador, para que um HTML de um projeto clonado não rode com a origem do duckV.
- Mesmo com esses filtros, um celular pareado pode aceitar os pedidos dos agentes e mandar trabalho para eles. Trate o celular pareado como uma chave do seu computador: use bloqueio de tela e desparee aparelhos que você não usa mais.

**Tela do computador**
- Ver e controlar pelo celular vem desligado, é liberado aparelho por aparelho e só muda no próprio computador. Um agente só usa a tela depois de uma liberação sua, para uma conversa, por 30 minutos.
- As travas ficam no programa que move o mouse, não no agente: nada de digitar em terminais, no menu Iniciar ou no Executar, nem de usar atalhos do sistema. Janelas de administrador e a tela bloqueada do Windows recusam os comandos.

**Contas**
- O duckV nunca vê suas senhas. O login acontece na página de cada empresa; pelo celular, o duckV só repassa ao agente o código de uso único que a página mostra.
- Cada conta guarda o login na própria pasta (no Codex, o duckV liga o armazenamento em arquivo, para as contas não se misturarem no cofre do Windows). Do Cline, o duckV só confere se o arquivo de credenciais existe; ele não é aberto.
- Manter várias contas pessoais é decisão sua: os termos de cada empresa dizem como os planos podem ser usados. Vale conferir.

## Acesso de qualquer lugar

O duckV já traz o Tailscale dentro dele. Não precisa instalar mais nada, só entrar na sua conta (é grátis):

1. **No computador:** abra **Celulares** e toque em **Entrar com Tailscale**. Na primeira vez ele baixa o que falta e confere o arquivo pelo SHA-256.
2. **No celular:** toque em **Entrar com Tailscale** no app e use a mesma conta. Isso não ocupa a VPN do Android.

O Tailscale embutido só serve ao duckV. Se você já usa o [Tailscale instalado](https://tailscale.com/download), pode continuar com ele: o duckV também o reconhece. Cada aparelho em que você entra aparece no painel do Tailscale com um nome que começa com `duckv-`.

O duckV se publica sozinho, só dentro da sua rede do Tailscale:
   - em **HTTPS**, se os certificados estiverem ligados no painel do Tailscale (DNS › HTTPS Certificates);
   - senão em **HTTP**, que dentro do Tailscale já viaja criptografado de ponta a ponta.

Sem o Tailscale, o duckV só abre no próprio computador, em `http://localhost:8765`.

**Ligou o Tailscale com o duckV já aberto?** Não precisa reiniciar: o duckV confere o Tailscale a cada 20 segundos enquanto ele não aparece (e a cada minuto depois). Quando ele conecta, o duckV se publica na rede, troca o QR e o link de pareamento e avisa no terminal. Na tela **Celulares** do app há também o botão **Procurar o Tailscale agora**. Se o Tailscale cair, o QR volta a apontar para este computador até ele voltar.

## Depois de reiniciar o computador

Basta abrir o atalho **duckV**, ou nada, se você escolheu ligar o duckV junto com o computador.

- O **celular continua pareado**: a chave dele fica salva no computador. O código do QR muda, mas ele só serve para parear um aparelho novo.
- As **contas continuam logadas** e o Tailscale liga sozinho com o sistema.
- As **conversas abertas pelo duckV voltam com um toque**. Os processos não sobrevivem ao reinício, mas o duckV anota quais estavam abertas. Ao ligar de novo, aparece no topo da janela e do início do celular: "2 conversas estavam abertas quando o duckV desligou", com **Retomar** e **Descartar**. Retomar continua cada conversa de onde parou (`--resume`), na mesma conta, pasta, modelo, esforço e modo, e quem era de uma equipe volta para ela. Nada abre sozinho. Conversa que você encerrou não aparece. O mesmo vale quando o duckV cai ou é fechado. As conversas de terminais e as mais antigas continuam em **Todas as conversas**.
- **Sair do app com conversas abertas** pergunta antes: **Esconder na bandeja** (o padrão) deixa tudo trabalhando e o celular funcionando; **Sair mesmo assim** encerra, e dá para retomar depois.

### Sempre ligado (modo serviço)

Para o duckV ficar de pé sem depender do app nem de um terminal aberto (num mini PC, num notebook velho que fica ligado ou numa VPS com o Tailscale), instale como serviço:

```sh
node tools/servico.mjs instalar   # liga agora, ao entrar no computador e volta sozinho se cair
node tools/servico.mjs estado     # instalado? rodando?
node tools/servico.mjs remover    # para de vez
```

| Sistema | Como fica |
|---|---|
| Linux | Unidade do systemd do usuário (`~/.config/systemd/user/duckv.service`), com religamento automático. Numa VPS, rode uma vez `sudo loginctl enable-linger $USER` para ele continuar depois de fechar o SSH (o instalador avisa). |
| macOS | LaunchAgent (`~/Library/LaunchAgents/io.github.duckv.servico.plist`), que liga ao entrar e volta se cair. |
| Windows | Valor `duckV` na inicialização do usuário (chave Run, sem precisar de administrador), que abre um vigia escondido: ele liga o duckV sem janela e o religa se cair, esperando cada vez mais entre as quedas. |

O serviço usa o Node.js e a pasta de quando foi instalado; o registro fica em `data/servico.log`. Com o serviço ligado, o app do computador avisa que o duckV já está ligado. Para **parear um celular novo**, que pede os 4 números no terminal: `node tools/servico.mjs remover`, abra o duckV num terminal, pareie e instale de novo. Numa VPS, entre nas contas pelo celular (Opções › Contas › Entrar), que não precisa de navegador no servidor.

## Opções

A engrenagem no topo do app abre as Opções:

| Seção | O que tem |
|---|---|
| Aparência neste celular | Tema claro, escuro ou igual ao do celular; cores do Claude (papel e barro) ou da lagoa (água, com o céu da hora); pato animado, sem gracinhas ou parado; mostrar ou esconder as ferramentas na conversa. |
| Avisos neste celular | Manter a ligação com o app fechado e liberar da economia de bateria. |
| Contas | Nome, cor, tipo de pato e como cada conta começa uma conversa (modelo, esforço, modo de permissão e pasta). No Claude Code, o modo começa em **Automático** enquanto você não escolher outro. |
| Avisos | Avisar só no celular, sem cartão nem notificação no computador (um celular novo querendo se conectar ainda aparece nele); quais avisos chegam e a partir de quanto uso o reinício do limite merece aviso. |
| Esconder do computador | As conversas que você abrir ou responder pelo celular somem da janela do duckV no computador (lista, mensagens, terminal, histórico e arquivos) até você desligar a opção. Só o celular liga e desliga; sem nenhum celular pareado, ela desliga sozinha. Protege de quem olha a janela, não de quem mexe nos arquivos do computador. |
| Automações | A lista das automações agendadas, para criar, editar, pausar, rodar na hora e ver o histórico. |
| Mensagens rápidas | Até 12 frases que viram botão acima da caixa de mensagem. |
| Computadores | Trocar o que está na tela, conectar outro, mudar o nome ou desconectar. |

A aparência fica guardada em cada celular. O resto fica no computador e vale para todos os celulares pareados.

## O pato

Cada conta tem um pato, e o que ele faz diz como a conta está:

| O pato… | Quer dizer |
|---|---|
| caminha, para, bica como quem digita, olha em volta, bate as asas | a conta está trabalhando |
| corre até o botão de enviar, pula e grasna com um ponto de exclamação | a conta precisa de você |
| fica quase parado: respira, pisca, se alonga, senta, dá uma voltinha | esperando sua mensagem |
| dorme sentado, cochilando, com um z subindo | nenhuma conversa aberta |
| fica cinza e tombado | o limite de 5 horas acabou |
| corre e pula | o limite acabou de reiniciar |

No computador, em cima da caixa de mensagem e no cartão da conta, ele segue um roteiro sorteado, então nunca repete o mesmo vai e vem. Toque (ou clique) nele para ver uma reação.

Cada conta tem o seu patinho (Clássico, De borracha, Marreco, Pêssego, Chocolate, Do mar, Noturno ou Rosa), escolhido em **Opções › Contas**, no celular ou no computador; a cor da conta vem junto. No computador, o pato em cima da caixa de mensagem é sempre o da conta da conversa. Em **Opções › Pato** dá para deixá-lo animado, sem gracinhas, parado ou **sem pato** (ele sai da tela; no computador, a lateral mostra o ponto da cor da conta). Com a opção de reduzir movimento do celular ligada, o pato fica parado e o estado continua escrito ao lado.

## O que os números significam

- **Limite de 5 horas e da semana:** o percentual usado e o horário de reinício. No Claude Code, consultados na Anthropic a cada minuto; no Codex, lidos do que ele grava a cada resposta. Os outros agentes não informam limite. Quando a leitura passa de 5 minutos, o app mostra a idade dela.
- **Tokens em 5 h:** soma feita pelo duckV a partir dos históricos guardados neste computador, incluindo as conversas do Claude desktop de cada conta. Não inclui o que você gastou no claude.ai ou em outro aparelho. O número que vale para o limite é o percentual.
- **Contexto:** quanto da memória da conversa já está ocupado. Perto de cheio, compactar a conversa (em Controles) libera espaço.
- As últimas casas de cada medidor ficam mais quentes acima de 80%.

## Limites conhecidos

- O canal das conversas abertas no computador depende de um recurso em prévia do Claude Code, e organizações Team e Enterprise podem desligá-lo. Uma atualização do Claude Code também pode mudá-lo.
- Nos agentes que não são o Claude Code, as conversas abertas no computador só aparecem depois, em Todas as conversas: não há canal para acompanhá-las ao vivo.
- O estado dos outros agentes (trabalhando, esperando, pedindo você) é deduzido da tela, e uma versão nova de um agente pode mudar a tela.
- As perguntas viram botões porque o duckV lê a tela do terminal. Se uma pergunta não virar botão, abra **Controles › Avançado › Ver a tela do terminal** e responda por lá.
- O modo de permissão é trocado pelo teclado do Claude Code (Shift+Tab) até ele mostrar o modo pedido. Com um pedido de permissão aberto, a troca espera: responda o pedido primeiro.
- O texto das perguntas vem do próprio agente, em geral em inglês.
- O computador precisa ficar ligado e acordado. As conversas da nuvem continuam rodando com ele desligado: sem o computador, o celular mostra a última lista da nuvem que viu (com a hora da leitura), e cada conversa abre no app Claude ou no claude.ai, onde também dá para criar uma nova. O login das contas fica só no computador.
- As conversas normais do claude.ai (os chats, fora do Claude Code) não aparecem: o login do Claude Code não tem permissão para lê-las.
- Responder uma conversa da nuvem é pelo claude.ai ou pelo app Claude: conectar o Claude Code a uma conversa da nuvem que já existe ainda não é liberado pela Anthropic.
- As tarefas do Cowork que a Anthropic já apagou não aparecem mais, mesmo que o app Claude ainda lembre delas.

## Problemas comuns

| O que acontece | O que fazer |
|---|---|
| O app diz "Sem conexão" | Confira se a janela do duckV está aberta e se o Tailscale está ligado no celular. |
| "Esse código não vale mais" | O código muda a cada vez que o duckV liga e depois de cada pareamento. Escaneie o código que está na janela agora. |
| O celular não conecta pelo QR (o Tailscale foi ligado depois do duckV) | Espere até 20 segundos: o duckV percebe o Tailscale sozinho e troca o QR. Ou toque em **Procurar o Tailscale agora**, na tela Celulares, e escaneie o QR novo. |
| O navegador mostra "Este navegador ainda não foi conectado" | Abra o link de pareamento nele (veja [No navegador](#no-navegador-mac-iphone-e-outros-computadores)) e digite no computador os 4 números. |
| Sair da conta diz "Encerre as conversas desta conta" | Uma conversa daquela conta está aberta numa janela de terminal. Feche essa janela e tente de novo. |
| O celular mostra os 4 números e nada acontece | Digite os números na janela do duckV, no computador, e aperte Enter. |
| "A mensagem não chegou" numa conversa aberta no computador | A conta é de uma organização que desliga os canais. Abra a conversa pelo celular. |
| A conta mostra "sem leitura" | Normal até a primeira resposta naquela conta. Gemini CLI, OpenCode e Cline não informam limite. |
| "O agente não está instalado neste computador" | Rode `instalar.cmd` de novo ou instale com `npm install -g` (`@openai/codex`, `@google/gemini-cli`, `opencode-ai` ou `cline`). |
| Não aparece "Nova conversa" | O terminal virtual não carregou. Rode `instalar.cmd` de novo e veja a mensagem. |
| A conversa aberta pelo celular parece parada | Pode haver uma pergunta que não virou botão. Veja a tela do terminal em Controles › Avançado. |
| "Pasta fora das pastas permitidas" | Inclua a pasta em `pastasPermitidas` (veja [Segurança](#segurança)). |
| "A porta 8765 já está em uso" | O duckV já está aberto em outra janela. |

## Para desenvolvedores

<details>
<summary><b>Estrutura do projeto</b></summary>

```
duckv/
├── hub/            servidor do duckV (HTTP + WebSocket), conversas, histórico, uso das contas
│                   (worktrees.mjs: a cópia por pato da equipe; automacoes.mjs: as horas marcadas)
├── agent/          ganchos, linha de status e canal MCP que ligam cada Claude Code ao duckV
│                   (tela.cs: o ajudante que fotografa a tela e move o mouse; hub/tela.mjs: quem pode usar)
│                   (hub/agentes.mjs: o adaptador de cada agente; hub/diff.mjs: a aba Mudanças e o @)
├── android/        app nativo (Kotlin + Jetpack Compose, Material 3)
├── app/            versão web (PWA) do app e a interface do app do computador (desktop.*)
├── desktop/        app do computador (Electron): liga o servidor, janela, bandeja e aviso de pedidos
├── lib/            configuração e contas
├── tests/          bateria de testes (unidade, portabilidade, servidor, pareamento, conversas, diff e fila, segurança)
├── tools/          modo demonstração (simular.mjs) e gerador dos ícones (icones.mjs)
├── .github/        testes automáticos no Windows, Linux e macOS a cada envio
├── setup.mjs       instalação: pastas das contas, ganchos, canal, atalhos e login
├── instalar.cmd    instalador (Windows)        instalar.sh      instalador (Linux e macOS)
├── iniciar-duckv.cmd                           iniciar-duckv.sh
└── abrir-web.cmd   duckV no navegador          abrir-web.sh     (no Mac, é o que o duckV.command abre)
```

</details>

<details>
<summary><b>Testes</b></summary>

```bash
npm test
```

Roda todas as baterias, uma depois da outra, e mostra o resumo (`node tests/rodar.mjs seguranca` roda só uma). Usam pastas temporárias e portas próprias e não tocam nas suas contas. No Windows, `testar.cmd`; no Linux e no macOS, `sh testar.sh`.

| Bateria | O que confere |
|---|---|
| `unidade` | Filtro do que o celular digita, nomes aceitos no cabeçalho `Host`, caminhos das prévias (com fuzzing de milhares de entradas) e expressões regulares contra texto hostil (ReDoS) |
| `portabilidade` | Scripts de cada sistema, atalhos e "ligar com o computador" (com caminhos com espaço, aspas e `$`), terminal embutido |
| `servidor` | Servidor, canal MCP com um cliente real, permissões e histórico |
| `pareamento` | Pareamento com os 4 números confirmados no computador |
| `aparelhos` | Vários celulares num computador: permissão da tela por aparelho, desconectar um ou todos na hora, e quem respondeu a cada pedido |
| `sessoes` | Conversas abertas pelo celular, com um terminal de mentira no lugar do agente, e argumentos que tentam injetar comandos no `cmd.exe` |
| `equipe` | "Todas as contas": uma conversa por conta, o briefing de equipe, o mínimo de duas contas, a conta que falha sozinha e o limite de 8 conversas |
| `worktrees` | Uma cópia por pato: os worktrees e os branches criados, o `.git/info/exclude`, o resultado de cada pato, juntar (e a recusa com mudanças pendentes) e limpar |
| `automacoes` | Automações agendadas: os presets e o cron, a próxima execução, a validação, a execução que abre a conversa, o histórico e a hora perdida com o computador desligado |
| `desktop` | App do computador: a chave que só vale no próprio computador, pedidos que só o app pode fazer, terminal de verdade e arquivos de `node_modules` que não podem sair pelo servidor |
| `tela` | Tela do computador, com um ajudante de mentira: a liberação por conversa, o prazo, a pausa quando a pessoa mexe, as travas e o que cada aparelho pode |
| `rapido` | Abertura rápida (Ctrl+Alt+Espaço): o atalho, a janela isolada e o que o popup pode pedir ao app |
| `retomar` | Conversas que voltam depois de desligar: o que fica anotado, a oferta ao ligar (sem abrir nada sozinho), a retomada com `--resume` na mesma conta, pasta e modo, descartar e encerrar |
| `servico` | Modo serviço: a unidade do systemd, o LaunchAgent e o lançador do Windows com caminhos difíceis (aspas, `%`, `&`, acento), o vigia que religa, e sair do app com conversas abertas |
| `seguranca` | Ataques de verdade contra um duckV ligado: DNS rebinding, WebSocket sequestrado por outro site, CSRF, segredo dos agentes, travessia de pastas (inclusive `::$DATA`, `CON` e UNC do Windows), limites de tamanho, vazamento de segredos e força bruta no pareamento |

A cada envio ao GitHub, a bateria roda no Windows, no Linux e no macOS, com Node.js 22 e 24, junto com a auditoria das dependências (`npm audit`), a busca de segredos no histórico (gitleaks), a análise estática do CodeQL e a compilação do app Android.

</details>

<details>
<summary><b>Modo demonstração</b></summary>

```bash
node tools/simular.mjs
```

Liga um duckV separado (porta 8766) com três contas, conversas e pedidos de mentira, para ver o app sem conectar o Claude Code de verdade. No Windows, `demonstracao.cmd`; no Linux e no macOS, `sh demonstracao.sh`.

Na demonstração, **Nova conversa** e **Todas as contas** também funcionam: qualquer conta abre um terminal de mentira (nenhum agente de verdade é chamado) que finge trabalhar, com a tarefa virando conversa e o estado e a atividade mudando. Serve para ver os patos da equipe andando juntos sem gastar limite.

A tela **Automações** já vem com três automações de mentira (uma que rodou, uma com a hora perdida e uma pausada); **Rodar agora** nelas abre o mesmo terminal de mentira.

</details>

<details>
<summary><b>App do computador</b></summary>

```bash
cd desktop
npm install
npm start                 # abre o app (DUCKV_DEMO=1 abre com as contas de mentira)
npm run dist:win          # no Windows: instalador e versão portátil em desktop/dist
npm run dist:linux        # no Linux: AppImage e .deb em desktop/dist
```

O executável não traz o servidor dentro dele: ele acha a pasta do duckV pelo arquivo `~/.duckv/instalacao.json`, que o instalador grava (ou pela variável `DUCKV_PASTA`), e usa o Node.js do computador.

</details>

<details>
<summary><b>Compilar o app Android</b></summary>

```bash
cd android
gradlew assembleRelease
```

Precisa do Android SDK. A assinatura fica em `android/assinatura.properties`, fora do repositório. O APK sai em `android/app/build/outputs/apk/release/`.

</details>

<details>
<summary><b>Personalizar contas à mão</b></summary>

Nomes, cores e padrões mudam pelas Opções do app. Para acrescentar ou tirar contas fora do app, edite `contas.json` (cores em hexadecimal), rode o instalador de novo e reinicie o duckV.

</details>

## Desinstalar

Rode **`desinstalar.cmd`** (Windows) ou `sh desinstalar.sh` (Linux e macOS). Ele retira das pastas de conta o que a instalação configurou e apaga os atalhos do duckV, inclusive o de ligar com o computador. Os logins e os históricos ficam em `.claude-contas` e `.duckv-contas`, na sua pasta pessoal; apague essas pastas e a do duckV se não quiser mais nada.

## Créditos

Fontes Atkinson Hyperlegible Next, Pixelify Sans e JetBrains Mono (SIL Open Font License). Ícones Material Icons (Apache 2.0) no app Android e Phosphor (MIT) na versão web. O pato foi desenhado para este app.

## Licença

O código do duckV é distribuído sob a [licença MIT](LICENSE). Fontes e ícones de terceiros seguem as licenças citadas nos créditos. O Tailscale embutido usa o [código aberto do Tailscale](https://github.com/tailscale/tailscale) (BSD de 3 cláusulas); as licenças de tudo o que vai nele estão em `licencas-duckv-rede.txt`, na página de versões e dentro do app. O duckV não é feito nem apoiado pela Tailscale Inc.
