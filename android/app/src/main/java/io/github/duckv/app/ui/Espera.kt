package io.github.duckv.app.ui

import androidx.compose.animation.core.LinearEasing
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.ErrorOutline
import androidx.compose.material.icons.rounded.PanTool
import androidx.compose.material.icons.rounded.Replay
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.clearAndSetSemantics
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.duckv.app.Hub
import io.github.duckv.app.Sessao
import io.github.duckv.app.Turno
import io.github.duckv.app.Uso
import io.github.duckv.app.pasta
import kotlinx.coroutines.delay

// A espera da resposta e os textos que as listas dividem com ela. Os mesmos estados, verbos e contas da
// pagina web (app/chat.js e app/comum.js): mudou la, muda aqui.

/** "12 s", "3 min 4 s", "1 h 20 min". */
fun duracao(ms: Long): String {
    val s = maxOf(0, ms / 1000)
    val m = s / 60
    return when {
        s < 60 -> "$s s"
        m < 60 -> if (s % 60 != 0L) "$m min ${s % 60} s" else "$m min"
        else -> if (m % 60 != 0L) "${m / 60} h ${m % 60} min" else "${m / 60} h"
    }
}

/** "agora", "há 5 min", "há 3 h", "ontem" ou "há 4 dias". */
fun haQuanto(ts: Long, agora: Long): String {
    val m = (agora - ts) / 60_000
    return when {
        m < 1 -> "agora"
        m < 60 -> "há $m min"
        m < 24 * 60 -> "há ${m / 60} h"
        m < 48 * 60 -> "ontem"
        else -> "há ${m / (24 * 60)} dias"
    }
}

private val MODELO = Regex("""^claude-([a-z]+)-(\d+)(?:-(\d{1,2}))?(?:-\d{8})?(?:\[.*])?$""")

/** "claude-opus-5-5" vira "Opus 5.5"; os outros nomes ficam como vieram. */
fun nomeModelo(m: String?): String {
    val (nome, a, b) = MODELO.find(m.orEmpty())?.destructured ?: return m.orEmpty()
    return nome.replaceFirstChar { it.uppercase() } + " $a" + if (b.isNotEmpty()) ".$b" else ""
}

private val FAZENDO = listOf(
    Regex("^(Bash|PowerShell)$") to "Rodando um comando",
    Regex("^(BashOutput|Monitor)$") to "Acompanhando um comando",
    Regex("^(Edit|MultiEdit|NotebookEdit)$") to "Editando",
    Regex("^Write$") to "Escrevendo um arquivo",
    Regex("^(Read|NotebookRead)$") to "Lendo",
    Regex("^(Grep|Glob|LS|ToolSearch)$") to "Procurando",
    Regex("^(TodoWrite|TaskCreate|TaskUpdate|TaskList)$") to "Organizando as tarefas",
    Regex("^WebSearch$") to "Pesquisando na internet",
    Regex("^WebFetch$") to "Lendo uma página",
    Regex("^(Task|Agent|Workflow)$") to "Trabalhando com ajudantes",
    Regex("^Skill$") to "Usando uma skill",
    Regex("^painel") to "Usando o computador",
)
private val ATIVIDADE = Regex("""^([^:\s][^:]{0,60}): ([\s\S]*)$""")

/** "Bash: Roda os testes" vira ("Rodando um comando", "Roda os testes"). */
fun atividadeDe(s: Sessao): Pair<String, String> {
    val a = s.atividade.trim()
    val m = ATIVIDADE.find(a)
    val nome = m?.groupValues?.get(1) ?: a
    val detalhe = m?.groupValues?.get(2).orEmpty()
    FAZENDO.firstOrNull { it.first.containsMatchIn(nome) }?.let { return it.second to detalhe }
    if (detalhe.isNotEmpty() && nome.length > 1 && nome[0] in 'A'..'Z' && nome.all { it in 'a'..'z' || it in 'A'..'Z' }) return "Usando $nome" to detalhe
    return a.ifEmpty { "Trabalhando" } to ""
}

private fun andamento(t: Turno) = listOfNotNull(
    t.acoes.takeIf { it > 0 }?.let { plural(it, "ação", "ações") },
    t.tokens.takeIf { it >= 100 }?.let { "${compacto(it)} tokens" },
)

const val JANELA_5H = 5 * 3600_000L
const val JANELA_SEMANA = 7 * 86_400_000L

/** No ritmo de agora, o limite acaba antes de reiniciar ou chega a quanto? Cedo demais para dizer: null. */
fun ritmo(u: Uso?, janela: Long, agora: Long): Pair<String, Boolean>? {
    val pct = u?.pct ?: return null
    val fim = u.resetsAt ?: return null
    if (fim <= agora || pct >= 100 || pct < 3) return null
    val passou = agora - (fim - janela)
    if (passou < janela * 0.08) return null
    val acaba = agora + ((100 - pct) / pct * passou).toLong()
    if (acaba >= fim) return "Nesse ritmo, chega a ${minOf(99, Math.round(pct + pct / passou * (fim - agora)).toInt())}% e reinicia." to false
    val quando = if (janela == JANELA_5H) "às ${hora(acaba)}" else "${diaDaSemana(acaba)} às ${hora(acaba)}"
    return "Nesse ritmo, acaba $quando, antes de reiniciar." to true
}

@Composable
fun semMovimento(): Boolean {
    val ctx = LocalContext.current
    return remember { android.provider.Settings.Global.getFloat(ctx.contentResolver, android.provider.Settings.Global.ANIMATOR_DURATION_SCALE, 1f) == 0f }
}

/** O asterisco que gira devagar enquanto o agente trabalha; com as animacoes do Android desligadas, fica parado. */
@Composable
private fun Asterisco(cor: Color, modifier: Modifier) {
    val parado = semMovimento()
    val t = rememberInfiniteTransition(label = "espera")
    val giro by t.animateFloat(0f, if (parado) 0f else 360f, infiniteRepeatable(tween(5000, easing = LinearEasing)), label = "giro")
    val pulso by t.animateFloat(1f, if (parado) 1f else 0.82f, infiniteRepeatable(tween(900), RepeatMode.Reverse), label = "pulso")
    Canvas(modifier.graphicsLayer { rotationZ = giro; scaleX = pulso; scaleY = pulso }) {
        val r = size.minDimension * 0.42f
        for (g in intArrayOf(30, 90, 150)) {
            val a = Math.toRadians(g.toDouble())
            val d = Offset((kotlin.math.cos(a) * r).toFloat(), (kotlin.math.sin(a) * r).toFloat())
            drawLine(cor, center - d, center + d, 2.dp.toPx(), StrokeCap.Round)
        }
    }
}

/** Fim da conversa, um estado por vez: enviando, trabalhando, esperando voce, erro, ou o balanco do que acabou de fazer. */
@Composable
fun EsperaDaResposta(s: Sessao, enviando: Boolean, aoTentarDeNovo: (() -> Unit)?) {
    val c = cores
    val turno = s.turno?.takeIf { !s.remota }
    val trabalha = !s.precisa && (s.status == "working" || (enviando && s.status == "idle"))
    val agora by produceState(System.currentTimeMillis(), trabalha) {
        while (trabalha) {
            value = System.currentTimeMillis()
            delay(1000)
        }
    }
    val passou = turno?.takeIf { trabalha && it.fim == null }?.let { agora - (Hub.estado.value?.desvio ?: 0) - it.em } ?: 0
    val (titulo, detalhe) = when {
        !s.viva -> return
        s.precisa -> "Esperando você responder" to if (s.podeEnviar || s.perms.isNotEmpty()) "O pedido está logo abaixo." else "Responda na janela da sessão, no computador."
        s.status == "error" -> "A resposta parou no meio" to s.atividade.ifBlank { "O agente terminou com erro." }
        s.status == "working" && s.atividade == "Recebendo sua mensagem" -> "Mensagem entregue" to ""
        s.status == "working" -> atividadeDe(s)
        trabalha -> "Enviando" to ""
        turno?.fim != null && (turno.acoes > 0 || turno.tokens >= 100) -> (listOf("Trabalhou por ${duracao(turno.fim - turno.em)}") + andamento(turno)).joinToString(" · ") to ""
        else -> return
    }
    val erro = !s.precisa && s.status == "error"
    val fim = !s.precisa && !erro && !trabalha
    // O relogio muda a cada segundo; quem usa leitor de tela ouve so a troca de estado.
    val fala = if (trabalha) "O agente está trabalhando" else listOf(titulo, detalhe).filter { it.isNotEmpty() }.joinToString(". ")
    Row(Modifier.fillMaxWidth().padding(vertical = 4.dp), verticalAlignment = if (fim) Alignment.CenterVertically else Alignment.Top) {
        Row(Modifier.weight(1f).clearAndSetSemantics { contentDescription = fala; liveRegion = LiveRegionMode.Polite }) {
            Box(Modifier.size(24.dp), contentAlignment = Alignment.Center) {
                when {
                    trabalha -> Asterisco(c.primario, Modifier.size(20.dp))
                    erro -> Icon(Icons.Rounded.ErrorOutline, null, Modifier.size(20.dp), tint = c.perigo)
                    fim -> Icon(Icons.Rounded.Check, null, Modifier.size(16.dp), tint = c.apoio)
                    else -> Icon(Icons.Rounded.PanTool, null, Modifier.size(18.dp), tint = c.realce)
                }
            }
            Column(Modifier.padding(start = 10.dp)) {
                Text(titulo, style = if (fim) Texto.pequeno else Texto.rotulo, color = if (fim) c.apoio else if (erro) c.perigo else if (s.precisa) c.realce else c.texto)
                val conta = if (passou >= 1000 && turno != null) (listOf(duracao(passou)) + andamento(turno)).joinToString(" · ") else ""
                if (conta.isNotEmpty()) Text(conta, style = Texto.pequeno, color = c.apoio)
                val nota = detalhe.ifEmpty { if (passou > 40_000) "Esta está demorando mais. Pode fazer outra coisa enquanto isso." else "" }
                if (nota.isNotEmpty()) Text(nota, style = Texto.apoio, color = c.apoio, maxLines = 2, overflow = TextOverflow.Ellipsis)
            }
        }
        if (erro && aoTentarDeNovo != null) Botao("Mandar de novo", aoTentarDeNovo, Modifier.padding(start = 10.dp), Icons.Rounded.Replay, altura = 44.dp)
    }
}

/** Uma linha com o que a sessao tem: conta, modelo, tarefas, linhas mudadas. */
fun extrasDaSessao(s: Sessao): String = listOfNotNull(
    nomeModelo(s.model).takeIf { it.isNotEmpty() },
    pasta(s.cwd).takeIf { it.isNotEmpty() && it != s.titulo },
    s.tarefas.takeIf { it.isNotEmpty() }?.let { ts -> "${ts.count { it.status == "completed" }} de ${ts.size} tarefas" },
    if (s.linhasMais > 0 || s.linhasMenos > 0) "+${s.linhasMais} −${s.linhasMenos}" else null,
).joinToString(" · ")
