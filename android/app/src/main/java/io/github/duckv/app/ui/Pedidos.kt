package io.github.duckv.app.ui

import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.automirrored.rounded.Send
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.ui.Alignment
import androidx.compose.ui.semantics.Role
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.selection.SelectionContainer
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material3.Icon
import androidx.compose.material.icons.rounded.Edit
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.layout.PaddingValues
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.drawBehind
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import io.github.duckv.app.Conta
import io.github.duckv.app.Estado
import io.github.duckv.app.Hub
import io.github.duckv.app.Perm
import io.github.duckv.app.Sessao

// ------------------------------------------------------------ regras de exibicao

data class EstadoConta(val bicho: String, val acesa: Boolean, val texto: String)

fun estadoDaConta(e: Estado, conta: Conta, agora: Long): EstadoConta {
    val ss = e.vivas(conta.id)
    val cinco = conta.cinco
    if (ss.any { it.precisa }) return EstadoConta("pede", true, "Precisa de você")
    if (cinco?.pct != null && cinco.pct >= 100 && cinco.resetsAt != null) {
        return EstadoConta("cansado", false, "Sem energia até ${hora(cinco.resetsAt)}")
    }
    val festa = conta.reinicio != null && agora - conta.reinicio.em < 90_000
    val trabalhando = ss.count { it.status == "working" }
    if (trabalhando > 0) return EstadoConta(if (festa) "festa" else "trabalha", true, "Trabalhando em ${plural(trabalhando, "conversa", "conversas")}")
    if (festa) return EstadoConta("festa", true, "Limite reiniciado agora")
    if (ss.any { it.status == "error" }) return EstadoConta("parado", true, "Uma conversa parou com erro")
    if (ss.isNotEmpty()) return EstadoConta("parado", true, "Esperando sua mensagem")
    return EstadoConta("dorme", false, "Nenhuma conversa aberta")
}

fun oQueFaz(s: Sessao): String = when {
    s.status == "ended" -> "Encerrada"
    s.precisa && s.remota -> s.atividade.ifBlank { "Esperando você na nuvem" }
    s.precisa -> if (s.perms.isNotEmpty()) "Pedindo permissão" else "Pedindo permissão no computador"
    s.status == "working" -> s.atividade.ifBlank { "Trabalhando" }
    s.arquivada -> "Arquivada na nuvem"
    s.remota -> s.ultimoTexto.ifBlank { if (s.origem == "cowork") "Parada no Cowork" else "Parada na nuvem" }
    s.desktop -> "No Claude desktop" + (s.ultimoTexto.takeIf { it.isNotBlank() }?.let { ": $it" } ?: "")
    s.status == "error" -> s.atividade.ifBlank { "Parou com erro" }
    else -> s.ultimoTexto.ifBlank { "Esperando sua mensagem" }
}

fun bichoDaSessao(s: Sessao) = when {
    !s.viva -> "dorme"
    s.precisa -> "pede"
    s.status == "working" -> "trabalha"
    else -> "parado"
}

val MODELOS = mapOf("default" to "Padrão da conta", "best" to "O melhor disponível", "fable" to "Fable", "opus" to "Opus", "sonnet" to "Sonnet", "haiku" to "Haiku", "opusplan" to "Opus para planejar")
val ESFORCOS = mapOf("low" to "Baixo", "medium" to "Médio", "high" to "Alto", "xhigh" to "Extra alto", "max" to "Máximo")
val MODOS = mapOf(
    "manual" to ("Perguntar sempre" to "O Claude pede sua permissão antes de editar arquivos e rodar comandos."),
    "acceptEdits" to ("Aceitar edições" to "Edita arquivos sem perguntar. Comandos ainda pedem permissão."),
    "plan" to ("Planejar antes" to "Só lê e monta um plano. Não altera nada até você aprovar."),
    "auto" to ("Automático" to "Trabalha sem perguntar. Uma verificação automática olha cada ação e barra o que parecer arriscado."),
)
fun nomeDoModo(m: String?) = MODOS[if (m == "default") "manual" else m]?.first ?: m ?: "não informado"

// ------------------------------------------------------------ cartoes

@Composable
private fun CartaoInvertido(conteudo: @Composable () -> Unit) {
    val c = cores
    val forma = FormaCartao
    Column(
        Modifier.fillMaxWidth().clip(forma).background(c.invFundo).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(12.dp),
    ) { conteudo() }
}

/** A conta e a conversa de um pedido. Fora da conversa ([aoAbrir]), um toque leva ate ela. */
@Composable
private fun DeQuem(conta: Conta, s: Sessao, aoAbrir: ((String) -> Unit)?) {
    val c = cores
    Row(
        if (aoAbrir == null) Modifier else Modifier.fillMaxWidth().clip(FormaBotao).clickable(role = Role.Button, onClickLabel = "Abrir a conversa") { aoAbrir(s.id) }.heightIn(min = 44.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Marca(Color(conta.cor), tamanho = 8.dp)
        EspacoLargo(8.dp)
        Text("${conta.nome}, ${s.titulo}", style = Texto.pequeno, color = c.invApoio, maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
        if (aoAbrir != null) Text("Ver a conversa", style = Texto.pequeno.copy(fontWeight = FontWeight.SemiBold), color = c.invTexto, modifier = Modifier.padding(start = 10.dp))
    }
}

private var ultimaResposta = 0L

@Composable
fun CartaoPedido(conta: Conta, s: Sessao, p: Perm, aoAbrir: ((String) -> Unit)?) {
    val c = cores
    val aviso = LocalAviso.current
    var ocupado by remember(p.id) { mutableStateOf(false) }
    var comRecado by rememberSaveable(p.id) { mutableStateOf(false) }
    var recado by rememberSaveable(p.id) { mutableStateOf("") }
    // o computador corta o que passa de 4000 letras: a parte que falta pode ser a que importa
    val cortado = p.preview.endsWith("…")
    fun responder(aceitar: Boolean, nota: String? = null) {
        // respondido um, o proximo cartao sobe para o mesmo lugar: o segundo toque de um toque duplo nao vale para ele
        val agora = android.os.SystemClock.elapsedRealtime()
        if (agora - ultimaResposta < 700) return
        ultimaResposta = agora
        ocupado = true
        Hub.veredito(s.id, p.id, aceitar, nota) { erro, _ ->
            if (erro != null) {
                ocupado = false
                aviso(erro)
            } else aviso(if (aceitar) "Aceito" else "Recusado")
        }
    }
    CartaoInvertido {
        DeQuem(conta, s, aoAbrir)
        Text(
            buildString { append(querFazer(p.tool)); if (p.desc.isNotBlank()) append(": ").append(p.desc) },
            style = Texto.rotulo.copy(fontSize = Texto.titulo.fontSize, fontWeight = FontWeight.SemiBold), color = c.invTexto,
        )
        if (p.preview.isNotBlank()) {
            SelectionContainer {
                Text(
                    p.preview, style = Texto.codigo, color = c.invTexto,
                    modifier = Modifier.fillMaxWidth().heightIn(max = 220.dp)
                        .drawBehind { drawRect(c.invRealce, size = androidx.compose.ui.geometry.Size(3.dp.toPx(), size.height)) }
                        .padding(start = 3.dp).verticalScroll(rememberScrollState())
                        .padding(horizontal = 12.dp, vertical = 6.dp),
                )
            }
        }
        if (cortado) Text("O pedido é maior do que cabe aqui e chegou cortado. Confira o resto no computador antes de aceitar.", style = Texto.apoio, color = c.invTexto)
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Botao("Recusar", { responder(false) }, Modifier.weight(1f), Icons.Rounded.Close, Peso.Invertido, !ocupado, altura = 52.dp)
            if (cortado) BotaoConfirma("Aceitar", Icons.Rounded.Check, { if (!ocupado) responder(true) }, Modifier.weight(1f), Peso.Invertido)
            else Botao("Aceitar", { responder(true) }, Modifier.weight(1f), Icons.Rounded.Check, Peso.Principal, !ocupado, altura = 52.dp)
        }
        // botao de texto do Material (no lugar de um link sublinhado)
        androidx.compose.material3.TextButton(
            { comRecado = !comRecado },
            contentPadding = PaddingValues(horizontal = 12.dp),
            modifier = Modifier.heightIn(min = 48.dp).offset(x = (-12).dp),
            colors = androidx.compose.material3.ButtonDefaults.textButtonColors(contentColor = c.invTexto),
        ) {
            Icon(if (comRecado) Icons.Rounded.Close else Icons.Rounded.Edit, null, Modifier.size(18.dp))
            Text(if (comRecado) "Cancelar recado" else "Recusar e dizer o que fazer", style = Texto.rotulo, modifier = Modifier.padding(start = 8.dp))
        }
        AnimatedVisibility(comRecado) {
            Column(verticalArrangement = Arrangement.spacedBy(10.dp)) {
                OutlinedTextField(
                    recado, { recado = it }, Modifier.fillMaxWidth(),
                    placeholder = { Text("Diga o que ele deve fazer no lugar", color = c.invApoio) },
                    textStyle = Texto.corpo.copy(color = c.invTexto), minLines = 2,
                    colors = OutlinedTextFieldDefaults.colors(
                        focusedBorderColor = c.invRealce, unfocusedBorderColor = c.invLinha, cursorColor = c.invRealce,
                        focusedContainerColor = Color.Transparent, unfocusedContainerColor = Color.Transparent,
                    ),
                    shape = FormaBotao,
                )
                Botao("Recusar com este recado", { if (recado.isNotBlank()) responder(false, recado.trim()) }, Modifier.fillMaxWidth(), peso = Peso.Invertido, habilitado = !ocupado && recado.isNotBlank())
            }
        }
    }
}

/**
 * Pergunta que o Claude Code mostra no terminal (escolher uma opcao, confiar na pasta, permissao
 * que caiu no terminal). Cada opcao e uma linha tocavel; "Type something." vira um campo de texto.
 */
@Composable
fun CartaoPergunta(conta: Conta, s: Sessao, aoAbrir: ((String) -> Unit)?, aoVerTela: () -> Unit) {
    val c = cores
    val aviso = LocalAviso.current
    val p = s.pergunta ?: return
    // Um toque por vez: o segundo toque cairia na pergunta seguinte.
    var ocupado by remember(p) { mutableStateOf(false) }
    val tecla = { k: String ->
        if (!ocupado) {
            ocupado = true
            Hub.tecla(s.id, k) { erro, _ -> if (erro != null) { ocupado = false; aviso(erro) } }
        }
    }
    // Pedido de permissao: o comando tem de estar a vista antes de aceitar.
    val arriscado = Regex("proceed|make this edit|run this|trust|permission|Bash|command", RegexOption.IGNORE_CASE).containsMatchIn(p.titulo + p.contexto)
    var verTela by remember(p) { mutableStateOf(arriscado) }
    CartaoInvertido {
        Row(verticalAlignment = Alignment.CenterVertically) {
            PixelArte(BALAO, Modifier.size(28.dp), mapOf('#' to c.invTexto, 'o' to c.invRealce))
            EspacoLargo(10.dp)
            Column(Modifier.weight(1f)) {
                Text(if (s.agente == "claude") "O Claude pergunta" else "O agente pergunta", style = Texto.rotulo.copy(fontWeight = FontWeight.SemiBold), color = c.invTexto)
                DeQuem(conta, s, aoAbrir)
            }
        }
        if (p.titulo.isNotBlank()) Text(p.titulo.replace("☐", "").trim(), style = Texto.corpo.copy(fontWeight = FontWeight.SemiBold), color = c.invTexto)
        if (p.contexto.isNotBlank()) {
            Text(
                if (verTela) "Esconder a tela" else "Ver o que está na tela",
                style = Texto.pequeno, color = c.invApoio, textDecoration = TextDecoration.Underline,
                modifier = Modifier.clip(RoundedCornerShape(6.dp)).clickable { verTela = !verTela }.padding(vertical = 4.dp),
            )
            AnimatedVisibility(verTela) {
                val forma = FormaBotao
                Text(
                    p.contexto, style = Texto.codigo, color = c.invTexto,
                    modifier = Modifier.fillMaxWidth().heightIn(max = 260.dp).clip(forma)
                        .border(1.dp, c.invLinha, forma).verticalScroll(rememberScrollState()).padding(12.dp),
                )
            }
        }
        val forma = FormaBotao
        Column(Modifier.fillMaxWidth().clip(forma).border(1.dp, c.invLinha, forma)) {
            p.opcoes.forEachIndexed { i, o ->
                if (i > 0) Box(Modifier.fillMaxWidth().height(1.dp).background(c.invLinha))
                if (o.livre) RespostaLivre(s, o, ocupado) { ocupado = true }
                else OpcaoDaPergunta(o, ocupado) { tecla(o.tecla) }
            }
        }
        Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            Botao("Cancelar", { tecla("esc") }, Modifier.weight(1f), peso = Peso.Invertido, altura = 44.dp)
            Botao("Ver o terminal", aoVerTela, Modifier.weight(1f), peso = Peso.Invertido, altura = 44.dp)
        }
    }
}

@Composable
private fun OpcaoDaPergunta(o: io.github.duckv.app.Opcao, ocupado: Boolean, aoEscolher: () -> Unit) {
    val c = cores
    var armado by remember(o) { mutableStateOf(false) }
    LaunchedEffect(armado) { if (armado) { kotlinx.coroutines.delay(3500); armado = false } }
    Row(
        Modifier.fillMaxWidth().heightIn(min = 56.dp)
            .background(if (armado) c.invRealce.copy(alpha = 0.35f) else Color.Transparent)
            .clickable(enabled = !ocupado, role = Role.Button) {
                // Opcao que vale para sempre pede um segundo toque.
                if (o.confirmar && !armado) armado = true else aoEscolher()
            }
            .padding(horizontal = 14.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(28.dp).clip(RoundedCornerShape(7.dp)).background(c.invTexto.copy(alpha = 0.12f)), contentAlignment = Alignment.Center) {
            Text(o.tecla, style = Texto.rotulo.copy(fontWeight = FontWeight.Bold), color = c.invTexto)
        }
        EspacoLargo(12.dp)
        Column(Modifier.weight(1f)) {
            Text(if (armado) "Toque de novo para confirmar" else o.rotulo, style = Texto.rotulo.copy(fontWeight = FontWeight.SemiBold), color = c.invTexto)
            if (o.detalhe != null) Text(o.detalhe, style = Texto.apoio, color = c.invApoio)
        }
    }
}

@Composable
private fun RespostaLivre(s: Sessao, o: io.github.duckv.app.Opcao, ocupado: Boolean, aoEnviar: () -> Unit) {
    val c = cores
    val aviso = LocalAviso.current
    var texto by rememberSaveable(s.id) { mutableStateOf("") }
    Column(Modifier.fillMaxWidth().padding(horizontal = 14.dp, vertical = 10.dp), verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Text("Ou escreva a sua resposta", style = Texto.pequeno, color = c.invApoio)
        Row(verticalAlignment = Alignment.Bottom) {
            OutlinedTextField(
                texto, { texto = it }, Modifier.weight(1f),
                placeholder = { Text("Sua resposta", color = c.invApoio) },
                textStyle = Texto.corpo.copy(color = c.invTexto), maxLines = 4,
                colors = OutlinedTextFieldDefaults.colors(
                    focusedBorderColor = c.invRealce, unfocusedBorderColor = c.invLinha, cursorColor = c.invRealce,
                    focusedContainerColor = Color.Transparent, unfocusedContainerColor = Color.Transparent,
                ),
                shape = FormaBotao,
            )
            EspacoLargo(8.dp)
            val pode = texto.isNotBlank() && !ocupado
            Box(
                Modifier.padding(bottom = 4.dp).size(48.dp).clip(androidx.compose.foundation.shape.CircleShape).background(if (pode) c.primario else c.invLinha)
                    .clickable(enabled = pode, role = Role.Button, onClickLabel = "Enviar resposta") {
                        aoEnviar()
                        Hub.mandar(org.json.JSONObject().put("t", "responder").put("instance", s.id).put("tecla", o.tecla).put("texto", texto.trim())) { erro, _ ->
                            if (erro != null) aviso(erro) else texto = ""
                        }
                    },
                contentAlignment = Alignment.Center,
            ) { androidx.compose.material3.Icon(Icons.AutoMirrored.Rounded.Send, "Enviar resposta", tint = if (pode) c.noPrimario else c.invApoio, modifier = Modifier.size(20.dp)) }
        }
    }
}

@Composable
fun CartaoLocal(conta: Conta, s: Sessao, aoAbrir: ((String) -> Unit)?, aoVerTela: () -> Unit) {
    val c = cores
    val forma = FormaCartao
    // Na nuvem ou no Cowork, a resposta e la: o cartao diz o que ela pede e leva ate onde responder.
    if (s.remota) {
        val ctx = androidx.compose.ui.platform.LocalContext.current
        Column(
            Modifier.fillMaxWidth().clip(forma).background(c.cartao).padding(16.dp),
            verticalArrangement = Arrangement.spacedBy(8.dp),
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Icon(iconeOrigem(s.origem), null, Modifier.size(20.dp), tint = c.texto)
                Text(
                    "${conta.nome} espera você ${if (s.origem == "nuvem") "na nuvem" else "no Cowork"}",
                    style = Texto.rotulo.copy(fontWeight = FontWeight.SemiBold), color = c.texto, modifier = Modifier.padding(start = 10.dp),
                )
            }
            Text(s.atividade.ifBlank { "A conversa parou e espera uma resposta sua." }, style = Texto.apoio, color = c.apoio)
            val link = s.link
            if (link != null) Botao("Responder no claude.ai", { abrirLink(ctx, link) }, icone = Icons.AutoMirrored.Rounded.OpenInNew, peso = Peso.Principal)
            else Text("Responda pelo app Claude do computador.", style = Texto.pequeno, color = c.apoio)
        }
        return
    }
    Column(
        Modifier.fillMaxWidth().clip(forma).background(c.cartao)
            .then(if (aoAbrir == null) Modifier else Modifier.clickable(role = Role.Button, onClickLabel = "Abrir a conversa") { aoAbrir(s.id) }).padding(16.dp),
        verticalArrangement = Arrangement.spacedBy(6.dp),
    ) {
        if (aoAbrir != null) Text(s.titulo, style = Texto.pequeno, color = c.apoio, maxLines = 1, overflow = androidx.compose.ui.text.style.TextOverflow.Ellipsis)
        Text("${conta.nome} espera uma resposta ${if (s.hospedada) "na tela da conversa" else "no computador"}", style = Texto.rotulo.copy(fontWeight = FontWeight.SemiBold), color = c.texto)
        Text(
            when {
                s.hospedada -> "O pedido está no terminal desta conversa."
                s.pedidoLocal?.tool != null -> "${querFazer(s.pedidoLocal.tool)}: ${s.pedidoLocal.texto}".trimEnd(':', ' ')
                else -> "Esse pedido não chegou ao celular. Responda na janela da conversa."
            },
            style = Texto.apoio, color = c.apoio,
        )
        if (s.hospedada) Botao("Responder no terminal", aoVerTela, Modifier.padding(top = 6.dp), peso = Peso.Principal, altura = 48.dp)
    }
}

/** Todos os pedidos abertos destas sessoes, do mais importante para o menos. */
@Composable
fun Pedidos(e: Estado, sessoes: List<Sessao>, aoAbrir: ((String) -> Unit)?, aoVerTela: (Sessao) -> Unit) {
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        // o que da para responder aqui vem antes do que so se resolve no terminal ou na nuvem
        for (s in sessoes.sortedBy { it.perms.isEmpty() && it.pergunta == null }) {
            if (!s.viva) continue
            val conta = e.conta(s.conta)
            for (p in s.perms) androidx.compose.runtime.key(p.id) { CartaoPedido(conta, s, p, aoAbrir) }
            if (s.hospedada && s.pergunta != null && s.perms.isEmpty()) {
                androidx.compose.runtime.key("q" + s.id + s.pergunta.titulo) { CartaoPergunta(conta, s, aoAbrir) { aoVerTela(s) } }
            } else if (s.perms.isEmpty() && s.status == "waiting") CartaoLocal(conta, s, aoAbrir) { aoVerTela(s) }
        }
    }
}

fun temPedidos(sessoes: List<Sessao>) = sessoes.any { s ->
    s.viva && (s.perms.isNotEmpty() || (s.hospedada && s.pergunta != null) || s.status == "waiting")
}
