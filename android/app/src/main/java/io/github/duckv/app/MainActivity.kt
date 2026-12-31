package io.github.duckv.app

import android.content.Intent
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.SystemBarStyle
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.activity.enableEdgeToEdge
import androidx.compose.animation.AnimatedContent
import androidx.compose.animation.fadeIn
import androidx.compose.animation.fadeOut
import androidx.compose.animation.slideInHorizontally
import androidx.compose.animation.slideOutHorizontally
import androidx.compose.animation.togetherWith
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.material3.Snackbar
import androidx.compose.material3.SnackbarHost
import androidx.compose.material3.SnackbarHostState
import androidx.compose.material3.Text
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.setValue
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.unit.dp
import io.github.duckv.app.ui.Inicio
import io.github.duckv.app.ui.TelaAutomacao
import io.github.duckv.app.ui.TelaAutomacoes
import io.github.duckv.app.ui.TelaComputador
import io.github.duckv.app.ui.TelaHistorico
import io.github.duckv.app.ui.LocalAviso
import io.github.duckv.app.ui.TelaNova
import io.github.duckv.app.ui.TelaAjuda
import io.github.duckv.app.ui.TelaOpcoes
import io.github.duckv.app.ui.TelaParear
import io.github.duckv.app.ui.TelaSessao
import io.github.duckv.app.ui.TemaClaudeV
import io.github.duckv.app.ui.Texto
import io.github.duckv.app.ui.cores
import kotlinx.coroutines.launch

// Telas do app. A pilha cresce para a direita; voltar tira a ultima.
sealed interface Rota {
    data object Inicio : Rota
    data class Sessao(val id: String) : Rota
    data class Nova(val conta: String?, val cwd: String = "", val texto: String = "") : Rota
    data object Opcoes : Rota
    data object Computador : Rota
    data class Historico(val conta: String) : Rota
    data object Automacoes : Rota
    /** Uma automacao: [id] nulo e uma automacao nova. */
    data class UmaAutomacao(val id: String?) : Rota
    /** Conectar mais um computador (o primeiro nao e uma rota: sem nenhum, a tela de parear e a unica). */
    data object Conectar : Rota

    /** O guia "Como usar". */
    data object Ajuda : Rota

    companion object {
        // A pilha vai para o estado salvo da Activity como lista de textos: trocar o tema do sistema (ou
        // girar a tela) recria a Activity, e quem estava na tela Nova ou numa conversa volta para ela.
        private const val SEP = '\u0000'
        fun guardar(pilha: List<Rota>): ArrayList<String> = ArrayList(pilha.map {
            when (it) {
                Inicio -> "i"
                is Sessao -> "s$SEP${it.id}"
                is Nova -> "n$SEP${it.conta.orEmpty()}$SEP${it.cwd}$SEP${it.texto}"
                Opcoes -> "o"
                Computador -> "c"
                is Historico -> "h$SEP${it.conta}"
                Automacoes -> "a"
                is UmaAutomacao -> "u$SEP${it.id.orEmpty()}"
                Conectar -> "p"
                Ajuda -> "g"
            }
        })
        fun ler(lista: List<String>?): List<Rota> = lista.orEmpty().mapNotNull {
            val p = it.split(SEP)
            when (p[0]) {
                "i" -> Inicio
                "s" -> p.getOrNull(1)?.let(::Sessao)
                "n" -> Nova(p.getOrNull(1)?.ifEmpty { null }, p.getOrNull(2).orEmpty(), p.getOrNull(3).orEmpty())
                "o" -> Opcoes
                "c" -> Computador
                "h" -> p.getOrNull(1)?.let(::Historico)
                "a" -> Automacoes
                "p" -> Conectar
                "g" -> Ajuda
                "u" -> UmaAutomacao(p.getOrNull(1)?.ifEmpty { null })
                else -> null
            }
        }.takeIf { it.firstOrNull() == Inicio } ?: listOf(Inicio)
    }
}

class MainActivity : ComponentActivity() {
    private val pilha = mutableStateListOf<Rota>(Rota.Inicio)
    /** O computador a que as telas da pilha pertencem: uma conversa de um nunca abre em outro. */
    private var pcDaPilha: String? = null
    /** Contas que nao entraram na equipe aberta pela folha rapida: o app avisa ao abrir. */
    private var falhasDaEquipe by androidx.compose.runtime.mutableStateOf<String?>(null)

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        window.decorView.filterTouchesWhenObscured = true // outro app desenhado por cima nao faz a pessoa aceitar um pedido sem ver
        pcDaPilha = Hub.ativo.value
        if (savedInstanceState != null && savedInstanceState.getString("pc") == pcDaPilha) {
            pilha.clear()
            pilha.addAll(Rota.ler(savedInstanceState.getStringArrayList("pilha")))
        } else if (savedInstanceState == null) abrirDoAviso(intent)
        setContent {
            val opcoes by Hub.opcoes.collectAsState()
            TemaClaudeV(opcoes.tema, opcoes.cores) {
                val c = cores
                val claro = !c.escuro
                // Disposable, e nao Launched: roda antes dos efeitos das telas, e a lagoa do inicio pode trocar a cor dos icones
                androidx.compose.runtime.DisposableEffect(claro) {
                    val barra = if (claro) SystemBarStyle.light(0, 0) else SystemBarStyle.dark(0)
                    enableEdgeToEdge(barra, barra)
                    onDispose { }
                }
                val e by Hub.estado.collectAsState()
                val ligado by Hub.ligado.collectAsState()
                val pareado by Hub.pareado.collectAsState()
                val ativo by Hub.ativo.collectAsState()
                androidx.compose.runtime.LaunchedEffect(ativo) { if (pcDaPilha != ativo) irParaOInicio() }
                val snack = remember { SnackbarHostState() }
                val escopo = rememberCoroutineScope()
                val aviso: (String) -> Unit = { t -> escopo.launch { snack.currentSnackbarData?.dismiss(); snack.showSnackbar(t, duration = if (t.length > 80) androidx.compose.material3.SnackbarDuration.Long else androidx.compose.material3.SnackbarDuration.Short) } }

                val recado by Hub.recado.collectAsState()
                recado?.let { r ->
                    androidx.compose.runtime.LaunchedEffect(r) {
                        aviso(r)
                        Hub.recado.value = null
                    }
                }
                falhasDaEquipe?.let { f ->
                    androidx.compose.runtime.LaunchedEffect(f) {
                        aviso("Não entraram na equipe: $f")
                        falhasDaEquipe = null
                    }
                }
                val desfazer: (String, () -> Unit) -> Unit = { t, voltarAtras ->
                    escopo.launch {
                        snack.currentSnackbarData?.dismiss()
                        if (snack.showSnackbar(t, "Desfazer", duration = androidx.compose.material3.SnackbarDuration.Short) == androidx.compose.material3.SnackbarResult.ActionPerformed) voltarAtras()
                    }
                }
                CompositionLocalProvider(LocalAviso provides aviso, io.github.duckv.app.ui.LocalDesfazer provides desfazer) {
                    Box(Modifier.fillMaxSize()) {
                        if (!pareado) TelaParear(opcoes.pato)
                        // trocar de computador refaz as telas do zero: nenhum texto ou escolha passa de um para o outro
                        else androidx.compose.runtime.key(ativo) {
                            val topo = pilha.last()
                            BackHandler(pilha.size > 1) { pilha.removeAt(pilha.lastIndex) }
                            val voltar = { if (pilha.size > 1) pilha.removeAt(pilha.lastIndex) }
                            AnimatedContent(
                                topo,
                                transitionSpec = {
                                    val frente = pilha.size > 1 && targetState == pilha.last() && initialState != targetState && pilha.indexOf(initialState) < pilha.indexOf(targetState)
                                    if (frente) (slideInHorizontally { it / 4 } + fadeIn()) togetherWith (slideOutHorizontally { -it / 8 } + fadeOut())
                                    else (slideInHorizontally { -it / 8 } + fadeIn()) togetherWith (slideOutHorizontally { it / 4 } + fadeOut())
                                },
                                label = "telas",
                            ) { rota ->
                                when (rota) {
                                    Rota.Inicio -> Inicio(
                                        e, ligado, opcoes.pato,
                                        aoAbrirSessao = { pilha.add(Rota.Sessao(it)) },
                                        aoIr = { d ->
                                            when (d) {
                                                is io.github.duckv.app.ui.Destino.Sessao -> pilha.add(Rota.Sessao(d.id))
                                                is io.github.duckv.app.ui.Destino.Nova -> pilha.add(Rota.Nova(d.conta, d.cwd, d.texto))
                                                is io.github.duckv.app.ui.Destino.Equipe -> {
                                                    Hub.equipeFoco.value = d.id
                                                    if (d.falhas.isNotEmpty()) falhasDaEquipe = d.falhas.joinToString("; ")
                                                }
                                                io.github.duckv.app.ui.Destino.Inicio -> Unit
                                            }
                                        },
                                        aoOpcoes = { pilha.add(Rota.Opcoes) },
                                        aoHistorico = { pilha.add(Rota.Historico(it)) },
                                        aoVerTela = { pilha.add(Rota.Sessao(it.id)) },
                                        aoComputador = { pilha.add(Rota.Computador) },
                                        aoConectar = { pilha.add(Rota.Conectar) },
                                        aoAjuda = { pilha.add(Rota.Ajuda) },
                                    )
                                    Rota.Conectar -> TelaParear(opcoes.pato) { voltar() }
                                    is Rota.Sessao -> TelaSessao(e, rota.id, opcoes.ferramentas, { voltar() }, { pilha.add(Rota.Computador) }, { id ->
                                        pilha.removeAt(pilha.lastIndex)
                                        pilha.add(Rota.Sessao(id))
                                    }) { pilha.add(Rota.Nova(it)) }
                                    is Rota.Nova -> TelaNova(e, rota.conta, rota.cwd, rota.texto, { voltar() }, aoAbriuEquipe = { id ->
                                        // a equipe aparece no inicio, no cartao com os patos de todas as contas
                                        pilha.clear()
                                        pilha.add(Rota.Inicio)
                                        Hub.equipeFoco.value = id
                                    }) { id ->
                                        pilha.removeAt(pilha.lastIndex)
                                        pilha.add(Rota.Sessao(id))
                                    }
                                    Rota.Opcoes -> TelaOpcoes(e, { pilha.add(Rota.Automacoes) }, { pilha.add(Rota.Conectar) }, { pilha.add(Rota.Ajuda) }) { voltar() }
                                    Rota.Ajuda -> TelaAjuda(e?.computador?.ok == true, { d ->
                                        pilha.add(when (d) { "tela" -> Rota.Computador; "automacoes" -> Rota.Automacoes; "conectar" -> Rota.Conectar; else -> Rota.Opcoes })
                                    }) { voltar() }
                                    Rota.Computador -> TelaComputador(e, { voltar() }) { id ->
                                        // a foto espera na caixa de mensagem da sessao escolhida
                                        pilha.remove(Rota.Sessao(id))
                                        pilha.add(Rota.Sessao(id))
                                    }
                                    Rota.Automacoes -> TelaAutomacoes(e, { voltar() }) { id -> pilha.add(Rota.UmaAutomacao(id)) }
                                    is Rota.UmaAutomacao -> TelaAutomacao(e, rota.id, { voltar() }) { id -> pilha.add(Rota.Sessao(id)) }
                                    is Rota.Historico -> TelaHistorico(e, rota.conta, { voltar() }) { id -> pilha.add(Rota.Sessao(id)) }
                                }
                            }
                        }
                        // versao nova: a folha fica na raiz para abrir do inicio, das opcoes e da notificacao
                        val folha by Atualizacao.folha.collectAsState()
                        val nova = Atualizacao.disponivel(this@MainActivity, e)
                        if (pareado && folha && nova != null) io.github.duckv.app.ui.FolhaAtualizacao(nova, opcoes.pato) { Atualizacao.folha.value = false }
                        SnackbarHost(snack, Modifier.align(Alignment.BottomCenter).navigationBarsPadding().padding(bottom = 80.dp)) {
                            Snackbar(
                                containerColor = c.invFundo, contentColor = c.invTexto,
                                action = it.visuals.actionLabel?.let { acao -> { androidx.compose.material3.TextButton({ it.performAction() }) { Text(acao, style = Texto.rotulo, color = c.invTexto) } } },
                            ) { Text(it.visuals.message, style = Texto.rotulo) }
                        }
                    }
                }
            }
        }
    }

    override fun onSaveInstanceState(outState: Bundle) {
        super.onSaveInstanceState(outState)
        outState.putStringArrayList("pilha", Rota.guardar(pilha))
        outState.putString("pc", pcDaPilha)
    }

    private fun irParaOInicio() {
        pcDaPilha = Hub.ativo.value
        pilha.clear()
        pilha.add(Rota.Inicio)
    }

    override fun onNewIntent(intent: Intent) {
        super.onNewIntent(intent)
        abrirDoAviso(intent)
    }

    // Toque numa notificacao ou na folha rapida: abre a sessao, a equipe, a tela Nova (ou a folha da versao nova).
    private fun abrirDoAviso(i: Intent?) {
        // O aviso diz de qual computador veio. Se ele ja saiu deste celular, nada abre: o resto seria de outro.
        i?.getStringExtra("pc")?.let { pc ->
            i.removeExtra("pc")
            if (Hub.pc(pc) == null) {
                Hub.recado.value = "Esse computador não está mais ligado a este celular."
                return
            }
            Hub.escolher(pc)
            if (pcDaPilha != pc) irParaOInicio()
        }
        if (i?.getBooleanExtra("atualizar", false) == true) {
            i.removeExtra("atualizar")
            Atualizacao.folha.value = true
        }
        if (i?.getBooleanExtra("computador", false) == true) {
            i.removeExtra("computador")
            pilha.clear()
            pilha.add(Rota.Inicio)
            pilha.add(Rota.Computador)
            return
        }
        i?.getStringExtra("equipe")?.let { eq ->
            i.removeExtra("equipe")
            pilha.clear()
            pilha.add(Rota.Inicio)
            Hub.equipeFoco.value = eq
            i.getStringArrayExtra("falhas")?.takeIf { it.isNotEmpty() }?.let { falhasDaEquipe = it.joinToString("; ") }
            i.removeExtra("falhas")
            return
        }
        i?.getStringExtra("nova")?.let { conta ->
            // pasta e texto so valem vindos da folha rapida deste app (a senha desta execucao)
            val daFolha = i.getStringExtra("nova_chave") == Atalhos.chave
            val cwd = if (daFolha) i.getStringExtra("nova_pasta").orEmpty().take(Atalhos.MAX_PASTA) else ""
            val texto = if (daFolha) i.getStringExtra("nova_texto").orEmpty().take(Atalhos.MAX_TEXTO) else ""
            listOf("nova", "nova_pasta", "nova_texto", "nova_chave").forEach(i::removeExtra)
            pilha.clear()
            pilha.add(Rota.Inicio)
            pilha.add(Rota.Nova(conta.take(60).ifEmpty { null }, cwd, texto))
            return
        }
        val id = i?.getStringExtra("sessao") ?: return
        i.removeExtra("sessao")
        pilha.clear()
        pilha.add(Rota.Inicio)
        pilha.add(Rota.Sessao(id))
    }
}
