package io.github.duckv.app.ui

import android.content.Context
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import androidx.activity.compose.rememberLauncherForActivityResult
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.animation.animateContentSize
import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.keyframes
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.animation.core.spring
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.platform.LocalClipboardManager
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import io.github.duckv.app.Conta
import io.github.duckv.app.Hub
import io.github.duckv.app.MainActivity
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.flow.first
import kotlinx.coroutines.withContext
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject
import java.io.Closeable
import java.net.InetAddress
import java.net.ServerSocket
import java.net.Socket
import kotlin.concurrent.thread

// Entrar numa conta sem sair do duckV: a pagina abre numa folha por cima do app, volta sozinha e a conta entra.

/**
 * Abre paginas numa folha por cima do duckV (Custom Tab). Por baixo e o navegador do celular: os logins salvos
 * valem e a senha nunca passa pelo app. Navegador sem esse recurso abre a pagina inteira. [aoFechar] roda na volta.
 */
@Composable
fun lembrarPagina(aoFechar: () -> Unit = {}): (String) -> Unit {
    val ctx = LocalContext.current
    val aviso = LocalAviso.current
    val c = cores
    val fechou by rememberUpdatedState(aoFechar)
    // pedir resultado e o que deixa a pagina abrir como folha, sem tomar a tela
    val folha = rememberLauncherForActivityResult(ActivityResultContracts.StartActivityForResult()) { fechou() }
    return { url ->
        val i = Intent(Intent.ACTION_VIEW, Uri.parse(url))
            .dentroDoApp()
            .putExtra("android.support.customtabs.extra.TOOLBAR_COLOR", c.fundo.toArgb())
            .putExtra("androidx.browser.customtabs.extra.COLOR_SCHEME", if (c.escuro) 2 else 1)
            .putExtra("androidx.browser.customtabs.extra.SHARE_STATE", 2)
            .putExtra("androidx.browser.customtabs.extra.TOOLBAR_CORNER_RADIUS_DP", 16)
            .putExtra("androidx.browser.customtabs.extra.INITIAL_ACTIVITY_HEIGHT_PX", (ctx.resources.displayMetrics.heightPixels * 0.86f).toInt())
        // direto no navegador: um link do claude.ai abriria o app Claude, que nao faz esta entrada
        navegador(ctx)?.let(i::setPackage)
        runCatching { folha.launch(i) }.onFailure { aviso("Não achei um navegador neste celular para abrir a página.") }
    }
}

/** A pagina abre por cima do duckV, e nao no aplicativo do navegador. */
fun Intent.dentroDoApp(): Intent = putExtras(Bundle().apply { putBinder("android.support.customtabs.extra.SESSION", null) })

private fun navegador(ctx: Context): String? =
    ctx.packageManager.resolveActivity(Intent(Intent.ACTION_VIEW, Uri.parse("https://example.com")).addCategory(Intent.CATEGORY_BROWSABLE), 0)
        ?.activityInfo?.packageName?.takeIf { it != "android" }

/** Fecha a folha da pagina: volta para a tela do duckV que esta embaixo dela. */
fun fecharPagina(ctx: Context) {
    runCatching { ctx.startActivity(Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP or Intent.FLAG_ACTIVITY_SINGLE_TOP)) }
}

/**
 * Ao autorizar, a pagina vai para http://localhost:porta/callback. Aqui no celular quem atende e o duckV, so neste
 * aparelho, e o que chega vai para o Claude Code do computador, o unico que consegue usar.
 */
private class Volta(porta: Int, private val aoChegar: (Uri) -> Unit) : Closeable {
    private val servidor = ServerSocket(porta, 8, InetAddress.getByName("127.0.0.1"))

    init {
        thread(isDaemon = true) {
            while (true) {
                val s = runCatching { servidor.accept() }.getOrNull() ?: break
                thread(isDaemon = true) { runCatching { s.use(::atender) } }
            }
        }
    }

    private fun atender(s: Socket) {
        s.soTimeout = 5000
        val entrada = s.getInputStream()
        val linha = StringBuilder()
        while (linha.length < 4096) {
            val b = entrada.read()
            if (b < 0 || b == '\n'.code) break
            linha.append(b.toChar())
        }
        val alvo = linha.split(' ').takeIf { it.size >= 2 && it[0] == "GET" }?.get(1).orEmpty()
        val chegou = alvo.startsWith("/callback?")
        val corpo = (if (chegou) PAGINA_PRONTO else "").toByteArray()
        s.getOutputStream().apply {
            write("HTTP/1.1 ${if (chegou) "200 OK" else "404 Not Found"}\r\nContent-Type: text/html; charset=utf-8\r\nContent-Length: ${corpo.size}\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n".toByteArray())
            write(corpo)
            flush()
        }
        if (chegou) aoChegar(Uri.parse("http://localhost$alvo"))
    }

    override fun close() = servidor.close()
}

private const val PAGINA_PRONTO =
    "<!doctype html><html lang=pt-BR><meta name=viewport content='width=device-width'><title>duckV</title>" +
        "<style>body{margin:0;min-height:100vh;display:grid;place-content:center;text-align:center;font:17px system-ui;background:#faf9f5;color:#1a1918}" +
        "@media(prefers-color-scheme:dark){body{background:#1f1e1d;color:#f5f4ef}}</style><p><b>Autorizado</b><br>Pode fechar esta página e voltar ao duckV.</p>"

private enum class Fase { PEDINDO, PRONTA, ESPERANDO, CONFERINDO, ENTROU, FALHOU }

// o codigo que a pagina mostra quando nao da para voltar sozinha: duas partes separadas por #
private val CODIGO = Regex("[A-Za-z0-9_.~-]{16,}#[A-Za-z0-9_.~-]{16,}")

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun EntrarNaConta(conta: Conta, aoFechar: () -> Unit) {
    val c = cores
    val ctx = LocalContext.current
    val area = LocalClipboardManager.current
    var fase by remember { mutableStateOf(Fase.PEDINDO) }
    var tentativa by remember { mutableIntStateOf(0) }
    var erro by remember { mutableStateOf<String?>(null) }
    var email by remember { mutableStateOf<String?>(null) }
    var url by remember { mutableStateOf<String?>(null) } // termina num codigo para colar
    var direto by remember { mutableStateOf<String?>(null) } // volta sozinha
    var manual by remember { mutableStateOf(false) }
    var codigo by remember { mutableStateOf("") }
    var volta by remember { mutableStateOf<Volta?>(null) }
    var chegou by remember { mutableStateOf<Uri?>(null) }
    DisposableEffect(volta) {
        val esta = volta // no onDispose, `volta` ja seria a nova
        onDispose { esta?.close() }
    }

    fun concluir(pedido: JSONObject) {
        fase = Fase.CONFERINDO
        erro = null
        Hub.mandar(pedido.put("account", conta.id)) { er, r ->
            if (er != null) {
                erro = er
                fase = Fase.FALHOU
            } else {
                email = r?.optString("email")?.takeIf { it.isNotBlank() && it != "null" }
                fase = Fase.ENTROU
            }
        }
    }
    fun colar() {
        CODIGO.matchEntire(area.getText()?.text?.trim().orEmpty())?.let {
            codigo = it.value
            concluir(JSONObject().put("t", "loginCodigo").put("codigo", codigo))
        }
    }
    val pagina = lembrarPagina {
        if (fase == Fase.ESPERANDO) {
            fase = Fase.PRONTA
            if (manual) colar()
        }
    }
    fun abrir() {
        (if (manual) url else direto)?.let {
            fase = Fase.ESPERANDO
            erro = null
            pagina(it)
        }
    }

    LaunchedEffect(tentativa) {
        volta?.close()
        volta = null
        chegou = null
        codigo = ""
        fase = Fase.PEDINDO
        val r = kotlinx.coroutines.suspendCancellableCoroutine { cont ->
            Hub.mandar(JSONObject().put("t", "login").put("account", conta.id)) { er, r -> if (cont.isActive) cont.resumeWith(Result.success(er to r)) }
        }
        val link = r.second?.optString("url")?.takeIf { it.startsWith("https://") }
        if (r.first != null || link == null) {
            erro = r.first ?: "O computador não mandou o link de entrada."
            fase = Fase.FALHOU
            return@LaunchedEffect
        }
        url = link
        val d = r.second?.optJSONObject("direto")
        direto = d?.optString("url")?.takeIf { it.startsWith("https://") }
        val principal = Handler(Looper.getMainLooper())
        if (direto != null) volta = withContext(Dispatchers.IO) { runCatching { Volta(d!!.optInt("porta")) { u -> if (u.getQueryParameter("state") == Uri.parse(direto).getQueryParameter("state")) principal.post { chegou = u } } }.getOrNull() }
        // duckV antigo no computador, ou a porta ja em uso no celular: sobra o caminho do codigo
        manual = volta == null
        abrir()
    }
    LaunchedEffect(chegou) {
        val u = chegou ?: return@LaunchedEffect
        val code = u.getQueryParameter("code")
        val state = u.getQueryParameter("state")
        fase = Fase.CONFERINDO
        fecharPagina(ctx)
        if (code == null || state == null) {
            erro = "A entrada não foi autorizada na página."
            fase = Fase.FALHOU
            return@LaunchedEffect
        }
        // com a pagina por cima, a ligacao com o computador pode ter caido: espera ela voltar
        withTimeoutOrNull(20_000) { Hub.ligado.first { it == true } }
        concluir(JSONObject().put("t", "loginVolta").put("code", code).put("state", state))
    }
    LaunchedEffect(fase) {
        if (fase == Fase.ENTROU) {
            delay(2200)
            aoFechar()
        }
    }

    ModalBottomSheet(aoFechar, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = c.fundo) {
        Column(
            Modifier.fillMaxWidth().verticalScroll(rememberScrollState()).imePadding().padding(start = 24.dp, end = 24.dp, bottom = 32.dp).animateContentSize(),
            horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(20.dp),
        ) {
            Ninho(conta, fase == Fase.ENTROU, mexe = fase == Fase.PEDINDO || fase == Fase.ESPERANDO || fase == Fase.CONFERINDO)
            Column(
                Modifier.fillMaxWidth().semantics { liveRegion = LiveRegionMode.Polite },
                horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.spacedBy(8.dp),
            ) {
                Text(if (fase == Fase.ENTROU) "${conta.nome} entrou" else "Entrar em ${conta.nome}", style = Texto.tela, color = c.texto, textAlign = TextAlign.Center)
                Text(
                    when (fase) {
                        Fase.PEDINDO -> "Preparando a página de entrada…"
                        Fase.PRONTA, Fase.ESPERANDO ->
                            if (manual) "Autorize, toque em copiar o código e feche a página. O duckV cola para você."
                            else "Autorize na página do Claude. Ela abre aqui em cima e fecha sozinha."
                        Fase.CONFERINDO -> "Autorizado. Terminando no computador…"
                        Fase.ENTROU -> email ?: "A conta já pode ser usada."
                        Fase.FALHOU -> erro ?: "Não deu certo."
                    },
                    style = Texto.apoio, color = if (fase == Fase.FALHOU) c.perigo else c.apoio, textAlign = TextAlign.Center,
                )
            }
            when (fase) {
                Fase.PRONTA, Fase.ESPERANDO -> {
                    Botao("Abrir a página do Claude", { abrir() }, Modifier.fillMaxWidth(), Icons.AutoMirrored.Rounded.Login, Peso.Principal, altura = 52.dp)
                    if (manual) {
                        OutlinedTextField(
                            codigo, { codigo = it.trim() }, Modifier.fillMaxWidth(), singleLine = true, label = { Text("Código da página") },
                            shape = FormaBotao, colors = campoCores(), textStyle = Texto.codigo.copy(color = c.texto),
                        )
                        Botao("Concluir", { concluir(JSONObject().put("t", "loginCodigo").put("codigo", codigo)) }, Modifier.fillMaxWidth(), habilitado = codigo.length >= 8, altura = 52.dp)
                    } else TextButton({ manual = true; abrir() }) { Text("A página não voltou? Entrar com código", style = Texto.rotulo, color = c.realce) }
                }
                Fase.FALHOU -> Botao("Tentar de novo", { tentativa++ }, Modifier.fillMaxWidth(), Icons.Rounded.Refresh, Peso.Principal, altura = 52.dp)
                else -> {}
            }
            if (fase != Fase.ENTROU) Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(8.dp)) {
                Icon(Icons.Rounded.Shield, null, tint = c.apoio, modifier = Modifier.size(16.dp))
                Text("Sua senha fica só na página do Claude. O duckV não a vê nem guarda.", style = Texto.pequeno, color = c.apoio)
            }
        }
    }
}

/** A conta ainda e um ovo, que balanca enquanto espera; quando ela entra, nasce o pato dela. */
@Composable
private fun Ninho(conta: Conta, nasceu: Boolean, mexe: Boolean) {
    val c = cores
    val parado = semMovimento()
    val cor = Color(conta.cor)
    Box(Modifier.size(132.dp).clip(CircleShape).background(cor.copy(alpha = if (c.escuro) 0.22f else 0.16f)), contentAlignment = Alignment.Center) {
        if (nasceu) {
            var cheio by remember { mutableStateOf(false) }
            LaunchedEffect(Unit) { cheio = true }
            val escala by animateFloatAsState(if (cheio || parado) 1f else 0.4f, spring(dampingRatio = 0.45f, stiffness = 380f), label = "nasce")
            Pato("festa", "parado", cor, Modifier.size(104.dp).graphicsLayer { scaleX = escala; scaleY = escala }, andar = false, tocavel = false, tipo = conta.pato)
        } else {
            val giro by rememberInfiniteTransition(label = "ovo").animateFloat(
                0f, 0f,
                infiniteRepeatable(
                    keyframes {
                        durationMillis = 1900
                        0f at 0
                        -9f at 120
                        9f at 300
                        -6f at 460
                        4f at 600
                        0f at 740
                    },
                    RepeatMode.Restart,
                ),
                label = "balanco",
            )
            PixelArte(
                OVO,
                Modifier.size(width = 70.dp, height = 63.dp).graphicsLayer {
                    transformOrigin = TransformOrigin(0.5f, 1f)
                    rotationZ = if (mexe && !parado) giro else 0f
                },
                mapOf('#' to c.texto, 'o' to Color(0xFFFFF8F0), 'm' to cor),
            )
        }
    }
}
