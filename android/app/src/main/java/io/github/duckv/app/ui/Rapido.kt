package io.github.duckv.app.ui

import androidx.compose.animation.animateColorAsState
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.selection.selectable
import androidx.compose.foundation.selection.selectableGroup
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.AutoAwesome
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.alpha
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.focus.onFocusChanged
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.SolidColor
import androidx.compose.ui.graphics.compositeOver
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardCapitalization
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.duckv.app.Conta
import io.github.duckv.app.Estado
import io.github.duckv.app.Hub
import io.github.duckv.app.Sessao
import io.github.duckv.app.pasta
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject

/** Para onde a folha rapida leva o app quando fecha. */
sealed interface Destino {
    data class Sessao(val id: String) : Destino
    data class Equipe(val id: String, val falhas: List<String>) : Destino
    data class Nova(val conta: String?, val cwd: String, val texto: String) : Destino
    data object Inicio : Destino
}

/**
 * A folha rapida: abre por cima de qualquer app (bloco das configuracoes rapidas, atalho do icone e widget).
 * De cima para baixo: o que a sessao deve fazer, a conta, a pasta, Abrir sessao, as sessoes da conta e Mais opcoes.
 */
@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FolhaRapida(aoFechar: () -> Unit, contaInicial: String? = null, noApp: Boolean = false, aoIr: (Destino) -> Unit) {
    val c = cores
    val estado = rememberModalBottomSheetState(skipPartiallyExpanded = true)
    val escopo = rememberCoroutineScope()
    // fecha com a folha descendo, e so depois leva ao app
    val ir: (Destino?) -> Unit = { d ->
        escopo.launch { estado.hide() }.invokeOnCompletion { if (d == null) aoFechar() else aoIr(d) }
    }
    val e by Hub.estado.collectAsState()
    val ligado by Hub.ligado.collectAsState()
    val pareado by Hub.pareado.collectAsState()
    val opcoes by Hub.opcoes.collectAsState()
    ModalBottomSheet({ aoFechar() }, sheetState = estado, containerColor = c.fundo, contentColor = c.texto) {
        val est = e
        Column(Modifier.fillMaxWidth().imePadding().navigationBarsPadding()) {
            // dentro do app, o computador e o que ja esta na tela
            if (!noApp) ChipsDeComputador(Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, bottom = 12.dp))
            val ativo by Hub.ativo.collectAsState()
            androidx.compose.runtime.key(ativo) { when {
                !pareado -> NaoPareado { ir(Destino.Inicio) }
                ligado == false -> Desligado()
                est == null -> Conectando()
                else -> Escolhas(est, contaInicial, noApp, ir)
            } }
        }
    }
}

@Composable
private fun Escolhas(e: Estado, contaInicial: String?, noApp: Boolean, ir: (Destino?) -> Unit) {
    val c = cores
    val agora = relogio(e)
    val equipe = contasDaEquipe(e)
    // a escolha da ultima vez, se ainda existir
    var escolha by rememberSaveable {
        val guardada = contaInicial ?: Hub.contaRapida
        mutableStateOf(
            when {
                guardada == TODAS && equipe.size >= 2 -> TODAS
                e.contas.any { it.id == guardada } -> guardada
                else -> AUTO
            },
        )
    }
    val auto = contaAutomatica(e)
    val conta: Conta? = when (escolha) {
        AUTO -> auto
        TODAS -> null
        else -> e.contas.find { it.id == escolha }
    }
    val todas = escolha == TODAS
    var texto by rememberSaveable { mutableStateOf("") }
    var isolar by rememberSaveable { mutableStateOf(true) }
    var cwd by rememberSaveable { mutableStateOf("") }
    var erro by remember { mutableStateOf<String?>(null) }
    var erroTexto by remember { mutableStateOf<String?>(null) }
    var abrindo by remember { mutableStateOf(false) }

    // pastas recentes, com a pasta padrao da conta escolhida na frente
    val padrao = conta?.padroes?.cwd?.takeIf { it.isNotBlank() }
    val pastas = (listOfNotNull(padrao) + e.host.pastas).distinctBy { it.trimEnd('\\', '/').lowercase() }.take(8)
    LaunchedEffect(escolha, conta?.id) {
        cwd = padrao ?: cwd.takeIf { it in pastas } ?: pastas.firstOrNull().orEmpty()
        erro = null
        erroTexto = null
    }

    // sem resposta do computador em 20 s: provavelmente uma versao antiga do duckV, que ignora o pedido
    LaunchedEffect(abrindo) {
        if (!abrindo) return@LaunchedEffect
        delay(20_000)
        if (abrindo) {
            abrindo = false
            erro = "O computador não respondeu. Confira se o duckV dele está atualizado."
        }
    }

    // o campo da tarefa ja vem com o teclado aberto
    val foco = remember { FocusRequester() }
    val teclado = androidx.compose.ui.platform.LocalSoftwareKeyboardController.current
    LaunchedEffect(Unit) {
        delay(150)
        runCatching { foco.requestFocus() }
        teclado?.show()
    }

    fun abrir() {
        erro = null
        erroTexto = null
        val t = texto.trim()
        if (todas) {
            if (t.length < 3) {
                erroTexto = "Escreva o que a equipe deve fazer."
                return
            }
            abrindo = true
            abrirEquipe(e, cwd, t, { put("isolar", isolar) }) { er, id, falhas ->
                abrindo = false
                if (er != null || id == null) erro = er else ir(Destino.Equipe(id, falhas))
            }
            return
        }
        val ct = conta ?: return
        val ag = e.agenteDa(ct.id)
        val p = ct.padroes
        abrindo = true
        Hub.mandar(
            JSONObject().put("t", "start").put("account", ct.id).put("cwd", cwd).put("name", "")
                .put("model", p.model?.takeIf { m -> ag.modelos.any { it.id == m } } ?: "default")
                .put("effort", p.effort?.takeIf { m -> ag.esforcos.any { it.id == m } } ?: JSONObject.NULL)
                .put("mode", p.mode?.takeIf { m -> ag.modos.any { it.id == m } } ?: ag.modos.firstOrNull()?.id ?: "manual")
                .put("cols", 60).put("rows", 32)
                .apply { if (t.isNotEmpty()) put("texto", t.take(8000)) },
        ) { er, r ->
            abrindo = false
            val id = r?.optString("instance")?.takeIf { it.isNotEmpty() }
            if (er != null || id == null) erro = er ?: "O computador não abriu a conversa." else ir(Destino.Sessao(id))
        }
    }

    val modoPato = Hub.opcoes.collectAsState().value.pato
    val margem = Modifier.padding(horizontal = 16.dp)
    Column {
    Column(
        Modifier.fillMaxWidth().weight(1f, fill = false).verticalScroll(rememberScrollState()).padding(bottom = 12.dp),
        verticalArrangement = Arrangement.spacedBy(20.dp),
    ) {
        // 1. a tarefa: vira a primeira mensagem da sessao. O pato de quem vai fazer espera em pe na borda da caixa.
        Column(margem) {
            Row(verticalAlignment = Alignment.Bottom) {
                Column(Modifier.weight(1f).padding(bottom = 14.dp)) {
                    Text(if (todas) "O que a equipe vai fazer?" else "O que vamos fazer?", style = Texto.tela, color = c.texto, modifier = Modifier.semantics { heading() })
                    Text(
                        erroTexto ?: if (todas) "As contas dividem a tarefa entre si." else "Ou abra em branco e converse depois.",
                        style = Texto.apoio, color = if (erroTexto != null) c.perigo else c.apoio, modifier = Modifier.padding(top = 2.dp),
                    )
                }
                if (modoPato != "nenhum") {
                    if (todas) Patinhos(equipe, Modifier.offset(y = 2.dp), alto = 44.dp)
                    else conta?.let {
                        Pato(if (texto.isBlank()) "parado" else "trabalha", modoPato, Color(it.cor), Modifier.offset(y = 2.dp).size(width = 104.dp, height = 58.dp), tipo = it.pato, repouso = 0.8f)
                    }
                }
            }
            var focado by remember { mutableStateOf(false) }
            val borda by animateColorAsState(if (erroTexto != null) c.perigo else if (focado) c.vazio else c.linha, label = "borda")
            BasicTextField(
                texto, { texto = it.take(8000); erroTexto = null },
                Modifier.fillMaxWidth().clip(FormaCaixa).background(c.superficie).border(2.dp, borda, FormaCaixa).focusRequester(foco).onFocusChanged { focado = it.isFocused },
                textStyle = Texto.corpo.copy(color = c.texto), minLines = 2, maxLines = 7, cursorBrush = SolidColor(c.primario),
                keyboardOptions = androidx.compose.foundation.text.KeyboardOptions(capitalization = KeyboardCapitalization.Sentences),
                decorationBox = { dentro ->
                    Box(Modifier.padding(horizontal = 20.dp, vertical = 16.dp)) {
                        if (texto.isEmpty()) Text(if (todas) "Revise o app inteiro e corrija o que estiver quebrado" else "Rode os testes e corrija o que falhar", style = Texto.corpo, color = c.apoio)
                        dentro()
                    }
                },
            )
        }

        // 2. a conta: cada uma na sua lagoa, com a agua no nivel do limite que resta. A escolhida nada.
        Column {
            Text("Quem faz", style = Texto.rotulo, color = c.texto, modifier = margem.padding(bottom = 10.dp).semantics { heading() })
            val rolagem = rememberScrollState()
            val largura = larguraConta
            val passo = with(LocalDensity.current) { (largura + 10.dp).roundToPx() }
            LaunchedEffect(Unit) {
                // a escolha guardada ja aparece, mesmo la no fim da fila
                val i = if (todas) e.contas.size + 1 else e.contas.indexOfFirst { it.id == escolha } + 1
                if (i > 1) rolagem.scrollTo((i - 1) * passo)
            }
            Row(Modifier.horizontalScroll(rolagem).then(margem).selectableGroup(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                fun lagoa(ct: Conta, nada: Boolean) = Comporta(ct.cinco?.pct ?: 0.0, if (nada) "trabalha" else if (ct.semLogin) "dorme" else "parado", ct.pato)
                val comPato = modoPato != "nenhum"
                CartaoConta("Automática", auto?.let { "usa ${it.nome}" } ?: "nenhuma conta", listOfNotNull(auto?.let { lagoa(it, escolha == AUTO) }), comPato, escolha == AUTO, automatica = true) { escolha = AUTO; Hub.contaRapida = AUTO }
                for (ct in e.contas) CartaoConta(
                    ct.nome, when { !ct.instalado -> "não instalado"; ct.semLogin -> "saiu do login"; else -> ct.cinco?.pct?.let { "${it.toInt()}% usado" } ?: "sem leitura" },
                    listOf(lagoa(ct, escolha == ct.id)), comPato, escolha == ct.id, habilitado = ct.instalado, alerta = ct.semLogin,
                ) { escolha = ct.id; Hub.contaRapida = ct.id }
                if (equipe.size >= 2) CartaoConta("Todas juntas", plural(equipe.size, "conta", "contas"), equipe.take(4).map { lagoa(it, todas) }, comPato, todas) { escolha = TODAS; Hub.contaRapida = TODAS }
            }
            // a mesma escolha da tela Nova: num repositorio git, cada pato no seu branch
            if (todas) Box(margem.padding(top = 8.dp)) {
                Chave(
                    "Uma cópia por pato", isolar,
                    "Num repositório git, cada conta trabalha no seu branch, numa cópia da pasta, e você junta o melhor depois. Sem git, todas usam a mesma pasta.",
                ) { isolar = it }
            }
        }

        // 3. a pasta, com o lugar dela: duas pastas de mesmo nome nao se confundem
        Column {
            Text("Onde", style = Texto.rotulo, color = c.texto, modifier = margem.padding(bottom = 10.dp).semantics { heading() })
            if (pastas.isEmpty()) Text("Nenhuma pasta usada ainda. Toque em Mais opções para procurar no computador.", style = Texto.apoio, color = c.apoio, modifier = margem)
            else Row(Modifier.horizontalScroll(rememberScrollState()).then(margem).selectableGroup(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                for (f in pastas) Row(
                    Modifier.cartela(cwd == f) { cwd = f }.semantics { contentDescription = f }.heightIn(min = 60.dp).padding(start = 14.dp, end = 18.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    PixelArte(PASTA, Modifier.size(width = 28.dp, height = 22.dp), mapOf('#' to c.texto, 'o' to c.primario, 'l' to lerp(c.primario, Color.White, 0.35f)))
                    Column(Modifier.widthIn(max = 180.dp).padding(start = 12.dp)) {
                        Text(pasta(f).ifEmpty { f }, style = Texto.rotulo, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        val onde = lugarDaPasta(f)
                        if (onde.isNotEmpty()) Text(onde, style = Texto.pequeno, color = c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    }
                }
            }
        }

        // 4. as sessoes vivas da conta escolhida (ou de todas)
        val vivas = (if (todas) e.sessoes.filter { it.viva && !it.remota } else e.vivas(conta?.id.orEmpty()))
            .sortedWith(compareByDescending<Sessao> { it.precisa }.thenByDescending { it.status == "working" }.thenByDescending { it.inicio })
        if (!noApp) Column(margem) {
            TituloSecao(if (todas) "Conversas das contas" else "Conversas de ${conta?.nome ?: "nenhuma conta"}")
            if (vivas.isEmpty()) Text(
                if (todas) "Nenhuma conversa aberta agora." else "Nenhuma conversa aberta em ${conta?.nome ?: "nenhuma conta"}.",
                style = Texto.apoio, color = c.apoio,
            )
            else Column(Modifier.fillMaxWidth().clip(FormaCartao).background(c.cartao).padding(vertical = 4.dp)) {
                for (s in vivas.take(5)) LinhaRapida(s, e.conta(s.conta), todas) { ir(Destino.Sessao(s.id)) }
                if (vivas.size > 5) Text("E mais ${vivas.size - 5} no app.", style = Texto.pequeno, color = c.apoio, modifier = Modifier.padding(horizontal = 16.dp, vertical = 8.dp))
            }
        }

    }
        // a acao principal fica presa embaixo: com o teclado aberto, enviar continua a um toque
        Column(Modifier.padding(start = 16.dp, end = 16.dp, top = 8.dp, bottom = 12.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            val aviso = if (!e.host.disponivel) "O computador não conseguiu carregar o terminal virtual, então não dá para abrir conversas por aqui. Rode a instalação de novo." else erro
            aviso?.let { Text(it, style = Texto.apoio, color = c.perigo) }
            Row(verticalAlignment = Alignment.CenterVertically) {
                // a tela completa de nova sessao, com o que ja foi escolhido e escrito
                TextButton({ ir(Destino.Nova(escolha.takeIf { it != AUTO } ?: conta?.id, cwd, texto)) }, Modifier.heightIn(min = 48.dp)) {
                    Icon(Icons.Rounded.Tune, null, tint = c.realce, modifier = Modifier.size(18.dp))
                    Text("Mais opções", style = Texto.rotulo, color = c.realce, modifier = Modifier.padding(start = 8.dp))
                }
                Botao(
                    when {
                        abrindo -> if (todas) "Abrindo as contas" else "Abrindo"
                        todas -> "Abrir com ${equipe.size}"
                        texto.isBlank() -> "Abrir em branco"
                        else -> "Começar"
                    },
                    ::abrir, Modifier.weight(1f).padding(start = 8.dp), if (abrindo || texto.isBlank()) Icons.Rounded.Add else Icons.AutoMirrored.Rounded.Send, Peso.Principal, altura = 56.dp,
                    habilitado = e.host.disponivel && !abrindo && cwd.isNotEmpty() && (todas || conta != null),
                )
            }
        }
    }
}

/** Cresce com a letra do celular, para o nome da conta caber. */
private val larguraConta @Composable get() = 136.dp * LocalDensity.current.fontScale.coerceIn(1f, 1.5f)
private val FormaCaixa = RoundedCornerShape(24.dp)

private val PASTA = listOf(
    ".####.......",
    "#llll#......",
    "#lllll#####.",
    "#oooooooooo#",
    "#llllllllll#",
    "#oooooooooo#",
    "#oooooooooo#",
    "#oooooooooo#",
    ".##########.",
)

/** As duas pastas acima: "Code › claudev". */
internal fun lugarDaPasta(caminho: String) = caminho.split('\\', '/').filter { it.isNotEmpty() }.dropLast(1).takeLast(2).joinToString(" › ")

/** Cartao de escolha: o escolhido tem o contorno forte, igual na conta e na pasta. */
@Composable
private fun Modifier.cartela(marcado: Boolean, habilitado: Boolean = true, aoTocar: () -> Unit): Modifier {
    val c = cores
    val borda by animateColorAsState(if (marcado) c.texto else c.linha, label = "cartela")
    return clip(FormaCartao).background(if (marcado) c.superficie else c.cartao).border(if (marcado) 2.dp else 1.dp, borda, FormaCartao)
        .selectable(marcado, enabled = habilitado, role = Role.RadioButton) { io.github.duckv.app.Sons.clique(); aoTocar() }
}

@Composable
private fun CartaoConta(
    nome: String, apoio: String, lagoa: List<Comporta>, comPato: Boolean, marcado: Boolean,
    habilitado: Boolean = true, alerta: Boolean = false, automatica: Boolean = false, aoTocar: () -> Unit,
) {
    val c = cores
    Column(Modifier.width(larguraConta).alpha(if (habilitado) 1f else 0.5f).cartela(marcado, habilitado, aoTocar)) {
        if (lagoa.isEmpty()) Box(Modifier.fillMaxWidth().height(66.dp).background(c.cartaoAlto))
        else MiniLagoa(lagoa, comPato, Modifier.fillMaxWidth().height(66.dp).clipToBounds())
        Column(Modifier.padding(start = 12.dp, end = 12.dp, top = 8.dp, bottom = 10.dp)) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                if (automatica) Icon(Icons.Rounded.AutoAwesome, null, tint = c.realce, modifier = Modifier.padding(end = 4.dp).size(16.dp))
                Text(nome, style = Texto.rotulo, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis)
            }
            Text(apoio, style = Texto.pequeno, color = if (alerta) c.perigo else c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

/** Uma sessao viva na folha: o pato da conta, o titulo e o que ela faz, com o estado escrito. */
@Composable
private fun LinhaRapida(s: Sessao, conta: Conta, comConta: Boolean, aoTocar: () -> Unit) {
    val c = cores
    val pede = s.precisa
    val cor = Color(conta.cor)
    Row(
        Modifier.fillMaxWidth().padding(horizontal = 4.dp, vertical = 2.dp).clip(FormaBotao)
            .background(if (pede) c.invFundo else Color.Transparent)
            .clickable(role = Role.Button, onClickLabel = "Abrir a conversa", onClick = aoTocar)
            .heightIn(min = 56.dp).padding(horizontal = 10.dp, vertical = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(
            Modifier.size(40.dp).clip(CircleShape).background(if (pede) c.fundo else cor.copy(alpha = if (c.escuro) 0.24f else 0.18f).compositeOver(c.cartao)),
            contentAlignment = Alignment.Center,
        ) {
            Pato(bichoDaSessao(s), "calmo", cor, Modifier.size(30.dp), andar = false, tocavel = false, tipo = conta.pato)
        }
        Column(Modifier.weight(1f).padding(start = 12.dp)) {
            Text(s.titulo, style = Texto.corpo.copy(fontWeight = FontWeight.Medium), color = if (pede) c.invTexto else c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(
                (if (comConta) "${conta.nome}: " else "") + oQueFaz(s), style = Texto.apoio,
                color = if (pede) c.invApoio else c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis,
            )
        }
        PontoStatus(s.status, cor)
    }
}

/** Celular sem pareamento: a folha so leva ao app, que mostra o codigo para escanear. */
@Composable
private fun NaoPareado(aoAbrir: () -> Unit) {
    val c = cores
    Column(Modifier.fillMaxWidth().padding(start = 24.dp, end = 24.dp, top = 8.dp, bottom = 24.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        PixelArte(CELULAR, Modifier.size(width = 40.dp, height = 46.dp), mapOf('#' to c.texto, 'o' to c.primario))
        Text("Este celular ainda não está pareado", style = Texto.conta, color = c.texto, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 16.dp))
        Text(
            "Abra o duckV e escaneie o código da janela do duckV no computador. Depois, esta folha abre conversas em um toque.",
            style = Texto.apoio, color = c.apoio, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 4.dp, bottom = 20.dp),
        )
        Botao("Abrir o duckV para parear", aoAbrir, Modifier.fillMaxWidth(), peso = Peso.Principal, altura = 48.dp)
    }
}

/** Ainda sem resposta do computador. */
@Composable
private fun Conectando() {
    val c = cores
    Column(Modifier.fillMaxWidth().padding(start = 24.dp, end = 24.dp, top = 8.dp, bottom = 32.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Pato("parado", "animado", Laranja, Modifier.size(width = 64.dp, height = 52.dp), andar = false, tocavel = false)
        Text("Conectando ao computador", style = Texto.conta, color = c.texto, modifier = Modifier.padding(top = 12.dp))
        androidx.compose.material3.LinearProgressIndicator(
            Modifier.padding(top = 16.dp).fillMaxWidth(0.5f).clip(CircleShape), color = c.realce, trackColor = c.elevada,
        )
    }
}

/** Computador fora de alcance: o que esta na nuvem continua, e e o que da para abrir daqui. */
@Composable
private fun Desligado() {
    val c = cores
    Column(Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(16.dp)) {
        Row(
            Modifier.fillMaxWidth().clip(FormaCartao).background(c.erroCont).padding(16.dp),
            horizontalArrangement = Arrangement.spacedBy(12.dp),
        ) {
            Icon(Icons.Rounded.WifiOff, null, tint = c.noErroCont, modifier = Modifier.size(20.dp))
            Column(Modifier.weight(1f)) {
                Text("Computador desligado", style = Texto.rotulo, color = c.noErroCont)
                Text(
                    "Ou fora de alcance. Confira se ele está ligado, com o duckV aberto, e se o Tailscale está ativo neste celular.",
                    style = Texto.apoio, color = c.noErroCont,
                )
            }
        }
        PainelNuvemSemComputador()
    }
}
