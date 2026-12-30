package io.github.duckv.app.ui

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.outlined.DesktopWindows
import androidx.compose.material.icons.outlined.Download
import androidx.compose.material.icons.outlined.Settings
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.ArrowUpward
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.heightIn
import androidx.compose.material.icons.rounded.NotificationsActive
import androidx.compose.material.icons.rounded.Settings
import androidx.compose.material.icons.rounded.Download
import androidx.compose.runtime.collectAsState
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.AlertDialog
import androidx.compose.material3.FilterChip
import androidx.compose.material3.FilterChipDefaults
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.ui.Alignment
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.asPaddingValues
import androidx.compose.foundation.layout.statusBars
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.derivedStateOf
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.Modifier
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.ChatBubbleOutline
import androidx.compose.material.icons.rounded.CloseFullscreen
import androidx.compose.material.icons.rounded.PowerSettingsNew
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat
import io.github.duckv.app.Conta
import io.github.duckv.app.Estado
import io.github.duckv.app.Atualizacao
import io.github.duckv.app.Hub
import io.github.duckv.app.Sessao
import io.github.duckv.app.Uso
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject

@Composable
fun relogio(e: Estado?): Long {
    val t by produceState(System.currentTimeMillis()) {
        while (true) {
            value = System.currentTimeMillis()
            delay(15_000)
        }
    }
    return t - (e?.desvio ?: 0)
}

@Composable
fun Logo(modifier: Modifier = Modifier, tamanho: Int = 24, cor: Color = cores.texto) {
    Text("duckV", softWrap = false, style = Texto.marca.copy(fontSize = tamanho.sp, lineHeight = (tamanho * 1.2f).sp), color = cor, modifier = modifier)
}

/**
 * O inicio e uma caixa de entrada so: o que precisa de voce em todas as contas vem primeiro, depois os limites,
 * depois as conversas. Tocar numa conta filtra a tela e abre os numeros dela; tocar de novo volta para todas.
 */
@Composable
fun Inicio(
    e: Estado?,
    ligado: Boolean?,
    pato: String,
    aoAbrirSessao: (String) -> Unit,
    aoIr: (Destino) -> Unit,
    aoOpcoes: () -> Unit,
    aoVerTela: (Sessao) -> Unit,
    aoHistorico: (String) -> Unit = {},
    aoComputador: () -> Unit = {},
    aoConectar: () -> Unit = {},
) {
    val c = cores
    val agora = relogio(e)
    val ctx = LocalContext.current
    val aviso = LocalAviso.current
    var podeAvisar by remember {
        mutableStateOf(Build.VERSION.SDK_INT < 33 || ContextCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
    }
    val pedir = rememberLauncherForActivityResult(ActivityResultContracts.RequestPermission()) { podeAvisar = it }
    LaunchedEffect(Unit) { if (!podeAvisar && Build.VERSION.SDK_INT >= 33) pedir.launch(Manifest.permission.POST_NOTIFICATIONS) }

    val contas = e?.contas.orEmpty()
    var filtro by rememberSaveable { mutableStateOf<String?>(null) }
    // a conta aberta: a que voce tocou, ou a unica que existe
    val conta = contas.find { it.id == filtro } ?: contas.singleOrNull()
    var escrevendo by rememberSaveable { mutableStateOf(false) }
    if (escrevendo && e != null) FolhaRapida(aoFechar = { escrevendo = false }, contaInicial = conta?.id, noApp = true) { escrevendo = false; aoIr(it) }
    var acoes by remember { mutableStateOf<String?>(null) }
    e?.sessoes?.find { it.id == acoes }?.let { s -> AcoesDaSessao(e, s, aoAbrirSessao) { acoes = null } }
    val escopo = rememberCoroutineScope()
    val densidade = androidx.compose.ui.platform.LocalDensity.current
    var criando by remember { mutableStateOf(false) }
    var verArquivos by remember { mutableStateOf(false) }
    var trocando by remember { mutableStateOf(false) }
    if (verArquivos && e != null) FolhaArquivos(e) { verArquivos = false }
    var entrando by remember { mutableStateOf<Conta?>(null) }
    entrando?.let { ct ->
        if (e?.agente(ct.agente)?.loginNoTerminal == true) {
            LaunchedEffect(ct.id) {
                Hub.mandar(JSONObject().put("t", "login").put("account", ct.id).put("cols", 60).put("rows", 32)) { erro, r ->
                    entrando = null
                    if (erro != null) aviso(erro) else r?.optString("instance")?.takeIf { it.isNotEmpty() }?.let(aoAbrirSessao)
                }
            }
        } else EntrarNaConta(ct) { entrando = null }
    }
    // equipe aberta agora: o cartao dela tem de estar na tela (as sessoes podem chegar um pouco depois da resposta)
    val focoEquipe by Hub.equipeFoco.collectAsState()
    LaunchedEffect(focoEquipe) { if (focoEquipe != null) filtro = null }
    Box(Modifier.fillMaxSize().background(c.fundo)) {
        val rolagem = rememberScrollState()
        val ceu = paisagem(agora, c.escuro)
        val barraDeStatus = WindowInsets.statusBars.asPaddingValues().calculateTopPadding()
        // passada a lagoa, a barra de status volta a ter o fundo e as cores do tema
        val noCeu by remember(barraDeStatus) { derivedStateOf { rolagem.value < with(densidade) { 260.dp.toPx() } } }
        if (trocando) FolhaComputadores(aoConectar) { trocando = false }
        BarraDeStatus(escura = if (noCeu) ceu.texto.luminance() < 0.5f else !c.escuro, depois = !c.escuro)
        Column(
            Modifier.fillMaxSize().verticalScroll(rolagem).padding(bottom = 104.dp).navigationBarsPadding(),
            horizontalAlignment = Alignment.CenterHorizontally,
        ) {
            LagoaDasContas(e, conta, ceu, agora, pato, ligado, barraDeStatus, { trocando = true }, { filtro = if (filtro == it) null else it }) {
                // arquivos que o computador mandou; o ponto conta os que ainda nao foram baixados
                if (e != null) {
                    LaunchedEffect(Unit) { Baixados.carregar(ctx) }
                    val baixados by Baixados.estado.collectAsState()
                    val novos = e.arquivos.count { baixados[it.id] == null }
                    IconButton({ verArquivos = true }) {
                        androidx.compose.material3.BadgedBox(badge = {
                            if (novos > 0) androidx.compose.material3.Badge(containerColor = c.primario, contentColor = c.noPrimario) { Text("$novos") }
                        }) { Icon(Icons.Outlined.Download, if (novos > 0) "Arquivos do computador, $novos novos" else "Arquivos do computador", tint = ceu.texto) }
                    }
                }
                // a tela do computador ao vivo; o ponto avisa que um agente a esta usando
                val pc = e?.computador
                if (pc?.ok == true) IconButton(aoComputador) {
                    androidx.compose.material3.BadgedBox(badge = { if (pc.uso != null) androidx.compose.material3.Badge(containerColor = c.primario) }) {
                        Icon(Icons.Outlined.DesktopWindows, if (pc.uso != null) "Tela do computador, em uso por um agente" else "Tela do computador", tint = ceu.texto)
                    }
                }
                IconButton(aoOpcoes) { Icon(Icons.Outlined.Settings, "Opções", tint = ceu.texto) }
            }
            val margem = Modifier.widthIn(max = 632.dp).fillMaxWidth().padding(horizontal = 16.dp)
            OutrosQuePedem(margem.padding(vertical = 4.dp))
            if (ligado != true) Box(margem.padding(vertical = 4.dp)) {
                Aviso(
                    Icons.Rounded.WifiOff,
                    if (ligado == false) "Sem conexão com o computador" else "Conectando ao computador",
                    if (ligado == false) "Confira se ele está ligado, com o duckV aberto, e se o Tailscale está ativo neste celular. O app continua tentando; enquanto isso, a nuvem está logo abaixo."
                    else "Confira se ele está ligado, com o duckV aberto, e se o Tailscale está ativo neste celular. O app continua tentando.",
                    erro = ligado == false,
                )
            }
            // versao nova do app, trazida pelo computador; "Depois" esconde ate a proxima
            val nova = Atualizacao.disponivel(ctx, e)
            var adiou by remember(nova?.versao) { mutableStateOf(nova?.let { Atualizacao.adiada(ctx, it) } ?: true) }
            if (nova != null && !adiou) Box(margem.padding(vertical = 4.dp)) {
                CartaoAtualizacao(nova, pato, { Atualizacao.folha.value = true }) {
                    Atualizacao.adiar(ctx, nova)
                    adiou = true
                }
            }
            // sem o computador: o que esta na nuvem continua rodando; o celular mostra a ultima lista e leva ao app Claude
            if (ligado == false) PainelNuvemSemComputador(margem.padding(top = 12.dp, bottom = 8.dp))
            if (e == null || contas.isEmpty()) {
                if (ligado != false) Box(margem.padding(vertical = 12.dp)) { Esqueleto() }
                return@Column
            }
            if (e.computador?.uso != null) FaixaTela(e, aoComputador, margem.padding(bottom = 8.dp))

            if (conta != null) {
                CartaoConta(e, conta, agora, margem.padding(top = 4.dp))
                // conta sem login: um toque para entrar, sem abrir o computador
                if (!conta.instalado) Box(margem.padding(top = 8.dp)) {
                    Aviso(null, "${e.agente(conta.agente).nome} não está instalado", "Rode o instalador do duckV de novo no computador, ou instale com npm install -g.", erro = true)
                }
                if ((conta.email == null || conta.semLogin) && conta.instalado && e.host.disponivel && !e.demo) Botao(
                    "Entrar nesta conta", { entrando = conta }, margem.padding(top = 12.dp), Icons.AutoMirrored.Rounded.Login, Peso.Principal,
                )
            }

            val minhas = e.sessoes.filter { conta == null || it.conta == conta.id }
            if (temPedidos(minhas)) Box(margem.padding(top = 12.dp)) { Pedidos(e, minhas, aoAbrirSessao, aoVerTela) }
            // sessoes que estavam abertas quando o duckV desligou: retomar continua cada conversa
            if (e.retomaveis.isNotEmpty()) FaixaRetomar(e, margem.padding(top = 12.dp))

            // equipes: os patos de todas as contas juntos, acima das sessoes
            for ((eqId, membros) in equipesVivas(e).filter { (_, ss) -> conta == null || ss.any { it.conta == conta.id } }.take(2)) {
                val trazer = remember { androidx.compose.foundation.relocation.BringIntoViewRequester() }
                LaunchedEffect(focoEquipe, eqId) {
                    if (focoEquipe != eqId) return@LaunchedEffect
                    delay(250)
                    trazer.bringIntoView()
                    Hub.equipeFoco.value = null
                }
                CartaoEquipe(e, membros, pato, margem.padding(top = 12.dp).bringIntoViewRequester(trazer)) { aoAbrirSessao(it) }
            }

            // quem ja tem um cartao de pedido la em cima (com o caminho para a conversa) nao se repete aqui
            // as encerradas ficam em Ver antigas
            val abertas = minhas.filter { it.viva }
            val lista = abertas.filter { !temPedidos(listOf(it)) }
            // o pato ja diz de quem e a conversa; com dois patos iguais, o nome da conta aparece
            val patosRepetidos = contas.distinctBy { it.pato }.size < contas.size
            val grupos = listOf(
                "Precisa de você" to lista.filter { it.precisa }.sortedByDescending { it.atualizado },
                "Trabalhando" to lista.filter { !it.precisa && it.status == "working" }.sortedByDescending { it.inicio },
                "Esperando sua mensagem" to lista.filter { !it.precisa && it.status != "working" }.sortedByDescending { it.atualizado },
            ).filter { it.second.isNotEmpty() }
            Row(margem.padding(top = 20.dp, start = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                Text("Conversas", style = Texto.conta, color = c.texto, modifier = Modifier.weight(1f))
                TextButton({ aoHistorico((conta ?: contas.first()).id) }) {
                    Icon(Icons.Rounded.History, null, tint = c.realce, modifier = Modifier.size(18.dp))
                    Text("Ver antigas", style = Texto.rotulo, color = c.realce, modifier = Modifier.padding(start = 6.dp))
                }
            }
            Column(margem) {
                // estado vazio: o computador em pixels e o proximo passo
                if (abertas.isEmpty()) Column(Modifier.fillMaxWidth().clip(FormaCartao).background(c.cartao).padding(horizontal = 24.dp, vertical = 22.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                    PixelArte(NOTEBOOK, Modifier.size(64.dp), mapOf('#' to c.texto, 'o' to c.elevada, 'b' to c.apoio, 'm' to Color((conta ?: contas.first()).cor)))
                    Text("Nenhuma conversa aberta", style = Texto.rotulo, color = c.texto, modifier = Modifier.padding(top = 12.dp))
                    Text(
                        if (e.host.disponivel) "Diga embaixo o que você quer fazer, ou continue uma conversa em Ver antigas."
                        else "Abra o atalho da conta no computador.",
                        style = Texto.apoio, color = c.apoio, textAlign = androidx.compose.ui.text.style.TextAlign.Center, modifier = Modifier.padding(top = 4.dp),
                    )
                }
                for ((titulo, ss) in grupos) {
                    if (grupos.size > 1) Text(titulo, style = Texto.secao, color = c.apoio, modifier = Modifier.padding(start = 4.dp, top = 8.dp))
                    var tudo by rememberSaveable(titulo) { mutableStateOf(false) }
                    for (s in if (tudo || ss.size <= 6) ss else ss.take(5)) androidx.compose.runtime.key(s.id) {
                        LinhaSessao(s, e.conta(s.conta), conta == null && patosRepetidos, agora, { acoes = s.id }) { aoAbrirSessao(s.id) }
                    }
                    if (!tudo && ss.size > 6) TextButton({ tudo = true }, Modifier.align(Alignment.CenterHorizontally).heightIn(min = 48.dp)) { Text("Mostrar mais ${ss.size - 5}", style = Texto.rotulo, color = c.realce) }
                }
            }
            TextButton({ criando = true }, Modifier.padding(top = 8.dp).heightIn(min = 48.dp)) {
                Icon(Icons.Rounded.Add, null, tint = c.realce, modifier = Modifier.size(18.dp))
                Text("Adicionar conta", style = Texto.rotulo, color = c.realce, modifier = Modifier.padding(start = 6.dp))
            }
            if (!podeAvisar) Box(margem.padding(vertical = 16.dp)) {
                Aviso(Icons.Rounded.NotificationsActive, "Avisos desligados", "Ative para saber quando uma conta pedir permissão, terminar ou reiniciar o limite.", erro = false) {
                    TextButton({ if (Build.VERSION.SDK_INT >= 33) pedir.launch(Manifest.permission.POST_NOTIFICATIONS) }) { Text("Ativar avisos", style = Texto.rotulo, color = c.realce) }
                }
            }
            if (!e.host.disponivel) Text("Abrir sessões pelo celular está desligado: o computador não conseguiu carregar o terminal virtual. Rode a instalação de novo.", style = Texto.apoio, color = c.apoio, modifier = margem.padding(vertical = 16.dp))
            if (e.demo) Text("Modo demonstração: as contas, as conversas e os números são de mentira.", style = Texto.pequeno, color = c.apoio, modifier = margem.padding(top = 16.dp))
        }
        if (!noCeu) Box(Modifier.fillMaxWidth().height(barraDeStatus).background(c.fundo))
        // a acao principal da tela
        if (e != null && e.host.disponivel && contas.isNotEmpty()) {
            // a caixa de mensagem do comeco: abre a folha com o teclado pronto, a conta e a pasta ja escolhidas
            val forma = androidx.compose.foundation.shape.CircleShape
            Box(
                Modifier.align(Alignment.BottomCenter).fillMaxWidth()
                    .background(androidx.compose.ui.graphics.Brush.verticalGradient(0f to c.fundo.copy(alpha = 0f), 0.35f to c.fundo, 1f to c.fundo))
                    .navigationBarsPadding().padding(start = 16.dp, end = 16.dp, top = 24.dp, bottom = 12.dp),
                contentAlignment = Alignment.Center,
            ) {
                Row(
                    Modifier.widthIn(max = 600.dp).fillMaxWidth().clip(forma).background(c.superficie).border(2.dp, c.linha, forma)
                        .clickable(role = Role.Button, onClickLabel = "Abrir sessão") { escrevendo = true }
                        .heightIn(min = 60.dp).padding(start = 20.dp, end = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("O que vamos fazer?", style = Texto.corpo, color = c.apoio, modifier = Modifier.weight(1f))
                    Box(Modifier.size(46.dp).clip(forma).background(c.primario), contentAlignment = Alignment.Center) {
                        Icon(Icons.Rounded.ArrowUpward, null, tint = c.noPrimario, modifier = Modifier.size(22.dp))
                    }
                }
            }
        }
    }

    if (criando) {
        NovaConta(
            aoFechar = { criando = false },
            agentes = e?.host?.agentes.orEmpty(),
            aoCriar = { nome, agente ->
                Hub.mandar(JSONObject().put("t", "conta").put("op", "nova").put("nome", nome).put("agente", agente)) { erro, r ->
                    if (erro != null) aviso(erro)
                    else {
                        criando = false
                        val id = r?.optString("id")
                        escopo.launch {
                            delay(300)
                            filtro = id
                            entrando = Hub.estado.value?.contas?.find { it.id == id } // ja oferece a entrada na conta nova
                        }
                    }
                }
            },
        )
    }
}

private var vezDaBarra = 0

/** A cor dos icones da barra de status enquanto esta tela esta aberta. */
@Composable
internal fun BarraDeStatus(escura: Boolean, depois: Boolean) {
    val vista = androidx.compose.ui.platform.LocalView.current
    val janela = (vista.context as? android.app.Activity)?.window ?: return
    DisposableEffect(escura, depois) {
        val barra = androidx.core.view.WindowCompat.getInsetsController(janela, vista)
        barra.isAppearanceLightStatusBars = escura
        val vez = ++vezDaBarra
        // na troca de telas a que sai se desfaz depois de a nova entrar: so a ultima devolve a cor
        onDispose { if (vez == vezDaBarra) barra.isAppearanceLightStatusBars = depois }
    }
}

/** O que esta acontecendo, em poucas palavras, escrito no ceu. */
private fun manchete(e: Estado?, ligado: Boolean?): String {
    if (ligado == false) return "Sem conexão"
    if (e == null || ligado == null) return "Conectando"
    val vivas = e.sessoes.filter { it.viva && !it.login }
    fun contas(f: (Sessao) -> Boolean) = e.contas.filter { ct -> vivas.any { it.conta == ct.id && f(it) } }
    val pedem = contas { it.precisa }
    val trabalham = contas { it.status == "working" }
    return when {
        pedem.size == 1 -> "${pedem[0].nome} espera você"
        pedem.isNotEmpty() -> "${pedem.size} contas esperam você"
        trabalham.size == 1 -> "${trabalham[0].nome} está trabalhando"
        trabalham.isNotEmpty() -> "${trabalham.size} contas trabalhando"
        vivas.isNotEmpty() -> "Tudo pronto"
        else -> "Lagoa calma"
    }
}

private val AGUA = 96.dp // a parte da lagoa abaixo do cais: 32 pixels (Lagoa.kt)

/**
 * O topo do inicio: a lagoa com uma comporta por conta e, embaixo de cada uma, quanto do limite ja foi e ate quando.
 * Tocar numa comporta mostra so aquela conta. Com muitas contas, a lagoa fica mais larga que a tela e rola de lado.
 */
@Composable
private fun LagoaDasContas(e: Estado?, aberta: Conta?, ceu: Paisagem, agora: Long, pato: String, ligado: Boolean?, topo: androidx.compose.ui.unit.Dp, aoTrocarPc: () -> Unit, aoTocar: (String) -> Unit, acoes: @Composable () -> Unit) {
    val c = cores
    val contas = e?.contas.orEmpty()
    // quando o titulo quebra em duas linhas, o ceu cresce com ele em vez de cobrir os patos
    var linhas by remember { mutableIntStateOf(1) }
    val titulo = with(androidx.compose.ui.platform.LocalDensity.current) { (Texto.saudacao.lineHeight * (linhas + 1)).toDp() }
    BoxWithConstraints(Modifier.fillMaxWidth()) {
        val largura = maxOf(maxWidth, 104.dp * contas.size)
        Box(Modifier.horizontalScroll(rememberScrollState())) {
            val altura = topo + 56.dp + titulo + 32.dp + AGUA
            Lagoa(
                ceu,
                // sem ligacao, o que se sabe e o limite; o que cada conta faz agora, nao
                contas.map { Comporta((apertado(it)?.pct ?: 0.0), if (ligado == true) estadoDaConta(e!!, it, agora).bicho else "dorme", it.pato) }.ifEmpty { listOf(Comporta(0.0, "dorme", null)) },
                pato, Modifier.width(largura).height(altura), tituloAte = 290.dp,
            )
            if (contas.isEmpty()) Spacer(Modifier.height(altura + 12.dp))
            Row(Modifier.width(largura)) {
                for (o in contas) {
                    val sel = contas.size > 1 && o.id == aberta?.id
                    val pct = apertado(o)?.pct
                    val estado = estadoDaConta(e!!, o, agora).texto
                    Column(
                        Modifier.weight(1f).padding(top = altura - AGUA)
                            .clickable(enabled = contas.size > 1, role = Role.Button, onClickLabel = if (sel) "Ver todas as contas" else "Ver só esta conta") { aoTocar(o.id) }
                            .semantics(mergeDescendants = true) { selected = sel; stateDescription = estado }
                            .padding(top = AGUA).background(if (sel) c.cartao else c.fundo).padding(start = 4.dp, end = 4.dp, top = 8.dp, bottom = 10.dp),
                        horizontalAlignment = Alignment.CenterHorizontally,
                    ) {
                        Text(o.nome, style = Texto.rotulo, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(pct?.let { "${it.toInt()}% usado" } ?: "sem leitura", style = Texto.apoio, color = if (pct != null && pct >= 100) c.perigo else c.texto, maxLines = 1)
                        Text(if (o.semLogin) "saiu do login" else ateQuando(o, agora), style = Texto.pequeno, color = if (o.semLogin) c.perigo else c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
        }
        Row(Modifier.fillMaxWidth().padding(top = topo).height(56.dp).padding(start = 12.dp, end = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.weight(1f)) { SeletorDeComputador(ceu.texto, aoTocar = aoTrocarPc) }
            acoes()
        }
        Text(
            manchete(e, ligado), style = Texto.saudacao, color = ceu.texto, maxLines = 2, overflow = TextOverflow.Ellipsis,
            onTextLayout = { linhas = it.lineCount },
            modifier = Modifier.padding(top = topo + 58.dp, start = 20.dp, end = 100.dp).semantics { liveRegion = androidx.compose.ui.semantics.LiveRegionMode.Polite },
        )
    }
}

/** A janela que segura a conta: a de 5 horas, ou a da semana quando e ela que acabou. */
private fun apertado(o: Conta): Uso? = o.semana?.takeIf { (it.pct ?: 0.0) >= 100 } ?: o.cinco

private fun ateQuando(o: Conta, agora: Long): String {
    val u = apertado(o)
    val r = u?.resetsAt?.takeIf { it > agora }
    return when {
        u?.pct == null -> "limite de 5 h"
        r == null -> if (u.fresh) "reiniciou" else "limite de 5 h"
        r - agora > 20 * 3600_000L -> "volta ${diaDaSemana(r)}"
        u.pct >= 100 -> "volta às ${hora(r)}"
        else -> "até ${hora(r)}"
    }
}

/** Segurar uma conversa na lista: o que da para fazer com ela sem abrir. */
@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
private fun AcoesDaSessao(e: Estado, s: Sessao, aoAbrir: (String) -> Unit, aoFechar: () -> Unit) {
    val c = cores
    val aviso = LocalAviso.current
    val manda = { t: String, ok: String -> aoFechar(); Hub.enviar(s.id, t) { erro, _ -> aviso(erro ?: ok) } }
    androidx.compose.material3.ModalBottomSheet(aoFechar, sheetState = androidx.compose.material3.rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = c.fundo) {
        Column(Modifier.verticalScroll(rememberScrollState()).padding(bottom = 24.dp)) {
            Text(s.titulo, style = Texto.tela, color = c.texto, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(start = 20.dp, end = 20.dp, bottom = 8.dp))
            LinhaMais(Icons.Rounded.ChatBubbleOutline, "Abrir a conversa") { aoFechar(); aoAbrir(s.id) }
            if (s.viva && s.podeEnviar && !s.precisa) for (r in e.prefs.rapidas.take(4)) LinhaMais(Icons.AutoMirrored.Rounded.Send, r) { manda(r, "Enviada para ${s.titulo}") }
            if (s.hospedada && s.viva) {
                if (s.status == "working") LinhaMais(Icons.Rounded.Stop, "Interromper") { aoFechar(); Hub.tecla(s.id, "esc") { erro, _ -> aviso(erro ?: "Interrompido") } }
                else LinhaMais(Icons.Rounded.CloseFullscreen, "Compactar a conversa") { manda(comandoCompactar(s.agente), "Compactação pedida") }
                BotaoConfirma("Encerrar sessão", Icons.Rounded.PowerSettingsNew, {
                    aoFechar()
                    Hub.mandar(JSONObject().put("t", "stop").put("instance", s.id)) { erro, _ -> aviso(erro ?: "Sessão encerrada") }
                }, Modifier.fillMaxWidth().padding(start = 20.dp, end = 20.dp, top = 12.dp), Peso.Perigo)
            }
        }
    }
}

/**
 * Entrar numa conta Claude sem tocar no computador: o duckV pede o link de entrada ao Claude Code,
 * o celular abre no navegador, voce entra e cola aqui o codigo que a pagina mostra no fim.
 */
@Composable
fun EntrarNaConta(conta: Conta, aoFechar: () -> Unit) {
    val c = cores
    val ctx = LocalContext.current
    val aviso = LocalAviso.current
    val area = androidx.compose.ui.platform.LocalClipboardManager.current
    var url by remember { mutableStateOf<String?>(null) }
    var codigo by remember { mutableStateOf("") }
    var erro by remember { mutableStateOf<String?>(null) }
    var enviando by remember { mutableStateOf(false) }
    val abrir = { u: String -> runCatching { ctx.startActivity(android.content.Intent(android.content.Intent.ACTION_VIEW, android.net.Uri.parse(u))) } }
    LaunchedEffect(conta.id) {
        Hub.mandar(JSONObject().put("t", "login").put("account", conta.id)) { er, r ->
            val u = r?.optString("url")?.takeIf { it.startsWith("https://") }
            if (er != null || u == null) erro = er ?: "O computador não mandou o link de entrada."
            else {
                url = u
                abrir(u)
            }
        }
    }
    AlertDialog(
        onDismissRequest = aoFechar,
        containerColor = c.elevada,
        title = { Text("Entrar em ${conta.nome}", style = Texto.titulo, color = c.texto) },
        text = {
            Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
                when {
                    erro != null && url == null -> Text(erro!!, style = Texto.apoio, color = c.perigo)
                    url == null -> Text("Pedindo o link de entrada ao computador…", style = Texto.apoio, color = c.apoio)
                    else -> {
                        Text("1. No navegador que abriu, entre com a conta Claude que esta conta do duckV deve usar.", style = Texto.apoio, color = c.apoio)
                        Text("2. No fim, a página mostra um código. Copie e cole aqui.", style = Texto.apoio, color = c.apoio)
                        OutlinedTextField(
                            codigo, { codigo = it.trim() }, Modifier.fillMaxWidth(), singleLine = true,
                            label = { Text("Código da página") }, colors = campoCores(), textStyle = Texto.codigo.copy(color = c.texto),
                            trailingIcon = {
                                TextButton({ area.getText()?.text?.trim()?.let { codigo = it } }) { Text("Colar", style = Texto.rotulo, color = c.realce) }
                            },
                        )
                        erro?.let { Text(it, style = Texto.apoio, color = c.perigo) }
                        TextButton({ url?.let(abrir) }) { Text("Abrir o navegador de novo", style = Texto.rotulo, color = c.realce) }
                    }
                }
            }
        },
        confirmButton = {
            if (url != null) TextButton(
                {
                    enviando = true
                    erro = null
                    Hub.mandar(JSONObject().put("t", "loginCodigo").put("account", conta.id).put("codigo", codigo)) { er, r ->
                        enviando = false
                        if (er != null) erro = er
                        else {
                            aviso("Pronto: ${conta.nome} entrou${r?.optString("email")?.takeIf { it.isNotBlank() }?.let { " como $it" } ?: ""}.")
                            aoFechar()
                        }
                    }
                },
                enabled = codigo.length >= 8 && !enviando,
            ) { Text(if (enviando) "Conferindo…" else "Concluir", style = Texto.rotulo, color = c.realce) }
        },
        dismissButton = { TextButton(aoFechar) { Text("Cancelar", style = Texto.rotulo, color = c.realce) } },
    )
}

@Composable
private fun NovaConta(agentes: List<io.github.duckv.app.Agente>, aoFechar: () -> Unit, aoCriar: (String, String) -> Unit) {
    val c = cores
    var nome by remember { mutableStateOf("") }
    var agente by remember { mutableStateOf("claude") }
    AlertDialog(
        onDismissRequest = aoFechar,
        containerColor = c.elevada,
        title = { Text("Adicionar conta", style = Texto.titulo, color = c.texto) },
        text = {
            Column(Modifier.verticalScroll(rememberScrollState()), verticalArrangement = Arrangement.spacedBy(14.dp)) {
                Text("Qual agente esta conta usa?", style = Texto.rotulo, color = c.texto)
                // um agente por linha, com o icone, o nome e de quem e
                Column(Modifier.clip(FormaCartao).background(c.cartao)) {
                    agentes.forEachIndexed { i, ag ->
                        if (i > 0) Divisoria(Modifier.padding(start = 52.dp))
                        Row(
                            Modifier.fillMaxWidth().clickable(role = Role.RadioButton) { agente = ag.id }
                                .background(if (agente == ag.id) Color(ag.cor).copy(alpha = 0.14f) else Color.Transparent)
                                .padding(horizontal = 14.dp, vertical = 12.dp),
                            verticalAlignment = Alignment.CenterVertically,
                        ) {
                            AgenteIcone(ag, 24.dp)
                            Column(Modifier.weight(1f).padding(start = 14.dp)) {
                                Text(ag.nome, style = Texto.corpo.copy(fontWeight = FontWeight.Medium), color = c.texto)
                                Text(ag.empresa, style = Texto.pequeno, color = c.apoio)
                            }
                            androidx.compose.material3.RadioButton(agente == ag.id, { agente = ag.id }, colors = androidx.compose.material3.RadioButtonDefaults.colors(selectedColor = Color(ag.cor)))
                        }
                    }
                }
                OutlinedTextField(nome, { nome = it.take(30) }, Modifier.fillMaxWidth(), label = { Text("Nome da conta") }, singleLine = true, colors = campoCores())
                Text("O duckV cria uma pasta própria para a conta no computador e um atalho. Em seguida, você entra na conta pelo próprio celular.", style = Texto.pequeno, color = c.apoio)
            }
        },
        confirmButton = { TextButton({ aoCriar(nome.trim(), agente) }) { Text("Criar conta", style = Texto.rotulo, color = c.realce) } },
        dismissButton = { TextButton(aoFechar) { Text("Cancelar", style = Texto.rotulo, color = c.realce) } },
    )
}

/** Faixa de aviso do Material 3: cartao tonal com icone, titulo e explicacao. */
@Composable
fun Aviso(icone: androidx.compose.ui.graphics.vector.ImageVector?, titulo: String, texto: String, erro: Boolean, acao: (@Composable () -> Unit)? = null) {
    val c = cores
    val fundo = if (erro) c.erroCont else c.cartao
    val frente = if (erro) c.noErroCont else c.texto
    Column(Modifier.widthIn(max = 600.dp).fillMaxWidth().clip(FormaCartao).background(fundo).padding(16.dp)) {
        Row(horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            if (icone != null) Icon(icone, null, tint = frente, modifier = Modifier.size(20.dp))
            Column(Modifier.weight(1f)) {
                Text(titulo, style = Texto.rotulo, color = frente)
                Text(texto, style = Texto.apoio, color = if (erro) frente else c.apoio)
            }
        }
        if (acao != null) Box(Modifier.align(Alignment.End)) { acao() }
    }
}

@Composable
private fun Esqueleto() {
    val c = cores
    Cartao(Modifier.widthIn(max = 600.dp)) {
        Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Box(Modifier.fillMaxWidth(0.4f).height(20.dp).clip(RoundedCornerShape(6.dp)).background(c.elevada))
            Box(Modifier.fillMaxWidth().height(4.dp).clip(RoundedCornerShape(2.dp)).background(c.elevada))
            Box(Modifier.fillMaxWidth(0.7f).height(12.dp).clip(RoundedCornerShape(4.dp)).background(c.elevada))
        }
    }
}

/** Alguem precisa de voce: uma faixa que leva direto para la. */
@Composable
fun FaixaPede(texto: String, modifier: Modifier = Modifier, aoTocar: () -> Unit) {
    val c = cores
    Row(
        modifier.fillMaxWidth().clip(FormaCartao).background(c.invFundo)
            .clickable(role = Role.Button, onClick = aoTocar).heightIn(min = 48.dp).padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(Icons.Rounded.NotificationsActive, null, tint = c.invTexto, modifier = Modifier.size(20.dp))
        Text(texto, style = Texto.rotulo, color = c.invTexto, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f).padding(start = 12.dp))
        Text("Ver", style = Texto.rotulo, color = c.invTexto, modifier = Modifier.padding(start = 12.dp))
    }
}

/** Os limites da conta aberta: o estado, as janelas de 5 horas e da semana lado a lado, o ritmo e os tokens. */
@Composable
private fun CartaoConta(e: Estado, conta: Conta, agora: Long, modifier: Modifier) {
    val c = cores
    val cor = Color(conta.cor)
    val cinco = conta.cinco?.pct
    Column(modifier.fillMaxWidth().clip(FormaCartao).background(c.cartao).padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Row(verticalAlignment = Alignment.CenterVertically) {
            EstadoPilula(estadoDaConta(e, conta, agora), cor)
            val sub = conta.plano?.let { p -> "Plano ${p.replaceFirstChar { it.uppercase() }}" } ?: conta.email
            if (sub != null) Text(sub, style = Texto.pequeno, color = c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = androidx.compose.ui.text.style.TextAlign.End, modifier = Modifier.weight(1f).padding(start = 12.dp))
        }
        Row(horizontalArrangement = Arrangement.spacedBy(20.dp)) {
            Medidor("5 horas", conta.cinco, reinicio("five_hour", conta.cinco, conta, agora), cor, Modifier.weight(1f))
            Medidor("Semana", conta.semana, reinicio("seven_day", conta.semana, conta, agora), cor, Modifier.weight(1f))
        }
        for (r in listOfNotNull(ritmo(conta.cinco, JANELA_5H, agora), ritmo(conta.semana, JANELA_SEMANA, agora)?.takeIf { it.second }?.let { it.first.replace("acaba ", "a semana acaba ") to true })) {
            Text(r.first, style = Texto.pequeno.copy(fontWeight = if (r.second) FontWeight.Medium else FontWeight.Normal), color = if (r.second) c.realce else c.apoio)
        }
        if (cinco == null) Text(if (conta.semLogin) "A conta saiu do login. Entre de novo nela para ver o limite." else if (conta.agente == "claude" || conta.agente == "codex") "Aparece depois da primeira resposta nesta conta." else "O ${e.agente(conta.agente).nome} não informa limite de uso.", style = Texto.pequeno, color = c.apoio)
        val rodape = listOfNotNull(
            conta.tokens?.let { "${compacto(it.novos)} tokens em 5 h" + if (it.cr > 0) ", mais ${compacto(it.cr)} do cache" else "" },
            conta.lidoEm?.takeIf { cinco != null && agora - it > 5 * 60_000 }?.let { "Leitura de ${falta(agora - it)} atrás" },
        )
        for (t in rodape) Text(t, style = Texto.pequeno, color = c.apoio)
    }
}

/** Uma janela de limite: nome, quanto ja foi e quando reinicia. */
@Composable
private fun Medidor(rotulo: String, u: Uso?, quando: String, cor: Color, modifier: Modifier) {
    val c = cores
    val pct = u?.pct
    Column(modifier) {
        Text(rotulo, style = Texto.pequeno, color = c.apoio)
        Text(pct?.let { "${it.toInt()}%" } ?: "—", style = Texto.numero.copy(fontSize = 34.sp, lineHeight = 40.sp, letterSpacing = (-0.8).sp, fontWeight = FontWeight.Medium), color = if (pct == null) c.apoio else if (pct >= 100) c.perigo else c.texto)
        Celulas(100, (pct ?: 0.0).toInt().coerceIn(0, 100), cor, Modifier.padding(vertical = 6.dp), quenteDe = 80, altura = 6.dp)
        Text(quando, style = Texto.pequeno, color = c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/** Quando a janela reinicia, em texto curto para caber ao lado do numero. */
private fun reinicio(janela: String, u: Uso?, conta: Conta, agora: Long): String = when {
    u?.pct == null -> "sem leitura"
    u.resetsAt != null && u.resetsAt > agora -> {
        val resta = u.resetsAt - agora
        if (janela == "five_hour" || resta < 20 * 3600_000L) "reinicia às ${hora(u.resetsAt)}"
        else "reinicia ${diaDaSemana(u.resetsAt)}"
    }
    u.fresh -> "reiniciou" + (conta.reinicio?.takeIf { it.janela == janela }?.let { " às ${hora(it.em)}" }.orEmpty())
    else -> "reinício não informado"
}

/** O estado da conta numa pilula: ponto colorido e a frase. */
@Composable
private fun EstadoPilula(est: EstadoConta, cor: Color, modifier: Modifier = Modifier) {
    val c = cores
    val pede = est.bicho == "pede"
    val cansado = est.bicho == "cansado"
    Row(
        modifier.clip(CircleShape).background(if (pede) c.invFundo else c.fundo).padding(start = 10.dp, end = 12.dp, top = 5.dp, bottom = 5.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(8.dp).clip(CircleShape).background(if (pede) Laranja else if (cansado) c.perigo else if (est.acesa) cor else c.ok))
        Text(est.texto, style = Texto.pequeno.copy(fontWeight = FontWeight.Medium), color = if (pede) c.invTexto else c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(start = 8.dp))
    }
}

@Composable
fun PontoStatus(status: String, cor: Color) {
    val c = cores
    val corPonto = when (status) {
        "working" -> cor
        "waiting" -> c.realce
        "error" -> c.perigo
        "ended" -> c.vazio
        else -> c.ok
    }
    Box(Modifier.size(10.dp).clip(CircleShape).background(corPonto))
}

/** Uma conversa na lista: o pato, o titulo e o que ela faz agora. O anel do contexto so aparece quando ele esta perto do fim. */
@Composable
@OptIn(ExperimentalFoundationApi::class)
private fun LinhaSessao(s: Sessao, conta: Conta, comConta: Boolean, agora: Long, aoSegurar: () -> Unit, aoTocar: () -> Unit) {
    val c = cores
    val cor = Color(conta.cor)
    val pede = s.precisa
    val frente = if (pede) c.invTexto else c.texto
    Row(
        (if (pede) Modifier.padding(vertical = 4.dp) else Modifier).fillMaxWidth().clip(FormaCartao).background(if (pede) c.invFundo else Color.Transparent)
            .combinedClickable(role = Role.Button, onClickLabel = "Abrir a conversa", onLongClickLabel = "Ações rápidas", onLongClick = aoSegurar, onClick = aoTocar)
            .heightIn(min = 68.dp).padding(horizontal = if (pede) 12.dp else 4.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        // o pato da conta diz de quem e a conversa e o que ela faz: bate as asas, cochila, pula
        Pato(bichoDaSessao(s), "calmo", cor, Modifier.size(44.dp), andar = false, tocavel = false, tipo = conta.pato)
        Column(Modifier.weight(1f).padding(start = 14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(s.titulo, style = Texto.corpo.copy(fontWeight = FontWeight.SemiBold), color = frente, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                // trabalhando, ha quanto tempo no turno; parada, quando foi a ultima novidade
                val quando = s.turno?.takeIf { s.status == "working" && it.fim == null }?.let { falta(agora - it.em) } ?: s.atualizado.takeIf { it > 0 }?.let { haQuanto(it, agora) }
                if (quando != null) Text(quando, style = Texto.pequeno, color = if (pede) c.invApoio else c.apoio, modifier = Modifier.padding(start = 8.dp))
            }
            val faz = if (s.status == "working" && !pede) atividadeDe(s).let { (t, d) -> if (d.isEmpty()) t else "$t: $d" } else oQueFaz(s)
            Text(
                faz, style = Texto.apoio, color = if (pede) c.invApoio else c.apoio,
                maxLines = if (pede) 2 else 1, overflow = TextOverflow.Ellipsis,
            )
            if (comConta) Text(conta.nome, style = Texto.pequeno, color = if (pede) c.invApoio else c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 2.dp))
        }
        if (temSelo(s.origem)) Icon(iconeOrigem(s.origem), nomeOrigem(s.origem), Modifier.padding(start = 10.dp).size(20.dp), tint = if (pede) c.invApoio else c.apoio)
        else s.ctx?.pct?.takeIf { it >= 80 }?.let { AnelPequeno(it, if (pede) c.invTexto else cor, Modifier.padding(start = 10.dp)) }
    }
}

/** Anel curto do contexto da conversa, com o percentual dentro. */
@Composable
private fun AnelPequeno(pct: Double, cor: Color, modifier: Modifier = Modifier) {
    val c = cores
    val p = pct.coerceIn(0.0, 100.0).toFloat()
    val arco = if (p >= 90f) c.perigo else cor
    Box(modifier.size(36.dp).semantics { contentDescription = "Contexto em ${p.toInt()}%" }, contentAlignment = Alignment.Center) {
        androidx.compose.foundation.Canvas(Modifier.fillMaxSize()) {
            val traco = 3.dp.toPx()
            val inset = traco / 2
            val area = androidx.compose.ui.geometry.Size(size.width - traco, size.height - traco)
            val tl = androidx.compose.ui.geometry.Offset(inset, inset)
            val estilo = androidx.compose.ui.graphics.drawscope.Stroke(traco, cap = androidx.compose.ui.graphics.StrokeCap.Round)
            drawArc(arco.copy(alpha = 0.2f), 0f, 360f, false, tl, area, style = estilo)
            if (p > 0f) drawArc(arco, -90f, 360f * p / 100f, false, tl, area, style = estilo)
        }
        Text("${p.toInt()}", style = Texto.pequeno.copy(fontSize = 11.sp, fontWeight = FontWeight.Medium), color = c.texto)
    }
}
