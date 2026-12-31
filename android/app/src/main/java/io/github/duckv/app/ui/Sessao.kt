package io.github.duckv.app.ui

import kotlinx.coroutines.launch
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.togetherWith
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.BoxWithConstraints
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.semantics
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.layout.wrapContentWidth
import androidx.compose.foundation.interaction.collectIsDraggedAsState
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.LazyRow
import androidx.compose.foundation.lazy.items
import androidx.compose.foundation.lazy.itemsIndexed
import androidx.compose.foundation.lazy.rememberLazyListState
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.automirrored.rounded.KeyboardReturn
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.CheckCircle
import androidx.compose.material.icons.rounded.CleaningServices
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.ContentCopy
import androidx.compose.material.icons.rounded.ContentPaste
import androidx.compose.material.icons.rounded.Replay
import androidx.compose.material.icons.rounded.CloseFullscreen
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.rounded.KeyboardArrowRight
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material.icons.rounded.Memory
import androidx.compose.material.icons.rounded.PanTool
import androidx.compose.material.icons.rounded.PowerSettingsNew
import androidx.compose.material.icons.rounded.Psychology
import androidx.compose.material.icons.rounded.RadioButtonUnchecked
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Stop
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.material.icons.rounded.PhotoCamera
import androidx.compose.material.icons.rounded.PhotoLibrary
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.DesktopWindows
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.focus.focusRequester
import androidx.compose.material.icons.rounded.Terminal
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.Difference
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Search
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.derivedStateOf
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.ui.platform.LocalContext
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.Color
import androidx.compose.material3.TabRowDefaults.tabIndicatorOffset
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withLink
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.rememberTextMeasurer
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.duckv.app.Estado
import io.github.duckv.app.Hub
import io.github.duckv.app.Msg
import io.github.duckv.app.Sessao
import io.github.duckv.app.pasta
import org.json.JSONObject

// Enquanto o app esta ligado: qual conversa esta com a tela do computador aberta, e o texto e os anexos que
// ainda nao foram enviados. Ir ate a tela cheia e voltar nao perde nada.
private var telaNoChat by mutableStateOf<String?>(null)
private val textoGuardado = HashMap<String, String>()
private val anexosGuardados = HashMap<String, androidx.compose.runtime.snapshots.SnapshotStateList<AnexoPronto>>()

@OptIn(androidx.compose.foundation.layout.ExperimentalLayoutApi::class)
@Composable
fun TelaSessao(e: Estado?, id: String, ferramentas: Boolean, aoVoltar: () -> Unit, aoVerComputador: () -> Unit, aoIrPara: (String) -> Unit = {}, aoNova: (String) -> Unit) {
    val c = cores
    val aviso = LocalAviso.current
    var aba by rememberSaveable(id) { mutableStateOf("conversa") }
    var buscaAberta by rememberSaveable(id) { mutableStateOf(false) }
    // A tela do computador dentro da conversa. Deitado nao sobra altura: o botao abre a tela cheia. Com o
    // teclado aberto ela espera, para a caixa de mensagem nunca ficar escondida.
    val deitado = LocalConfiguration.current.orientation == android.content.res.Configuration.ORIENTATION_LANDSCAPE
    val teclado = WindowInsets.isImeVisible // so muda ao abrir e fechar; a altura mudaria a cada quadro
    val telaAberta = telaNoChat == id && !deitado
    val abrirTela = {
        aba = "conversa"
        if (deitado) aoVerComputador() else telaNoChat = id
    }
    DisposableEffect(id) {
        Hub.abrir(id)
        Hub.ativo.value?.let { io.github.duckv.app.Avisos.cancelarPapo(it, id) }
        onDispose { Hub.fechar(id) }
    }
    BackHandler(aba != "conversa") { aba = if (aba == "terminal") "controles" else "conversa" }
    val s = e?.sessoes?.find { it.id == id }
    val conta = s?.let { e.conta(it.conta) }
    val cor = conta?.let { Color(it.cor) } ?: Laranja
    LaunchedEffect(s?.hospedada, aba) { if (aba == "terminal" && s != null && !s.hospedada) aba = "controles" }
    // Entrar numa conta de outro agente acontece na tela do terminal.
    LaunchedEffect(s?.login) { if (s?.login == true) aba = "terminal" }
    val ag = e?.agente(s?.agente ?: conta?.agente)

    Column(Modifier.fillMaxSize().background(c.fundo).imePadding()) {
        // topo
        Row(Modifier.fillMaxWidth().statusBarsPadding().padding(start = 4.dp, end = 12.dp, top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
            IconButton({ if (aba == "conversa") aoVoltar() else aba = if (aba == "terminal") "controles" else "conversa" }, Modifier.size(52.dp)) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Voltar", tint = c.texto) }
            Column(Modifier.weight(1f)) {
                Text(if (s != null) TITULO_DA_ABA[aba] ?: s.titulo else if (e == null) "Carregando" else "Conversa encerrada", style = Texto.titulo, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis)
                if (s != null && conta != null) {
                    val pcs by Hub.pcs.collectAsState()
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        // o agente desta sessao, sempre a vista
                        if (ag != null) AgenteIcone(ag, 14.dp) else Marca(cor, tamanho = 8.dp)
                        EspacoLargo(6.dp)
                        if (temSelo(s.origem)) {
                            SeloOrigem(s.origem)
                            EspacoLargo(6.dp)
                        }
                        // o icone diz o agente e a caixa de mensagem diz o modelo
                        Text(listOfNotNull(conta.nome, pasta(s.cwd).takeIf { it.isNotEmpty() && it != s.titulo }, Hub.pcAtivo?.nome.takeIf { pcs.size > 1 }).let { p -> if (aba == "conversa") p else listOf(s.titulo) + p }.joinToString(", "), style = Texto.pequeno, color = c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
            if (s != null && aba == "conversa") {
                // ver o computador sem sair da conversa: a previa abre logo abaixo, e o mesmo botao fecha
                if (e?.computador?.ok == true) IconButton({ if (telaAberta) telaNoChat = null else abrirTela() }) {
                    Icon(Icons.Rounded.DesktopWindows, if (telaAberta) "Fechar a tela do computador" else "Ver a tela do computador", tint = if (telaAberta) c.realce else c.texto)
                }
                IconButton({ aba = "mudancas" }) {
                    androidx.compose.material3.BadgedBox(badge = { if (s.linhasMais + s.linhasMenos > 0) androidx.compose.material3.Badge(containerColor = c.primario) }) {
                        Icon(Icons.Rounded.Difference, "Mudanças nos arquivos", tint = c.texto)
                    }
                }
                var menu by remember { mutableStateOf(false) }
                var verPrevias by remember { mutableStateOf(false) }
                if (verPrevias) ListaPrevias(s) { verPrevias = false }
                // so aparece quando o agente ja fez algo para ver
                if (!s.previas.vazio) IconButton({ verPrevias = true }) { Icon(Icons.Rounded.Visibility, "Prévias e arquivos desta conversa", tint = c.texto) }
                Box {
                    IconButton({ menu = true }) { Icon(Icons.Rounded.MoreVert, "Mais opções da conversa", tint = c.texto) }
                    androidx.compose.material3.DropdownMenu(menu, { menu = false }, shape = FormaCartao, containerColor = c.elevada) {
                        val item = @Composable { rotulo: String, ic: ImageVector, fazer: () -> Unit ->
                            androidx.compose.material3.DropdownMenuItem(
                                { Text(rotulo, style = Texto.corpo, color = c.texto) }, { menu = false; fazer() }, Modifier.heightIn(min = 52.dp),
                                leadingIcon = { Icon(ic, null, tint = c.apoio) },
                            )
                        }
                        item("Buscar na conversa", Icons.Rounded.Search) { buscaAberta = true }
                        item("Controles: parar, compactar, encerrar", Icons.Rounded.Tune) { aba = "controles" }
                        if (s.hospedada) item("Ver o terminal", Icons.Rounded.Terminal) { aba = "terminal" }
                        item("Nova conversa nesta conta", Icons.Rounded.Add) { aoNova(s.conta) }
                    }
                }
            }
        }
        if (s == null) {
            Box(Modifier.fillMaxSize().padding(24.dp), contentAlignment = Alignment.Center) {
                Text(if (e == null) "Buscando a conversa no computador." else "Essa conversa não está mais aberta no computador.", style = Texto.corpo, color = c.apoio, textAlign = TextAlign.Center)
            }
            return@Column
        }
        if (aba != "terminal") {
            // outra sessao parada esperando voce: um toque leva ate ela
            e?.sessoes?.firstOrNull { it.id != s.id && it.viva && !it.remota && it.precisa }?.let { o -> FaixaPede("${o.titulo} precisa de você", Modifier.padding(horizontal = 12.dp, vertical = 4.dp)) { aoIrPara(o.id) } }
            if (e?.computador?.uso?.sessao == s.id) FaixaTela(e, if (telaAberta && aba == "conversa") null else abrirTela, Modifier.padding(start = 12.dp, end = 12.dp, top = 6.dp, bottom = 2.dp))
            if (aba == "conversa" && s.hospedada && !teclado && !temPedidos(listOf(s))) Dica(
                "conversa", "O que tem nesta tela", listOf(
                    Icons.Rounded.Add to "Anexar foto, arquivo ou print, e usar mensagens prontas.",
                    Icons.Rounded.Mic to "Segure para falar. Ao soltar, o texto aparece para você conferir.",
                    Icons.Rounded.Tune to "Toque no nome do modelo para trocar o modelo, o esforço e as permissões.",
                    Icons.Rounded.Difference to "O que ele mudou nos arquivos.",
                    Icons.Rounded.MoreVert to "Buscar, parar, compactar e encerrar.",
                ), Modifier.padding(horizontal = 12.dp, vertical = 8.dp),
            )
            if (telaAberta && aba == "conversa" && !teclado) TelaNoChat(e, s.id, s.viva && s.podeEnviar, aoVerComputador, Modifier.padding(start = 12.dp, end = 12.dp, top = 8.dp))
        }
        // A caixa de mensagem mede primeiro e nunca perde espaco: a conversa e os pedidos dividem o que sobra.
        BoxWithConstraints(Modifier.weight(1f).fillMaxWidth()) {
            val sobra = maxHeight
            Column(Modifier.fillMaxSize()) {
                Box(Modifier.weight(1f).fillMaxWidth()) {
                    when (aba) {
                        "conversa" -> Conversa(s, cor, ferramentas, buscaAberta) { buscaAberta = false }
                        "mudancas" -> Mudancas(s, cor)
                        "controles" -> Controles(e, s, cor, { aba = "terminal" }, { aoNova(s.conta) })
                        else -> Terminal(s)
                    }
                }
                if (aba != "terminal" && temPedidos(listOf(s))) {
                    Box(Modifier.fillMaxWidth().heightIn(max = minOf(420.dp, sobra * 0.8f)).verticalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = 8.dp)) {
                        Pedidos(e, listOf(s), null) { aba = "terminal" }
                    }
                }
            }
        }
        // parte de baixo: a fila, as mensagens prontas e a caixa de mensagem
        if (aba != "terminal") {
            // buscando, a barra de busca toma o lugar da caixa: o teclado nao esconde a conversa
            if (aba == "conversa" && !buscaAberta) Escrever(e, s, cor, aoIrPara)
            else Box(Modifier.navigationBarsPadding())
        }
    }
}

// As telas que abrem por cima da conversa: o nome delas no cabecalho, e voltar leva a conversa.
private val TITULO_DA_ABA = mapOf("mudancas" to "Mudanças", "controles" to "Controles", "terminal" to "Terminal")

// ------------------------------------------------------------ conversa

@Composable
private fun Conversa(s: Sessao, cor: Color, ferramentas: Boolean, buscaAberta: Boolean = false, aoFecharBusca: () -> Unit = {}) {
    val c = cores
    val todas by Hub.conversa.collectAsState()
    val msgs = remember(todas, ferramentas) { agrupar(if (ferramentas) todas else todas.filter { it.papel != "tool" }) }
    // onde o agente termina de falar: a proxima mensagem, sem contar ferramentas, e sua (ou nao existe)
    val finsDeFala = remember(msgs) {
        val fins = HashSet<Int>()
        var proxima: String? = null
        for (i in msgs.indices.reversed()) {
            if (proxima == null || proxima == "user") fins += i
            msgs[i].first().papel.let { if (it != "tool") proxima = it }
        }
        fins
    }
    val ultimaSua = remember(msgs) { msgs.indexOfLast { it.first().papel == "user" } }
    val pend by Hub.aCaminho.collectAsState()
    // o que ja espera na fila do computador aparece na fila, colada na caixa, nao aqui
    val acaminho = pend.filter { m -> m.sessao == s.id && s.fila.none { io.github.duckv.app.mesmoTexto(it.texto, m.texto) } }
    // Busca: cada achado aponta para a mensagem (grupo) onde esta; o atual ganha contorno.
    var busca by rememberSaveable(s.id) { mutableStateOf("") }
    val faltam by Hub.anteriores.collectAsState()
    LaunchedEffect(buscaAberta, faltam) { if (buscaAberta) Hub.carregarAnteriores() } // a busca vale para a conversa toda
    var achado by remember(s.id) { androidx.compose.runtime.mutableIntStateOf(0) }
    val q = if (buscaAberta) busca.trim() else ""
    val achados = remember(msgs, q) { if (q.isEmpty()) emptyList() else msgs.flatMapIndexed { i, g -> if (g.first().papel == "user" || g.first().papel == "assistant") List(ocorrencias(g.first().texto, q)) { i } else emptyList() } }
    LaunchedEffect(q) { achado = (achados.size - 1).coerceAtLeast(0) }
    val grupoAtual = achados.getOrNull(achado)
    // Quando a mensagem aparece de verdade (ou passa o prazo dela), sai da lista de "a caminho".
    LaunchedEffect(todas, s.fila, acaminho.size) {
        do {
            Hub.conferirACaminho(s.id)
            kotlinx.coroutines.delay(1000)
        } while (Hub.aCaminho.value.any { it.sessao == s.id })
    }
    // copiar e reenviar: um toque em cada mensagem
    val area = androidx.compose.ui.platform.LocalClipboardManager.current
    val aviso = LocalAviso.current
    val copiar = { t: String ->
        area.setText(androidx.compose.ui.text.AnnotatedString(semMarcaVoz(t)))
        aviso("Copiada")
    }
    val podeReenviar = s.viva && s.podeEnviar && !s.desktop
    val reenviar = { t: String ->
        val m = Hub.marcarACaminho(s.id, t)
        Hub.enviar(s.id, t) { erro, _ -> if (erro != null) { Hub.esquecer(m); aviso(erro) } }
    }
    // editar: o texto volta para o campo, para mudar e mandar de novo
    val editar = { t: String -> Hub.rascunho.value = s.id to t }
    val lista = rememberLazyListState()
    val noFim by remember { derivedStateOf { lista.layoutInfo.visibleItemsInfo.lastOrNull()?.index?.let { it >= lista.layoutInfo.totalItemsCount - 3 } ?: true } }
    var primeira by remember { mutableStateOf(true) }
    // A conversa acompanha o fim ate voce arrastar para cima. Abrir o teclado encolhe a lista, mas nao conta
    // como arrastar; mandar uma mensagem volta a acompanhar.
    var seguir by remember { mutableStateOf(true) }
    val arrastando by lista.interactionSource.collectIsDraggedAsState()
    LaunchedEffect(arrastando, noFim) { if (noFim) seguir = true else if (arrastando) seguir = false }
    val altura by remember { derivedStateOf { lista.layoutInfo.viewportSize.height } }
    LaunchedEffect(altura) { if (seguir && !primeira) lista.scrollToItem(msgs.size + acaminho.size + 1) }
    var mandadas by remember { mutableStateOf(acaminho.size) }
    LaunchedEffect(msgs.size + acaminho.size) {
        if (acaminho.size > mandadas) seguir = true
        mandadas = acaminho.size
        if (msgs.isEmpty()) return@LaunchedEffect
        if (primeira) {
            lista.scrollToItem(msgs.size + acaminho.size + 1)
            primeira = false
        } else if (seguir) lista.animateScrollToItem(msgs.size + acaminho.size + 1)
    }
    // Rolou para cima e chegou resposta nova: o botao "ir para o fim" aparece com um ponto na cor da conta.
    var vistas by remember { mutableStateOf(msgs.size) }
    // O que ja estava na conversa ao abrir entra parado; o que chega depois sobe de leve e aparece.
    val base = remember(s.id) { mutableStateOf<Set<String>?>(null) }
    val animadas = remember(s.id) { HashSet<String>() }
    LaunchedEffect(msgs.isNotEmpty()) { if (msgs.isNotEmpty() && base.value == null) base.value = msgs.map { it.first().id }.toSet() }
    LaunchedEffect(noFim, msgs.size) { if (noFim) vistas = msgs.size }
    val escopo = androidx.compose.runtime.rememberCoroutineScope()
    // o item 0 e o resumo da sessao: a mensagem i fica no item i + 1
    LaunchedEffect(grupoAtual) { grupoAtual?.let { seguir = false; lista.animateScrollToItem(it + 1) } }
    Box(Modifier.fillMaxSize()) {
    var previa by remember(s.id) { mutableStateOf<Alvo?>(null) }
    previa?.let { TelaPrevia(s, it) { previa = null } }
    val ctx = LocalContext.current
    val abrir = remember(s.id, s.cwd) {
        { t: String ->
            val alvo = alvoDe(t, s.cwd)
            when {
                alvo != null -> previa = alvo
                t.startsWith("http") -> abrirLink(ctx, t)
                else -> aviso("Esse arquivo está fora da pasta do projeto. Peça ao agente para enviar ao celular.")
            }
        }
    }
    androidx.compose.runtime.CompositionLocalProvider(LocalBusca provides q, LocalAbrir provides abrir) {
    LazyColumn(
        Modifier.fillMaxSize(),
        state = lista,
        // com a busca aberta, a barra fica por cima do comeco da lista
        contentPadding = PaddingValues(start = 16.dp, end = 16.dp, bottom = 16.dp, top = if (buscaAberta) 84.dp else 16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) {
        item { InfoSessao(s, cor) }
        if (faltam > 0) item(key = "anteriores") {
            androidx.compose.material3.TextButton({ Hub.carregarAnteriores() }, Modifier.fillMaxWidth().heightIn(min = 48.dp)) {
                Text(if (faltam == 1) "Ver a mensagem anterior" else "Ver as $faltam mensagens anteriores", style = Texto.rotulo, color = c.realce)
            }
        }
        if (msgs.isEmpty() && acaminho.isEmpty()) item {
            PixelArte(FAISCA, Modifier.fillMaxWidth().height(40.dp).padding(top = 20.dp), mapOf('o' to cor))
            Text(
                if (s.hospedada) "A conversa aparece aqui depois da sua primeira mensagem. Se o agente perguntar algo ao abrir, a pergunta surge logo abaixo, com botões."
                else "As mensagens aparecem aqui assim que a conversa começar.",
                style = Texto.apoio, color = c.apoio, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(horizontal = 24.dp, vertical = 16.dp),
            )
        }
        itemsIndexed(msgs, key = { _, g -> g.first().id }) { i, g ->
            val id = g.first().id
            val novo = base.value?.let { id !in it && id !in animadas } ?: false
            val marcado = i == grupoAtual
            Chegando(novo, { animadas += id }, Modifier.animateItem(fadeInSpec = null, fadeOutSpec = null).then(if (marcado) Modifier.border(2.dp, c.realce, FormaCartao).padding(6.dp) else Modifier)) {
                // horario quando a conversa ficou parada um tempo ou mudou de dia
                val ts = g.first().ts
                val antes = msgs.getOrNull(i - 1)?.last()?.ts ?: 0L
                if (ts > 0 && (antes == 0L || ts - antes > 30 * 60_000 || !mesmoDia(ts, antes))) MarcaDeTempo(ts)
                if (g.first().papel == "tool") GrupoFerramentas(g, cor, ativo = s.status == "working" && i == msgs.lastIndex)
                else {
                    // a resposta ganha "Copiar" no fim de cada vez que o agente fala
                    val ultimaFala = i in finsDeFala && i > ultimaSua
                    Mensagem(g.first(), cor, aoCopiar = copiar, aoReenviar = if (podeReenviar) reenviar else null, aoEditar = if (podeReenviar) editar else null, copiarAVista = ultimaFala && s.status != "working")
                }
            }
        }
        // Mensagens aceitas pelo computador que o Claude Code ainda nao registrou: aparecem na hora, esmaecidas.
        itemsIndexed(acaminho, key = { i, m -> "pend:${m.em}:$i" }) { _, m -> Chegando(true, {}, Modifier.animateItem(fadeInSpec = null, fadeOutSpec = null)) { MensagemACaminho(m.texto, cor) } }
        // o que o agente faz agora, ha quanto tempo, e o balanco quando ele termina
        item(key = "espera") {
            val ultima = todas.lastOrNull { it.papel == "user" }?.texto
            EsperaDaResposta(s, acaminho.isNotEmpty(), if (podeReenviar && ultima != null) ({ reenviar(ultima) }) else null)
        }
    }
    }
    AnimatedVisibility(
        !noFim && msgs.isNotEmpty(),
        Modifier.align(Alignment.BottomCenter).padding(bottom = 12.dp),
        enter = androidx.compose.animation.fadeIn() + androidx.compose.animation.scaleIn(initialScale = 0.8f),
        exit = androidx.compose.animation.fadeOut() + androidx.compose.animation.scaleOut(targetScale = 0.8f),
    ) {
        val novas = (msgs.size - vistas).coerceAtLeast(0)
        androidx.compose.material3.SmallFloatingActionButton(
            { escopo.launch { lista.animateScrollToItem(msgs.size + acaminho.size + 1) } },
            containerColor = c.elevada, contentColor = c.texto,
            shape = FormaCartao,
        ) {
            androidx.compose.material3.BadgedBox(badge = {
                if (novas > 0) androidx.compose.material3.Badge(containerColor = cor, contentColor = c.noPrimario) { Text("$novas") }
            }) { Icon(Icons.Rounded.KeyboardArrowDown, if (novas > 0) "Ir para o fim, $novas novas" else "Ir para o fim") }
        }
    }
    if (buscaAberta) Column(Modifier.align(Alignment.TopCenter).fillMaxWidth().background(c.fundo)) {
        BarraBusca(busca, { busca = it }, achado, achados.size,
            aoAnterior = { if (achados.isNotEmpty()) achado = (achado - 1 + achados.size) % achados.size },
            aoProximo = { if (achados.isNotEmpty()) achado = (achado + 1) % achados.size },
            aoFechar = { busca = ""; aoFecharBusca() })
        Divisoria()
    }
    }
}

@Composable
private fun InfoSessao(s: Sessao, cor: Color) {
    val c = cores
    var abrirTarefas by rememberSaveable { mutableStateOf(false) }
    // so o que pede atencao: tarefas em andamento e contexto perto do fim. O resto mora em Controles da sessao.
    val contextoCheio = (s.ctx?.pct ?: 0.0) >= 80
    val tarefasAbertas = s.tarefas.any { it.status != "completed" }
    if (!contextoCheio && !tarefasAbertas) return
    Column(
        Modifier.fillMaxWidth().clip(FormaCartao).background(c.cartao).padding(horizontal = 16.dp, vertical = 12.dp),
        verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        if (contextoCheio) ContextoDetalhado(s, cor)
        if (tarefasAbertas) {
            val feitas = s.tarefas.count { it.status == "completed" }
            val emCurso = s.tarefas.any { it.status == "in_progress" }
            Row(
                Modifier.fillMaxWidth().clip(FormaBotao).clickable { abrirTarefas = !abrirTarefas }.padding(vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically,
            ) {
                Text("Tarefas: $feitas de ${s.tarefas.size}", style = Texto.rotulo, color = c.texto)
                EspacoLargo(12.dp)
                Box(Modifier.weight(1f)) { Celulas(s.tarefas.size, feitas, cor, quenteDe = null, agora = if (emCurso) feitas else -1, altura = 8.dp) }
                Icon(if (abrirTarefas) Icons.Rounded.KeyboardArrowUp else Icons.Rounded.KeyboardArrowDown, if (abrirTarefas) "Esconder tarefas" else "Mostrar tarefas", tint = c.apoio)
            }
            AnimatedVisibility(abrirTarefas) {
                Column(verticalArrangement = Arrangement.spacedBy(6.dp)) {
                    for (t in s.tarefas) {
                        Row(verticalAlignment = Alignment.Top) {
                            Icon(
                                if (t.status == "completed") Icons.Rounded.CheckCircle else Icons.Rounded.RadioButtonUnchecked, null,
                                tint = if (t.status == "completed") c.ok else if (t.status == "in_progress") cor else c.vazio,
                                modifier = Modifier.size(18.dp).offset(y = 1.dp),
                            )
                            EspacoLargo(8.dp)
                            Text(
                                t.assunto + if (t.status == "in_progress") " (em andamento)" else "",
                                style = Texto.apoio, color = if (t.status == "completed") c.apoio else c.texto,
                            )
                        }
                    }
                }
            }
        }
    }
}

// Quanto do contexto esta ocupado, do que ele e feito agora e quanto a sessao ja gastou.
@Composable
private fun ContextoDetalhado(s: Sessao, cor: Color, sempreAberto: Boolean = false) {
    val c = cores
    val ctx = s.ctx
    val u = s.ultima
    if (ctx == null && u == null && s.respostas == 0) {
        if (sempreAberto) Text("O contexto aparece depois da primeira resposta nesta conversa.", style = Texto.apoio, color = c.apoio)
        return
    }
    // fechado ao abrir a conversa: as mensagens vem primeiro; o detalhe abre num toque
    var aberto by rememberSaveable(s.id) { mutableStateOf(false) }
    if (sempreAberto) aberto = true
    val tamanho = ctx?.tamanho ?: 0L
    // O percentual do Claude Code manda; sem ele, a ultima resposta diz o que esta no contexto.
    val ocupado = when {
        ctx?.pct != null && tamanho > 0 -> (ctx.pct / 100.0 * tamanho).toLong()
        u != null -> u.entrada + u.cw + u.cr + u.saida
        else -> 0L
    }
    val pct = ctx?.pct ?: if (tamanho > 0) ocupado * 100.0 / tamanho else null
    Divisoria()
    Row(Modifier.fillMaxWidth().clickable(onClickLabel = if (aberto) "Esconder detalhes do contexto" else "Mostrar detalhes do contexto") { aberto = !aberto }, verticalAlignment = Alignment.Bottom) {
        Column(Modifier.weight(1f)) {
            Text("Contexto", style = Texto.rotulo.copy(fontWeight = FontWeight.SemiBold), color = c.texto)
            Text(
                if (tamanho > 0) "${compacto(ocupado)} de ${compacto(tamanho)} tokens, cabem mais ${compacto(maxOf(0, tamanho - ocupado))}"
                else "${compacto(ocupado)} tokens na última resposta",
                style = Texto.apoio, color = c.apoio,
            )
        }
        if (pct != null) Text("${pct.toInt()}%", style = Texto.numero, color = c.texto)
        Icon(if (aberto) Icons.Rounded.KeyboardArrowUp else Icons.Rounded.KeyboardArrowDown, null, tint = c.apoio)
    }
    if (pct != null) Celulas(20, minOf(20, kotlin.math.ceil(pct / 5).toInt()), cor, altura = 10.dp)
    if (pct != null && pct >= 80) {
        val pode = s.hospedada && s.viva
        Text(if (pode) "Quase cheio. Compactar a conversa libera espaço." else "Quase cheio. Compacte a conversa no computador para liberar espaço.", style = Texto.apoio.copy(fontWeight = FontWeight.Medium), color = c.realce)
        val aviso = LocalAviso.current
        var pedida by remember(s.id) { mutableStateOf(false) }
        if (pode) Botao(
            if (pedida) "Compactação pedida" else "Compactar agora",
            { pedida = true; Hub.enviar(s.id, comandoCompactar(s.agente)) { erro, _ -> if (erro != null) { pedida = false; aviso(erro) } } },
            icone = Icons.Rounded.CloseFullscreen, habilitado = !pedida,
        )
    }
    AnimatedVisibility(aberto) {
        Column(verticalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.padding(top = 6.dp)) {
            if (u != null) {
                val partes = listOf(
                    Triple("Lido do cache", u.cr, cor),
                    Triple("Gravado no cache", u.cw, cor.copy(alpha = 0.5f)),
                    Triple("Sem cache", u.entrada, c.apoio),
                    Triple("Resposta", u.saida, c.vazio),
                )
                val soma = partes.sumOf { it.second }.coerceAtLeast(1)
                Text("Contexto é quanto da conversa ele consegue lembrar de uma vez. Quando enche, o começo é resumido.", style = Texto.apoio, color = c.apoio)
                Text("Do que é feita a última resposta", style = Texto.pequeno, color = c.apoio)
                Row(Modifier.fillMaxWidth().height(10.dp).clip(RoundedCornerShape(3.dp)).background(c.linha)) {
                    for ((_, v, corParte) in partes) if (v > 0) Box(Modifier.weight(v.toFloat() / soma).fillMaxSize().background(corParte))
                }
                for ((nome, v, corParte) in partes) {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Marca(corParte, tamanho = 10.dp)
                        EspacoLargo(8.dp)
                        Text(nome, style = Texto.apoio, color = c.texto, modifier = Modifier.weight(1f))
                        Text(compacto(v), style = Texto.apoio.copy(fontWeight = FontWeight.SemiBold), color = c.texto)
                        Text("  ${(v * 100 / soma)}%", style = Texto.apoio, color = c.apoio, modifier = Modifier.widthIn(min = 44.dp), textAlign = TextAlign.End)
                    }
                }
            }
            if (s.respostas > 0) {
                val t = s.tokens
                Divisoria()
                Text("Nesta conversa", style = Texto.pequeno, color = c.apoio)
                Text(
                    "${plural(s.respostas, "resposta", "respostas")}, ${compacto(t.novos + t.cr)} tokens processados",
                    style = Texto.rotulo, color = c.texto,
                )
                Text(
                    "Sem cache ${compacto(t.entrada)}, gravado no cache ${compacto(t.cw)}, lido do cache ${compacto(t.cr)}, respostas ${compacto(t.saida)}",
                    style = Texto.apoio, color = c.apoio,
                )
            }
        }
    }
}

// Texto da conversa: separa blocos de codigo e marca negrito e `codigo` no meio do texto.
private val INLINE = Regex("""\*\*([^*]+)\*\*|`([^`]+)`|\[([^\]\n]+)]\(([^)\s]+)\)|(https?://[^\s<>"'`*)\]]+)""")

/** Abre um link ou arquivo citado na conversa; null onde nada e tocavel. */
private val LocalAbrir = androidx.compose.runtime.staticCompositionLocalOf<((String) -> Unit)?> { null }

@Composable
private fun textoRico(t: String, c: Cores): AnnotatedString {
    val q = LocalBusca.current
    val abrir = LocalAbrir.current
    return remember(t, c, q, abrir) { buildAnnotatedString {
    val estiloLink = SpanStyle(color = c.realce, textDecoration = androidx.compose.ui.text.style.TextDecoration.Underline)
    fun link(texto: String, destino: String, estilo: SpanStyle) {
        if (abrir == null || !ehLink(destino)) withStyle(estilo) { append(texto) }
        else withLink(androidx.compose.ui.text.LinkAnnotation.Clickable(destino, androidx.compose.ui.text.TextLinkStyles(estilo.merge(estiloLink))) { abrir(destino) }) { append(texto) }
    }
    fun pedacos(linha: String) {
        var fim = 0
        for (m in INLINE.findAll(linha)) {
            append(linha.substring(fim, m.range.first))
            fim = m.range.last + 1
            val (negrito, codigo, rotulo, destino, solto) = m.destructured
            when {
                negrito.isNotEmpty() -> withStyle(SpanStyle(fontWeight = FontWeight.Bold)) { pedacos(negrito) }
                codigo.isNotEmpty() -> link(codigo, codigo, SpanStyle(fontFamily = Mono, fontSize = 14.sp, background = c.elevada, color = c.realce))
                rotulo.isNotEmpty() -> link(rotulo, destino, SpanStyle())
                // o ponto que fecha a frase nao faz parte do endereco
                else -> solto.trimEnd('.', ',', ';', ':', '!', '?').let { link(it, it, SpanStyle()); append(solto.drop(it.length)) }
            }
        }
        append(linha.substring(fim))
    }
    t.lines().forEachIndexed { i, linhaCrua ->
        if (i > 0) append('\n')
        var linha = linhaCrua
        val titulo = linha.startsWith("#")
        if (titulo) linha = linha.trimStart('#').trim()
        if (linha.trimStart().startsWith("- ") || linha.trimStart().startsWith("* ")) {
            val recuo = linha.length - linha.trimStart().length
            linha = " ".repeat(recuo) + "•  " + linha.trimStart().drop(2)
        }
        if (titulo) pushStyle(SpanStyle(fontWeight = FontWeight.Bold))
        pedacos(linha)
        if (titulo) pop()
    }
    // o texto buscado (barra de busca da conversa) fica marcado em laranja
    if (q.isNotBlank()) {
        val pronto = toAnnotatedString().text
        var k = pronto.indexOf(q, ignoreCase = true)
        while (k >= 0) {
            addStyle(SpanStyle(background = c.primario.copy(alpha = 0.45f)), k, k + q.length)
            k = pronto.indexOf(q, k + q.length, ignoreCase = true)
        }
    }
    } }
}

// Texto e blocos de codigo de uma mensagem: (linguagem, conteudo); linguagem null e texto corrido.
private fun dividirCodigo(texto: String): List<Pair<String?, String>> {
    val partes = mutableListOf<Pair<String?, String>>()
    var fim = 0
    val cerca = Regex("```([^\\n`]*)\\n?")
    var dentro: String? = null
    for (m in cerca.findAll(texto)) {
        partes += dentro to texto.substring(fim, m.range.first)
        dentro = if (dentro == null) m.groupValues[1].trim() else null
        fim = m.range.last + 1
    }
    partes += dentro to texto.substring(fim)
    return partes
}

// Bloco de codigo como nos apps de agentes: a linguagem no cabecalho e o botao Copiar ao lado.
@Composable
private fun BlocoCodigo(linguagem: String, codigo: String) {
    val c = cores
    val area = androidx.compose.ui.platform.LocalClipboardManager.current
    val aviso = LocalAviso.current
    val forma = FormaBotao
    Column(Modifier.fillMaxWidth().clip(forma).background(c.cartaoAlto).border(1.dp, c.linha, forma)) {
        Row(Modifier.fillMaxWidth().padding(start = 14.dp, end = 2.dp), verticalAlignment = Alignment.CenterVertically) {
            Text(linguagem.ifBlank { "código" }, style = Texto.pequeno, color = c.apoio, modifier = Modifier.weight(1f))
            androidx.compose.material3.TextButton(
                { area.setText(androidx.compose.ui.text.AnnotatedString(codigo)); aviso("Código copiado") },
                contentPadding = PaddingValues(horizontal = 12.dp),
                colors = androidx.compose.material3.ButtonDefaults.textButtonColors(contentColor = c.apoio),
            ) {
                Icon(Icons.Rounded.ContentCopy, null, Modifier.size(16.dp))
                Text("Copiar", style = Texto.pequeno, modifier = Modifier.padding(start = 6.dp))
            }
        }
        Box(Modifier.fillMaxWidth().height(1.dp).background(c.linha))
        Text(
            codigo, style = Texto.codigo, color = c.texto, softWrap = false,
            modifier = Modifier.fillMaxWidth().horizontalScroll(rememberScrollState()).padding(14.dp),
        )
    }
}

@Composable
private fun Blocos(texto: String, cor: Color, estilo: TextStyle = Texto.corpo) {
    val c = cores
    val partes = remember(texto) { dividirCodigo(texto) }
    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        partes.forEach { (linguagem, parte) ->
            if (parte.isBlank()) return@forEach
            if (linguagem != null) {
                BlocoCodigo(linguagem, parte.trimEnd('\n'))
            } else {
                // Tabelas em markdown viram grade; o resto e texto corrido.
                for (t in remember(parte) { trechos(parte.trim()) }) when (t) {
                    is Trecho.Tabela -> TabelaMarkdown(t, cor)
                    is Trecho.Texto -> Text(textoRico(t.texto.trim(), c), style = estilo, color = c.texto)
                }
            }
        }
    }
}

/** O canto pequeno aponta para quem escreveu, como em todo chat. */
private val FormaBalao = RoundedCornerShape(topStart = 20.dp, topEnd = 20.dp, bottomEnd = 6.dp, bottomStart = 20.dp)

@Composable
private fun Mensagem(m: Msg, cor: Color, aoCopiar: (String) -> Unit = {}, aoReenviar: ((String) -> Unit)? = null, aoEditar: ((String) -> Unit)? = null, copiarAVista: Boolean = false) {
    val c = cores
    // as acoes aparecem ao tocar na mensagem; na ultima resposta, Copiar ja vem a vista
    var acoes by rememberSaveable(m.id) { mutableStateOf(false) }
    val tocar = Modifier.clickable(interactionSource = null, indication = null, onClickLabel = if (acoes) "Esconder as ações" else "Mostrar as ações da mensagem") { acoes = !acoes }
    when (m.papel) {
        "tool" -> Row(Modifier.padding(start = 4.dp), verticalAlignment = Alignment.Top) {
            Text("›", style = Texto.codigo, color = cor)
            EspacoLargo(8.dp)
            Text(
                buildAnnotatedString {
                    withStyle(SpanStyle(fontWeight = FontWeight.SemiBold, color = c.texto)) { append(m.tool ?: "") }
                    if (m.texto.isNotBlank()) { append("  "); append(m.texto) }
                },
                style = Texto.apoio, color = c.apoio, maxLines = 3, overflow = TextOverflow.Ellipsis,
            )
        }
        "image" -> m.img?.let { ImagemDaConversa(it, m.via == "user") }
        // arquivo que o computador mandou nesta conversa
        "file" -> {
            val e = Hub.estado.collectAsState().value
            val a = e?.arquivos?.find { it.id == m.arq }
            if (a != null) CartaoArquivo(e, a)
            else Text("Arquivo enviado ao celular (já saiu da lista de arquivos).", style = Texto.pequeno, color = c.apoio)
        }
        "sys" -> Text(m.texto, style = Texto.pequeno, color = c.apoio, textAlign = TextAlign.Center, modifier = Modifier.fillMaxWidth().padding(vertical = 2.dp))
        "user" -> Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.End) {
            Column(
                Modifier.widthIn(max = 520.dp).fillMaxWidth(0.86f).wrapContentWidth(Alignment.End).clip(FormaBalao).background(c.balao).then(tocar).padding(horizontal = 16.dp, vertical = 10.dp),
            ) {
                if (ehVoz(m.texto)) SeloVoz(c.apoio)
                val (semAnexos, anexosMsg) = remember(m.texto) { anexosDoTexto(semMarcaVoz(m.texto)) }
                if (anexosMsg.isNotEmpty()) AnexosDaMensagem(anexosMsg, cor)
                if (semAnexos.isNotBlank()) SelectionContainer { Blocos(semAnexos, cor) }
            }
            if (acoes) AcoesMensagem(Alignment.End) {
                AcaoMensagem(Icons.Rounded.ContentCopy, "Copiar") { aoCopiar(m.texto) }
                if (aoEditar != null) AcaoMensagem(Icons.Rounded.Edit, "Editar") { aoEditar(m.texto) }
                if (aoReenviar != null) AcaoMensagem(Icons.Rounded.Replay, "Reenviar") { aoReenviar(m.texto) }
            }
        }
        else -> Column(tocar) {
            SelectionContainer { Blocos(m.texto, cor, Texto.leitura) }
            if ((acoes || copiarAVista) && m.texto.isNotBlank()) AcoesMensagem(Alignment.Start) { AcaoMensagem(Icons.Rounded.ContentCopy, "Copiar") { aoCopiar(m.texto) } }
        }
    }
}

// Imagem que apareceu na conversa. Um toque abre em tela cheia.
@Composable
private fun ImagemDaConversa(id: String, doUsuario: Boolean) {
    val c = cores
    // null: carregando; falhou: nao veio (imagem antiga que o computador ja nao guarda, ou sem conexao)
    var tentativa by remember(id) { mutableStateOf(0) }
    var falhou by remember(id) { mutableStateOf(false) }
    val bmp by androidx.compose.runtime.produceState<android.graphics.Bitmap?>(null, id, tentativa) {
        falhou = false
        value = kotlinx.coroutines.withContext(kotlinx.coroutines.Dispatchers.IO) { Hub.imagem(id) }
        falhou = value == null
    }
    var cheia by remember { mutableStateOf(false) }
    val forma = FormaBotao
    Box(Modifier.fillMaxWidth(), contentAlignment = if (doUsuario) Alignment.CenterEnd else Alignment.CenterStart) {
        val b = bmp
        if (b == null) {
            Box(
                Modifier.fillMaxWidth(0.7f).height(160.dp).clip(forma).background(c.elevada).border(1.dp, c.linha, forma)
                    .clickable(enabled = falhou, onClickLabel = "Tentar de novo") { tentativa++ },
                contentAlignment = Alignment.Center,
            ) {
                Text(if (falhou) "A imagem não carregou. Toque para tentar de novo." else "Carregando imagem", style = Texto.pequeno, color = c.apoio, textAlign = TextAlign.Center, modifier = Modifier.padding(12.dp))
            }
        } else {
            // Tamanho calculado de uma vez: cabe na largura e, se ficar alta demais (prints de celular),
            // encolhe mantendo a proporcao. Altura maxima e proporcao no mesmo Modifier brigavam e a
            // imagem vazava por cima das mensagens vizinhas.
            androidx.compose.foundation.layout.BoxWithConstraints(Modifier.fillMaxWidth(), contentAlignment = if (doUsuario) Alignment.CenterEnd else Alignment.CenterStart) {
                val proporcao = b.width.toFloat() / b.height.coerceAtLeast(1)
                var largura = maxWidth * 0.86f
                var altura = largura / proporcao
                if (altura > 420.dp) {
                    altura = 420.dp
                    largura = altura * proporcao
                }
                androidx.compose.foundation.Image(
                    b.asImageBitmap(), "Imagem da conversa. Toque para ampliar.",
                    Modifier.size(largura, altura).clip(forma).border(1.dp, c.linha, forma).clickable { cheia = true },
                    contentScale = androidx.compose.ui.layout.ContentScale.Fit,
                )
            }
            if (cheia) {
                androidx.compose.ui.window.Dialog({ cheia = false }, androidx.compose.ui.window.DialogProperties(usePlatformDefaultWidth = false)) {
                    Box(Modifier.fillMaxSize().background(Color.Black).clickable { cheia = false }, contentAlignment = Alignment.Center) {
                        androidx.compose.foundation.Image(b.asImageBitmap(), "Imagem ampliada. Toque para fechar.", Modifier.fillMaxSize(), contentScale = androidx.compose.ui.layout.ContentScale.Fit)
                    }
                }
            }
        }
    }
}

@Composable
private fun MensagemACaminho(t: String, cor: Color) {
    val c = cores
    Column(Modifier.fillMaxWidth(), horizontalAlignment = Alignment.End) {
        Column(
            Modifier.widthIn(max = 520.dp).fillMaxWidth(0.86f).wrapContentWidth(Alignment.End).clip(FormaBalao).background(c.balao).padding(horizontal = 16.dp, vertical = 10.dp),
        ) {
            if (ehVoz(t)) SeloVoz(c.apoio)
            val (semAnexos, anexosMsg) = remember(t) { anexosDoTexto(semMarcaVoz(t)) }
            if (anexosMsg.isNotEmpty()) AnexosDaMensagem(anexosMsg, cor)
            if (semAnexos.isNotBlank()) Text(semAnexos, style = Texto.corpo, color = c.texto.copy(alpha = 0.75f))
            Text("Enviando", style = Texto.pequeno, color = c.apoio, modifier = Modifier.padding(top = 4.dp).align(Alignment.End))
        }
    }
}

/** Fileira discreta de acoes embaixo de uma mensagem. */
@Composable
private fun AcoesMensagem(lado: Alignment.Horizontal, conteudo: @Composable () -> Unit) {
    Row(Modifier.padding(top = 2.dp), horizontalArrangement = Arrangement.spacedBy(2.dp, lado)) { conteudo() }
}

/** Uma acao da mensagem: icone pequeno e rotulo curto, com alvo de toque de 40 dp. */
@Composable
private fun AcaoMensagem(icone: androidx.compose.ui.graphics.vector.ImageVector, rotulo: String, aoTocar: () -> Unit) {
    val c = cores
    Row(
        Modifier.clip(FormaCartao).clickable(role = Role.Button, onClick = aoTocar).heightIn(min = 40.dp).padding(horizontal = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icone, null, tint = c.apoio, modifier = Modifier.size(16.dp))
        Text(rotulo, style = Texto.pequeno.copy(fontWeight = FontWeight.Medium), color = c.apoio, modifier = Modifier.padding(start = 6.dp))
    }
}

// Ferramentas seguidas viram uma linha so, que abre com um toque.
private fun agrupar(msgs: List<Msg>): List<List<Msg>> {
    val out = mutableListOf<MutableList<Msg>>()
    for (m in msgs) {
        val ultimo = out.lastOrNull()
        if (m.papel == "tool" && ultimo != null && ultimo.first().papel == "tool") ultimo.add(m) else out.add(mutableListOf(m))
    }
    return out
}

/**
 * Atividade: as ferramentas seguidas do agente num bloco so. Fechado, mostra a ultima (e quantas foram);
 * um toque abre a lista com o icone de cada uma. A que esta rodando agora ganha o icone na cor da conta.
 */
@Composable
private fun GrupoFerramentas(grupo: List<Msg>, cor: Color, ativo: Boolean = false) {
    val c = cores
    var aberto by rememberSaveable(grupo.first().id) { mutableStateOf(false) }
    val forma = FormaBotao
    val ultima = grupo.last()
    val giro by androidx.compose.animation.core.animateFloatAsState(if (aberto) 180f else 0f, androidx.compose.animation.core.tween(260, easing = Suave), label = "seta")
    Column(Modifier.fillMaxWidth().clip(forma).border(1.dp, c.linha, forma)) {
        Row(
            Modifier.fillMaxWidth().clickable(onClickLabel = if (aberto) "Esconder ações" else "Mostrar ações") { aberto = !aberto }
                .heightIn(min = 48.dp).padding(start = 8.dp, end = 10.dp, top = 6.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Box(
                Modifier.size(28.dp).clip(FormaBotao).background(if (ativo) cor.copy(alpha = if (c.escuro) 0.28f else 0.2f) else c.elevada),
                contentAlignment = Alignment.Center,
            ) { Icon(iconeFerramenta(ultima.tool), null, Modifier.size(16.dp), tint = if (ativo) c.texto else c.apoio) }
            EspacoLargo(10.dp)
            Text(
                if (grupo.size > 1) "${grupo.size} ações" else nomeFerramenta(ultima.tool),
                style = Texto.rotulo, color = c.texto, maxLines = 1,
            )
            EspacoLargo(8.dp)
            Text(
                (if (grupo.size > 1) "${nomeFerramenta(ultima.tool)} ${ultima.texto}" else ultima.texto).trim(),
                style = Texto.codigo.copy(fontSize = 12.5.sp), color = c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f),
            )
            Icon(Icons.Rounded.KeyboardArrowDown, null, Modifier.size(20.dp).graphicsLayer { rotationZ = giro }, tint = c.apoio)
        }
        AnimatedVisibility(
            aberto,
            enter = androidx.compose.animation.expandVertically(androidx.compose.animation.core.tween(280, easing = Suave)) + androidx.compose.animation.fadeIn(androidx.compose.animation.core.tween(200, delayMillis = 60)),
            exit = androidx.compose.animation.shrinkVertically(androidx.compose.animation.core.tween(200)) + androidx.compose.animation.fadeOut(androidx.compose.animation.core.tween(120)),
        ) {
            Column(Modifier.padding(start = 12.dp, end = 12.dp, bottom = 10.dp)) {
                for (m in grupo) {
                    Row(Modifier.fillMaxWidth().padding(vertical = 5.dp), verticalAlignment = Alignment.Top) {
                        Icon(iconeFerramenta(m.tool), null, Modifier.padding(top = 2.dp).size(16.dp), tint = c.apoio)
                        EspacoLargo(10.dp)
                        Text(
                            buildAnnotatedString {
                                withStyle(SpanStyle(fontWeight = FontWeight.Medium, color = c.texto)) { append(nomeFerramenta(m.tool)) }
                                if (m.texto.isNotBlank()) {
                                    append("  ")
                                    withStyle(SpanStyle(fontFamily = Mono, fontSize = 12.5.sp)) { append(m.texto) }
                                }
                            },
                            style = Texto.apoio, color = c.apoio, maxLines = 3, overflow = TextOverflow.Ellipsis,
                        )
                    }
                }
            }
        }
    }
}

/** Curva das chegadas: rapida no comeco e assentando devagar (ease-out exponencial). */
private val Suave = androidx.compose.animation.core.CubicBezierEasing(0.16f, 1f, 0.3f, 1f)

/** O que chega na conversa sobe 12 dp e aparece em 360 ms; o que ja estava fica parado. */
@Composable
private fun Chegando(novo: Boolean, aoTerminar: () -> Unit, modifier: Modifier = Modifier, conteudo: @Composable () -> Unit) {
    val semMovimento = semMovimento()
    val a = remember { androidx.compose.animation.core.Animatable(if (novo && !semMovimento) 0f else 1f) }
    LaunchedEffect(Unit) {
        if (a.value < 1f) a.animateTo(1f, androidx.compose.animation.core.tween(360, easing = Suave))
        aoTerminar()
    }
    val sobe = with(LocalDensity.current) { 12.dp.toPx() }
    Column(modifier.fillMaxWidth().graphicsLayer { alpha = a.value; translationY = (1f - a.value) * sobe }, verticalArrangement = Arrangement.spacedBy(12.dp)) { conteudo() }
}

private fun mesmoDia(a: Long, b: Long): Boolean {
    val x = java.util.Calendar.getInstance().apply { timeInMillis = a }
    val y = java.util.Calendar.getInstance().apply { timeInMillis = b }
    return x.get(java.util.Calendar.YEAR) == y.get(java.util.Calendar.YEAR) && x.get(java.util.Calendar.DAY_OF_YEAR) == y.get(java.util.Calendar.DAY_OF_YEAR)
}

/** Separador com o horario: "Hoje, 14:02", "Ontem, 09:15" ou "3 de out., 18:40". */
@Composable
private fun MarcaDeTempo(ts: Long) {
    val c = cores
    val agora = System.currentTimeMillis()
    val dia = when {
        mesmoDia(ts, agora) -> "Hoje"
        mesmoDia(ts, agora - 86_400_000) -> "Ontem"
        else -> java.text.SimpleDateFormat("d 'de' MMM", java.util.Locale.forLanguageTag("pt-BR")).format(java.util.Date(ts))
    }
    val hora = java.text.SimpleDateFormat("HH:mm", java.util.Locale.forLanguageTag("pt-BR")).format(java.util.Date(ts))
    Row(Modifier.fillMaxWidth().padding(top = 4.dp), verticalAlignment = Alignment.CenterVertically) {
        Box(Modifier.weight(1f).height(1.dp).background(c.linha))
        Text("$dia, $hora", style = Texto.pequeno.copy(fontWeight = FontWeight.Medium), color = c.apoio, modifier = Modifier.padding(horizontal = 12.dp))
        Box(Modifier.weight(1f).height(1.dp).background(c.linha))
    }
}

/** O balao de baixo, solto da borda como num chat: a caixa de mensagem, ou o que da para fazer com a sessao. */
@Composable
private fun Doca(conteudo: @Composable () -> Unit) {
    val c = cores
    val forma = RoundedCornerShape(26.dp)
    Box(
        Modifier.fillMaxWidth().navigationBarsPadding().padding(start = 10.dp, end = 10.dp, top = 6.dp, bottom = 10.dp).clip(forma).background(c.superficie).border(1.dp, c.linha, forma)
            .animateContentSize(androidx.compose.animation.core.tween(220, easing = Suave)),
    ) { conteudo() }
}

/** O que a sessao faz agora, por extenso. Pedido em laranja de texto. */
@Composable
private fun EstadoDaDoca(s: Sessao, modifier: Modifier = Modifier) {
    val c = cores
    val texto = when {
        !s.viva -> "Conversa encerrada"
        s.arquivada -> "Arquivada na nuvem"
        s.precisa -> oQueFaz(s)
        s.status == "working" -> atividadeDe(s).first
        s.remota -> if (s.origem == "cowork") "Parada no Cowork" else "Parada na nuvem"
        else -> "Esperando sua mensagem"
    }
    androidx.compose.animation.AnimatedContent(
        texto, modifier,
        transitionSpec = {
            (androidx.compose.animation.fadeIn(androidx.compose.animation.core.tween(220)) + androidx.compose.animation.slideInVertically(androidx.compose.animation.core.tween(260, easing = Suave)) { it / 3 }) togetherWith
                androidx.compose.animation.fadeOut(androidx.compose.animation.core.tween(120))
        },
        label = "estadoDoca",
    ) { t ->
        Text(
            t, maxLines = 1, overflow = TextOverflow.Ellipsis,
            style = Texto.pequeno.copy(fontWeight = if (s.precisa) FontWeight.Medium else FontWeight.Normal),
            color = if (s.precisa) c.realce else if (s.status == "working") c.texto else c.apoio,
        )
    }
}

/** No lugar da caixa, para sessoes que o celular so acompanha: o que da para fazer com cada uma. */
@Composable
private fun LeituraDaSessao(s: Sessao, aoIrPara: (String) -> Unit) {
    val c = cores
    val ctx = LocalContext.current
    when {
        s.remota -> Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                EstadoDaDoca(s, Modifier.weight(1f))
            }
            Text(
                when {
                    s.origem == "cowork" -> "Tarefa do Cowork. Por aqui você acompanha; para responder, use o app Claude do computador."
                    s.arquivada -> "Esta conversa rodou na nuvem e foi arquivada. Dá para ler tudo por aqui."
                    else -> "Esta conversa roda na nuvem da Anthropic. Por aqui você acompanha; para responder, abra no claude.ai."
                },
                style = Texto.apoio, color = c.apoio,
            )
            val link = s.link
            if (link != null && !s.arquivada) Botao("Abrir no claude.ai", { abrirLink(ctx, link) }, Modifier.fillMaxWidth(), Icons.AutoMirrored.Rounded.OpenInNew, Peso.Principal)
        }
        s.desktop -> ContinuarDoDesktop(s, aoIrPara)
        else -> Text(
            if (!s.viva) "Conversa encerrada." else "Esta conversa não recebe mensagens do celular. Abra-a pelo atalho da conta, com o duckV ligado.",
            style = Texto.apoio, color = c.apoio, modifier = Modifier.padding(16.dp),
        )
    }
}


// Cada agente tem o seu comando para resumir a conversa e liberar contexto.
internal fun comandoCompactar(agente: String) = if (agente == "gemini") "/compress" else "/compact"


// ------------------------------------------------------------ escrever

@Composable
@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
private fun Escrever(e: Estado, s: Sessao, cor: Color, aoIrPara: (String) -> Unit) {
    val c = cores
    val aviso = LocalAviso.current
    // TextFieldValue para escolher um comando da lista e deixar o cursor no fim
    var campo by rememberSaveable(s.id, stateSaver = androidx.compose.ui.text.input.TextFieldValue.Saver) { mutableStateOf(androidx.compose.ui.text.input.TextFieldValue(textoGuardado[s.id].orEmpty())) }
    val texto = campo.text
    LaunchedEffect(s.id, texto) { textoGuardado[s.id] = texto }
    val mudarTexto = { t: String -> campo = androidx.compose.ui.text.input.TextFieldValue(t, androidx.compose.ui.text.TextRange(t.length)) }
    val anexos = remember(s.id) { anexosGuardados.getOrPut(s.id) { androidx.compose.runtime.mutableStateListOf() } }
    // foto tirada na tela do computador e mandada para esta sessao
    val daTela = Hub.fotosDaTela[s.id]
    LaunchedEffect(s.id, daTela) {
        val (caminho, url) = daTela ?: return@LaunchedEffect
        Hub.fotosDaTela.remove(s.id)
        if (anexos.size < 10) anexos.add(AnexoPronto("Foto da tela", caminho, null, true, url)) else aviso("Até 10 anexos por mensagem.")
    }
    var subindo by remember { mutableStateOf(0) }
    val ctx = androidx.compose.ui.platform.LocalContext.current
    val subir = { uris: List<android.net.Uri> ->
        val vao = uris.take((10 - anexos.size).coerceAtLeast(0))
        subindo += vao.size
        // um de cada vez: dez fotos grandes juntas nao cabem na memoria
        kotlin.concurrent.thread {
            for (u in vao) {
                val r = Hub.anexar(ctx, u)
                val tipo = runCatching { ctx.contentResolver.getType(u) }.getOrNull().orEmpty()
                android.os.Handler(android.os.Looper.getMainLooper()).post {
                    subindo--
                    r.onSuccess { (nome, caminho) -> anexos.add(AnexoPronto(nome, caminho, u, tipo.startsWith("image/") || ehImagem(nome))) }
                        .onFailure { aviso(it.message ?: "Não consegui anexar o arquivo.") }
                }
            }
        }
        if (uris.size > 10 - anexos.size) aviso("Até 10 anexos por mensagem.")
    }
    // Print copiado (Ctrl+C no computador com a area de transferencia compartilhada, ou "Copiar" numa imagem):
    // aparece o botao "Colar imagem copiada" acima do campo. So o tipo e consultado ate voce tocar.
    var temPrint by remember { mutableStateOf(temImagemCopiada(ctx)) }
    DisposableEffect(Unit) {
        val cm = ctx.getSystemService(android.content.ClipboardManager::class.java)
        val ouvinte = android.content.ClipboardManager.OnPrimaryClipChangedListener { temPrint = temImagemCopiada(ctx) }
        cm?.addPrimaryClipChangedListener(ouvinte)
        onDispose { cm?.removePrimaryClipChangedListener(ouvinte) }
    }
    val colarPrint = {
        val u = imagemCopiada(ctx)
        if (u == null) aviso("Não há imagem copiada.") else {
            subir(listOf(u))
            temPrint = false
        }
    }
    // anexar, como no WhatsApp: camera, galeria ou qualquer arquivo
    val escolher = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.GetMultipleContents()) { subir(it) }
    val galeria = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.PickMultipleVisualMedia(10)) { subir(it) }
    var foto by rememberSaveable { mutableStateOf<String?>(null) }
    val camera = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.TakePicture()) { ok ->
        foto?.let { if (ok) subir(listOf(android.net.Uri.parse(it))) }
        foto = null
    }
    val tirarFoto = {
        // a foto fica no cache do app ate subir para o computador
        val pasta = java.io.File(ctx.cacheDir, "fotos").apply { mkdirs() }
        val nome = "foto-" + java.text.SimpleDateFormat("yyyyMMdd-HHmmss", java.util.Locale.US).format(java.util.Date()) + ".jpg"
        val u = androidx.core.content.FileProvider.getUriForFile(ctx, ctx.packageName + ".arquivos", java.io.File(pasta, nome))
        foto = u.toString()
        runCatching { camera.launch(u) }.onFailure { foto = null; aviso("Este celular não tem app de câmera.") }
    }
    // mensagem de voz: o celular transcreve enquanto voce fala
    val vibra = androidx.compose.ui.platform.LocalHapticFeedback.current
    val juntar = { t: String -> mudarTexto(listOf(campo.text.trim(), t).filter { it.isNotBlank() }.joinToString(" ")) }
    // O que voce falou vai para o campo, para conferir antes de enviar; a mensagem sai com o selo de voz.
    var ditou by remember(s.id) { mutableStateOf(false) }
    LaunchedEffect(texto.isBlank()) { if (texto.isBlank()) ditou = false }
    val juntarVoz = { t: String ->
        juntar(t)
        ditou = true
    }
    val ditado = remember(s.id) { Ditado(ctx, { aviso(it) }, { juntarVoz(it) }) }
    // "Editar" numa mensagem: o texto volta para o campo, com o teclado aberto
    val foco = remember { androidx.compose.ui.focus.FocusRequester() }
    val rascunho by Hub.rascunho.collectAsState()
    LaunchedEffect(rascunho) {
        val r = rascunho ?: return@LaunchedEffect
        if (r.first != s.id) return@LaunchedEffect
        Hub.rascunho.value = null
        ditado.cancelar()
        mudarTexto(semMarcaVoz(r.second))
        ditou = ehVoz(r.second)
        runCatching { foco.requestFocus() }
    }
    androidx.compose.runtime.DisposableEffect(s.id) { onDispose { ditado.cancelar() } }
    val comecar = {
        vibra.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.LongPress)
        ditado.iniciar()
    }
    val pedirMic = androidx.activity.compose.rememberLauncherForActivityResult(androidx.activity.result.contract.ActivityResultContracts.RequestPermission()) { ok ->
        aviso(if (ok) "Pronto. Agora segure o microfone para gravar." else "Sem o microfone não dá para gravar. Libere em Configurações > Apps > duckV > Permissões.")
    }
    // como no WhatsApp: segurando o microfone, a gravacao fica no proprio compositor; ao travar, vira o modo maos livres
    var segurando by remember { mutableStateOf(false) }
    val apertarMic = {
        if (androidx.core.content.ContextCompat.checkSelfPermission(ctx, android.Manifest.permission.RECORD_AUDIO) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
            segurando = true
            comecar()
        } else pedirMic.launch(android.Manifest.permission.RECORD_AUDIO)
    }
    // Mensagem da fila sendo editada: o texto vai para o campo e o que estava nele volta depois.
    var editandoFila by remember(s.id) { mutableStateOf<String?>(null) }
    var antesDaEdicao by remember(s.id) { mutableStateOf("") }
    val sairDaEdicao = { editandoFila = null; mudarTexto(antesDaEdicao) }
    LaunchedEffect(s.fila) {
        if (editandoFila != null && s.fila.none { it.id == editandoFila }) {
            sairDaEdicao()
            aviso("Essa mensagem já foi enviada.")
        }
    }
    // O texto do campo e os anexos numa mensagem so. Le o campo na hora, porque a voz acabou de entrar nele.
    val enviarTudo = enviarTudo@{
        val agora = campo.text
        if ((agora.isBlank() && anexos.isEmpty()) || subindo > 0) return@enviarTudo
        // Os caminhos vao no fim, um por linha (como no computador): o agente le os arquivos direto do
        // computador e a conversa mostra a miniatura no lugar do caminho.
        val textoFinal = if (ditou && agora.isNotBlank()) agora.trim() + MARCA_VOZ else agora.trim()
        val t = mensagemComAnexos(textoFinal, anexos.toList())
        val naFila = editandoFila
        if (naFila != null) {
            Hub.filaEditar(s.id, naFila, t) { erro, _ -> if (erro != null) aviso(erro) else sairDaEdicao() }
            return@enviarTudo
        }
        // O campo esvazia na hora: da para escrever a proxima sem esperar o computador. Se ele recusar, o texto volta.
        val iam = anexos.toList()
        val m = Hub.marcarACaminho(s.id, t)
        mudarTexto("")
        anexos.clear()
        Hub.enviar(s.id, t) { erro, _ ->
            if (erro != null) {
                Hub.esquecer(m)
                mudarTexto(listOf(agora, campo.text).filter { it.isNotBlank() }.joinToString("\n"))
                anexos.addAll(0, iam)
                aviso(erro)
            }
        }
    }
    val paraOCampo = { t: String ->
        if (t.isBlank()) aviso("Não entendi nada. Fale mais perto do celular e tente de novo.") else juntarVoz(t)
    }
    // No modo travado, o botao de enviar e a confirmacao: manda o que foi falado junto com os anexos.
    val enviarVoz = {
        ditado.parar { t ->
            paraOCampo(t)
            if (t.isNotBlank()) enviarTudo()
        }
    }
    val soltarMic = { g: Gesto ->
        val estava = segurando
        segurando = false
        if (estava && ditado.ativo) when (g) {
            // soltou: o texto vai para o campo, e voce confere antes de enviar
            Gesto.Soltou -> ditado.parar(paraOCampo)
            Gesto.Travou -> vibra.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.LongPress)
            Gesto.Cancelou -> {
                vibra.performHapticFeedback(androidx.compose.ui.hapticfeedback.HapticFeedbackType.LongPress)
                ditado.cancelar()
            }
            Gesto.Toque -> {
                ditado.cancelar()
                aviso("Segure o microfone para gravar. Ao soltar, o texto vai para o campo para você conferir.")
            }
        }
    }
    val enviar = { t: String ->
        val m = Hub.marcarACaminho(s.id, t)
        Hub.enviar(s.id, t) { erro, _ -> if (erro != null) { Hub.esquecer(m); aviso(erro) } }
    }
    var verContexto by remember { mutableStateOf(false) }
    var verAjustes by remember { mutableStateOf(false) }
    var verHistorico by remember { mutableStateOf(false) }
    var verMais by remember { mutableStateOf(false) }
    val todasMsgs by Hub.conversa.collectAsState()
    val historico = if (!verMais && !verHistorico) emptyList() else remember(todasMsgs) {
        todasMsgs.filter { it.papel == "user" }.map { anexosDoTexto(semMarcaVoz(it.texto)).first.trim() }.filter { it.isNotEmpty() }
            .fold(mutableListOf<String>()) { l, t -> if (l.lastOrNull() != t) l += t; l }.reversed()
    }
    if (verHistorico) FolhaHistorico(historico, { t -> verHistorico = false; mudarTexto(t); runCatching { foco.requestFocus() } }) { verHistorico = false }
    // O + junta o que nao precisa ficar a vista: anexar, mensagens prontas e o que voce ja mandou.
    if (verMais) {
        androidx.compose.material3.ModalBottomSheet({ verMais = false }, sheetState = androidx.compose.material3.rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = c.fundo) {
            Column(Modifier.verticalScroll(rememberScrollState()).padding(bottom = 24.dp)) {
                Row(Modifier.fillMaxWidth().padding(horizontal = 20.dp), horizontalArrangement = Arrangement.SpaceEvenly) {
                    OpcaoAnexo(Icons.Rounded.PhotoCamera, "Câmera", cor) { verMais = false; tirarFoto() }
                    OpcaoAnexo(Icons.Rounded.PhotoLibrary, "Galeria", cor) {
                        verMais = false
                        galeria.launch(androidx.activity.result.PickVisualMediaRequest(androidx.activity.result.contract.ActivityResultContracts.PickVisualMedia.ImageAndVideo))
                    }
                    OpcaoAnexo(Icons.Rounded.Description, "Arquivo", cor) { verMais = false; escolher.launch("*/*") }
                    if (temImagemCopiada(ctx)) OpcaoAnexo(Icons.Rounded.ContentPaste, "Colar", cor) { verMais = false; colarPrint() }
                }
                if (historico.isNotEmpty()) LinhaMais(Icons.Rounded.History, "Mensagens que você mandou") { verMais = false; verHistorico = true }
                if (e.prefs.rapidas.isNotEmpty()) {
                    Text("Mensagens prontas: um toque envia", style = Texto.pequeno, color = c.apoio, modifier = Modifier.padding(start = 20.dp, end = 20.dp, top = 16.dp, bottom = 4.dp))
                    for (r in e.prefs.rapidas) LinhaMais(Icons.AutoMirrored.Rounded.Send, r) { verMais = false; enviar(r) }
                }
            }
        }
    }
    if (verContexto) {
        androidx.compose.material3.ModalBottomSheet({ verContexto = false }, containerColor = c.fundo) {
            Column(Modifier.padding(start = 20.dp, end = 20.dp, bottom = 32.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
                ContextoDetalhado(s, cor, sempreAberto = true)
            }
        }
    }
    Column(Modifier.fillMaxWidth().background(c.fundo)) {
        // Sessao que o celular so acompanha: no lugar da caixa, o que da para fazer com ela. 
        if (s.desktop || s.remota || !s.viva || !s.podeEnviar) {
            Doca { LeituraDaSessao(s, aoIrPara) }
            return@Column
        }
        val trabalhando = s.hospedada && s.status == "working"
        // modelo, esforco e permissoes a mao, sem ir aos ajustes
        val ag = e.agenteDa(s.conta)
        val temAjustes = s.hospedada && ag.id == "claude"
        if (verAjustes) {
            androidx.compose.material3.ModalBottomSheet({ verAjustes = false }, sheetState = androidx.compose.material3.rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = c.fundo) {
                // o aviso comum ficaria atras da folha: aqui ele aparece embaixo do titulo
                var recado by remember { mutableStateOf<String?>(null) }
                Column(Modifier.verticalScroll(rememberScrollState()).padding(start = 20.dp, end = 20.dp, bottom = 32.dp), verticalArrangement = Arrangement.spacedBy(20.dp)) {
                    Column {
                        Text("Como ele trabalha", style = Texto.tela, color = c.texto)
                        Text(
                            recado ?: if (trabalhando) "Modelo e esforço mudam quando ele terminar esta tarefa." else "Vale para esta conversa, a partir da próxima mensagem.",
                            style = Texto.apoio, color = if (recado != null) c.realce else c.apoio,
                            modifier = Modifier.semantics { liveRegion = androidx.compose.ui.semantics.LiveRegionMode.Polite },
                        )
                    }
                    androidx.compose.runtime.CompositionLocalProvider(LocalAviso provides { recado = it }) { AjustesDaSessao(e, s, ag, cor) }
                }
            }
        }
        val comTexto = texto.isNotBlank() || anexos.isNotEmpty()
        val interromper = { Hub.tecla(s.id, "esc") { erro, _ -> aviso(erro ?: "Interrompido") } }
        if (s.pergunta != null) {
            Text("Responda a pergunta acima. O que você escrever aqui espera ela fechar.", style = Texto.pequeno, color = c.apoio, modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 8.dp))
        }
        FilaDeMensagens(s, editandoFila) { item ->
            if (editandoFila == null) antesDaEdicao = campo.text
            editandoFila = item.id
            mudarTexto(item.texto)
            runCatching { foco.requestFocus() }
        }
        if (editandoFila != null) Row(Modifier.fillMaxWidth().padding(start = 16.dp, end = 12.dp), verticalAlignment = Alignment.CenterVertically) {
            Icon(Icons.Rounded.Edit, null, Modifier.size(16.dp), tint = c.realce)
            Text("Editando a mensagem da fila", style = Texto.rotulo, color = c.realce, modifier = Modifier.weight(1f).padding(start = 8.dp))
            IconButton({ sairDaEdicao() }) { Icon(Icons.Rounded.Close, "Cancelar a edição", tint = c.apoio) }
        }
        // Parada esperando voce e com a caixa vazia: as mensagens prontas a um toque.
        if (s.status == "idle" && !comTexto && s.fila.isEmpty() && s.pergunta == null && editandoFila == null && todasMsgs.isNotEmpty() && e.prefs.rapidas.isNotEmpty() && !ditado.ativo) {
            LazyRow(Modifier.fillMaxWidth().padding(top = 4.dp), contentPadding = PaddingValues(horizontal = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(e.prefs.rapidas) { r ->
                    Box(
                        Modifier.clip(CircleShape).background(c.cartao).clickable(role = Role.Button, onClickLabel = "Enviar") { enviar(r) }.heightIn(min = 44.dp).widthIn(max = 240.dp).padding(horizontal = 16.dp),
                        contentAlignment = Alignment.Center,
                    ) { Text(r, style = Texto.rotulo, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis) }
                }
            }
        }
        if (anexos.isNotEmpty() || subindo > 0) AnexosAntesDeEnviar(anexos.toList(), subindo, cor) { anexos.remove(it) }
        if (temPrint && anexos.size < 10) {
            androidx.compose.material3.AssistChip(
                onClick = colarPrint,
                label = { Text("Colar imagem copiada") },
                leadingIcon = { Icon(Icons.Rounded.ContentPaste, null, Modifier.size(18.dp)) },
                modifier = Modifier.padding(start = 12.dp, top = 4.dp),
                shape = FormaBotao,
            )
        }
        // Digitou "/": abre a lista de comandos e skills, filtrando conforme digita (some no primeiro espaco).
        val buscando = texto.startsWith("/") && texto.none { it.isWhitespace() }
        var comandos by remember(s.id) { mutableStateOf<List<io.github.duckv.app.Comando>>(emptyList()) }
        LaunchedEffect(buscando) { if (buscando) Hub.comandos(s.id) { comandos = it } }
        val achados = if (buscando && !ditado.ativo) filtrarComandos(comandos, texto) else emptyList()
        if (achados.isNotEmpty()) {
            ListaComandos(achados, s.hospedada, e.agenteDa(s.conta).curto) { cmd ->
                if (cmd.bloqueado != null) aviso(cmd.bloqueado) else mudarTexto(cmd.nome + " ")
            }
        }
        // Digitou "@": arquivos da pasta da sessao, filtrando pelo que vem depois dele.
        val citacao = citacaoNoCursor(campo.text, campo.selection.end)
        var arquivosAchados by remember(s.id) { mutableStateOf<List<String>>(emptyList()) }
        LaunchedEffect(citacao?.second) {
            val cq = citacao?.second
            if (cq == null) {
                arquivosAchados = emptyList()
                return@LaunchedEffect
            }
            kotlinx.coroutines.delay(150)
            Hub.arquivos(s.id, cq) { arquivosAchados = it.take(20) }
        }
        if (citacao != null && arquivosAchados.isNotEmpty() && !ditado.ativo) {
            ListaArquivos(arquivosAchados) { caminho ->
                val ini = citacao.first
                val novo = campo.text.substring(0, ini) + "@" + caminho + " " + campo.text.substring(campo.selection.end.coerceAtMost(campo.text.length))
                val pos = ini + caminho.length + 2
                campo = androidx.compose.ui.text.input.TextFieldValue(novo, androidx.compose.ui.text.TextRange(pos))
                arquivosAchados = emptyList()
            }
        }
        // segurando, o microfone continua no mesmo lugar para nao perder o dedo; a transcricao aparece em cima
        val gravandoSegurando = segurando && ditado.ativo
        if (gravandoSegurando) Transcricao(ditado)
        else if (ditado.ativo) {
            Box(Modifier.navigationBarsPadding()) {
                Gravando(
                    ditado,
                    aoDescartar = { ditado.cancelar() },
                    aoRevisar = { ditado.parar(paraOCampo) },
                    aoEnviar = enviarVoz,
                )
            }
            return@Column
        }
        Doca {
            Row(Modifier.fillMaxWidth().padding(4.dp), verticalAlignment = Alignment.Bottom) {
                IconButton({ verMais = true }) { Icon(Icons.Rounded.Add, "Anexar, mensagens prontas e as que você já mandou", tint = c.apoio) }
                // o campo (ou, segurando o microfone, a faixa da gravacao) no mesmo lugar, para nada pular
                if (gravandoSegurando) FaixaSegurando(ditado, Modifier.weight(1f))
                else androidx.compose.foundation.text.BasicTextField(
                    campo, { campo = it }, Modifier.weight(1f).heightIn(min = 48.dp).padding(start = 2.dp, end = 6.dp).focusRequester(foco),
                    textStyle = Texto.corpo.copy(color = c.texto), maxLines = 6, cursorBrush = androidx.compose.ui.graphics.SolidColor(c.primario),
                    keyboardOptions = KeyboardOptions(KeyboardCapitalization.Sentences),
                    decorationBox = { dentro ->
                        Box(Modifier.padding(vertical = 12.dp), contentAlignment = Alignment.CenterStart) {
                            if (texto.isEmpty()) Text(if (trabalhando) "Próxima mensagem" else if (s.hospedada) "Mensagem ou /comando" else "Mensagem", style = Texto.corpo, color = c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis)
                            dentro()
                        }
                    },
                )
                // escrevendo, o espaco e do texto; o modelo volta com a caixa vazia
                if (temAjustes && !comTexto && !trabalhando && !gravandoSegurando) {
                    val m = if (s.modo == null || s.modo == "default") "manual" else s.modo
                    val nome = nomeModelo(s.model).ifEmpty { "Modelo" }
                    val resumo = listOfNotNull(nome, ESFORCOS[s.effort], nomeDoModo(ag, m)).joinToString(", ")
                    Row(
                        Modifier.widthIn(max = 116.dp).clip(CircleShape).clickable(role = Role.Button) { verAjustes = true }.semantics { contentDescription = "Modelo, esforço e permissões: $resumo" }
                            .heightIn(min = 48.dp).padding(start = 8.dp, end = 4.dp),
                        verticalAlignment = Alignment.CenterVertically,
                    ) {
                        Text(nome, style = Texto.pequeno, color = c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                        Icon(Icons.Rounded.KeyboardArrowDown, null, tint = c.apoio, modifier = Modifier.size(18.dp))
                    }
                }
                // o contexto da conversa, so quando ele esta perto do fim
                val pctCtx = s.ctx?.pct ?: s.ultima?.let { u -> s.ctx?.tamanho?.takeIf { it > 0 }?.let { (u.entrada + u.cw + u.cr + u.saida) * 100.0 / it } }
                if (pctCtx != null && pctCtx >= 80) AnelContexto(pctCtx, cor, { verContexto = true })
                val pode = (texto.isNotBlank() || anexos.isNotEmpty()) && subindo == 0
                // campo vazio: o botao redondo grava uma mensagem de voz; com anexos, ele fica ao lado do enviar
                val gravarVoz = texto.isBlank() && subindo == 0
                // trabalhando e com a caixa vazia: um botao para parar, no lugar do enviar
                if (trabalhando && !comTexto && !gravandoSegurando) Box(
                    Modifier.padding(2.dp).size(44.dp).clip(CircleShape).background(c.texto).clickable(role = Role.Button, onClick = { interromper() }),
                    contentAlignment = Alignment.Center,
                ) { Icon(Icons.Rounded.Stop, "Parar a resposta", tint = c.fundo, modifier = Modifier.size(22.dp)) }
                if (gravarVoz) BotaoMicrofone(apertarMic, soltarMic, Modifier)
                if (!gravandoSegurando && (!gravarVoz || anexos.isNotEmpty())) {
                    val escala by androidx.compose.animation.core.animateFloatAsState(if (pode) 1f else 0.9f, androidx.compose.animation.core.spring(dampingRatio = 0.6f, stiffness = 600f), label = "enviar")
                    val fundo by androidx.compose.animation.animateColorAsState(if (pode) c.primario else c.cartaoAlto, androidx.compose.animation.core.tween(180), label = "fundoEnviar")
                    Box(
                        Modifier.padding(2.dp).size(44.dp).graphicsLayer { scaleX = escala; scaleY = escala }.clip(CircleShape).background(fundo)
                            .clickable(enabled = pode, role = Role.Button, onClick = enviarTudo),
                        contentAlignment = Alignment.Center,
                    ) { Icon(if (editandoFila != null) Icons.Rounded.CheckCircle else Icons.AutoMirrored.Rounded.Send, if (editandoFila != null) "Salvar" else if (trabalhando) "Pôr na fila" else "Enviar", tint = if (pode) c.noPrimario else c.apoio, modifier = Modifier.size(20.dp)) }
                }
            }
        }
    }
}

// Prefixo do nome primeiro, depois quem so contem o que foi digitado (nome ou o pedaco depois de "plugin:").
private fun filtrarComandos(itens: List<io.github.duckv.app.Comando>, digitado: String): List<io.github.duckv.app.Comando> {
    val q = digitado.removePrefix("/").lowercase()
    if (q.isEmpty()) return itens
    val nome = { c: io.github.duckv.app.Comando -> c.nome.removePrefix("/").lowercase() }
    val (comeca, contem) = itens.filter { nome(it).contains(q) }.partition { nome(it).startsWith(q) || nome(it).substringAfter(':').startsWith(q) }
    return comeca + contem
}

@Composable
private fun ListaComandos(itens: List<io.github.duckv.app.Comando>, hospedada: Boolean, agente: String, aoEscolher: (io.github.duckv.app.Comando) -> Unit) {
    val c = cores
    Column(
        Modifier.padding(horizontal = 12.dp, vertical = 6.dp).fillMaxWidth().clip(FormaCartao).background(c.cartao),
    ) {
        Text(
            if (hospedada) "Comandos e skills" else "Skills, os comandos do $agente só valem nas conversas abertas pelo celular",
            style = Texto.pequeno, color = c.apoio, modifier = Modifier.padding(start = 16.dp, end = 16.dp, top = 10.dp, bottom = 2.dp),
        )
        LazyColumn(Modifier.heightIn(max = 264.dp)) {
            items(itens, key = { it.nome }) { cmd ->
                val bloq = cmd.bloqueado != null
                Row(
                    Modifier.fillMaxWidth().clickable(role = Role.Button, onClickLabel = "Usar ${cmd.nome}") { aoEscolher(cmd) }
                        .padding(horizontal = 16.dp, vertical = 9.dp)
                        .then(if (bloq) Modifier.alpha(0.55f) else Modifier),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f)) {
                        Text(cmd.nome, style = Texto.codigo, color = if (bloq) c.apoio else c.realce, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        val sub = cmd.bloqueado ?: cmd.desc
                        if (sub.isNotBlank()) Text(sub, style = Texto.pequeno, color = c.apoio, maxLines = 2, overflow = TextOverflow.Ellipsis)
                    }
                    EspacoLargo(12.dp)
                    Text(
                        when (cmd.tipo) { "skill" -> "skill"; "personalizado" -> "seu"; else -> cmd.origem.substringBefore(' ').lowercase() },
                        style = Texto.pequeno, color = c.apoio,
                    )
                }
            }
        }
    }
}

/** Sessao do Claude desktop: o celular acompanha; para conversar, retoma a mesma conversa por aqui. */
@Composable
fun ContinuarDoDesktop(s: Sessao, aoAbriu: (String) -> Unit) {
    val c = cores
    val aviso = LocalAviso.current
    var abrindo by remember { mutableStateOf(false) }
    Column(Modifier.padding(16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
        Text(
            if (s.status == "working") "Esta conversa está trabalhando no Claude desktop. Espere ela terminar para continuar por aqui."
            else if (s.agente != "claude") "Conversa salva. Para mandar mensagens, continue a mesma conversa pelo celular. Se ela estiver aberta no computador, feche lá antes, para as duas não escreverem juntas."
            else "Conversa do Claude desktop. Para mandar mensagens, continue a mesma conversa pelo celular. Feche-a no desktop antes, para as duas não escreverem juntas.",
            style = Texto.apoio, color = c.apoio,
        )
        Botao(
            if (abrindo) "Abrindo" else "Continuar pelo celular",
            {
                abrindo = true
                Hub.mandar(JSONObject().put("t", "start").put("resume", s.sessaoId).put("cols", 60).put("rows", 32)) { erro, r ->
                    abrindo = false
                    if (erro != null) aviso(erro) else r?.optString("instance")?.let(aoAbriu)
                }
            },
            Modifier.fillMaxWidth(), Icons.Rounded.Add, Peso.Principal, habilitado = !abrindo && s.status != "working" && s.sessaoId != null,
        )
    }
}

// ------------------------------------------------------------ controles

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Controles(e: Estado, s: Sessao, cor: Color, aoTerminal: () -> Unit, aoNova: () -> Unit) {
    val c = cores
    val aviso = LocalAviso.current
    val enviar = { t: String, ok: String -> Hub.enviar(s.id, t) { erro, _ -> aviso(erro ?: ok) } }
    val tecla = { k: String, ok: String -> Hub.tecla(s.id, k) { erro, _ -> aviso(erro ?: ok) } }
    Column(Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp), verticalArrangement = Arrangement.spacedBy(26.dp)) {
        if (!s.hospedada) {
            // Sessao do computador: o celular so le os ajustes, entao eles aparecem como leitura.
            Column(Modifier.clip(FormaCartao).background(c.cartao)) {
                Leitura(Icons.Rounded.Memory, "Modelo", s.model ?: "Não informado", Modifier)
                Divisoria(Modifier.padding(start = 56.dp))
                Leitura(Icons.Rounded.Psychology, "Esforço", ESFORCOS[s.effort] ?: s.effort ?: "Padrão", Modifier)
                Divisoria(Modifier.padding(start = 56.dp))
                Leitura(Icons.Rounded.Shield, "Permissões", nomeDoModo(s.modo).replaceFirstChar { it.uppercase() }, Modifier)
            }
            Column {
                if (s.desktop) {
                    TituloSecao(if (s.agente == "claude") "Conversa do Claude Code" else "Conversa do ${e.agente(s.agente).nome}")
                    Text("Daqui você acompanha a conversa. Para comandar, toque em Continuar pelo celular, na aba Conversa: a mesma conversa passa a rodar por aqui.", style = Texto.apoio, color = c.apoio)
                    return@Column
                }
                TituloSecao("Conversa aberta no computador")
                Text("Daqui você conversa, usa as mensagens rápidas e responde pedidos de permissão. Para trocar modelo, esforço e modo, interromper ou encerrar pelo celular, abra a conversa por aqui.", style = Texto.apoio, color = c.apoio)
                if (e.host.disponivel) {
                    Espaco(12.dp)
                    Botao("Nova conversa nesta conta", aoNova, Modifier.fillMaxWidth(), Icons.Rounded.Add, Peso.Principal)
                }
            }
            return@Column
        }
        val ag = e.agenteDa(s.conta)
        Column {
            TituloSecao("Ações")
            Column(Modifier.clip(FormaCartao).background(c.cartao)) {
                LinhaAcao(Icons.Rounded.PanTool, "Interromper", "Para o que ele está fazendo agora. A conversa continua aberta.", { tecla("esc", "Interrompido") })
                Divisoria(Modifier.padding(start = 54.dp))
                // cada agente tem o seu comando para resumir a conversa e liberar contexto
                LinhaAcao(Icons.Rounded.CloseFullscreen, "Compactar", "Resume o que já foi dito para sobrar espaço. Ele continua sabendo do assunto.", { enviar(comandoCompactar(ag.id), "Compactação pedida") })
                Divisoria(Modifier.padding(start = 54.dp))
                LinhaAcao(Icons.Rounded.CleaningServices, "Começar do zero", "Ele esquece tudo o que foi dito aqui. Os arquivos não mudam.", { enviar(if (ag.id == "codex" || ag.id == "opencode") "/new" else "/clear", "Conversa limpa") }, confirmar = true)
                Divisoria(Modifier.padding(start = 54.dp))
                LinhaAcao(Icons.Rounded.PowerSettingsNew, "Encerrar", "Fecha o agente no computador. Dá para continuar depois, em Ver antigas.", {
                    Hub.mandar(JSONObject().put("t", "stop").put("instance", s.id)) { erro, _ -> aviso(erro ?: "Conversa encerrada") }
                }, confirmar = true)
            }
        }
        // Os outros agentes guardam o que foi escolhido ao abrir; para trocar, abre-se uma sessao nova.
        if (ag.id != "claude") Column {
            TituloSecao("Ajustes desta conversa")
            Column(Modifier.clip(FormaCartao).background(c.cartao)) {
                Leitura(Icons.Rounded.Memory, "Modelo", s.model?.let { nomeDoModelo(ag, it) } ?: "Padrão da conta", Modifier)
                Divisoria(Modifier.padding(start = 56.dp))
                Leitura(Icons.Rounded.Shield, "Permissões", s.modo?.let { nomeDoModo(ag, it) } ?: ag.modos.firstOrNull()?.rotulo ?: "Perguntar", Modifier)
            }
            Text("Para trocar o modelo ou o modo, abra uma conversa nova nesta conta.", style = Texto.pequeno, color = c.apoio, modifier = Modifier.padding(top = 8.dp))
        }
        if (ag.id == "claude") Column(verticalArrangement = Arrangement.spacedBy(22.dp)) {
            TituloSecao("Ajustes desta conversa", Modifier.padding(bottom = 0.dp))
            AjustesDaSessao(e, s, ag, cor)
            if (s.rodape.isNotBlank()) Text("O Claude Code mostra agora: ${s.rodape}", style = Texto.pequeno, color = c.apoio)
        }
        Column {
            TituloSecao("Avançado")
            Text("A tela crua do ${ag.nome}, com teclas e um campo para digitar. Serve para as perguntas que não viram botão.", style = Texto.apoio, color = c.apoio)
            Espaco(10.dp)
            Botao("Ver a tela do terminal", aoTerminal, Modifier.fillMaxWidth(), Icons.Rounded.Terminal, Peso.Quieto)
        }
    }
}

/** Uma opcao do menu de anexar: circulo com o icone e o nome embaixo. */
@Composable
internal fun LinhaMais(icone: ImageVector, texto: String, aoTocar: () -> Unit) {
    val c = cores
    Row(
        Modifier.fillMaxWidth().clickable(role = Role.Button, onClick = aoTocar).heightIn(min = 52.dp).padding(horizontal = 20.dp, vertical = 8.dp),
        horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(icone, null, tint = c.apoio, modifier = Modifier.size(20.dp))
        Text(texto, style = Texto.corpo, color = c.texto, maxLines = 2, overflow = TextOverflow.Ellipsis)
    }
}

@Composable
private fun OpcaoAnexo(icone: ImageVector, nome: String, cor: Color, aoTocar: () -> Unit) {
    val c = cores
    Column(
        Modifier.clip(FormaCartao).clickable(role = Role.Button, onClick = aoTocar).padding(12.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp),
    ) {
        Box(Modifier.size(60.dp).clip(CircleShape).background(cor.copy(alpha = 0.16f)), contentAlignment = Alignment.Center) {
            Icon(icone, null, tint = cor, modifier = Modifier.size(28.dp))
        }
        Text(nome, style = Texto.rotulo, color = c.texto)
    }
}

// Um toque para modelo e esforco juntos. O Haiku fica no esforco padrao dele.
private val COMBINACOES = listOf(Triple("Rápido", "haiku", null), Triple("Dia a dia", "sonnet", "medium"), Triple("A fundo", "opus", "high"))

/** Modelo, esforco e permissoes da sessao: o mesmo painel na folha da conversa e em Controles. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun AjustesDaSessao(e: Estado, s: Sessao, ag: io.github.duckv.app.Agente, cor: Color) {
    val c = cores
    val aviso = LocalAviso.current
    // O Claude Code so confirma a troca na proxima leitura; ate la vale o que voce tocou.
    var modeloTocado by remember(s.id, s.model) { mutableStateOf<String?>(null) }
    var esforcoTocado by remember(s.id, s.effort) { mutableStateOf<String?>(null) }
    val modelos = e.host.modelos.filter { it != "default" }
    val lido = s.model.orEmpty().lowercase()
    val modelo = modeloTocado ?: modelos.firstOrNull { it != "opusplan" && lido.contains(it) }
    val esforco = esforcoTocado ?: s.effort
    val quando = if (s.status == "working") ", quando ele terminar" else ""
    val pedir = { m: String?, ef: String?, feito: String ->
        val modeloAntes = modeloTocado
        val esforcoAntes = esforcoTocado
        if (m != null) modeloTocado = m
        if (ef != null) esforcoTocado = ef
        val falhou = { erro: String -> modeloTocado = modeloAntes; esforcoTocado = esforcoAntes; aviso(erro) }
        val doEsforco = { if (ef != null) Hub.enviar(s.id, "/effort $ef") { erro, _ -> if (erro != null) falhou(erro) else aviso(feito + quando) } }
        if (m == null) doEsforco()
        else Hub.enviar(s.id, "/model $m") { erro, _ -> if (erro != null) falhou(erro) else if (ef != null) doEsforco() else aviso(feito + quando) }
    }
    val combinacoes = COMBINACOES.filter { (_, m, ef) -> m in modelos && (ef == null || ef in e.host.esforcos) }
    Column(verticalArrangement = Arrangement.spacedBy(20.dp)) {
        if (combinacoes.isNotEmpty()) Row(Modifier.height(androidx.compose.foundation.layout.IntrinsicSize.Min), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            for ((nome, m, ef) in combinacoes) {
                val sim = modelo == m && (ef == null || esforco == ef)
                Column(
                    Modifier.weight(1f).fillMaxHeight().clip(FormaCartao).background(cor.copy(alpha = if (sim) 0.32f else 0.12f).compositeOver(c.fundo))
                        .selectable(sim, role = Role.RadioButton) { pedir(m, ef, "$nome escolhido") }.padding(horizontal = 12.dp, vertical = 14.dp),
                ) {
                    Text(nome, style = Texto.rotulo.copy(fontWeight = FontWeight.SemiBold), color = c.texto)
                    Text(listOfNotNull(MODELOS[m] ?: m, ef?.let { "esforço ${(ESFORCOS[it] ?: it).lowercase()}" }).joinToString(", "), style = Texto.pequeno, color = c.texto)
                }
            }
        }
        Column {
            CabecalhoAjuste("Modelo", nomeModelo(s.model).ifEmpty { null })
            FlowRow(Modifier.selectableGroup(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                for (m in modelos) Escolha(MODELOS[m] ?: m, m == modelo, { pedir(m, null, "Modelo: ${MODELOS[m] ?: m}") })
            }
            SOBRE_MODELO[modelo]?.let { Text(it, style = Texto.pequeno, color = c.apoio) }
        }
        Column {
            CabecalhoAjuste("Esforço de raciocínio", null)
            FlowRow(Modifier.selectableGroup(), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                for (ef in e.host.esforcos) Escolha(ESFORCOS[ef] ?: ef, ef == esforco, { pedir(null, ef, "Esforço: ${ESFORCOS[ef] ?: ef}") })
            }
            SOBRE_ESFORCO[esforco]?.let { Text(it, style = Texto.pequeno, color = c.apoio) }
        }
        Column {
            CabecalhoAjuste("Permissões", null)
            EscolhaModo(s, ag, cor)
        }
    }
}

/** Modo de permissao escolhido direto, na conversa e nos ajustes. Ate o computador confirmar, vale o que voce tocou. */
@Composable
private fun EscolhaModo(s: Sessao, ag: io.github.duckv.app.Agente, cor: Color) {
    val aviso = LocalAviso.current
    val atual = if (s.modo == null || s.modo == "default") "manual" else s.modo
    var tocado by remember(s.id, s.modo) { mutableStateOf<String?>(null) }
    ListaEscolha(opcoesModo(ag), tocado ?: atual, { m ->
        if (m != (tocado ?: atual)) {
            tocado = m
            Hub.modo(s.id, m) { erro, _ ->
                if (erro != null) { tocado = null; aviso(erro) }
                else aviso("Permissões: ${nomeDoModo(ag, m)}")
            }
        }
    }, cor = cor)
}

@Composable
private fun Leitura(icone: ImageVector, rotulo: String, valor: String, modifier: Modifier) {
    val c = cores
    // item de lista do Material 3: icone, rotulo e valor
    Row(modifier.fillMaxWidth().heightIn(min = 56.dp).padding(horizontal = 16.dp, vertical = 8.dp), verticalAlignment = Alignment.CenterVertically) {
        Icon(icone, null, tint = c.apoio, modifier = Modifier.size(24.dp))
        Column(Modifier.padding(start = 16.dp)) {
            Text(rotulo, style = Texto.pequeno, color = c.apoio)
            Text(valor, style = Texto.corpo, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

// ------------------------------------------------------------ terminal

// Duas fileiras inteiras a vista, coladas no campo: numa so, que rolava, o Shift+Tab ficava escondido.
private val TECLAS: List<List<Triple<String, String?, ImageVector?>>> = listOf(
    listOf(Triple("esc", "Esc", null), Triple("shift-tab", "Shift+Tab", null), Triple("tab", "Tab", null), Triple("ctrl-c", "Ctrl+C", null)),
    listOf(
        Triple("left", null, Icons.AutoMirrored.Rounded.KeyboardArrowLeft),
        Triple("up", null, Icons.Rounded.KeyboardArrowUp),
        Triple("down", null, Icons.Rounded.KeyboardArrowDown),
        Triple("right", null, Icons.AutoMirrored.Rounded.KeyboardArrowRight),
        Triple("enter", null, Icons.AutoMirrored.Rounded.KeyboardReturn),
    ),
)
private val NOME_DA_TECLA = mapOf("left" to "Seta para a esquerda", "up" to "Seta para cima", "down" to "Seta para baixo", "right" to "Seta para a direita", "enter" to "Enter")

@Composable
private fun Tecla(rotulo: String?, icone: ImageVector?, descricao: String, modifier: Modifier, aoTocar: () -> Unit) {
    val c = cores
    Box(
        modifier.height(44.dp).clip(FormaBotao).background(c.marcado).clickable(role = Role.Button, onClick = aoTocar).semantics { contentDescription = descricao },
        contentAlignment = Alignment.Center,
    ) {
        if (icone != null) Icon(icone, null, tint = c.texto) else Text(rotulo.orEmpty(), style = Texto.rotulo, color = c.texto, maxLines = 1)
    }
}

@Composable
private fun Terminal(s: Sessao) {
    val c = cores
    val aviso = LocalAviso.current
    val tela by Hub.tela.collectAsState()
    val ligado by Hub.ligado.collectAsState()
    val estilo = TextStyle(fontFamily = Mono, fontSize = 12.sp, lineHeight = 15.6.sp, color = Color(0xFFF7EFE8))
    val medidor = rememberTextMeasurer()
    val densidade = LocalDensity.current
    val letra = remember { medidor.measure("MMMMMMMMMM", estilo) }
    val cw = letra.size.width / 10f
    val lh = with(densidade) { 15.6.sp.toPx() }
    var tamanho by remember { mutableStateOf(0 to 0) }
    val pad = with(densidade) { 10.dp.toPx() }
    val cols = ((tamanho.first - 2 * pad) / cw).toInt()
    val rows = ((tamanho.second - 2 * pad) / lh).toInt()
    LaunchedEffect(cols, rows, ligado) {
        if (cols >= 20 && rows > 4 && ligado == true) {
            Hub.mandar(JSONObject().put("t", "term").put("instance", s.id).put("on", true).put("cols", cols).put("rows", rows))
        }
    }
    DisposableEffect(s.id) { onDispose { Hub.mandar(JSONObject().put("t", "term").put("instance", s.id).put("on", false)) } }

    val pagina = lembrarPagina()
    var digitado by rememberSaveable(s.id) { mutableStateOf("") }
    Column(Modifier.fillMaxSize().navigationBarsPadding()) {
        Espaco(8.dp)
        // links na tela (o de login, por exemplo) e as opcoes da pergunta aberta, como botoes
        val links = tela?.links?.takeIf { it.isNotEmpty() } ?: s.links
        val pergunta = s.pergunta
        if (links.isNotEmpty() || pergunta != null) {
            LazyRow(contentPadding = PaddingValues(start = 12.dp, end = 12.dp, bottom = 10.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                items(links) { u ->
                    Botao(
                        "Abrir " + (runCatching { android.net.Uri.parse(u).host }.getOrNull() ?: "link"),
                        { pagina(u) },
                        icone = Icons.AutoMirrored.Rounded.OpenInNew, peso = Peso.Principal, altura = 42.dp,
                    )
                }
                if (pergunta != null) items(pergunta.opcoes) { o ->
                    Botao(
                        if (o.tecla.length == 1 && o.tecla[0].isDigit()) "${o.tecla}. ${o.rotulo}" else o.rotulo,
                        { Hub.tecla(s.id, o.tecla) { erro, _ -> if (erro != null) aviso(erro) } },
                        Modifier.widthIn(max = 280.dp), peso = Peso.Comum, altura = 42.dp, linhas = 1,
                    )
                }
            }
        }
        Box(
            Modifier.weight(1f).fillMaxWidth().padding(start = 12.dp, end = 12.dp, bottom = 8.dp).clip(FormaBotao).background(Color(0xFF141413))
                .onSizeChanged { tamanho = it.width to it.height },
        ) {
            val t = tela
            if (t == null) {
                Text("Carregando a tela…", style = estilo, modifier = Modifier.padding(10.dp))
            } else {
                Text(t.linhas.joinToString("\n").replace('\u23F5', '\u25B6'), style = estilo, softWrap = false, maxLines = Int.MAX_VALUE, modifier = Modifier.padding(10.dp))
                with(densidade) {
                    Box(
                        Modifier.offset(x = (pad + t.cx * cw).toDp(), y = (pad + t.cy * lh).toDp())
                            .size(cw.toDp(), lh.toDp()).background(Color(0xFFD97757).copy(alpha = 0.7f)),
                    )
                }
            }
        }
        Column(Modifier.padding(start = 12.dp, end = 12.dp, bottom = 8.dp), verticalArrangement = Arrangement.spacedBy(6.dp)) {
            for (fileira in TECLAS) Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                for ((k, rotulo, ic) in fileira) Tecla(rotulo, ic, NOME_DA_TECLA[k] ?: rotulo ?: k, Modifier.weight(if (k == "shift-tab") 1.6f else 1f)) {
                    Hub.tecla(s.id, k) { erro, _ -> if (erro != null) aviso(erro) }
                }
            }
        }
        // digitar no terminal: o codigo que a pagina de login mostra, ou uma resposta escrita
        val digitar = {
            val t = digitado.trim()
            if (t.isNotEmpty()) Hub.mandar(JSONObject().put("t", "digitar").put("instance", s.id).put("text", t)) { erro, _ -> if (erro != null) aviso(erro) else digitado = "" }
        }
        Row(Modifier.fillMaxWidth().padding(start = 12.dp, end = 8.dp, bottom = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            OutlinedTextField(
                digitado, { digitado = it }, Modifier.weight(1f), singleLine = true,
                // o corretor trocaria comandos e codigos; o Enter do teclado manda, como num terminal
                keyboardOptions = KeyboardOptions(KeyboardCapitalization.None, autoCorrectEnabled = false, imeAction = ImeAction.Send),
                keyboardActions = KeyboardActions(onSend = { digitar() }),
                placeholder = { Text("Comando, código ou resposta", color = cores.apoio, maxLines = 1) },
                textStyle = Texto.codigo.copy(color = cores.texto), shape = FormaBotao, colors = campoCores(),
            )
            IconButton(digitar, enabled = digitado.isNotBlank()) { Icon(Icons.AutoMirrored.Rounded.Send, "Digitar e apertar Enter", tint = if (digitado.isNotBlank()) cores.realce else cores.apoio) }
        }
    }
}
