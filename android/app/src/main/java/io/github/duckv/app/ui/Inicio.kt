package io.github.duckv.app.ui

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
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
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.pager.HorizontalPager
import androidx.compose.foundation.pager.rememberPagerState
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
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.runtime.snapshotFlow
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.foundation.relocation.bringIntoViewRequester
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.layout.onGloballyPositioned
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.material.icons.rounded.KeyboardArrowDown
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

/** O logo: "duck" na letra do app e o V em pixels, na cor da marca. */
@Composable
fun Logo(modifier: Modifier = Modifier, tamanho: Int = 22) {
    Row(modifier) {
        // as duas partes na mesma linha de base: o V em pixels pousa no chao do "duck"
        Text("duck", style = Texto.marca.copy(fontSize = tamanho.sp, fontWeight = FontWeight.Medium, letterSpacing = (-0.2).sp), color = cores.texto, modifier = Modifier.alignByBaseline())
        Text("V", style = Texto.marca.copy(fontFamily = Pixel, fontSize = (tamanho * 1.12f).sp, lineHeight = (tamanho * 1.12f).sp), color = cores.primario, modifier = Modifier.alignByBaseline().padding(start = 1.dp))
    }
}

@OptIn(ExperimentalFoundationApi::class)
@Composable
fun Inicio(
    e: Estado?,
    ligado: Boolean?,
    pato: String,
    aoAbrirSessao: (String) -> Unit,
    aoNova: (String?) -> Unit,
    aoOpcoes: () -> Unit,
    aoVerTela: (Sessao) -> Unit,
    aoHistorico: (String) -> Unit = {},
    aoComputador: () -> Unit = {},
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
    val pager = rememberPagerState { contas.size }
    val escopo = rememberCoroutineScope()
    var criando by remember { mutableStateOf(false) }
    var verArquivos by remember { mutableStateOf(false) }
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
    // Volta para a ultima conta vista; so na primeira abertura do app pula para a que precisa de voce.
    LaunchedEffect(e != null) {
        if (e == null) return@LaunchedEffect
        val pede = if (Hub.pulouPede) -1 else contas.indexOfFirst { estadoDaConta(e, it, agora).bicho == "pede" }
        Hub.pulouPede = true
        val i = if (pede >= 0) pede else contas.indexOfFirst { it.id == Hub.contaVista }
        if (i > 0) pager.scrollToPage(i)
        snapshotFlow { pager.currentPage }.collect { p -> Hub.estado.value?.contas?.getOrNull(p)?.id?.let { Hub.contaVista = it } }
    }

    // equipe aberta agora: vai para a pagina de uma conta dela, onde o cartao da equipe aparece
    val focoEquipe by Hub.equipeFoco.collectAsState()
    // (as sessoes da equipe podem chegar do computador um pouco depois da resposta)
    val membros = focoEquipe?.let { eq -> e?.sessoes?.filter { it.equipe?.id == eq }?.map { it.conta }?.distinct() }.orEmpty()
    LaunchedEffect(focoEquipe, membros) {
        if (membros.isEmpty() || contas.getOrNull(pager.currentPage)?.id in membros) return@LaunchedEffect
        val i = contas.indexOfFirst { it.id in membros }
        if (i >= 0) pager.animateScrollToPage(i)
    }
    Box(Modifier.fillMaxSize().background(c.fundo)) {
        Column(Modifier.fillMaxSize()) {
            // barra do app: logo e opcoes
            Row(
                Modifier.fillMaxWidth().statusBarsPadding().height(64.dp).padding(start = 16.dp, end = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Logo(Modifier.weight(1f))
                // conta aberta: uma pilula compacta no canto (pato, nome e seta); o menu traz todas as contas
                if (e != null && contas.isNotEmpty()) {
                    SeletorConta(e, contas, pager.currentPage, agora, Modifier.padding(end = 2.dp), aoNovaConta = { criando = true }) { i ->
                        escopo.launch { pager.animateScrollToPage(i) }
                    }
                }
                // arquivos que o computador mandou; o ponto conta os que ainda nao foram baixados
                if (e != null) {
                    androidx.compose.runtime.LaunchedEffect(Unit) { Baixados.carregar(ctx) }
                    val baixados by Baixados.estado.collectAsState()
                    val novos = e.arquivos.count { baixados[it.id] == null }
                    IconButton({ verArquivos = true }) {
                        androidx.compose.material3.BadgedBox(badge = {
                            if (novos > 0) androidx.compose.material3.Badge(containerColor = c.primario, contentColor = c.noPrimario) { Text("$novos") }
                        }) { Icon(Icons.Outlined.Download, if (novos > 0) "Arquivos do computador, $novos novos" else "Arquivos do computador", tint = c.apoio) }
                    }
                }
                // a tela do computador ao vivo; o ponto avisa que um agente a esta usando
                val pc = e?.computador
                if (pc?.ok == true) IconButton(aoComputador) {
                    androidx.compose.material3.BadgedBox(badge = { if (pc.uso != null) androidx.compose.material3.Badge(containerColor = c.primario) }) {
                        Icon(Icons.Outlined.DesktopWindows, if (pc.uso != null) "Tela do computador, em uso por um agente" else "Tela do computador", tint = c.apoio)
                    }
                }
                IconButton(aoOpcoes) { Icon(Icons.Outlined.Settings, "Opções", tint = c.apoio) }
            }

            if (ligado != true) Box(Modifier.padding(horizontal = 16.dp, vertical = 4.dp)) {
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
            if (nova != null && !adiou) Box(Modifier.padding(horizontal = 16.dp, vertical = 4.dp)) {
                CartaoAtualizacao(nova, pato, { Atualizacao.folha.value = true }) {
                    Atualizacao.adiar(ctx, nova)
                    adiou = true
                }
            }
            if (e?.demo == true) Box(Modifier.padding(horizontal = 16.dp, vertical = 4.dp)) {
                Aviso(null, "Modo demonstração", "As contas, as sessões e os números desta tela são de mentira.", erro = false)
            }
            // sem o computador: o que esta na nuvem continua rodando; o celular mostra a ultima lista e leva ao app Claude
            if (ligado == false) PainelNuvemSemComputador(Modifier.padding(start = 16.dp, end = 16.dp, top = 12.dp, bottom = 8.dp))
            if (e == null) {
                if (ligado != false) Column(Modifier.padding(16.dp)) { Esqueleto() }
                return@Column
            }

            if (e.computador?.uso != null) FaixaTela(e, aoComputador, Modifier.padding(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 8.dp))

            // o patinho do lobby: bom dia, boa tarde ou boa noite, e como o bando esta
            Saudacao(e, agora, pato, Modifier.padding(start = 12.dp, end = 16.dp, top = 2.dp, bottom = 10.dp))

            // contas: uma fileira de chips, cada um com o patinho da conta; deslizar a tela tambem troca
            // outra conta pedindo voce: aparece em cima, no tom de "precisa de voce", a um toque
            val outras = contas.withIndex().filter { (i, o) -> i != pager.currentPage && estadoDaConta(e, o, agora).bicho == "pede" }
            if (outras.isNotEmpty()) {
                val nomes = outras.map { it.value.nome }
                Row(
                    Modifier.padding(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 4.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(c.invFundo)
                        .clickable(role = Role.Button) { escopo.launch { pager.animateScrollToPage(outras.first().index) } }
                        .heightIn(min = 48.dp).padding(horizontal = 16.dp, vertical = 10.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Icon(Icons.Rounded.NotificationsActive, null, tint = c.invTexto, modifier = Modifier.size(20.dp))
                    Text(
                        if (nomes.size == 1) "${nomes[0]} precisa de você" else "${nomes.dropLast(1).joinToString(", ")} e ${nomes.last()} precisam de você",
                        style = Texto.rotulo, color = c.invTexto, maxLines = 2, overflow = TextOverflow.Ellipsis,
                        modifier = Modifier.weight(1f).padding(start = 12.dp),
                    )
                    Text("Ver", style = Texto.rotulo, color = c.invTexto, modifier = Modifier.padding(start = 12.dp))
                }
            }

            // sessoes que estavam abertas quando o duckV desligou: retomar continua cada conversa
            if (e.retomaveis.isNotEmpty()) FaixaRetomar(e, Modifier.padding(start = 16.dp, end = 16.dp, top = 4.dp, bottom = 4.dp))

            HorizontalPager(pager, Modifier.fillMaxSize(), key = { contas.getOrNull(it)?.id ?: it }, beyondViewportPageCount = 1) { i ->
                val conta = contas.getOrNull(i) ?: return@HorizontalPager
                val rolagem = rememberScrollState()
                val rolou by androidx.compose.animation.core.animateFloatAsState(if (rolagem.value > 4) 1f else 0f, label = "borda")
                Box(Modifier.fillMaxSize()) {
                Column(
                    Modifier.fillMaxSize().verticalScroll(rolagem).padding(top = 8.dp, bottom = 104.dp).navigationBarsPadding(),
                ) {
                    CartaoConta(e, conta, agora, pato, Modifier.padding(horizontal = 16.dp))
                    // conta sem login: um toque para entrar, sem abrir o computador
                    if (!conta.instalado) Aviso(
                        null, "${e.agente(conta.agente).nome} não está instalado",
                        "Rode o instalador do duckV de novo no computador, ou instale com npm install -g.", erro = true,
                    )
                    if ((conta.email == null || conta.semLogin) && conta.instalado && e.host.disponivel && !e.demo) Botao(
                        "Entrar nesta conta", { entrando = conta },
                        Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, top = 12.dp), Icons.AutoMirrored.Rounded.Login, Peso.Principal,
                    )
                    // equipes desta conta: os patos de todas as contas juntos, acima das sessoes
                    val foco by Hub.equipeFoco.collectAsState()
                    for ((eqId, membros) in equipesVivas(e).filter { (_, ss) -> ss.any { it.conta == conta.id } }.take(2)) {
                        val trazer = remember { androidx.compose.foundation.relocation.BringIntoViewRequester() }
                        LaunchedEffect(foco, eqId) {
                            if (foco != eqId) return@LaunchedEffect
                            delay(250)
                            trazer.bringIntoView()
                            Hub.equipeFoco.value = null
                        }
                        CartaoEquipe(
                            e, membros, pato,
                            Modifier.padding(start = 16.dp, end = 16.dp, top = 12.dp).bringIntoViewRequester(trazer),
                        ) { aoAbrirSessao(it) }
                    }
                    val minhas = e.sessoes.filter { it.conta == conta.id }
                    val ss = minhas.sortedWith(compareByDescending<Sessao> { it.precisa }.thenByDescending { it.status == "working" }.thenBy { it.inicio })
                    // cabecalho das sessoes, com a contagem e o atalho para todas as conversas
                    Row(Modifier.fillMaxWidth().padding(start = 20.dp, end = 8.dp, top = 24.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                        Text("Sessões", style = Texto.secao, color = c.apoio)
                        if (ss.isNotEmpty()) Text(
                            "${ss.size}", style = Texto.pequeno.copy(fontWeight = FontWeight.Medium), color = c.apoio,
                            modifier = Modifier.padding(start = 8.dp).clip(CircleShape).background(c.cartaoAlto).padding(horizontal = 8.dp, vertical = 1.dp),
                        )
                        Box(Modifier.weight(1f))
                        TextButton({ aoHistorico(conta.id) }) {
                            Icon(Icons.Rounded.History, null, tint = c.realce, modifier = Modifier.size(18.dp))
                            Text("Todas as conversas", style = Texto.rotulo, color = c.realce, modifier = Modifier.padding(start = 6.dp))
                        }
                    }
                    if (temPedidos(minhas)) Box(Modifier.padding(horizontal = 16.dp, vertical = 4.dp)) { Pedidos(e, minhas, aoVerTela) }
                    Column(Modifier.padding(horizontal = 16.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(c.cartao).padding(vertical = 4.dp)) {
                        if (ss.isEmpty()) {
                            // estado vazio: o computador em pixels e o proximo passo
                            Column(Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 22.dp), horizontalAlignment = Alignment.CenterHorizontally) {
                                PixelArte(NOTEBOOK, Modifier.size(64.dp), mapOf('#' to c.texto, 'o' to c.elevada, 'b' to c.apoio, 'm' to Color(conta.cor)))
                                Text("Nenhuma sessão aberta", style = Texto.rotulo, color = c.texto, modifier = Modifier.padding(top = 12.dp))
                                Text(
                                    if (e.host.disponivel) "Diga embaixo o que você quer fazer, ou continue uma conversa antiga em Todas as conversas."
                                    else "Abra o atalho ${conta.id} no computador.",
                                    style = Texto.apoio, color = c.apoio, textAlign = androidx.compose.ui.text.style.TextAlign.Center, modifier = Modifier.padding(top = 4.dp),
                                )
                            }
                        }
                        for (s in ss) LinhaSessao(s, Color(conta.cor), agora) { aoAbrirSessao(s.id) }
                    }
                    if (!podeAvisar) Box(Modifier.padding(16.dp)) {
                        Aviso(Icons.Rounded.NotificationsActive, "Avisos desligados", "Ative para saber quando uma conta pedir permissão, terminar ou reiniciar o limite.", erro = false) {
                            TextButton({ if (Build.VERSION.SDK_INT >= 33) pedir.launch(Manifest.permission.POST_NOTIFICATIONS) }) { Text("Ativar avisos", style = Texto.rotulo, color = c.realce) }
                        }
                    }
                    if (!e.host.disponivel) {
                        Text("Abrir sessões pelo celular está desligado: o computador não conseguiu carregar o terminal virtual. Rode a instalação de novo.", style = Texto.apoio, color = c.apoio, modifier = Modifier.padding(16.dp))
                    }
                }
                    // borda de cima: linha fina e um esmaecido curto, so depois de rolar
                    Box(
                        Modifier.fillMaxWidth().height(14.dp).graphicsLayer { alpha = rolou }
                            .background(androidx.compose.ui.graphics.Brush.verticalGradient(listOf(c.fundo, c.fundo.copy(alpha = 0f)))),
                    )
                    Box(Modifier.fillMaxWidth().height(1.dp).graphicsLayer { alpha = rolou }.background(c.linha))
                }
            }
        }
        // a acao principal da tela
        if (e != null && e.host.disponivel && contas.isNotEmpty()) {
            // a caixa de mensagem do comeco: abre a tela que escolhe pasta e modelo e ja recebe o texto
            val forma = RoundedCornerShape(26.dp)
            Box(
                Modifier.align(Alignment.BottomCenter).fillMaxWidth()
                    .background(androidx.compose.ui.graphics.Brush.verticalGradient(0f to c.fundo.copy(alpha = 0f), 0.35f to c.fundo, 1f to c.fundo))
                    .navigationBarsPadding().padding(start = 16.dp, end = 16.dp, top = 24.dp, bottom = 12.dp),
                contentAlignment = Alignment.Center,
            ) {
                Row(
                    Modifier.widthIn(max = 600.dp).fillMaxWidth().clip(forma).background(if (c.escuro) c.cartao else c.superficie).border(1.dp, c.linha, forma)
                        .clickable(role = Role.Button, onClickLabel = "Abrir sessão") { aoNova(contas.getOrNull(pager.currentPage)?.id) }
                        .heightIn(min = 56.dp).padding(start = 20.dp, end = 8.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Text("O que vamos fazer?", style = Texto.corpo, color = c.apoio, modifier = Modifier.weight(1f))
                    Box(Modifier.size(40.dp).clip(CircleShape).background(c.primario), contentAlignment = Alignment.Center) {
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
                            val i = Hub.estado.value?.contas?.indexOfFirst { it.id == id } ?: -1
                            if (i >= 0) pager.animateScrollToPage(i)
                            entrando = Hub.estado.value?.contas?.find { it.id == id } // ja oferece a entrada na conta nova
                        }
                    }
                }
            },
        )
    }
}

/**
 * Seletor de conta: um cartao tonal com o patinho, o nome, o agente e o limite da conta aberta.
 * Abre um painel com todas as contas, cada uma com o pato, o estado e um medidor curto do limite de 5 horas;
 * a aberta fica em pessego, e o rodape adiciona uma conta. A seta gira ao abrir.
 */
@Composable
private fun SeletorConta(e: Estado, contas: List<Conta>, atual: Int, agora: Long, modifier: Modifier, aoNovaConta: () -> Unit, aoEscolher: (Int) -> Unit) {
    val c = cores
    val conta = contas.getOrNull(atual) ?: return
    val est = estadoDaConta(e, conta, agora)
    var aberto by remember { mutableStateOf(false) }
    val giro by androidx.compose.animation.core.animateFloatAsState(if (aberto) 180f else 0f, androidx.compose.animation.core.tween(220), label = "seta")
    // outra conta precisa de voce: a pilula avisa com um ponto, mesmo fechada
    val outraPede = contas.withIndex().any { (i, o) -> i != atual && estadoDaConta(e, o, agora).bicho == "pede" }
    Box(modifier) {
        Row(
            Modifier.clip(CircleShape).background(if (aberto) c.elevada else c.cartao)
                .clickable(role = Role.DropdownList, onClickLabel = "Trocar de conta") { aberto = true }
                .semantics { contentDescription = "Conta: ${conta.nome}, ${est.texto}${if (outraPede) ". Outra conta precisa de você" else ""}" }
                .height(40.dp).padding(start = 4.dp, end = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(Modifier.size(32.dp).clip(CircleShape).background(c.fundo), contentAlignment = Alignment.Center) {
                Pato(est.bicho, "parado", Color(conta.cor), Modifier.size(width = 30.dp, height = 24.dp), andar = false, tocavel = false, tipo = conta.pato)
            }
            Text(
                conta.nome, style = Texto.rotulo, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis,
                modifier = Modifier.padding(start = 8.dp).widthIn(max = 112.dp),
            )
            if (outraPede) Box(Modifier.padding(start = 6.dp).size(8.dp).clip(CircleShape).background(c.perigo))
            Icon(Icons.Rounded.KeyboardArrowDown, null, tint = c.apoio, modifier = Modifier.padding(start = 2.dp).size(20.dp).graphicsLayer { rotationZ = giro })
        }
        androidx.compose.material3.DropdownMenu(
            aberto, { aberto = false },
            Modifier.width(328.dp).padding(horizontal = 8.dp),
            offset = androidx.compose.ui.unit.DpOffset(0.dp, 6.dp),
            shape = RoundedCornerShape(20.dp), containerColor = c.elevada,
        ) {
            Text("Contas", style = Texto.secao, color = c.apoio, modifier = Modifier.padding(start = 12.dp, top = 4.dp, bottom = 8.dp))
            contas.forEachIndexed { i, o ->
                LinhaConta(e, o, agora, i == atual) {
                    aberto = false
                    aoEscolher(i)
                }
            }
            androidx.compose.material3.HorizontalDivider(Modifier.padding(horizontal = 12.dp, vertical = 6.dp), color = c.linha)
            Row(
                Modifier.fillMaxWidth().clip(RoundedCornerShape(12.dp))
                    .clickable(role = Role.Button) { aberto = false; aoNovaConta() }
                    .heightIn(min = 52.dp).padding(horizontal = 12.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Box(Modifier.size(36.dp).clip(CircleShape).background(c.fundo), contentAlignment = Alignment.Center) {
                    Icon(Icons.Rounded.Add, null, tint = c.realce, modifier = Modifier.size(20.dp))
                }
                Text("Adicionar conta", style = Texto.rotulo, color = c.texto, modifier = Modifier.padding(start = 14.dp))
            }
        }
    }
}


/** Uma conta no painel do seletor: pato, nome, agente e estado, e a direita o limite de 5 horas com um medidor curto. */
@Composable
private fun LinhaConta(e: Estado, o: Conta, agora: Long, marcada: Boolean, aoEscolher: () -> Unit) {
    val c = cores
    val eo = estadoDaConta(e, o, agora)
    val pede = eo.bicho == "pede"
    val pct = o.cinco?.pct
    Row(
        Modifier.fillMaxWidth().padding(vertical = 2.dp).clip(RoundedCornerShape(14.dp))
            .background(if (marcada) c.marcado else Color.Transparent)
            .clickable(role = Role.RadioButton, onClickLabel = "Abrir ${o.nome}", onClick = aoEscolher)
            .semantics { selected = marcada }
            .heightIn(min = 64.dp).padding(start = 8.dp, end = 12.dp, top = 8.dp, bottom = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Pato(eo.bicho, "parado", Color(o.cor), Modifier.size(width = 46.dp, height = 36.dp), andar = false, tocavel = false, tipo = o.pato)
        Column(Modifier.weight(1f).padding(start = 10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(o.nome, style = Texto.conta, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                if (pede) Box(Modifier.padding(start = 8.dp).size(8.dp).clip(CircleShape).background(c.perigo))
            }
            Row(verticalAlignment = Alignment.CenterVertically) {
                AgenteIcone(e.agente(o.agente), 12.dp, Modifier.padding(end = 6.dp))
                Text(
                    "${e.agente(o.agente).curto} · ${if (o.semLogin) "saiu do login" else eo.texto}", style = Texto.pequeno,
                    color = when { pede -> c.realce; eo.bicho == "cansado" -> c.perigo; else -> c.apoio },
                    maxLines = 1, overflow = TextOverflow.Ellipsis,
                )
            }
        }
        Column(Modifier.padding(start = 12.dp).width(52.dp), horizontalAlignment = Alignment.End) {
            Text(
                if (pct != null) "${pct.toInt()}%" else "—", style = Texto.rotulo,
                color = when { pct != null && pct >= 100 -> c.perigo; else -> c.texto },
            )
            Celulas(100, (pct ?: 0.0).toInt().coerceIn(0, 100), Color(o.cor), Modifier.padding(top = 4.dp), quenteDe = 80, altura = 4.dp)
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
                Column(Modifier.clip(RoundedCornerShape(16.dp)).background(c.cartao)) {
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
    Column(Modifier.widthIn(max = 600.dp).fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(fundo).padding(16.dp)) {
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

/**
 * A conta em destaque: nome e agente no topo, a pista onde o pato vive (ele anda de ponta a ponta
 * enquanto a conta trabalha), o estado escrito, o limite de 5 horas grande e, embaixo, semana e tokens.
 */
@Composable
private fun CartaoConta(e: Estado, conta: Conta, agora: Long, pato: String, modifier: Modifier) {
    val c = cores
    val cor = Color(conta.cor)
    val est = estadoDaConta(e, conta, agora)
    val cinco = conta.cinco?.pct
    Column(modifier.fillMaxWidth().clip(RoundedCornerShape(16.dp)).background(c.cartao).padding(bottom = 16.dp)) {
        val sub = listOfNotNull(conta.email, conta.plano?.let { p -> "Plano ${p.replaceFirstChar { it.uppercase() }}" }).joinToString(" · ")
        if (sub.isNotEmpty()) Text(sub, style = Texto.pequeno, color = c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 14.dp))

        // a pista: o chao de pixels na cor da conta e o pato em cima; um toque e ele reage
        if (pato != "nenhum") Box(Modifier.fillMaxWidth().padding(start = 12.dp, end = 12.dp, top = 8.dp).height(78.dp)) {
            Chao(cor, Modifier.align(Alignment.BottomCenter).fillMaxWidth())
            Pato(est.bicho, pato, cor, Modifier.align(Alignment.BottomCenter).fillMaxWidth().height(72.dp).padding(bottom = 3.dp), andar = true, tipo = conta.pato)
        }
        EstadoPilula(est, cor, Modifier.padding(start = 16.dp, top = 10.dp))

        Row(Modifier.padding(start = 16.dp, end = 16.dp, top = 16.dp), verticalAlignment = Alignment.Bottom) {
            if (cinco == null) {
                Text("—", style = Texto.numero.copy(fontSize = 52.sp, lineHeight = 56.sp), color = c.apoio)
            } else {
                Text("${cinco.toInt()}", style = Texto.numero.copy(fontSize = 52.sp, lineHeight = 56.sp, letterSpacing = (-1.5).sp), color = if (cinco >= 100) c.perigo else c.texto)
                Text("%", style = Texto.titulo, color = c.apoio, modifier = Modifier.padding(start = 2.dp, bottom = 8.dp))
            }
            Column(Modifier.weight(1f).padding(start = 16.dp, bottom = 8.dp), horizontalAlignment = Alignment.End) {
                Text("limite de 5 horas", style = Texto.pequeno, color = c.apoio)
                Text(reinicio("five_hour", conta.cinco, conta, agora, curto = true), style = Texto.rotulo, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
        }
        Celulas(100, (cinco ?: 0.0).toInt().coerceIn(0, 100), cor, Modifier.padding(start = 16.dp, end = 16.dp, top = 4.dp), quenteDe = 80, altura = 6.dp)
        for (r in listOfNotNull(ritmo(conta.cinco, JANELA_5H, agora), ritmo(conta.semana, JANELA_SEMANA, agora)?.takeIf { it.second }?.let { it.first.replace("acaba ", "a semana acaba ") to true })) {
            Text(r.first, style = Texto.pequeno.copy(fontWeight = if (r.second) FontWeight.Medium else FontWeight.Normal), color = if (r.second) c.realce else c.apoio, modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 8.dp))
        }
        if (cinco == null) Text(if (conta.semLogin) "A conta saiu do login. Entre de novo nela para ver o limite." else if (conta.agente == "claude" || conta.agente == "codex") "Aparece depois da primeira resposta nesta conta." else "O ${e.agente(conta.agente).nome} não informa limite de uso.", style = Texto.pequeno, color = c.apoio, modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 8.dp))

        Row(Modifier.padding(start = 12.dp, end = 12.dp, top = 16.dp).height(androidx.compose.foundation.layout.IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Bloco("Semana", conta.semana?.pct?.let { "${it.toInt()}%" } ?: "—", reinicio("seven_day", conta.semana, conta, agora, curto = true), Modifier.weight(1f).fillMaxHeight()) {
                Celulas(100, (conta.semana?.pct ?: 0.0).toInt().coerceIn(0, 100), cor, Modifier.padding(top = 8.dp), quenteDe = 80, altura = 4.dp)
            }
            Bloco(
                "Tokens em 5 h", conta.tokens?.let { compacto(it.novos) } ?: "—",
                conta.tokens?.takeIf { it.cr > 0 }?.let { "${compacto(it.cr)} do cache" } ?: "sem leitura ainda",
                Modifier.weight(1f).fillMaxHeight(),
            )
        }
        conta.lidoEm?.takeIf { conta.cinco?.pct != null && agora - it > 5 * 60_000 }?.let {
            Text("Leitura de ${falta(agora - it)} atrás", style = Texto.pequeno, color = c.apoio, modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 10.dp))
        }
    }
}

/** Quando a janela reinicia, em texto curto para caber ao lado do numero. */
private fun reinicio(janela: String, u: Uso?, conta: Conta, agora: Long, curto: Boolean): String = when {
    u?.pct == null -> "sem leitura"
    u.resetsAt != null && u.resetsAt > agora -> {
        val resta = u.resetsAt - agora
        if (janela == "five_hour" || resta < 20 * 3600_000L) "reinicia às ${hora(u.resetsAt)}" + if (curto) "" else ", em ${falta(resta)}"
        else "reinicia ${diaDaSemana(u.resetsAt)}"
    }
    u.fresh -> "reiniciou" + (conta.reinicio?.takeIf { it.janela == janela }?.let { " às ${hora(it.em)}" }.orEmpty())
    else -> "reinício não informado"
}

/** Bloco claro dentro do cartao da conta: rotulo, numero e uma linha de apoio. */
@Composable
private fun Bloco(rotulo: String, valor: String, apoio: String, modifier: Modifier, extra: @Composable () -> Unit = {}) {
    val c = cores
    Column(modifier.clip(RoundedCornerShape(12.dp)).background(c.fundo).padding(horizontal = 14.dp, vertical = 12.dp)) {
        Text(rotulo, style = Texto.pequeno, color = c.apoio)
        Text(valor, style = Texto.titulo.copy(fontWeight = FontWeight.Medium), color = c.texto, modifier = Modifier.padding(top = 2.dp))
        extra()
        Text(apoio, style = Texto.pequeno, color = c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 6.dp))
    }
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
        Box(Modifier.size(8.dp).clip(CircleShape).background(if (pede) c.realce else if (cansado) c.perigo else if (est.acesa) cor else c.ok))
        Text(est.texto, style = Texto.pequeno.copy(fontWeight = FontWeight.Medium), color = if (pede) c.invTexto else c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(start = 8.dp))
    }
}

/** O chao de pixels onde o pato pisa: tijolinhos na cor da conta, sumindo nas pontas. */
@Composable
fun Chao(cor: Color, modifier: Modifier) {
    androidx.compose.foundation.Canvas(modifier.height(6.dp)) {
        val lado = 3.dp.toPx()
        val n = (size.width / lado).toInt()
        for (i in 0 until n) {
            val meio = 1f - kotlin.math.abs(i - n / 2f) / (n / 2f)
            drawRect(cor.copy(alpha = 0.15f + 0.55f * meio), androidx.compose.ui.geometry.Offset(i * lado, 0f), androidx.compose.ui.geometry.Size(lado - 0.5f, lado))
            if (i % 2 == 0) drawRect(cor.copy(alpha = 0.08f + 0.25f * meio), androidx.compose.ui.geometry.Offset(i * lado, lado), androidx.compose.ui.geometry.Size(lado - 0.5f, lado))
        }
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

/**
 * Sessao como item de lista do Material 3: avatar com a inicial e o selo de estado, titulo, o que ela faz agora
 * (com o estado escrito) e, a direita, o anel do contexto. Quem precisa de voce ganha a linha em pessego.
 */
@Composable
private fun LinhaSessao(s: Sessao, cor: Color, agora: Long, aoTocar: () -> Unit) {
    val c = cores
    val pede = s.precisa
    val frente = if (pede) c.invTexto else c.texto
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 6.dp, vertical = 2.dp).clip(RoundedCornerShape(12.dp))
            .background(if (pede) c.invFundo else Color.Transparent)
            .clickable(role = Role.Button, onClickLabel = "Abrir a conversa", onClick = aoTocar)
            .heightIn(min = 68.dp).padding(start = 10.dp, end = 12.dp, top = 10.dp, bottom = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        // avatar tingido com a cor da conta; o selo no canto diz o estado
        Box(Modifier.size(44.dp)) {
            Box(
                Modifier.fillMaxSize().clip(CircleShape)
                    .background(if (pede) c.fundo else cor.copy(alpha = if (c.escuro) 0.24f else 0.18f).compositeOver(c.cartao)),
                contentAlignment = Alignment.Center,
            ) {
                // o patinho da conta no lugar de uma letra: e o que da identidade ao duckV
                Pato(
                    estado = if (pede) "pede" else if (s.status == "working") "trabalha" else if (!s.viva) "dorme" else "parado",
                    modo = "calmo", cor = cor, modifier = Modifier.size(34.dp), andar = false, tocavel = false,
                )
            }
            Box(
                Modifier.align(Alignment.BottomEnd).size(14.dp).clip(CircleShape).background(if (pede) c.invFundo else c.cartao).padding(2.dp),
                contentAlignment = Alignment.Center,
            ) { PontoStatus(s.status, cor) }
        }
        Column(Modifier.weight(1f).padding(start = 14.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Text(s.titulo, style = Texto.corpo.copy(fontWeight = FontWeight.Medium), color = frente, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                // trabalhando, ha quanto tempo no turno; parada, quando foi a ultima novidade
                val quando = s.turno?.takeIf { s.status == "working" && it.fim == null }?.let { falta(agora - it.em) } ?: s.atualizado.takeIf { it > 0 }?.let { haQuanto(it, agora) }
                if (quando != null) Text(quando, style = Texto.pequeno, color = if (pede) c.invApoio else c.apoio, modifier = Modifier.padding(start = 8.dp))
            }
            val faz = if (s.status == "working" && !pede) atividadeDe(s).let { (t, d) -> if (d.isEmpty()) t else "$t: $d" } else oQueFaz(s)
            Text(
                faz, style = Texto.apoio, color = if (pede) c.invApoio else c.apoio,
                maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 1.dp),
            )
            val extras = extrasDaSessao(s)
            if (extras.isNotEmpty()) Text(extras, style = Texto.pequeno, color = if (pede) c.invApoio else c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 2.dp))
        }
        if (temSelo(s.origem)) Icon(iconeOrigem(s.origem), nomeOrigem(s.origem), Modifier.padding(start = 10.dp).size(20.dp), tint = if (pede) c.invApoio else c.apoio)
        else s.ctx?.pct?.let { AnelPequeno(it, if (pede) c.invTexto else cor, Modifier.padding(start = 10.dp)) }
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
