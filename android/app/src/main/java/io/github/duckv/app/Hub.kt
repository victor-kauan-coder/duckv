package io.github.duckv.app

import android.content.Context
import android.content.SharedPreferences
import android.net.Uri
import android.os.Handler
import android.os.Looper
import kotlinx.coroutines.flow.MutableStateFlow
import okhttp3.MediaType.Companion.toMediaType
import okhttp3.OkHttpClient
import okhttp3.RequestBody.Companion.toRequestBody
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.util.concurrent.TimeUnit
import kotlin.concurrent.thread

typealias Retorno = (erro: String?, r: JSONObject?) -> Unit

// A ligacao com o duckV de cada computador pareado. Todas ficam vivas ao mesmo tempo, para os avisos chegarem de
// qualquer um; a tela mostra e comanda um por vez, o ativo, e le os fluxos daqui.
object Hub {
    /** Os computadores pareados, na ordem em que entraram. */
    val pcs = MutableStateFlow<List<Pc>>(emptyList())
    /** O computador que o app mostra agora: tudo o que se manda daqui vai so para ele. */
    val ativo = MutableStateFlow<String?>(null)
    val situacoes = MutableStateFlow<Map<String, Situacao>>(emptyMap())
    /** Algo que aconteceu com um computador fora da tela aberta (ele desconectou este celular): o app avisa e limpa. */
    val recado = MutableStateFlow<String?>(null)

    // O que segue e sempre do ativo.
    val estado = MutableStateFlow<Estado?>(null)
    val ligado = MutableStateFlow<Boolean?>(null)
    val pareado = MutableStateFlow(false)
    /** Fotos da tela escolhidas para uma sessao (caminho no computador e url): a caixa de mensagem dela pega ao abrir. */
    val fotosDaTela = androidx.compose.runtime.mutableStateMapOf<String, Pair<String, String>>()
    val conversa = MutableStateFlow<List<Msg>>(emptyList())
    val tela = MutableStateFlow<Tela?>(null)
    val opcoes = MutableStateFlow(OpcoesLocais())

    var aberta: String? = null
        private set
    var aoMudarEstado: ((Pc, Estado) -> Unit)? = null
    var aoTirar: ((Pc) -> Unit)? = null

    private lateinit var prefs: SharedPreferences
    private val principal = Handler(Looper.getMainLooper())
    private val cliente = OkHttpClient.Builder()
        .pingInterval(20, TimeUnit.SECONDS)
        .connectTimeout(10, TimeUnit.SECONDS)
        .readTimeout(0, TimeUnit.MILLISECONDS)
        .proxySelector(RedePropria.caminho)
        .dns(RedePropria.dns)
        .build()
    /** Pedidos comuns: sem resposta por um minuto, a rede caiu (o parear, o mais demorado, responde em 25 s). */
    private val pedidos = cliente.newBuilder().readTimeout(60, TimeUnit.SECONDS).followRedirects(false).build()
    private val ligacoes = HashMap<String, Ligacao>()
    private var visivel = false // o Android pode religar so o servico, sem tela: quem abre o app avisa
    private var querLigado = false

    /** Conta escolhida na folha rapida ("auto", "todas" ou o id da conta): a proxima vez abre nela. */
    var contaRapida: String
        get() = prefs.getString("contaRapida:${ativo.value}", null) ?: "auto"
        set(v) = prefs.edit().putString("contaRapida:${ativo.value}", v).apply()
    /** Equipe que acabou de abrir: o inicio rola ate o cartao dela. */
    val equipeFoco = MutableStateFlow<String?>(null)

    fun pc(id: String?) = pcs.value.find { it.id == id }
    val pcAtivo get() = pc(ativo.value)

    private lateinit var appCtx: Context

    fun iniciar(ctx: Context) {
        appCtx = ctx.applicationContext
        prefs = ctx.getSharedPreferences("claudev", Context.MODE_PRIVATE)
        opcoes.value = OpcoesLocais.ler(prefs)
        pcs.value = Guardados.ler(prefs)
        ativo.value = (pc(prefs.getString("ativo", null)) ?: pcs.value.firstOrNull())?.id
        NuvemGuardada.carregar(appCtx, ativo.value)
        espelhar()
    }

    fun guardar(o: OpcoesLocais) {
        opcoes.value = o
        o.gravar(prefs)
    }

    // ------------------------------------------------------------ computadores

    private fun guardarPcs(l: List<Pc>) {
        pcs.value = l
        Guardados.gravar(prefs, l)
        espelhar()
    }

    /** Os fluxos do computador ativo acompanham a situacao dele. */
    private fun espelhar() {
        val s = situacoes.value[ativo.value]
        pareado.value = pcs.value.isNotEmpty()
        ligado.value = s?.ligado
        estado.value = s?.estado
    }

    private fun situar(id: String, f: (Situacao) -> Situacao) {
        situacoes.value += id to f(situacoes.value[id] ?: Situacao())
        if (id == ativo.value) espelhar()
    }

    /** Mostra outro computador. Nada do anterior passa para ele: conversa, fotos e respostas a caminho ficam para tras. */
    fun escolher(id: String) {
        if (id == ativo.value || pc(id) == null) return
        aberta?.let { fechar(it) }
        ligacoes[ativo.value]?.pendentes?.clear()
        aCaminho.value = emptyList()
        fotosDaTela.clear()
        rascunho.value = null
        equipeFoco.value = null
        ativo.value = id
        prefs.edit().putString("ativo", id).apply()
        NuvemGuardada.carregar(appCtx, id)
        espelhar()
        if (querLigado) ligar()
    }

    /** O nome vale so neste celular; vazio volta ao nome que o computador diz ter. */
    fun renomear(id: String, nome: String) {
        val n = nome.trim().take(40)
        guardarPcs(pcs.value.map { if (it.id != id) it else if (n.isEmpty()) it.copy(nome = nomeDoEndereco(it.base), renomeado = false) else it.copy(nome = n, renomeado = true) })
    }

    private fun esquecerPc(p: Pc) {
        ligacoes.remove(p.id)?.fechar()
        if (ativo.value == p.id) pcs.value.find { it.id != p.id }?.let { escolher(it.id) } ?: run { aberta = null; conversa.value = emptyList(); ativo.value = null }
        situacoes.value -= p.id
        prefs.edit().remove("contaRapida:${p.id}").apply()
        NuvemGuardada.esquecer(appCtx, p.id)
        guardarPcs(pcs.value.filter { it.id != p.id })
        aoTirar?.invoke(p)
    }

    // ------------------------------------------------------------ pareamento

    // Aceita o link do QR da janela do duckV: https://pc.rede.ts.net/parear?k=...
    fun lerLink(texto: String): Pair<String, String>? {
        val uri = runCatching { Uri.parse(texto.trim()) }.getOrNull() ?: return null
        // texto que nao e link (ex.: "abc:def") faz o Android lancar excecao aqui; vira so "link invalido"
        val k = runCatching { uri.getQueryParameter("k") }.getOrNull()?.takeIf { it.length >= 16 } ?: return null
        if (uri.scheme != "http" && uri.scheme != "https" || uri.host.isNullOrEmpty()) return null
        val porta = if (uri.port > 0) ":${uri.port}" else ""
        return "${uri.scheme}://${uri.host!!.lowercase()}$porta" to k
    }

    /**
     * Troca o codigo do QR pela chave propria deste celular. O computador pede confirmacao:
     * [aoConferir] recebe os 4 numeros que devem aparecer iguais na janela do duckV.
     */
    fun parear(link: String, aoConferir: (String) -> Unit, pronto: (String?) -> Unit) {
        val (b, k) = lerLink(link) ?: return pronto("Esse não é o link do duckV. Use o código da janela do duckV no computador.")
        val json = "application/json".toMediaType()
        thread {
            var chave: String? = null
            val erro = try {
                val corpo = JSONObject().put("k", k).put("nome", android.os.Build.MODEL).toString().toRequestBody(json)
                val (codigo, resposta) = pedidos.newCall(Request.Builder().url("$b/api/parear").post(corpo).build()).execute().use { it.code to (it.body?.string() ?: "") }
                when (codigo) {
                    200 -> chave = runCatching { JSONObject(resposta).optString("chave") }.getOrNull()?.takeIf { it.length >= 16 }
                    202 -> {
                        val r = JSONObject(resposta)
                        val sas = r.optString("sas")
                        principal.post { aoConferir(sas) }
                        // espera a sua confirmacao no computador (cada consulta segura ate 25 s)
                        var estado = "pendente"
                        while (estado == "pendente") {
                            val pedido = JSONObject().put("espera", r.optString("espera")).toString().toRequestBody(json)
                            val e = pedidos.newCall(Request.Builder().url("$b/api/parear/espera").post(pedido).build()).execute().use { JSONObject(it.body?.string() ?: "{}") }
                            estado = e.optString("estado", "expirado")
                            if (estado == "ok") chave = e.optString("chave").takeIf { it.length >= 16 }
                        }
                        if (estado == "negado") throw IllegalStateException("O computador recusou este celular.")
                        if (estado == "expirado") throw IllegalStateException("O pedido expirou. Escaneie o código de novo e confirme no computador.")
                    }
                }
                when {
                    chave != null -> null
                    codigo == 403 -> "Esse código não vale mais: ele muda cada vez que o duckV liga ou pareia um aparelho. Escaneie o código da janela aberta agora."
                    codigo == 404 -> "O duckV do computador está desatualizado. Atualize a pasta e rode instalar.cmd de novo."
                    codigo == 429 -> "Há pedidos demais esperando. Responda os da janela do duckV."
                    else -> "O computador respondeu de um jeito estranho (erro $codigo)."
                }
            } catch (e: IllegalStateException) {
                e.message
            } catch (e: Exception) {
                "Não consegui falar com o computador. Confira se o duckV está aberto e se o Tailscale está ligado neste celular."
            }
            principal.post {
                if (erro == null) {
                    // o mesmo endereco de novo: fica um so na lista, e a chave antiga deixa de valer no computador
                    val velho = pcs.value.find { it.base == b }
                    if (velho != null) {
                        ligacoes.remove(velho.id)?.fechar()
                        avisarSaida(velho)
                    }
                    val novo = Pc(velho?.id ?: java.util.UUID.randomUUID().toString(), velho?.nome ?: nomeDoEndereco(b), b, chave!!, velho?.renomeado == true)
                    guardarPcs(if (velho != null) pcs.value.map { if (it.id == novo.id) novo else it } else pcs.value + novo)
                    escolher(novo.id)
                    ligar()
                }
                pronto(erro)
            }
        }
    }

    /** Pede ao computador que apague a chave deste celular. */
    private fun avisarSaida(p: Pc, pronto: (Boolean) -> Unit = {}) {
        thread {
            val foi = runCatching { pedidos.newCall(pedido(p, "/api/desparear").post(ByteArray(0).toRequestBody(null)).build()).execute().use { it.isSuccessful || it.code == 401 } }.getOrDefault(false)
            principal.post { pronto(foi) }
        }
    }

    /** Tira um computador deste celular. [pronto] diz se ele foi avisado; desligado, a chave ainda vale nele ate ser tirada la. */
    fun desparear(id: String, pronto: (Boolean) -> Unit) {
        val p = pc(id) ?: return
        esquecerPc(p)
        avisarSaida(p, pronto)
    }

    private fun pedido(p: Pc, caminho: String) = Request.Builder().url(p.base + caminho).header("Cookie", "painel=${p.chave}")

    // ------------------------------------------------------------ imagens da conversa

    private val imagens = object : android.util.LruCache<String, android.graphics.Bitmap>(48 * 1024 * 1024) {
        override fun sizeOf(key: String, value: android.graphics.Bitmap) = value.byteCount
    }

    /** GET num caminho do duckV com a chave deste celular (a tela de previa busca cada pedaco por aqui). [prazo] em segundos; 0 espera quanto for. Fora da thread principal. */
    fun buscar(caminho: String, prazo: Long = 0, trecho: String? = null): Response? {
        val p = pcAtivo ?: return null
        // O cabecalho X-DuckV-Previa abre as rotas de previa, que um link no navegador nao alcanca.
        return runCatching { pedidos.newCall(pedido(p, caminho).header("X-DuckV-Previa", "1").apply { trecho?.let { header("Range", it) } }.build()).apply { timeout().timeout(prazo, TimeUnit.SECONDS) }.execute() }.getOrNull()
    }

    // sem ping: um video em pausa segura a leitura, e isso nao e a conexao caindo
    private val clienteTunel by lazy { cliente.newBuilder().pingInterval(0, TimeUnit.SECONDS).build() }

    /** Uma conexao ate localhost:[porta] do computador, para a previa. */
    fun tunel(sessao: String, porta: Int, ouvinte: WebSocketListener): WebSocket? =
        pcAtivo?.let { clienteTunel.newWebSocket(pedido(it, "/api/tunel/${Uri.encode(sessao)}/$porta").header("X-DuckV-Previa", "1").build(), ouvinte) }

    /** Baixa uma imagem da conversa (so celulares pareados conseguem). Chame fora da thread principal. */
    fun imagem(id: String): android.graphics.Bitmap? = baixarImagem("/api/img/$id")

    /** Imagem servida pelo duckV num caminho dele (miniatura de um anexo: /api/anexo/...). Fora da thread principal. */
    fun imagemDoDuckv(caminho: String): android.graphics.Bitmap? = if (caminho.startsWith("/api/anexo/")) baixarImagem(caminho) else null

    private fun baixarImagem(caminho: String): android.graphics.Bitmap? {
        val p = pcAtivo ?: return null
        val chave = p.id + caminho // dois computadores podem ter o mesmo caminho
        imagens.get(chave)?.let { return it }
        val bmp = runCatching {
            pedidos.newCall(pedido(p, caminho).build()).execute().use { r -> if (r.isSuccessful) r.body?.bytes()?.let(::decodificar) else null }
        }.getOrNull() ?: return null
        imagens.put(chave, bmp)
        return bmp
    }

    // Prints de tela grandes estourariam a memoria: reduz ate o lado maior ficar abaixo de 2400 px.
    private fun decodificar(b: ByteArray): android.graphics.Bitmap? {
        val o = android.graphics.BitmapFactory.Options().apply { inJustDecodeBounds = true }
        android.graphics.BitmapFactory.decodeByteArray(b, 0, b.size, o)
        var amostra = 1
        while (maxOf(o.outWidth, o.outHeight) / amostra >= 2400) amostra *= 2
        return android.graphics.BitmapFactory.decodeByteArray(b, 0, b.size, android.graphics.BitmapFactory.Options().apply { inSampleSize = amostra })
    }

    // ------------------------------------------------------------ arquivos do computador

    /**
     * Baixa um arquivo que o computador mandou, em pedacos, avisando o progresso (0..1).
     * Escreve em [destino]; se ja houver [jaTem] bytes la, continua de onde parou. Fora da thread principal.
     */
    fun baixarArquivo(id: String, jaTem: Long, destino: java.io.OutputStream, cancelado: () -> Boolean, progresso: (Long, Long) -> Unit): Result<Unit> =
        baixar("/api/arquivo/$id", jaTem, destino, cancelado, progresso)

    /** O APK da versao nova que o computador trouxe do GitHub. Mesmas regras de [baixarArquivo]. */
    fun baixarAtualizacao(jaTem: Long, destino: java.io.OutputStream, cancelado: () -> Boolean, progresso: (Long, Long) -> Unit): Result<Unit> =
        baixar("/api/atualizacao/apk", jaTem, destino, cancelado, progresso)

    private fun baixar(caminho: String, jaTem: Long, destino: java.io.OutputStream, cancelado: () -> Boolean, progresso: (Long, Long) -> Unit): Result<Unit> = runCatching {
        val p = pcAtivo ?: error("Sem conexão com o computador.")
        val req = pedido(p, caminho).apply { if (jaTem > 0) header("Range", "bytes=$jaTem-") }.build()
        pedidos.newCall(req).execute().use { r ->
            if (!r.isSuccessful) error(runCatching { JSONObject(r.body?.string() ?: "{}").optString("erro") }.getOrNull()?.ifBlank { null } ?: "O computador recusou o download (${r.code}).")
            val corpo = r.body ?: error("O computador não mandou o arquivo.")
            val inicio = if (r.code == 206) jaTem else 0L
            val total = inicio + corpo.contentLength().coerceAtLeast(0)
            var feito = inicio
            val buf = ByteArray(64 * 1024)
            corpo.byteStream().use { ent ->
                while (true) {
                    if (cancelado()) error("cancelado")
                    val n = ent.read(buf)
                    if (n < 0) break
                    destino.write(buf, 0, n)
                    feito += n
                    progresso(feito, total)
                }
            }
            destino.flush()
        }
    }

    // ------------------------------------------------------------ anexos

    /** Manda um arquivo do celular para o computador; devolve (nome, caminho no computador) ou o erro. Fora da thread principal. */
    fun anexar(ctx: Context, uri: Uri): Result<Pair<String, String>> = runCatching {
        val p = pcAtivo ?: error("Sem conexão com o computador.")
        // o tamanho vem antes: um video grande lido inteiro acabaria com a memoria
        val (achado, tamanho) = ctx.contentResolver.query(uri, arrayOf(android.provider.OpenableColumns.DISPLAY_NAME, android.provider.OpenableColumns.SIZE), null, null, null)?.use {
            if (it.moveToFirst()) it.getString(0) to it.getLong(1) else null
        } ?: (null to 0L)
        val nome = achado ?: "arquivo"
        if (tamanho > 25 * 1024 * 1024) error("$nome passa de 25 MB.")
        val bytes = ctx.contentResolver.openInputStream(uri)?.use { it.readBytes() } ?: error("Não consegui ler $nome.")
        if (bytes.size > 25 * 1024 * 1024) error("$nome passa de 25 MB.")
        val req = pedido(p, "/api/anexo?nome=${Uri.encode(nome)}").post(bytes.toRequestBody("application/octet-stream".toMediaType())).build()
        pedidos.newCall(req).execute().use { r ->
            val j = JSONObject(r.body?.string() ?: "{}")
            if (!r.isSuccessful) error(j.optString("erro").ifBlank { "O computador recusou $nome." })
            nome to j.getString("caminho")
        }
    }

    // ------------------------------------------------------------ mensagens a caminho

    /** Mensagens ja aceitas pelo computador que ainda nao apareceram na conversa. */
    val aCaminho = MutableStateFlow<List<ACaminho>>(emptyList())

    /** Chame ao mandar (e nao na resposta do computador, que pode chegar depois da propria mensagem). */
    fun marcarACaminho(sessao: String, texto: String): ACaminho {
        val m = ACaminho(sessao, texto, noComputador())
        aCaminho.value += m
        return m
    }

    fun esquecer(m: ACaminho) {
        aCaminho.value = aCaminho.value.filterNot { it.sessao == m.sessao && it.em == m.em && it.texto == m.texto }
    }

    /** A hora de agora no relogio do computador, o mesmo das mensagens da conversa. */
    private fun noComputador() = System.currentTimeMillis() - (estado.value?.desvio ?: 0)

    /** Tira o que ja apareceu na conversa, ou que nao vai aparecer: veja [aindaACaminho]. */
    fun conferirACaminho(sessao: String) {
        val s = estado.value?.sessoes?.find { it.id == sessao }
        val (desta, outras) = aCaminho.value.partition { it.sessao == sessao }
        if (desta.isEmpty()) return
        val ficam = if (s == null || !s.viva) emptyList() else aindaACaminho(desta, conversa.value.takeIf { aberta == sessao }.orEmpty(), s.fila, noComputador())
        if (ficam != desta) aCaminho.value = outras + ficam
    }

    /** Mensagem tocada em "Editar": (sessao, texto) que o campo da conversa pega e limpa. */
    val rascunho = MutableStateFlow<Pair<String, String>?>(null)

    // ------------------------------------------------------------ ligacao

    fun ligar() {
        querLigado = true
        RedePropria.ligarSeUsa()
        for (p in pcs.value) ligacoes.getOrPut(p.id) { Ligacao(p.id) }.ligar()
    }

    fun desligar() {
        querLigado = false
        for (l in ligacoes.values) l.fechar()
        ligacoes.clear()
        RedePropria.pausar()
        situacoes.value = situacoes.value.mapValues { it.value.copy(ligado = null) }
        espelhar()
    }

    /** O Tailscale embutido acabou de ligar: quem estava fora do alcance tenta ja, sem esperar a vez. */
    fun redeVoltou() {
        if (!querLigado) return
        for (l in ligacoes.values) l.espera = 800
        ligar()
    }

    /** A ligacao viva com um computador. Tudo na thread principal, menos os avisos do OkHttp, que passam por ela. */
    private class Ligacao(val id: String) : WebSocketListener() {
        var ws: WebSocket? = null
        var espera = 800L
        var ref = 0
        val pendentes = HashMap<Int, Retorno>()

        fun ligar() {
            if (ws != null) return
            val p = pc(id) ?: return
            ws = cliente.newWebSocket(Request.Builder().url(p.base.replaceFirst("http", "ws") + "/ws").header("Cookie", "painel=${p.chave}").build(), this)
        }

        fun fechar() {
            val s = ws
            ws = null // o que ainda chegar por ela e ignorado
            s?.close(1000, null)
            val esperando = pendentes.values.toList()
            pendentes.clear()
            for (f in esperando) f("Sem conexão com o computador.", null)
        }

        fun mandar(obj: JSONObject, resposta: Retorno? = null) {
            val s = ws
            if (s == null || situacoes.value[id]?.ligado != true) {
                resposta?.invoke("Sem conexão com o computador.", null)
                return
            }
            if (resposta != null) {
                obj.put("ref", ++ref)
                pendentes[ref] = resposta
            }
            s.send(obj.toString())
        }

        override fun onOpen(webSocket: WebSocket, response: Response) {
            principal.post {
                if (webSocket != ws) return@post
                espera = 800
                situar(id) { it.copy(ligado = true) }
                mandar(JSONObject().put("t", "vis").put("visible", visivel))
                if (id == ativo.value) aberta?.let { pedirConversa(it) }
            }
        }

        override fun onMessage(webSocket: WebSocket, text: String) {
            val m = runCatching { JSONObject(text) }.getOrNull() ?: return
            // montar o estado e a conversa aqui, fora da linha que desenha a tela
            val pronto: Any? = when (m.optString("t")) {
                "state" -> lerEstado(m)
                "history", "msgs" -> lerMsgs(m.optJSONArray("items"))
                else -> null
            }
            principal.post { if (webSocket == ws) receber(m, pronto) }
        }

        override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
            principal.post { caiu(webSocket, code == DESPAREADO) }
        }

        override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
            webSocket.close(1000, null)
        }

        override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
            val recusou = response?.code == 401
            principal.post { caiu(webSocket, recusou) }
        }

        private fun caiu(socket: WebSocket, tirado: Boolean) {
            if (socket != ws) return
            ws = null
            situar(id) { it.copy(ligado = false) }
            val esperando = pendentes.values.toList()
            pendentes.clear()
            for (f in esperando) f("Sem conexão com o computador.", null)
            if (tirado) {
                val p = pc(id) ?: return
                esquecerPc(p)
                recado.value = "${p.nome} desconectou este celular. Para voltar, escaneie o código na janela do duckV dele."
                return
            }
            if (querLigado) principal.postDelayed({ if (querLigado && ligacoes[id] === this) ligar() }, espera)
            // fora da tela, um computador que passa a noite desligado nao pode gastar a bateria tentando a cada 10 s
            espera = (espera * 1.7).toLong().coerceAtMost(if (visivel) 10_000 else 120_000)
        }

        @Suppress("UNCHECKED_CAST")
        private fun receber(m: JSONObject, pronto: Any?) {
            when (m.optString("t")) {
                "state" -> {
                    // a diferenca entre os relogios varia uns ms por envio: igual a de antes, o estado repetido nao redesenha nada
                    val e = (pronto as Estado).let { n ->
                        val antes = situacoes.value[id]?.estado?.desvio
                        if (antes != null && kotlin.math.abs(n.desvio - antes) < 2000) n.copy(desvio = antes) else n
                    }
                    situar(id) { it.copy(estado = e) }
                    // a lista da nuvem fica guardada para quando o computador estiver fora de alcance
                    if (id == ativo.value) NuvemGuardada.guardar(appCtx, id, e)
                    m.optString("maquina").trim().take(40).takeIf { it.isNotEmpty() }?.let { nome ->
                        if (pc(id)?.let { !it.renomeado && it.nome != nome } == true) guardarPcs(pcs.value.map { if (it.id == id) it.copy(nome = nome) else it })
                    }
                    pc(id)?.let { aoMudarEstado?.invoke(it, e) }
                }
                "ack", "err" -> pendentes.remove(m.optInt("ref"))?.invoke(if (m.optString("t") == "err") m.optString("msg") else null, m)
                // conversa e tela de terminal so interessam as do computador que esta na tela
                else -> if (id == ativo.value && m.optString("instance") == aberta) when (m.optString("t")) {
                    "history" -> { conversa.value = pronto as List<Msg>; anteriores.value = m.optInt("faltam") }
                    "msgs" -> conversa.value = (conversa.value + pronto as List<Msg>).takeLast(5000)
                    "screen" -> tela.value = lerTela(m)
                }
            }
        }
    }

    private const val DESPAREADO = 4001 // o computador tirou este celular da lista (server.mjs)

    fun mandar(obj: JSONObject, resposta: Retorno? = null) {
        val l = ligacoes[ativo.value]
        if (l == null) resposta?.invoke("Sem conexão com o computador.", null) else l.mandar(obj, resposta)
    }

    fun visibilidade(v: Boolean) {
        visivel = v
        for (l in ligacoes.values) {
            l.mandar(JSONObject().put("t", "vis").put("visible", v))
            if (v) l.espera = 800
        }
        if (v && pareado.value) ligar()
    }

    // ------------------------------------------------------------ sessao aberta na tela

    fun abrir(id: String) {
        if (aberta == id) return
        aberta = id
        conversa.value = emptyList()
        anteriores.value = 0
        inteira = false
        tela.value = null
        pedirConversa(id)
    }

    /** Quantas mensagens mais antigas ficaram no computador: a conversa chega pelo fim, e nao inteira a cada queda da rede. */
    val anteriores = MutableStateFlow(0)
    private var inteira = false

    private fun pedirConversa(id: String) =
        mandar(JSONObject().put("t", "open").put("instance", id).apply { if (!inteira) put("ultimas", 400) })

    fun carregarAnteriores() {
        val id = aberta ?: return
        if (inteira || anteriores.value == 0) return
        inteira = true
        pedirConversa(id)
    }

    fun fechar(id: String) {
        if (aberta != id) return
        aberta = null
        conversa.value = emptyList()
        tela.value = null
        mandar(JSONObject().put("t", "close"))
    }

    // Atalhos para os pedidos mais comuns.
    fun enviar(sessao: String, texto: String, r: Retorno) =
        mandar(JSONObject().put("t", "send").put("instance", sessao).put("text", texto), r)

    /** Comandos e skills para a lista do "/" da caixa de mensagem (lidos de novo no computador a cada pedido). */
    fun comandos(sessao: String, r: (List<Comando>) -> Unit) =
        mandar(JSONObject().put("t", "comandos").put("instance", sessao)) { erro, m -> if (erro == null) r(lerComandos(m?.optJSONArray("itens"))) }

    /**
     * Pedido por HTTP a um computador escolhido, sem depender da ligacao aberta nem de qual esta na tela: e por aqui que
     * os botoes das notificacoes respondem com o app fechado. Devolve o erro, ou null. Fora da thread principal.
     */
    fun postar(p: Pc, caminho: String, corpo: JSONObject): String? = try {
        pedidos.newCall(pedido(p, caminho).post(corpo.toString().toRequestBody("application/json".toMediaType())).build()).apply { timeout().timeout(20, TimeUnit.SECONDS) }.execute().use { r ->
            if (r.isSuccessful) null
            else if (r.code == 404) "O duckV do computador está desatualizado. Atualize a pasta e abra de novo."
            else if (r.code == 401) "${p.nome} desconectou este celular."
            else runCatching { JSONObject(r.body!!.string()).optString("erro") }.getOrNull()?.ifBlank { null } ?: "Erro ${r.code}"
        }
    } catch (_: Exception) {
        "Sem conexão com o computador."
    }

    /** Fila de uma sessao aberta pelo duckV: troca o texto de uma mensagem que espera, ou a tira. */
    fun filaEditar(sessao: String, id: String, texto: String, r: Retorno) =
        mandar(JSONObject().put("t", "filaEditar").put("instance", sessao).put("id", id).put("text", texto), r)

    /** Passa a mensagem para a frente da fila e interrompe o que o agente faz, para ele ler agora. */
    fun filaAgora(sessao: String, id: String, r: Retorno) =
        mandar(JSONObject().put("t", "filaAgora").put("instance", sessao).put("id", id), r)

    fun filaTirar(sessao: String, id: String, r: Retorno) =
        mandar(JSONObject().put("t", "filaTirar").put("instance", sessao).put("id", id), r)

    /** Arquivos da pasta da sessao para o "@" da caixa de mensagem. */
    fun arquivos(sessao: String, q: String, r: (List<String>) -> Unit) =
        mandar(JSONObject().put("t", "arquivos").put("instance", sessao).put("q", q)) { erro, m ->
            val a = m?.optJSONArray("itens")
            r(if (erro != null || a == null) emptyList() else List(a.length()) { a.optString(it) })
        }

    fun tecla(sessao: String, k: String, r: Retorno) =
        mandar(JSONObject().put("t", "key").put("instance", sessao).put("key", k), r)

    /** Modo de permissao escolhido direto: o computador aperta Shift+Tab ate o Claude Code mostrar o modo pedido. */
    fun modo(sessao: String, m: String, r: Retorno) =
        mandar(JSONObject().put("t", "modo").put("instance", sessao).put("mode", m), r)

    fun veredito(sessao: String, pedido: String, aceitar: Boolean, recado: String? = null, r: Retorno) =
        mandar(
            JSONObject().put("t", "verdict").put("instance", sessao).put("request_id", pedido)
                .put("behavior", if (aceitar) "allow" else "deny").apply { if (!recado.isNullOrBlank()) put("note", recado) },
            r,
        )

    fun prefs(obj: JSONObject, r: Retorno) = mandar(obj.put("t", "prefs"), r)
}

// Opcoes que valem so neste celular.
data class OpcoesLocais(
    val tema: String = "sistema",
    val pato: String = "animado",
    val ferramentas: Boolean = true,
    val segundoPlano: Boolean = true,
    val somBotoes: Boolean = true,
    val somPato: Boolean = true,
    val cores: String = "claude",
) {
    fun gravar(p: SharedPreferences) = p.edit()
        .putString("tema", tema).putString("pato", pato)
        .putBoolean("ferramentas", ferramentas).putBoolean("segundoPlano", segundoPlano)
        .putBoolean("somBotoes", somBotoes).putBoolean("somPato", somPato).putString("cores", cores).apply()

    companion object {
        fun ler(p: SharedPreferences) = OpcoesLocais(
            p.getString("tema", "sistema")!!,
            p.getString("pato", "animado")!!,
            p.getBoolean("ferramentas", true),
            p.getBoolean("segundoPlano", true),
            p.getBoolean("somBotoes", true),
            p.getBoolean("somPato", true),
            p.getString("cores", "claude")!!,
        )
    }
}
