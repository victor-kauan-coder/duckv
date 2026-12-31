package io.github.duckv.app.ui

import android.annotation.SuppressLint
import android.graphics.Bitmap
import android.graphics.pdf.PdfRenderer
import android.net.Uri
import android.os.ParcelFileDescriptor
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebView
import android.webkit.WebViewClient
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.OpenInNew
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Description
import androidx.compose.material.icons.rounded.Language
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.LinearProgressIndicator
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalDensity
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.viewinterop.AndroidView
import androidx.compose.ui.window.Dialog
import androidx.compose.ui.window.DialogProperties
import androidx.compose.ui.window.DialogWindowProvider
import androidx.core.graphics.createBitmap
import androidx.core.view.WindowCompat
import io.github.duckv.app.Hub
import io.github.duckv.app.Sessao
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import okio.ByteString
import okio.ByteString.Companion.toByteString
import java.io.Closeable
import java.io.File
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import kotlin.concurrent.thread

/** Endereco falso das paginas da pasta do projeto: nunca sai do celular, toda busca vai pelo duckV. */
private const val PASTA = "duckv-pasta.localhost"

/** O que abrir: uma previa (porta) ou um arquivo da pasta do projeto. */
data class Alvo(val titulo: String, val url: String)

private val LOCALHOST = Regex("""https?://(?:localhost|127\.0\.0\.1|0\.0\.0\.0|\[::1]):(\d{4,5})([/?#]\S*)?""")
private val TIPOS_QUE_ABREM = setOf("html", "htm", "svg", "png", "jpg", "jpeg", "gif", "webp", "pdf", "mp4", "webm", "md")

private fun ehArquivo(t: String) = t.substringAfterLast('.', "").lowercase() in TIPOS_QUE_ABREM && !t.startsWith("*") && '\n' !in t

/** Um trecho da conversa que vira toque: endereco da internet, localhost do computador ou arquivo que da para ver. */
fun ehLink(t: String) = t.startsWith("https://") || t.startsWith("http://") || ehArquivo(t)

/** O que abrir na previa. Null: endereco da internet, ou arquivo fora da pasta do projeto. */
fun alvoDe(texto: String, cwd: String?): Alvo? {
    LOCALHOST.matchEntire(texto)?.let { m -> return Alvo("localhost:${m.groupValues[1]}", "http://localhost:${m.groupValues[1]}" + m.groupValues[2].ifEmpty { "/" }) }
    if (!ehArquivo(texto) || texto.startsWith("http")) return null
    val limpo = (if (texto.startsWith("file:///")) Uri.decode(texto.removePrefix("file:///")) else texto).replace('\\', '/')
    val raiz = cwd.orEmpty().replace('\\', '/').trimEnd('/')
    val inteiro = limpo.startsWith("/") || Regex("^[A-Za-z]:/").containsMatchIn(limpo)
    val rel = when {
        !inteiro -> limpo.removePrefix("./")
        raiz.isNotEmpty() && limpo.startsWith("$raiz/", ignoreCase = true) -> limpo.drop(raiz.length + 1)
        else -> return null
    }
    return Alvo(rel.substringAfterLast('/'), "http://$PASTA/" + rel.split('/').joinToString("/") { Uri.encode(it) })
}

private val senhaDaPrevia: String by lazy { java.util.UUID.randomUUID().toString() }

/**
 * O localhost do computador neste celular, enquanto a previa esta aberta: cada conexao da pagina segue pelo duckV ate
 * o servidor de desenvolvimento. So atende o navegador da previa, que se identifica com uma senha no User-Agent;
 * outro app do celular que bata na porta e recusado.
 * shortcut: so http; servidor local em https (certificado proprio) nao abre, trocar se alguem usar.
 */
private class Tuneis(private val sessao: String, portas: Set<Int>) : Closeable {
    private val abertos = java.util.concurrent.ConcurrentHashMap.newKeySet<Closeable>()
    val ocupadas = mutableSetOf<Int>()

    init {
        for (porta in portas) {
            val s = runCatching { ServerSocket(porta, 50, InetAddress.getByName("127.0.0.1")) }.getOrNull()
            if (s == null) { ocupadas += porta; continue }
            abertos += s
            thread(isDaemon = true) {
                while (true) {
                    val c = runCatching { s.accept() }.getOrNull() ?: break
                    abertos += c
                    thread(isDaemon = true) {
                        runCatching { atender(c, porta) }
                        fechar(c)
                    }
                }
            }
        }
    }

    private fun fechar(c: Closeable) {
        abertos -= c
        runCatching { c.close() }
    }

    private fun atender(s: Socket, porta: Int) {
        val entrada = s.getInputStream()
        val saida = s.getOutputStream()
        val pedaco = ByteArray(32 * 1024)
        val cabeca = java.io.ByteArrayOutputStream()
        s.soTimeout = 30_000
        while (!cabeca.toString("ISO-8859-1").contains("\r\n\r\n")) {
            val n = entrada.read(pedaco)
            if (n < 0 || cabeca.size() > 64 * 1024) return
            cabeca.write(pedaco, 0, n)
        }
        s.soTimeout = 0
        if (!cabeca.toString("ISO-8859-1").substringBefore("\r\n\r\n").contains("duckV/$senhaDaPrevia")) return
        val chegou = java.util.concurrent.atomic.AtomicBoolean(false)
        val tunel = Hub.tunel(sessao, porta, object : WebSocketListener() {
            override fun onMessage(webSocket: WebSocket, bytes: ByteString) {
                chegou.set(true)
                runCatching { saida.write(bytes.toByteArray()) }.onFailure { webSocket.cancel() }
            }

            override fun onClosing(webSocket: WebSocket, code: Int, reason: String) {
                webSocket.close(1000, null)
                fechar(s)
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (!chegou.get()) runCatching {
                    val aviso = when (response?.code) {
                        404 -> "Esta porta ainda não apareceu na conversa. Peça ao agente para dizer o endereço da página."
                        401 -> "Atualize o duckV do computador para ver esta página aqui."
                        else -> "Sem conexão com o computador."
                    }.toByteArray()
                    saida.write("HTTP/1.1 502 Bad Gateway\r\nContent-Type: text/plain; charset=utf-8\r\nContent-Length: ${aviso.size}\r\nConnection: close\r\n\r\n".toByteArray() + aviso)
                }
                fechar(s)
            }
        }) ?: return
        try {
            tunel.send(cabeca.toByteArray().toByteString())
            while (true) {
                val n = entrada.read(pedaco)
                if (n < 0) break
                while (tunel.queueSize() > 4 * 1024 * 1024) Thread.sleep(10) // envio grande numa rede lenta
                if (!tunel.send(pedaco.toByteString(0, n))) break
            }
        } finally {
            tunel.close(1000, null)
        }
    }

    override fun close() = abertos.toList().forEach(::fechar)
}

/** Lista do que da para ver desta sessao: previas, arquivos criados e artefatos. */
@OptIn(androidx.compose.material3.ExperimentalMaterial3Api::class)
@Composable
fun ListaPrevias(s: Sessao, aoFechar: () -> Unit) {
    val c = cores
    val ctx = LocalContext.current
    var aberto by remember { mutableStateOf<Alvo?>(null) }
    aberto?.let { a -> TelaPrevia(s, a) { aberto = null } }
    androidx.compose.material3.ModalBottomSheet(aoFechar, containerColor = c.fundo) {
        Column(Modifier.padding(start = 16.dp, end = 16.dp, bottom = 24.dp).navigationBarsPadding()) {
            Text("Visualizar", style = Texto.titulo, color = c.texto)
            Text("Abre aqui no celular, buscando pelo duckV.", style = Texto.apoio, color = c.apoio, modifier = Modifier.padding(bottom = 12.dp))
            val p = s.previas
            if (p.portas.isNotEmpty()) Grupo("Prévias rodando no computador") {
                for (porta in p.portas) Item(Icons.Rounded.Language, "localhost:$porta", "Servidor de desenvolvimento") { aberto = Alvo("localhost:$porta", "http://localhost:$porta/") }
            }
            if (p.arquivos.isNotEmpty()) Grupo("Arquivos criados nesta conversa") {
                for (f in p.arquivos) Item(Icons.Rounded.Description, f.substringAfterLast('/'), f.substringBeforeLast('/', "").ifEmpty { null }) {
                    aberto = Alvo(f.substringAfterLast('/'), "http://$PASTA/" + f.split('/').joinToString("/") { Uri.encode(it) })
                }
            }
            if (p.artefatos.isNotEmpty()) Grupo("Artefatos do Claude") {
                for (u in p.artefatos) Item(Icons.AutoMirrored.Rounded.OpenInNew, "Artefato " + u.substringAfterLast('/').take(10), "Abre a página do claude.ai") { abrirLink(ctx, u) }
            }
            if (p.vazio) Text("Nada para visualizar ainda. Quando o agente subir um servidor (localhost) ou criar uma página, imagem ou PDF no projeto, aparece aqui.", style = Texto.apoio, color = c.apoio)
        }
    }
}

@Composable
private fun Grupo(titulo: String, conteudo: @Composable () -> Unit) {
    val c = cores
    Text(titulo, style = Texto.secao, color = c.apoio, modifier = Modifier.padding(top = 8.dp, bottom = 6.dp))
    Column(Modifier.fillMaxWidth().clip(FormaCartao).background(c.cartao)) { conteudo() }
}

@Composable
private fun Item(icone: androidx.compose.ui.graphics.vector.ImageVector, titulo: String, apoio: String?, aoTocar: () -> Unit) {
    val c = cores
    Row(
        Modifier.fillMaxWidth().clickable(role = Role.Button, onClick = aoTocar).heightIn(min = 56.dp).padding(horizontal = 16.dp, vertical = 10.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Box(Modifier.size(36.dp).clip(CircleShape).background(c.fundo), contentAlignment = Alignment.Center) { Icon(icone, null, tint = c.realce, modifier = Modifier.size(20.dp)) }
        Column(Modifier.weight(1f).padding(start = 14.dp)) {
            Text(titulo, style = Texto.corpo, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (apoio != null) Text(apoio, style = Texto.pequeno, color = c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis)
        }
    }
}

/**
 * A pagina em tela cheia. O localhost:porta do computador existe de verdade aqui enquanto ela esta aberta (Tuneis);
 * um arquivo da pasta fica num endereco falso, e cada pedido dele e trocado por uma busca ao duckV. A chave deste
 * celular a pagina nunca ve.
 */
@SuppressLint("SetJavaScriptEnabled")
@Composable
fun TelaPrevia(s: Sessao, alvo: Alvo, aoFechar: () -> Unit) {
    val c = cores
    val inicio = alvo.url
    val pdf = Uri.parse(inicio).let { it.host == PASTA && it.path.orEmpty().endsWith(".pdf", true) }
    val porta = Uri.parse(inicio).port
    // as outras portas da conversa entram junto: a pagina numa e a API dela em outra
    val portas = remember { if (porta > 0) (s.previas.portas + porta).toSet() else emptySet() }
    val tuneis by androidx.compose.runtime.produceState<Tuneis?>(null) {
        val t = withContext(Dispatchers.IO) { Tuneis(s.id, portas) }
        value = t
        awaitDispose { t.close() }
    }
    var podeVoltar by remember { mutableStateOf(false) }
    var carregando by remember { mutableStateOf(true) }
    var fora by remember { mutableStateOf<String?>(null) } // a pagina saiu para outro site: o titulo diz qual
    var web by remember { mutableStateOf<WebView?>(null) }
    Dialog(aoFechar, DialogProperties(usePlatformDefaultWidth = false, decorFitsSystemWindows = false)) {
        // esta janela tem a propria barra do sistema: relogio e bateria escuros no tema claro
        val vista = LocalView.current
        LaunchedEffect(c.escuro) {
            (vista.parent as? DialogWindowProvider)?.window?.let { WindowCompat.getInsetsController(it, vista).run { isAppearanceLightStatusBars = !c.escuro; isAppearanceLightNavigationBars = !c.escuro } }
        }
        BackHandler(podeVoltar) { web?.goBack() }
        // com o duckV fora da tela, a pagina para de rodar
        androidx.lifecycle.compose.LifecycleResumeEffect(web) {
            web?.onResume()
            onPauseOrDispose { web?.onPause() }
        }
        Column(Modifier.fillMaxSize().background(c.fundo).imePadding()) {
            Row(Modifier.fillMaxWidth().statusBarsPadding().padding(start = 4.dp, end = 4.dp, top = 4.dp, bottom = 4.dp), verticalAlignment = Alignment.CenterVertically) {
                IconButton(aoFechar) { Icon(Icons.Rounded.Close, "Fechar", tint = c.texto) }
                Text(fora ?: alvo.titulo, style = Texto.conta, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f))
                if (!pdf) IconButton({ web?.reload() }) { Icon(Icons.Rounded.Refresh, "Recarregar", tint = c.texto) }
            }
            if (pdf) return@Column Pdf(s.id, inicio)
            val t = tuneis
            if (t != null && porta in t.ocupadas) return@Column Aviso("Outro app deste celular está usando a porta $porta. Feche-o e abra a prévia de novo.")
            if (carregando) LinearProgressIndicator(Modifier.fillMaxWidth(), color = c.primario, trackColor = c.cartao) else Box(Modifier.fillMaxWidth().heightIn(min = 4.dp))
            if (t != null) AndroidView(
                factory = { ctx ->
                    WebView(ctx).apply {
                        settings.javaScriptEnabled = true
                        settings.domStorageEnabled = true
                        settings.loadWithOverviewMode = true
                        settings.useWideViewPort = true
                        settings.builtInZoomControls = true
                        settings.displayZoomControls = false
                        settings.userAgentString += " duckV/$senhaDaPrevia"
                        webChromeClient = android.webkit.WebChromeClient() // alert() e confirm() da pagina
                        webViewClient = object : WebViewClient() {
                            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? = interceptar(s.id, req)
                            override fun onPageStarted(view: WebView, url: String?, favicon: android.graphics.Bitmap?) { carregando = true }
                            override fun onPageFinished(view: WebView, url: String?) { carregando = false }
                            override fun doUpdateVisitedHistory(view: WebView, url: String?, isReload: Boolean) {
                                podeVoltar = view.canGoBack()
                                fora = Uri.parse(url.orEmpty()).host?.takeIf { it != "localhost" && it != "127.0.0.1" && it != PASTA }
                            }
                        }
                        loadUrl(inicio)
                        web = this
                    }
                },
                modifier = Modifier.fillMaxSize().navigationBarsPadding(),
                onRelease = { it.destroy() },
            )
        }
    }
}

@Composable
private fun Aviso(texto: String) = Text(texto, style = Texto.corpo, color = cores.apoio, modifier = Modifier.padding(24.dp))

private class Paginas(f: File) : Closeable {
    private val r = PdfRenderer(ParcelFileDescriptor.open(f, ParcelFileDescriptor.MODE_READ_ONLY))
    val total = r.pageCount

    @Synchronized
    fun pagina(i: Int, largura: Int): Bitmap = r.openPage(i).use { p ->
        createBitmap(largura, (largura.toLong() * p.height / p.width).toInt().coerceIn(1, 8000)).also {
            it.eraseColor(android.graphics.Color.WHITE)
            p.render(it, null, null, PdfRenderer.Page.RENDER_MODE_FOR_DISPLAY)
        }
    }

    @Synchronized
    override fun close() = r.close()
}

/** O navegador do Android nao mostra PDF: as paginas sao desenhadas aqui. Um toque aproxima. */
@Composable
private fun Pdf(sessao: String, url: String) {
    val ctx = LocalContext.current
    var falhou by remember { mutableStateOf(false) }
    val doc by androidx.compose.runtime.produceState<Paginas?>(null) {
        val p = withContext(Dispatchers.IO) {
            runCatching {
                val f = File.createTempFile("previa", ".pdf", ctx.cacheDir)
                try {
                    Hub.buscar("/api/pasta/${Uri.encode(sessao)}${Uri.parse(url).encodedPath}")!!.use { r ->
                        check(r.isSuccessful)
                        f.outputStream().use { r.body.byteStream().copyTo(it) }
                    }
                    Paginas(f)
                } finally {
                    f.delete() // aberto, continua legivel ate fechar
                }
            }.getOrNull()
        }
        value = p
        falhou = p == null
        awaitDispose { runCatching { p?.close() } }
    }
    val d = doc
    if (falhou) return Aviso("Não consegui abrir este PDF. Ele ainda está na pasta do projeto?")
    if (d == null) return LinearProgressIndicator(Modifier.fillMaxWidth(), color = cores.primario, trackColor = cores.cartao)
    var perto by remember { mutableStateOf(false) }
    Box(Modifier.fillMaxSize().horizontalScroll(rememberScrollState())) {
        val tela = with(LocalDensity.current) { ctx.resources.displayMetrics.widthPixels.toDp() }
        val largura = if (perto) tela * 2 else tela
        val px = with(LocalDensity.current) { largura.roundToPx() }
        LazyColumn(Modifier.width(largura), verticalArrangement = Arrangement.spacedBy(8.dp)) {
            items(d.total) { i ->
                val b by androidx.compose.runtime.produceState<Bitmap?>(null, i, px) { value = withContext(Dispatchers.IO) { runCatching { d.pagina(i, px) }.getOrNull() } }
                val m = Modifier.fillMaxWidth().clickable(onClickLabel = if (perto) "Afastar" else "Aproximar") { perto = !perto }
                b?.let { Image(it.asImageBitmap(), "Página ${i + 1} de ${d.total}", m, contentScale = ContentScale.FillWidth) } ?: Box(m.heightIn(min = 480.dp).background(cores.cartao))
            }
        }
    }
}

/** Troca um pedido da pagina de um arquivo por uma busca ao duckV. Pedidos para outros sites seguem normais. */
private fun interceptar(sessao: String, req: WebResourceRequest): WebResourceResponse? {
    val u = req.url
    val host = u.host ?: return null
    if (req.method != "GET") return null
    if (host != PASTA) return null
    // o trecho pedido (Range) segue junto: sem ele, video nao toca nem avanca
    val r = Hub.buscar("/api/pasta/${Uri.encode(sessao)}${u.encodedPath ?: "/"}", trecho = req.requestHeaders["Range"]) ?: return WebResourceResponse("text/plain", "utf-8", 502, "Sem conexao", null, "Sem conexão com o computador.".byteInputStream())
    val corpo = r.body ?: return null
    val tipo = r.header("Content-Type") ?: "application/octet-stream"
    val mime = tipo.substringBefore(';').trim()
    val charset = Regex("charset=([\\w-]+)", RegexOption.IGNORE_CASE).find(tipo)?.groupValues?.get(1)
    val codigo = r.code.takeIf { it in 100..299 || it in 400..599 } ?: 200
    return WebResourceResponse(mime, charset, codigo, r.message.ifBlank { "OK" }, mapOf("Cache-Control" to "no-store") + listOf("Accept-Ranges", "Content-Range", "Content-Length").mapNotNull { k -> r.header(k)?.let { k to it } }, corpo.byteStream())
}
