package io.github.duckv.app.ui

import android.content.res.Configuration
import android.graphics.BitmapFactory
import android.os.SystemClock
import androidx.activity.compose.BackHandler
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.clickable
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculateCentroid
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.calculateZoom
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.aspectRatio
import androidx.compose.foundation.layout.fillMaxHeight
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.imePadding
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.ArrowBack
import androidx.compose.material.icons.rounded.DesktopWindows
import androidx.compose.material.icons.rounded.Keyboard
import androidx.compose.material.icons.rounded.Lock
import androidx.compose.material.icons.rounded.MoreHoriz
import androidx.compose.material.icons.rounded.Mouse
import androidx.compose.material.icons.rounded.OpenInFull
import androidx.compose.material.icons.rounded.PanTool
import androidx.compose.material.icons.rounded.PhotoCamera
import androidx.compose.material.icons.rounded.StopCircle
import androidx.compose.material.icons.rounded.Window
import androidx.compose.material.icons.rounded.ZoomOutMap
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.Text
import androidx.compose.material3.TextButton
import androidx.compose.runtime.Composable
import androidx.compose.runtime.DisposableEffect
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableFloatStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.draw.clipToBounds
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.ImageBitmap
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.graphics.TransformOrigin
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.layout.ContentScale
import androidx.compose.ui.layout.onSizeChanged
import androidx.compose.ui.platform.LocalConfiguration
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalView
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.duckv.app.Avisos
import io.github.duckv.app.Estado
import io.github.duckv.app.Hub
import kotlin.math.abs
import kotlin.math.ceil
import kotlin.math.truncate
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import kotlinx.coroutines.runInterruptible
import kotlinx.coroutines.withContext
import org.json.JSONObject

// A tela do computador ao vivo, com toque, teclado e janelas. Quem decide se este celular so ve ou tambem
// mexe e o computador (Computador, "Tela no celular"); aqui so se mostra o que ele liberou, e o duckV
// confere de novo cada pedido. A versao da pagina web e o app/tela-viva.js.

private fun pedido(t: String) = JSONObject().put("t", t)

// ------------------------------------------------------------ faixa: um agente esta usando a tela

/** Fica no topo do inicio, da sessao e da tela do computador enquanto um agente usa a tela, sempre com o botao de parar. */
@OptIn(ExperimentalLayoutApi::class)
@Composable
fun FaixaTela(e: Estado, aoVer: (() -> Unit)?, modifier: Modifier = Modifier) {
    val pc = e.computador ?: return
    val uso = pc.uso ?: return
    val c = cores
    val aviso = LocalAviso.current
    val nome = e.sessoes.find { it.id == uso.sessao }?.titulo ?: "Uma conversa"
    val resta = uso.ate - relogio(e)
    val mandar = { t: String, ok: String? -> Hub.mandar(pedido(t)) { er, _ -> (er ?: ok)?.let(aviso) } }
    Column(
        modifier.fillMaxWidth().clip(FormaCartao).background(c.invFundo).padding(start = 16.dp, end = 8.dp, top = 12.dp, bottom = 6.dp),
    ) {
        Row(Modifier.semantics { liveRegion = LiveRegionMode.Polite }, verticalAlignment = Alignment.Top) {
            Icon(Icons.Rounded.Mouse, null, tint = c.invTexto, modifier = Modifier.padding(top = 2.dp).size(20.dp))
            Column(Modifier.weight(1f).padding(start = 12.dp, end = 8.dp)) {
                Text(
                    if (uso.pedido != null) "$nome precisa de você na tela" else if (uso.pausada) "Você assumiu a tela de $nome" else "$nome está usando a tela",
                    style = Texto.rotulo, color = c.invTexto, maxLines = 2, overflow = TextOverflow.Ellipsis,
                )
                Text(
                    uso.pedido ?: if (uso.pausada) "O agente espera até você devolver." else (uso.fazendo?.let { "$it. " }.orEmpty() + "Termina em ${falta(resta)}."),
                    style = Texto.apoio, color = c.invApoio, maxLines = 4, overflow = TextOverflow.Ellipsis,
                )
            }
        }
        FlowRow(Modifier.fillMaxWidth().padding(top = 4.dp), horizontalArrangement = Arrangement.End) {
            if (uso.pausada) TextButton({ mandar("telaDevolver", null) }, Modifier.heightIn(min = 48.dp)) { Text("Devolver ao agente", style = Texto.rotulo, color = c.invTexto) }
            else if (resta < 10 * 60_000) TextButton({ mandar("telaMais", "Mais 30 minutos de tela") }, Modifier.heightIn(min = 48.dp)) { Text("Mais 30 min", style = Texto.rotulo, color = c.invTexto) }
            if (aoVer != null && pc.podeVer) TextButton(aoVer, Modifier.heightIn(min = 48.dp)) { Text("Ver a tela", style = Texto.rotulo, color = c.invTexto) }
            Botao("Parar", { mandar("telaParar", null) }, Modifier.padding(start = 4.dp), Icons.Rounded.StopCircle, Peso.Principal, altura = 48.dp)
        }
    }
}

// ------------------------------------------------------------ a tela

/** Uma resposta de /api/tela: a imagem nova, nada mudou (204) ou o motivo de nao ter vindo. */
private class Foto(val codigo: Int, val imagem: ImageBitmap? = null, val hash: String = "", val erro: String? = null)

private fun buscarFoto(mon: Int, lado: Int, hash: String): Foto {
    val r = Hub.buscar("/api/tela?mon=$mon&lado=$lado&h=$hash", prazo = 15) ?: return Foto(0)
    return r.use {
        val bytes = runCatching { it.body?.bytes() }.getOrNull()
        when {
            it.code == 204 -> Foto(204)
            it.code == 200 && bytes != null -> BitmapFactory.decodeByteArray(bytes, 0, bytes.size)
                ?.let { b -> Foto(200, b.asImageBitmap(), r.header("X-Hash").orEmpty()) } ?: Foto(0)
            else -> Foto(it.code, erro = runCatching { JSONObject(String(bytes ?: ByteArray(0))).optString("erro").ifEmpty { null } }.getOrNull())
        }
    }
}

private data class Janela(val id: String, val titulo: String, val programa: String, val estado: String)

/** A imagem de agora e o recado que fica por cima dela enquanto nao ha imagem. */
private class TelaViva {
    var imagem by mutableStateOf<ImageBitmap?>(null)
    var recado by mutableStateOf<String?>("Abrindo a tela do computador")
}

private const val SO_VER = "Só ver está liberado. Para tocar, mude no computador para \"Ver e controlar\"."

/** Busca a tela enquanto estiver na composicao. `largura` e quantos pixels a imagem ocupa agora. */
@Composable
private fun lembrarTelaViva(pode: Boolean, mon: Int, largura: () -> Float): TelaViva {
    val vivo = remember { TelaViva() }
    // o celular nao apaga enquanto a tela do computador esta aberta
    val view = LocalView.current
    DisposableEffect(Unit) {
        view.keepScreenOn = true
        onDispose { view.keepScreenOn = false }
    }
    // o computador segura cada pedido ate a imagem mudar; com o app fora da tela, nada e pedido
    LaunchedEffect(pode, mon) {
        if (!pode) return@LaunchedEffect
        var hash = ""
        var falhas = 0
        while (true) {
            if (!Avisos.appVisivel) {
                delay(400)
                continue
            }
            // a foto acompanha o tamanho e a ampliacao: nada de 1920 px numa tela de 400
            val lado = (ceil(largura() / 320f).toInt() * 320).coerceIn(960, 2560)
            val f = runInterruptible(Dispatchers.IO) { buscarFoto(mon, lado, hash) }
            when (f.codigo) {
                200 -> {
                    vivo.imagem = f.imagem
                    hash = f.hash
                    falhas = 0
                    vivo.recado = null
                }
                204 -> falhas = 0
                401, 403 -> {
                    vivo.recado = f.erro ?: "Este celular não pode ver a tela."
                    return@LaunchedEffect
                }
                else -> {
                    hash = ""
                    if (++falhas > 1) vivo.recado = f.erro ?: "Sem imagem do computador. Tentando de novo."
                    delay((500L * falhas).coerceAtMost(4000))
                }
            }
        }
    }
    return vivo
}

private fun fotografarTela(mon: Int, pronto: (String, Pair<String, String>?) -> Unit) = Hub.mandar(pedido("telaFoto").put("mon", mon)) { er, r ->
    val caminho = r?.optString("caminho").orEmpty()
    pronto(er ?: "Não consegui tirar a foto da tela.", if (er != null || caminho.isEmpty()) null else caminho to r?.optString("url").orEmpty())
}

/** A tela dentro da conversa: abre e fecha no mesmo botao, em cima da caixa de mensagem, clica como na tela cheia e manda a foto para a mensagem desta sessao. */
@Composable
fun TelaNoChat(e: Estado, sessao: String, podeEnviar: Boolean, aoExpandir: () -> Unit, modifier: Modifier = Modifier) {
    val c = cores
    val aviso = LocalAviso.current
    val pc = e.computador
    val pode = pc?.podeVer == true
    var zoom by remember { mutableFloatStateOf(1f) }
    var desloca by remember { mutableStateOf(Offset.Zero) }
    var palco by remember { mutableStateOf(IntSize.Zero) }
    var fotografando by remember { mutableStateOf(false) }
    val vivo = lembrarTelaViva(pode, 0) { palco.width * zoom.coerceAtMost(2f) }
    val alto = (LocalConfiguration.current.screenHeightDp * 0.3f).dp
    Column(modifier.fillMaxWidth().clip(FormaCartao).background(c.cartao).padding(8.dp)) {
        if (pode) Box(Modifier.fillMaxWidth().heightIn(max = alto), contentAlignment = Alignment.Center) {
            Palco(
                vivo.imagem, vivo.recado, zoom, desloca, false, Modifier,
                aoMedir = { palco = it },
                aoMover = { z, d -> zoom = z; desloca = d },
                aoAgir = { a ->
                    if (pc?.podeMexer == true) Hub.mandar(pedido("telaAcao").put("a", a.put("mon", 0))) { er, _ -> er?.let(aviso) }
                    else if (a.optString("acao") == "clicar") aviso(SO_VER)
                },
            )
        } else Text(
            pc?.motivo?.takeIf { !pc.ok } ?: "A tela está fechada para o celular. No computador, abra Computador no duckV e escolha \"Só ver\" ou \"Ver e controlar\". Depois disso, basta um toque aqui.",
            style = Texto.apoio, color = c.texto, modifier = Modifier.padding(horizontal = 8.dp, vertical = 8.dp),
        )
        Row(Modifier.fillMaxWidth().padding(top = 8.dp), verticalAlignment = Alignment.CenterVertically) {
            if (pode && podeEnviar) Botao(if (fotografando) "Tirando a foto" else "Mostrar ao agente", {
                if (!fotografando) {
                    fotografando = true
                    fotografarTela(0) { er, f ->
                        fotografando = false
                        if (f == null) aviso(er) else {
                            Hub.fotosDaTela[sessao] = f
                            aviso("A foto da tela está na mensagem. Ela só vai quando você enviar.")
                        }
                    }
                }
            }, icone = Icons.Rounded.PhotoCamera, peso = Peso.Principal, altura = 48.dp, linhas = 1)
            Box(Modifier.weight(1f))
            if (pode && zoom > 1f) IconButton({ zoom = 1f; desloca = Offset.Zero }) { Icon(Icons.Rounded.ZoomOutMap, "Ver a tela inteira", tint = c.texto) }
            if (pode) IconButton(aoExpandir) { Icon(Icons.Rounded.OpenInFull, "Abrir com teclado e janelas", tint = c.texto) }
        }
    }
}

@OptIn(ExperimentalLayoutApi::class)
@Composable
fun TelaComputador(e: Estado?, aoVoltar: () -> Unit, aoMandar: (String) -> Unit) {
    val c = cores
    val aviso = LocalAviso.current
    val pc = e?.computador
    val pode = pc?.podeVer == true
    val mexe = pc?.podeMexer == true
    val deitado = LocalConfiguration.current.orientation == Configuration.ORIENTATION_LANDSCAPE

    var mon by rememberSaveable { mutableIntStateOf(0) }
    var zoom by remember { mutableFloatStateOf(1f) }
    var desloca by remember { mutableStateOf(Offset.Zero) }
    var palco by remember { mutableStateOf(IntSize.Zero) }
    var gaveta by rememberSaveable { mutableStateOf<String?>(null) }
    var arrastar by rememberSaveable { mutableStateOf(false) }
    var foto by remember { mutableStateOf<Pair<String, String>?>(null) }
    var mouse by remember { mutableStateOf(Offset(0.5f, 0.5f)) } // 0..1 na tela do computador
    var cliques by remember { mutableIntStateOf(0) }
    var andando by remember { mutableStateOf(false) } // o ponteiro desenhado aqui, ate a imagem do computador alcancar
    var enviadoEm by remember { mutableLongStateOf(0L) }
    var arrastoDe by remember { mutableStateOf<Offset?>(null) }

    val vivo = lembrarTelaViva(pode, mon) { palco.width * zoom.coerceAtMost(2f) }
    val agir = { a: JSONObject -> Hub.mandar(pedido("telaAcao").put("a", a.put("mon", mon))) { er, _ -> er?.let(aviso) } }

    // ---- o mouse
    val noPonto = { acao: String, p: Offset -> JSONObject().put("acao", acao).put("x", p.x.toDouble()).put("y", p.y.toDouble()) }
    val encaixar = { z: Float, d: Offset -> Offset(d.x.coerceIn(palco.width * (1 - z), 0f), d.y.coerceIn(palco.height * (1 - z), 0f)) }
    val aproximar = { z: Float -> zoom = z; desloca = encaixar(z, Offset(palco.width * (0.5f - mouse.x * z), palco.height * (0.5f - mouse.y * z))) }
    val moverMouse = { passo: Offset ->
        if (palco.width > 0) {
            mouse = Offset((mouse.x + passo.x * 1.5f / (palco.width * zoom)).coerceIn(0f, 1f), (mouse.y + passo.y * 1.5f / (palco.height * zoom)).coerceIn(0f, 1f))
            andando = true
            // ampliada, a imagem acompanha o ponteiro
            if (zoom > 1f) {
                val x = desloca.x + mouse.x * palco.width * zoom
                val y = desloca.y + mouse.y * palco.height * zoom
                val bx = palco.width * 0.15f
                val by = palco.height * 0.15f
                desloca = encaixar(zoom, desloca + Offset(x.coerceIn(bx, palco.width - bx) - x, y.coerceIn(by, palco.height - by) - y))
            }
            val agora = SystemClock.uptimeMillis()
            if (arrastoDe == null && agora - enviadoEm > 50) {
                enviadoEm = agora
                agir(noPonto("mover", mouse))
            }
        }
    }
    LaunchedEffect(mouse, andando) { if (andando) { delay(1200); andando = false } }

    // Digitando, a imagem aproxima de onde foi o ultimo clique e volta ao fechar o teclado do celular.
    val digitando = gaveta == "teclado" && mexe && WindowInsets.isImeVisible
    LaunchedEffect(digitando) {
        if (digitando && zoom == 1f && cliques > 0) {
            delay(300) // o palco muda de tamanho quando o teclado sobe
            aproximar(2f)
        } else if (!digitando && zoom == 2f) aproximar(1f)
    }
    BackHandler(gaveta != null) { gaveta = null }

    val abrir = { qual: String -> gaveta = if (gaveta == qual) null else qual }
    val tirarFoto = {
        fotografarTela(mon) { er, f ->
            if (f == null) aviso(er)
            else {
                foto = f
                gaveta = "foto"
            }
        }
    }

    val vista: @Composable (Modifier) -> Unit = { m ->
        Box(m) {
            Palco(
                vivo.imagem, vivo.recado, zoom, desloca, arrastar, Modifier,
                aoMedir = { palco = it },
                aoMover = { z, d -> zoom = z; desloca = d },
                aoAgir = { a ->
                    if (mexe) {
                        agir(a)
                        if (a.optString("acao") == "clicar") { mouse = Offset(a.optDouble("x").toFloat(), a.optDouble("y").toFloat()); cliques++ }
                        if (a.optString("acao") == "arrastar") arrastar = false
                    } else if (a.optString("acao") == "clicar") aviso(SO_VER)
                },
                ponteiro = mouse.takeIf { andando },
            )
            if (zoom > 1f) IconButton(
                { zoom = 1f; desloca = Offset.Zero },
                Modifier.align(Alignment.BottomEnd).padding(8.dp).size(48.dp).clip(FormaBotao).background(Color(0xE6262624)),
            ) { Icon(Icons.Rounded.ZoomOutMap, "Ver a tela inteira", tint = Color(0xFFF5F4EF)) }
        }
    }
    val ferramentas: @Composable () -> Unit = {
        if (mexe) Ferramenta(Icons.Rounded.Keyboard, "Teclado", gaveta == "teclado") { abrir("teclado") }
        Ferramenta(Icons.Rounded.Window, "Janelas", gaveta == "janelas") { abrir("janelas") }
        if (mexe) Ferramenta(Icons.Rounded.PanTool, "Arrastar", arrastar) {
            arrastar = !arrastar
            if (arrastar) aviso("Deslize o dedo para arrastar no computador")
        }
        Ferramenta(Icons.Rounded.PhotoCamera, "Foto", gaveta == "foto") {
            if (gaveta == "foto") { gaveta = null } else { tirarFoto() }
        }
        if (mexe) Ferramenta(Icons.Rounded.MoreHoriz, "Mais", gaveta == "mais") { abrir("mais") }
    }
    val painel: @Composable () -> Unit = {
        when (gaveta) {
            "teclado" -> if (mexe) Teclado(cliques, agir)
            "mais" -> Column {
                BotaoConfirma("Bloquear o computador", Icons.Rounded.Lock, { agir(JSONObject().put("acao", "bloquear")) }, Modifier.fillMaxWidth())
                Text("Para voltar, só com a senha, no próprio computador.", style = Texto.pequeno, color = c.apoio, modifier = Modifier.padding(top = 6.dp, bottom = 12.dp))
                Feito(pc?.registro.orEmpty())
            }
            "janelas" -> Janelas(mon, mexe, { mon = it; zoom = 1f; desloca = Offset.Zero }) { agir(JSONObject().put("acao", "focar").put("janela", it)); gaveta = null }
            "foto" -> foto?.let { f -> if (e != null) EscolherSessao(e, f.second) { id -> Hub.fotosDaTela[id] = f; gaveta = null; aoMandar(id) } }
        }
    }

    if (deitado && pode) {
        // deitado, a imagem fica com a altura toda e as ferramentas vao para o lado
        Row(Modifier.fillMaxSize().background(c.fundo).statusBarsPadding().navigationBarsPadding().imePadding()) {
            IconButton(aoVoltar, Modifier.size(52.dp)) { Icon(Icons.AutoMirrored.Rounded.ArrowBack, "Voltar", tint = c.texto) }
            Box(Modifier.weight(1f).fillMaxHeight().padding(vertical = 8.dp), contentAlignment = Alignment.Center) { vista(Modifier) }
            if (gaveta != null) Column(Modifier.width(300.dp).fillMaxHeight().verticalScroll(rememberScrollState()).padding(12.dp)) { painel() }
            Column(Modifier.width(92.dp).fillMaxHeight().verticalScroll(rememberScrollState()).padding(horizontal = 4.dp, vertical = 8.dp), verticalArrangement = Arrangement.spacedBy(4.dp)) {
                if (pc?.uso != null) Ferramenta(Icons.Rounded.StopCircle, "Parar", false, alerta = true) { Hub.mandar(pedido("telaParar")) { er, _ -> er?.let(aviso) } }
                ferramentas()
            }
        }
        return
    }
    Column(Modifier.fillMaxSize().background(c.fundo).imePadding()) {
        if (digitando) Box(Modifier.fillMaxWidth().statusBarsPadding()) // digitando, a altura e da imagem e das teclas
        else Topo("Computador", if (mexe) "Ver e controlar" else if (pode) "Só ver" else null, aoVoltar)
        if (e != null && pc?.uso != null) FaixaTela(e, null, Modifier.padding(start = 12.dp, end = 12.dp, bottom = 8.dp))
        if (!pode) {
            SemTela(if (e == null) "Esperando o computador." else if (pc?.ok != true) pc?.motivo ?: "Este computador ainda não mostra a tela. Atualize o duckV nele." else null)
            return@Column
        }
        Box(Modifier.padding(horizontal = 12.dp).then(if (digitando) Modifier.weight(1f) else Modifier).fillMaxWidth(), contentAlignment = Alignment.Center) { vista(Modifier) }
        if (!digitando) Row(Modifier.fillMaxWidth().padding(horizontal = 8.dp, vertical = 8.dp), horizontalArrangement = Arrangement.SpaceEvenly) { ferramentas() }
        if (gaveta == null && mexe) Mousepad(
            arrastar, Modifier.weight(1f).fillMaxWidth().padding(start = 12.dp, end = 12.dp, bottom = 12.dp).navigationBarsPadding(),
            aoMover = moverMouse,
            aoSoltar = { agir(noPonto("mover", mouse)) },
            aoClicar = { direito -> agir(noPonto("clicar", mouse).apply { if (direito) put("botao", "direito") }); cliques++ },
            aoRolar = { n -> agir(noPonto("rolar", mouse).put("direcao", if (n > 0) "cima" else "baixo").put("passos", abs(n))) },
            aoArrastar = { comecou ->
                val de = arrastoDe
                if (comecou) arrastoDe = mouse
                else if (de != null) {
                    agir(noPonto("arrastar", de).put("x2", mouse.x.toDouble()).put("y2", mouse.y.toDouble()))
                    arrastoDe = null
                    arrastar = false
                }
            },
        ) else Column(
            (if (digitando) Modifier else Modifier.weight(1f)).verticalScroll(rememberScrollState()).padding(horizontal = 12.dp, vertical = if (digitando) 8.dp else 0.dp)
                .then(if (digitando) Modifier else Modifier.navigationBarsPadding()),
        ) {
            painel()
            if (gaveta == null) Feito(pc?.registro.orEmpty())
        }
    }
}

/** O celular ainda nao pode ver: o que falta e onde se liga. */
@Composable
private fun SemTela(motivo: String?) {
    val c = cores
    Column(Modifier.fillMaxWidth().padding(horizontal = 32.dp, vertical = 48.dp), horizontalAlignment = Alignment.CenterHorizontally) {
        Icon(Icons.Rounded.DesktopWindows, null, tint = c.apoio, modifier = Modifier.size(40.dp))
        Text(if (motivo == null) "A tela está fechada para o celular" else "Sem a tela do computador", style = Texto.tela, color = c.texto, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 16.dp))
        Text(
            motivo ?: "Para abrir, vá ao duckV no computador, em Computador, e escolha \"Só ver\" ou \"Ver e controlar\" na linha deste celular. Só o próprio computador pode mudar isso.",
            style = Texto.apoio, color = c.apoio, textAlign = TextAlign.Center, modifier = Modifier.padding(top = 8.dp),
        )
    }
}

/**
 * A imagem com os gestos: toque clica, segurar clica com o botao direito, deslizar rola a pagina, dois dedos
 * ampliam. Ampliada, um dedo passeia pela imagem; com Arrastar ligado, arrasta no computador.
 */
@Composable
private fun Palco(
    imagem: ImageBitmap?, recado: String?, zoom: Float, desloca: Offset, arrastar: Boolean, modifier: Modifier,
    aoMedir: (IntSize) -> Unit, aoMover: (Float, Offset) -> Unit, aoAgir: (JSONObject) -> Unit, ponteiro: Offset? = null,
) {
    val c = cores
    val tato = LocalHapticFeedback.current
    val escopo = rememberCoroutineScope()
    val onda = remember { Animatable(1f) }
    var marca by remember { mutableStateOf(Offset.Zero) } // 0..1 na imagem
    // os gestos vivem mais que uma recomposicao: leem sempre o valor de agora
    val z by androidx.compose.runtime.rememberUpdatedState(zoom)
    val d by androidx.compose.runtime.rememberUpdatedState(desloca)
    val arrasta by androidx.compose.runtime.rememberUpdatedState(arrastar)
    val mover by androidx.compose.runtime.rememberUpdatedState(aoMover)
    val agir by androidx.compose.runtime.rememberUpdatedState(aoAgir)
    val proporcao = imagem?.let { it.width.toFloat() / it.height.coerceAtLeast(1) } ?: (16f / 9f)
    Box(
        modifier.aspectRatio(proporcao).clip(FormaBotao).background(Color(0xFF141413)).border(1.dp, c.linha, FormaBotao)
            .clipToBounds().onSizeChanged(aoMedir)
            .semantics { contentDescription = "Tela do computador ao vivo" }
            .pointerInput(Unit) {
                val ponto = { p: Offset -> Offset(((p.x - d.x) / (size.width * z)).coerceIn(0f, 1f), ((p.y - d.y) / (size.height * z)).coerceIn(0f, 1f)) }
                // a imagem nunca descola das bordas
                val encaixar = { nz: Float, nd: Offset -> mover(nz, Offset(nd.x.coerceIn(size.width * (1 - nz), 0f), nd.y.coerceIn(size.height * (1 - nz), 0f))) }
                val acao = { nome: String, p: Offset -> JSONObject().put("acao", nome).put("x", p.x.toDouble()).put("y", p.y.toDouble()) }
                val clicar = { p: Offset, direito: Boolean ->
                    marca = ponto(p)
                    escopo.launch { onda.snapTo(0f); onda.animateTo(1f, tween(420)) }
                    agir(acao("clicar", ponto(p)).apply { if (direito) put("botao", "direito") })
                }
                awaitEachGesture {
                    val primeiro = awaitFirstDown()
                    val inicio = primeiro.position
                    val longo = SystemClock.uptimeMillis() + viewConfiguration.longPressTimeoutMillis
                    var ultimo = inicio
                    var resto = 0f
                    var gesto = "toque"
                    while (true) {
                        val ev = if (gesto != "toque") awaitPointerEvent()
                        else withTimeoutOrNull((longo - SystemClock.uptimeMillis()).coerceAtLeast(1)) { awaitPointerEvent() }
                        if (ev == null) {
                            gesto = "feito"
                            tato.performHapticFeedback(HapticFeedbackType.LongPress)
                            clicar(ultimo, true)
                            continue
                        }
                        val dedos = ev.changes.filter { it.pressed }
                        if (dedos.isEmpty()) {
                            val fim = ev.changes.first().position
                            // no toque duplo vao dois cliques seguidos, e o proprio Windows junta os dois pelo tempo
                            if (gesto == "toque") clicar(fim, false)
                            else if (gesto == "arrasto") agir(acao("arrastar", ponto(inicio)).put("x2", ponto(fim).x.toDouble()).put("y2", ponto(fim).y.toDouble()))
                            ev.changes.forEach { it.consume() }
                            break
                        }
                        if (dedos.size > 1) {
                            gesto = "pinca"
                            val meio = ev.calculateCentroid(useCurrent = true)
                            val nz = (z * ev.calculateZoom()).coerceIn(1f, 5f)
                            encaixar(nz, meio - (meio - d) * (nz / z) + ev.calculatePan())
                            ev.changes.forEach { it.consume() }
                            continue
                        }
                        val p = dedos.first().position
                        if (gesto == "toque" && (p - inicio).getDistance() > viewConfiguration.touchSlop) gesto = if (arrasta) "arrasto" else if (z > 1f) "passeio" else "rolagem"
                        if (gesto == "passeio") encaixar(z, d + p - ultimo)
                        else if (gesto == "rolagem") {
                            resto += p.y - ultimo.y
                            val passos = truncate(resto / 26.dp.toPx()).toInt()
                            if (passos != 0) {
                                resto -= passos * 26.dp.toPx()
                                agir(acao("rolar", ponto(inicio)).put("direcao", if (passos > 0) "cima" else "baixo").put("passos", abs(passos)))
                            }
                        }
                        if (gesto != "toque") dedos.first().consume()
                        ultimo = p
                    }
                }
            },
        contentAlignment = Alignment.Center,
    ) {
        Box(
            Modifier.fillMaxSize().graphicsLayer {
                transformOrigin = TransformOrigin(0f, 0f)
                scaleX = zoom
                scaleY = zoom
                translationX = desloca.x
                translationY = desloca.y
            },
        ) {
            if (imagem != null) Image(imagem, null, Modifier.fillMaxSize(), contentScale = ContentScale.FillBounds)
            // onde o toque caiu
            Canvas(Modifier.fillMaxSize()) {
                val t = onda.value
                if (t < 1f) drawCircle(Color(0xFFD97757).copy(alpha = 0.9f * (1 - t)), (8 + 14 * t).dp.toPx() / zoom, Offset(marca.x * size.width, marca.y * size.height))
                if (ponteiro != null) {
                    val u = 1.dp.toPx() / zoom
                    val x = ponteiro.x * size.width
                    val y = ponteiro.y * size.height
                    val seta = Path().apply { moveTo(x, y); lineTo(x, y + 18 * u); lineTo(x + 5 * u, y + 14 * u); lineTo(x + 13 * u, y + 13 * u); close() }
                    drawPath(seta, Laranja)
                    drawPath(seta, Color(0xFF10272A), style = Stroke(1.5f * u))
                }
            }
        }
        if (recado != null) Text(
            recado, style = Texto.apoio, color = Color(0xFFF5F4EF), textAlign = TextAlign.Center,
            modifier = Modifier.padding(24.dp).clip(FormaBotao).background(Color(0xE6262624)).padding(horizontal = 16.dp, vertical = 10.dp).semantics { liveRegion = LiveRegionMode.Polite },
        )
    }
}

@Composable
private fun Ferramenta(icone: ImageVector, rotulo: String, ligada: Boolean, alerta: Boolean = false, aoTocar: () -> Unit) {
    val c = cores
    Column(
        Modifier.width(64.dp).clip(FormaBotao).background(if (alerta) c.erroCont else if (ligada) c.marcado else Color.Transparent)
            .clickable(role = Role.Button, onClick = aoTocar).semantics { selected = ligada }.heightIn(min = 60.dp).padding(vertical = 8.dp),
        horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center,
    ) {
        Icon(icone, null, tint = if (alerta) c.noErroCont else c.texto, modifier = Modifier.size(22.dp))
        Text(rotulo, style = Texto.pequeno.copy(letterSpacing = 0.sp), color = if (alerta) c.noErroCont else c.apoio, maxLines = 1, softWrap = false, overflow = TextOverflow.Visible, modifier = Modifier.padding(top = 4.dp))
    }
}

// ------------------------------------------------------------ janelas, monitores e foto

@OptIn(ExperimentalLayoutApi::class)
@Composable
private fun Janelas(mon: Int, mexe: Boolean, aoMonitor: (Int) -> Unit, aoFocar: (String) -> Unit) {
    val c = cores
    var lista by remember { mutableStateOf<List<Janela>?>(null) }
    var monitores by remember { mutableStateOf(emptyList<Boolean>()) } // um por monitor: true e o principal
    var erro by remember { mutableStateOf<String?>(null) }
    LaunchedEffect(Unit) {
        Hub.mandar(pedido("telaJanelas")) { er, r ->
            val js = r?.optJSONArray("janelas")
            if (er != null || js == null) {
                erro = er ?: "Não consegui listar as janelas."
                return@mandar
            }
            lista = (0 until js.length()).mapNotNull(js::optJSONObject).map { Janela(it.optString("id"), it.optString("titulo"), it.optString("programa"), it.optString("estado")) }
            val ms = r?.optJSONArray("monitores")
            monitores = (0 until (ms?.length() ?: 0)).map { ms?.optJSONObject(it)?.optBoolean("principal") == true }
        }
    }
    if (monitores.size > 1) FlowRow(Modifier.padding(bottom = 12.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
        monitores.forEachIndexed { i, principal -> Escolha("Monitor ${i + 1}" + if (principal) ", principal" else "", i == mon, { aoMonitor(i) }) }
    }
    val js = lista
    when {
        erro != null -> Text(erro.orEmpty(), style = Texto.apoio, color = c.perigo)
        js == null -> Text("Buscando as janelas abertas", style = Texto.apoio, color = c.apoio)
        js.isEmpty() -> Text("Nenhuma janela aberta.", style = Texto.apoio, color = c.apoio)
        else -> Column(Modifier.clip(FormaCartao).background(c.cartao)) {
            js.forEachIndexed { i, j ->
                if (i > 0) Divisoria(Modifier.padding(start = 16.dp))
                LinhaDaTela(j.titulo, j.programa + when (j.estado) { "frente" -> ", na frente"; "minimizada" -> ", minimizada"; else -> "" }, mexe) { aoFocar(j.id) }
            }
        }
    }
}

@Composable
private fun LinhaDaTela(titulo: String, apoio: String, habilitada: Boolean, aoTocar: () -> Unit) {
    val c = cores
    Column(Modifier.fillMaxWidth().clickable(enabled = habilitada, role = Role.Button, onClick = aoTocar).heightIn(min = 56.dp).padding(horizontal = 16.dp, vertical = 10.dp), verticalArrangement = Arrangement.Center) {
        Text(titulo, style = Texto.rotulo, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis)
        if (apoio.isNotBlank()) Text(apoio, style = Texto.pequeno, color = c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}

/** A foto tirada e a sessao que vai receber: ela entra na caixa de mensagem e so sai quando voce enviar. */
@Composable
private fun EscolherSessao(e: Estado, url: String, aoEscolher: (String) -> Unit) {
    val c = cores
    val bmp by produceState<ImageBitmap?>(null, url) { value = withContext(Dispatchers.IO) { Hub.imagemDoDuckv(url)?.asImageBitmap() } }
    val vivas = e.sessoes.filter { it.viva && it.hospedada }
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        bmp?.let { Image(it, "Foto da tela que vai ser enviada", Modifier.fillMaxWidth().heightIn(max = 220.dp).clip(FormaBotao), contentScale = ContentScale.Fit) }
        Text(
            if (vivas.isEmpty()) "Nenhuma conversa aberta para receber a foto. Abra uma e tente de novo." else "Escolha a conversa. A foto entra na mensagem e só vai quando você enviar.",
            style = Texto.apoio, color = c.apoio,
        )
        if (vivas.isNotEmpty()) Column(Modifier.clip(FormaCartao).background(c.cartao)) {
            vivas.forEachIndexed { i, s ->
                if (i > 0) Divisoria(Modifier.padding(start = 16.dp))
                LinhaDaTela(s.titulo, e.conta(s.conta).nome, true) { aoEscolher(s.id) }
            }
        }
    }
}

// ------------------------------------------------------------ o que foi feito

@Composable
private fun Feito(itens: List<io.github.duckv.app.FeitoNaTela>) {
    val c = cores
    Text("O que foi feito", style = Texto.tela.copy(fontSize = Texto.conta.fontSize), color = c.texto, modifier = Modifier.padding(top = 8.dp, bottom = 8.dp))
    if (itens.isEmpty()) Text("Nada ainda. Cada ação de um agente na tela aparece aqui.", style = Texto.apoio, color = c.apoio)
    for (r in itens.take(40)) Row(Modifier.fillMaxWidth().padding(vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
        Text(hora(r.em), style = Texto.pequeno.copy(fontFamily = Mono), color = c.apoio, modifier = Modifier.padding(top = 2.dp))
        Column(Modifier.weight(1f)) {
            Text(r.quem, style = Texto.apoio.copy(fontWeight = FontWeight.Medium), color = c.texto)
            Text(r.texto, style = Texto.apoio, color = if (r.erro) c.perigo else c.apoio)
        }
    }
}
