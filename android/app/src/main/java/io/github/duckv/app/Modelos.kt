package io.github.duckv.app

import org.json.JSONArray
import org.json.JSONObject

// Espelho do que o servidor do computador manda em { t: 'state' }.

data class Uso(val pct: Double?, val resetsAt: Long?, val fresh: Boolean)
data class Tokens(val entrada: Long, val saida: Long, val cw: Long, val cr: Long) {
    val novos get() = entrada + cw + saida
}
data class Reinicio(val janela: String, val em: Long, val era: Double)
data class Padroes(val model: String?, val effort: String?, val mode: String?, val cwd: String?)

data class Conta(
    val id: String,
    val nome: String,
    val cor: Long,
    val padroes: Padroes,
    val cinco: Uso?,
    val semana: Uso?,
    val lidoEm: Long?,
    val tokens: Tokens?,
    val reinicio: Reinicio?,
    val email: String? = null,
    val pato: String = "classico",
    val plano: String? = null,
    val agente: String = "claude",
    val instalado: Boolean = true,
    /** O login da conta saiu ou foi recusado: o limite nao tem como ser lido. */
    val semLogin: Boolean = false,
)

/** Um agente de codigo que o duckV sabe abrir (Claude Code, Codex, Gemini CLI, OpenCode, Cline). */
data class Escolha(val id: String, val rotulo: String)
data class Agente(
    val id: String,
    val nome: String,
    val curto: String,
    val empresa: String,
    val cor: Long,
    val modelos: List<Escolha>,
    val esforcos: List<Escolha>,
    val modos: List<Escolha>,
    val loginNoTerminal: Boolean,
)
val CLAUDE_PADRAO = Agente("claude", "Claude Code", "Claude", "Anthropic", 0xFFD97757, emptyList(), emptyList(), emptyList(), false)

data class Perm(val id: String, val tool: String, val desc: String, val preview: String, val em: Long)
data class Opcao(val tecla: String, val rotulo: String, val confirmar: Boolean = false, val detalhe: String? = null, val livre: Boolean = false)
data class Pergunta(val titulo: String, val opcoes: List<Opcao>, val contexto: String = "")
data class Tarefa(val assunto: String, val status: String)
data class Contexto(val pct: Double?, val entrada: Long, val tamanho: Long)
data class PedidoLocal(val tool: String?, val texto: String)

/** O turno do agente: quando comecou, quando acabou (null enquanto trabalha), acoes e tokens novos. */
data class Turno(val em: Long, val fim: Long?, val acoes: Int, val tokens: Long)

data class Sessao(
    val id: String,
    val conta: String,
    val nome: String?,
    val cwd: String?,
    val model: String?,
    val status: String,
    val atividade: String,
    val inicio: Long,
    val ctx: Contexto?,
    val tokens: Tokens,
    val ultima: Tokens?,
    val respostas: Int,
    val linhasMais: Int,
    val linhasMenos: Int,
    val tarefas: List<Tarefa>,
    val perms: List<Perm>,
    val pedidoLocal: PedidoLocal?,
    val hospedada: Boolean,
    val pergunta: Pergunta?,
    val rodape: String,
    val effort: String?,
    val modo: String?,
    val podeEnviar: Boolean,
    val ultimoTexto: String,
    val desktop: Boolean = false,
    val sessaoId: String? = null,
    val agente: String = "claude",
    val links: List<String> = emptyList(),
    val previas: Previas = Previas(),
    val login: Boolean = false,
    // de onde a sessao vem: duckv, terminal, app (Claude desktop), historico, nuvem ou cowork
    val origem: String = "terminal",
    val link: String? = null,
    val arquivada: Boolean = false,
    /** Sessao de uma equipe ("Todas as contas"): as contas dividem a mesma tarefa na mesma pasta. */
    val equipe: Equipe? = null,
    /** Mensagens que esperam o turno do agente acabar ("Na fila"), so nas sessoes abertas pelo duckV. */
    val fila: List<NaFila> = emptyList(),
    /** Por que a fila nao anda, quando o computador sabe dizer. */
    val filaAviso: String? = null,
    val atualizado: Long = 0,
    val turno: Turno? = null,
) {
    val viva get() = status != "ended"
    val precisa get() = status == "waiting" || perms.isNotEmpty()
    val titulo get() = nome?.takeIf { it.isNotBlank() } ?: pasta(cwd).ifEmpty { "Conversa" }
    /** Roda fora deste computador: na nuvem da Anthropic ou no Cowork do app Claude. */
    val remota get() = origem == "nuvem" || origem == "cowork"
}

/**
 * Lugar da sessao numa equipe: [ordem] de 1 a [total]. Com uma copia por pato ([isolado]), esta sessao
 * abriu num worktree do git, no [branch] dela, e [principal] e a pasta do projeto de onde ela saiu.
 * Sem copias, [motivo] diz por que (nao-git, sem-commits, desligado, erro).
 */
data class Equipe(
    val id: String,
    val ordem: Int,
    val total: Int,
    val branch: String? = null,
    val isolado: Boolean = false,
    val motivo: String? = null,
    val principal: String? = null,
)

/** Quando uma automacao roda: todo dia, nos dias uteis, uma vez por semana ou por uma expressao cron. */
data class Quando(val tipo: String, val hora: String = "09:00", val dia: Int = 1, val cron: String = "")

/** Uma execucao de automacao no historico: a sessao que abriu, o erro, ou a hora que passou perdida. */
data class Execucao(val em: Long, val instancia: String?, val conta: String?, val erro: String?, val perdida: Boolean, val manual: Boolean, val marcada: Long?)

/** Automacao agendada: na hora marcada, o computador abre uma sessao com [texto] na pasta dela. */
data class Automacao(
    val id: String,
    val nome: String,
    val quando: Quando,
    val quandoTexto: String,
    val conta: String?,
    val pasta: String,
    val texto: String,
    val ativa: Boolean,
    val proxima: Long?,
    val ultima: Execucao?,
    val execucoes: Int,
)
data class NaFila(val id: String, val texto: String)

/** Mensagem que o computador aceitou e a conversa ainda nao mostrou. [solta]: a ultima vez que esteve na fila (ou foi mandada). */
data class ACaminho(val sessao: String, val texto: String, val em: Long, val solta: Long = em)

fun mesmoTexto(a: String, b: String) = a.trim().replace(ESPACOS, " ") == b.trim().replace(ESPACOS, " ")
private val ESPACOS = Regex("\\s+")

/**
 * Quais mensagens ainda valem o "Enviando". O texto que volta na conversa nem sempre e igual ao mandado
 * (imagem vira "[Image #1]", tabulacao vira espaco) e ha comandos que nunca voltam: por isso outra mensagem
 * sua depois dela, ou 20 s fora da fila (4 s num comando), tambem encerram a espera.
 */
fun aindaACaminho(itens: List<ACaminho>, conversa: List<Msg>, fila: List<NaFila>, agora: Long): List<ACaminho> {
    val folga = 2000L
    val esperando = fila.toMutableList()
    val voltaram = conversa.filter { it.papel == "user" }.toMutableList()
    val restam = itens.map { m ->
        val i = esperando.indexOfFirst { mesmoTexto(it.texto, m.texto) }
        if (i < 0) m else { esperando.removeAt(i); m.copy(solta = agora) }
    }.filter { m ->
        val i = voltaram.indexOfFirst { it.ts >= m.em - folga && mesmoTexto(it.texto, m.texto) }
        if (i >= 0) voltaram.removeAt(i)
        i < 0
    }
    return restam.filter { m ->
        val i = if (m.solta == agora) -1 else voltaram.indexOfFirst { it.ts >= m.solta - folga }
        if (i >= 0) voltaram.removeAt(i)
        i < 0 && agora - m.solta < if (m.texto.startsWith("/")) 4_000 else 20_000
    }
}

data class Host(
    val disponivel: Boolean,
    val modelos: List<String>,
    val esforcos: List<String>,
    val modos: List<String>,
    val pastas: List<String>,
    val home: String,
    val sep: String,
    val agentes: List<Agente> = emptyList(),
)

data class AvisosPrefs(val perm: Boolean, val fim: Boolean, val reset: Boolean, val limiar: Int, val soCelular: Boolean, val particular: Boolean)
data class Prefs(val avisos: AvisosPrefs, val rapidas: List<String>)

data class Estado(
    val contas: List<Conta>,
    val sessoes: List<Sessao>,
    val host: Host,
    val prefs: Prefs,
    val demo: Boolean,
    val desvio: Long,
    /** Arquivos que o computador mandou para o celular, do mais novo ao mais antigo. */
    val arquivos: List<Arquivo> = emptyList(),
    /** Ultima versao do app publicada no GitHub, ja baixada no computador (null se ainda nao olhou ou deu erro). */
    val app: VersaoApp? = null,
    /** Login no GitHub do computador (pelo gh), para as sessoes na nuvem. */
    val github: GithubEstado = GithubEstado(),
    /** Sessoes abertas pelo duckV que estavam vivas quando ele desligou, esperando Retomar ou Descartar. */
    val retomaveis: List<Retomavel> = emptyList(),
    /** As automacoes agendadas, da proxima a rodar para a mais distante. */
    val automacoes: List<Automacao> = emptyList(),
    /** A tela do computador: o que este celular pode fazer com ela e quem a esta usando. */
    val computador: Computador? = null,
) {
    fun conta(id: String) = contas.find { it.id == id }
        ?: Conta(id, id, 0xFFD97757, Padroes(null, null, null, null), null, null, null, null, null)
    fun vivas(conta: String) = sessoes.filter { it.conta == conta && it.viva }
    fun agente(id: String?) = host.agentes.find { it.id == id } ?: host.agentes.find { it.id == "claude" } ?: CLAUDE_PADRAO
    fun agenteDa(conta: String) = agente(conta(conta).agente)
}

/** Uso da tela por um agente. [pedido] e o que ele espera de voce; [pausada] e voce no comando. */
data class UsoTela(val sessao: String, val ate: Long, val pausada: Boolean, val pedido: String?, val fazendo: String?)

/** Uma linha do registro do que foi feito na tela. */
data class FeitoNaTela(val em: Long, val quem: String, val texto: String, val erro: Boolean)

data class Computador(val ok: Boolean, val motivo: String?, val celular: String, val uso: UsoTela?, val registro: List<FeitoNaTela>) {
    val podeVer get() = ok && (celular == "ver" || celular == "controlar")
    val podeMexer get() = ok && celular == "controlar"
}

/** Quem esta logado no GitHub do computador e, durante o login, o codigo de dispositivo. */
data class Retomavel(val sid: String, val conta: String, val nome: String?, val cwd: String)

data class GithubEstado(val instalado: Boolean? = null, val login: String? = null, val codigo: String? = null, val url: String? = null, val ate: Long = 0, val erro: String? = null)

data class Msg(val id: String, val papel: String, val texto: String, val tool: String?, val doCelular: Boolean, val img: String? = null, val via: String? = null, val arq: String? = null, val ts: Long = 0)

/** Um arquivo do computador para baixar no celular. */
data class Arquivo(val id: String, val nome: String, val tamanho: Long, val tipo: String, val em: Long, val nota: String, val conta: String?)
/** O que da para ver de uma sessao no celular: previas em localhost, arquivos criados e artefatos do claude.ai. */
data class Previas(val portas: List<Int> = emptyList(), val arquivos: List<String> = emptyList(), val artefatos: List<String> = emptyList()) {
    val vazio get() = portas.isEmpty() && arquivos.isEmpty() && artefatos.isEmpty()
}

data class Tela(val linhas: List<String>, val cx: Int, val cy: Int, val links: List<String> = emptyList())

fun pasta(p: String?) = p.orEmpty().split('\\', '/').lastOrNull { it.isNotEmpty() }.orEmpty()

// ------------------------------------------------------------ leitura do JSON

private fun JSONObject.s(k: String): String? = if (isNull(k)) null else optString(k).takeIf { has(k) }
private fun JSONObject.l(k: String): Long? = if (has(k) && !isNull(k)) optLong(k) else null
private fun JSONObject.d(k: String): Double? = if (has(k) && !isNull(k)) optDouble(k).takeIf { !it.isNaN() } else null
private fun JSONArray?.strings() = if (this == null) emptyList() else List(length()) { optString(it) }
private inline fun <T> JSONArray?.mapa(f: (JSONObject) -> T): List<T> =
    if (this == null) emptyList() else (0 until length()).mapNotNull { optJSONObject(it)?.let(f) }

fun corDe(hex: String?): Long = try {
    0xFF000000 or hex!!.removePrefix("#").toLong(16)
} catch (_: Exception) {
    0xFFD97757
}

private fun uso(o: JSONObject?) = o?.let { Uso(it.d("pct"), it.l("resetsAt"), it.optBoolean("fresh")) }
private fun tokens(o: JSONObject?) = o?.let { Tokens(it.optLong("in"), it.optLong("out"), it.optLong("cw"), it.optLong("cr")) }

fun lerEstado(m: JSONObject): Estado {
    val contas = m.optJSONArray("accounts").mapa { a ->
        val u = a.optJSONObject("usage")
        val p = a.optJSONObject("padroes") ?: JSONObject()
        Conta(
            id = a.optString("id"),
            nome = a.optString("nome"),
            email = a.s("email"),
            pato = a.optString("pato", "classico"),
            plano = a.s("plano"),
            cor = corDe(a.s("cor")),
            padroes = Padroes(p.s("model"), p.s("effort"), p.s("mode"), p.s("cwd")),
            cinco = uso(u?.optJSONObject("five_hour")),
            semana = uso(u?.optJSONObject("seven_day")),
            lidoEm = u?.l("at"),
            tokens = tokens(a.optJSONObject("tokens")),
            reinicio = a.optJSONObject("lastReset")?.let { Reinicio(it.optString("win"), it.optLong("at"), it.optDouble("was", 0.0)) },
            agente = a.optString("agente", "claude"),
            instalado = a.optBoolean("instalado", true),
            semLogin = u?.optString("erro") == "login",
        )
    }
    val sessoes = m.optJSONArray("instances").mapa { i ->
        val ctx = i.optJSONObject("ctx")
        val linhas = i.optJSONObject("lines")
        val perg = i.optJSONObject("pergunta")
        val local = i.optJSONObject("localAsk")
        Sessao(
            id = i.optString("id"),
            conta = i.optString("account"),
            nome = i.s("name"),
            cwd = i.s("cwd"),
            model = i.s("model"),
            status = i.optString("status", "idle"),
            atividade = i.optString("activity"),
            inicio = i.optLong("startedAt"),
            ctx = ctx?.takeIf { it.optLong("size") > 0 }?.let { Contexto(it.d("pct"), it.optLong("in"), it.optLong("size")) },
            tokens = tokens(i.optJSONObject("tokens")) ?: Tokens(0, 0, 0, 0),
            ultima = tokens(i.optJSONObject("last")),
            respostas = i.optInt("turns"),
            linhasMais = linhas?.optInt("add") ?: 0,
            linhasMenos = linhas?.optInt("rem") ?: 0,
            tarefas = i.optJSONArray("tasks").mapa { Tarefa(it.optString("subject"), it.optString("status")) },
            perms = i.optJSONArray("perms").mapa { Perm(it.optString("id"), it.optString("tool"), it.optString("desc"), it.optString("preview"), it.optLong("at")) },
            pedidoLocal = local?.let { PedidoLocal(it.s("tool"), it.optString("text")) },
            hospedada = i.optBoolean("hosted"),
            pergunta = perg?.let { p -> Pergunta(p.optString("titulo"), p.optJSONArray("opcoes").mapa { Opcao(it.optString("tecla"), it.optString("rotulo"), it.optBoolean("confirmar"), it.s("detalhe"), it.optBoolean("livre")) }, p.optString("contexto")) },
            rodape = i.optString("rodape"),
            effort = i.s("effort"),
            modo = i.s("permMode"),
            podeEnviar = i.optBoolean("canSend"),
            desktop = i.optBoolean("desktop"),
            sessaoId = i.s("sessionId"),
            origem = i.s("origem") ?: "terminal",
            link = i.s("link")?.takeIf { it.startsWith("https://claude.ai/") },
            arquivada = i.optBoolean("arquivada"),
            ultimoTexto = i.optString("lastText"),
            agente = i.optString("agente", "claude"),
            links = i.optJSONArray("links").strings(),
            previas = i.optJSONObject("previas")?.let { pv -> Previas(pv.optJSONArray("portas").let { a -> List(a?.length() ?: 0) { a!!.optInt(it) } }, pv.optJSONArray("arquivos").strings(), pv.optJSONArray("artefatos").strings()) } ?: Previas(),
            login = i.optBoolean("login"),
            equipe = i.optJSONObject("equipe")?.let { q ->
                q.s("id")?.takeIf { it.isNotEmpty() }?.let { Equipe(it, q.optInt("ordem"), q.optInt("total"), q.s("branch"), q.optBoolean("isolado"), q.s("motivo"), q.s("principal")) }
            },
            fila = i.optJSONArray("fila").mapa { NaFila(it.optString("id"), it.optString("texto")) },
            filaAviso = i.s("filaAviso"),
            atualizado = i.optLong("updatedAt"),
            turno = i.optJSONObject("turno")?.let { Turno(it.optLong("em"), it.l("fim"), it.optInt("acoes"), it.optLong("tokens")) },
        )
    }
    val h = m.optJSONObject("host") ?: JSONObject()
    val pr = m.optJSONObject("prefs") ?: JSONObject()
    val av = pr.optJSONObject("avisos") ?: JSONObject()
    return Estado(
        contas = contas,
        sessoes = sessoes,
        host = Host(
            disponivel = h.optBoolean("available"),
            modelos = h.optJSONArray("models").strings(),
            esforcos = h.optJSONArray("efforts").strings(),
            modos = h.optJSONArray("modes").strings(),
            pastas = h.optJSONArray("folders").strings(),
            home = h.optString("home"),
            sep = h.optString("sep", "/"),
            agentes = h.optJSONArray("agentes").mapa { g ->
                val es = { k: String -> g.optJSONArray(k).mapa { Escolha(it.optString("id"), it.optString("rotulo")) } }
                Agente(g.optString("id"), g.optString("nome"), g.optString("curto"), g.optString("empresa"), corDe(g.s("cor")), es("modelos"), es("esforcos"), es("modos"), g.optBoolean("loginNoTerminal"))
            },
        ),
        prefs = Prefs(
            AvisosPrefs(av.optBoolean("perm", true), av.optBoolean("fim", true), av.optBoolean("reset", true), av.optInt("limiar", 80), av.optBoolean("soCelular", false), av.optBoolean("particular", false)),
            pr.optJSONArray("rapidas").strings(),
        ),
        demo = m.optBoolean("demo"),
        desvio = System.currentTimeMillis() - m.optLong("now", System.currentTimeMillis()),
        arquivos = m.optJSONArray("arquivos").mapa {
            Arquivo(it.optString("id"), it.optString("nome"), it.optLong("tamanho"), it.optString("tipo"), it.optLong("em"), it.optString("nota"), it.s("conta"))
        },
        retomaveis = m.optJSONArray("retomaveis").mapa { Retomavel(it.optString("sid"), it.optString("account"), it.s("name"), it.optString("cwd")) },
        github = m.optJSONObject("github")?.let { g ->
            val ent = g.optJSONObject("entrando")
            GithubEstado(
                instalado = if (g.isNull("instalado")) null else g.optBoolean("instalado"),
                login = g.s("login"),
                codigo = ent?.s("codigo"),
                // so o endereco do GitHub vira botao
                url = ent?.s("url")?.takeIf { it.startsWith("https://github.com/") },
                ate = ent?.optLong("ate") ?: 0,
                erro = g.s("erro"),
            )
        } ?: GithubEstado(),
        app = lerVersaoApp(m.optJSONObject("app")),
        automacoes = m.optJSONArray("automacoes").mapa(::lerAutomacao),
        computador = m.optJSONObject("tela")?.let { t ->
            Computador(
                t.optBoolean("ok"), t.s("motivo"), t.optString("celular", "nao"),
                t.optJSONObject("uso")?.let { u -> UsoTela(u.optString("sessao"), u.optLong("ate"), u.optBoolean("pausada"), u.s("pedido"), u.s("fazendo")) },
                t.optJSONArray("registro").mapa { r -> FeitoNaTela(r.optLong("em"), r.optString("quem"), r.optString("texto"), r.optBoolean("erro")) },
            )
        },
    )
}

/** Uma automacao como o computador a conta, com o "quando" ja escrito para a tela. */
fun lerAutomacao(o: JSONObject): Automacao {
    val q = o.optJSONObject("quando") ?: JSONObject()
    return Automacao(
        id = o.optString("id"),
        nome = o.optString("nome"),
        quando = Quando(q.optString("tipo", "diario"), q.optString("hora", "09:00"), q.optInt("dia", 1), q.optString("cron")),
        quandoTexto = o.optString("quandoTexto"),
        conta = o.s("conta")?.takeIf { it.isNotEmpty() },
        pasta = o.optString("pasta"),
        texto = o.optString("texto"),
        ativa = o.optBoolean("ativa", true),
        proxima = o.l("proxima"),
        ultima = o.optJSONObject("ultima")?.let(::lerExecucao),
        execucoes = o.optInt("execucoes"),
    )
}

fun lerExecucao(o: JSONObject) = Execucao(
    em = o.optLong("em"),
    instancia = o.s("instancia")?.takeIf { it.isNotEmpty() },
    conta = o.s("conta")?.takeIf { it.isNotEmpty() },
    erro = o.s("erro")?.takeIf { it.isNotEmpty() },
    perdida = o.optBoolean("perdida"),
    manual = o.optBoolean("manual"),
    marcada = o.l("marcada"),
)

fun lerHistorico(a: JSONArray?): List<Execucao> = a.mapa(::lerExecucao)

fun lerMsgs(a: JSONArray?): List<Msg> = a.mapa {
    Msg(it.optString("id"), it.optString("role"), it.optString("text"), it.s("tool"), it.optString("via") == "celular", it.s("img"), it.s("via"), it.s("arq"), it.optLong("ts"))
}

fun lerTela(m: JSONObject) = Tela(m.optJSONArray("lines").strings(), m.optInt("cx"), m.optInt("cy"), m.optJSONArray("links").strings())

/** Item da lista que abre ao digitar "/": comando do agente, skill ou comando personalizado do computador. */
data class Comando(val nome: String, val desc: String, val tipo: String, val origem: String, val bloqueado: String?)

fun lerComandos(a: JSONArray?): List<Comando> = a.mapa {
    Comando(it.optString("nome"), it.optString("desc"), it.optString("tipo"), it.optString("origem"), it.s("bloqueado"))
}

/** Versao do app publicada nas Releases do GitHub, que o computador baixou e confere pelo SHA-256. */
data class VersaoApp(val versao: String, val titulo: String, val notas: String, val publicada: Long, val tamanho: Long, val sha256: String)

fun lerVersaoApp(o: JSONObject?): VersaoApp? {
    val v = o?.optString("versao")?.takeIf { it.isNotEmpty() } ?: return null
    return VersaoApp(v, o.optString("titulo"), o.optString("notas"), o.optLong("publicada"), o.optLong("tamanho"), o.optString("sha256"))
}
