package io.github.duckv.app.ui

import android.content.ClipboardManager
import android.os.SystemClock
import androidx.compose.foundation.background
import androidx.compose.foundation.border
import androidx.compose.foundation.gestures.awaitEachGesture
import androidx.compose.foundation.gestures.awaitFirstDown
import androidx.compose.foundation.gestures.calculatePan
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.ExperimentalLayoutApi
import androidx.compose.foundation.layout.FlowRow
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.WindowInsets
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.isImeVisible
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Backspace
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowLeft
import androidx.compose.material.icons.automirrored.rounded.KeyboardArrowRight
import androidx.compose.material.icons.automirrored.rounded.KeyboardReturn
import androidx.compose.material.icons.rounded.ContentPaste
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.VisibilityOff
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateMapOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.rememberUpdatedState
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.hapticfeedback.HapticFeedbackType
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.platform.LocalHapticFeedback
import androidx.compose.ui.platform.LocalSoftwareKeyboardController
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.onClick
import androidx.compose.ui.semantics.role
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.AnnotatedString
import androidx.compose.ui.text.TextRange
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.text.input.OffsetMapping
import androidx.compose.ui.text.input.TextFieldValue
import androidx.compose.ui.text.input.TransformedText
import androidx.compose.ui.text.input.VisualTransformation
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.dp
import io.github.duckv.app.Sons
import kotlin.math.abs
import kotlin.math.truncate
import kotlinx.coroutines.delay
import kotlinx.coroutines.launch
import org.json.JSONObject

// O que se usa para mexer no computador pelo celular: o teclado ao vivo e o mousepad. A versao da pagina web
// e o app/tela-viva.js.

// ------------------------------------------------------------ digitar ao vivo

/** O que falta fazer no computador para o texto de la ficar igual ao daqui: apagar do fim e escrever o resto. */
internal data class Edicao(val apagar: Int, val escrever: String)

internal fun edicao(antes: String, depois: String): Edicao {
    val igual = antes.commonPrefixWith(depois).length // nao corta um emoji ao meio
    return Edicao(antes.codePointCount(igual, antes.length), depois.substring(igual))
}

// Um caractere invisivel no comeco do campo: sem ele, apagar com o campo vazio nao chegaria ate aqui.
private const val ANCORA = "\u200B"
private val VAZIO = TextFieldValue(ANCORA, TextRange(1))
private const val COLAR_A_PARTIR = 200 // texto maior vai pela area de transferencia, na hora

private val MODIFICADORES = listOf("Ctrl" to "ctrl", "Alt" to "alt", "Shift" to "shift", "Win" to "win")
private val ATALHOS = listOf(
    "Selecionar tudo" to "ctrl+a", "Copiar" to "ctrl+c", "Colar" to "ctrl+v", "Recortar" to "ctrl+x", "Desfazer" to "ctrl+z", "Refazer" to "ctrl+y",
    "Apagar palavra" to "ctrl+backspace", "Salvar" to "ctrl+s", "Localizar" to "ctrl+f", "Trocar de janela" to "alt+tab", "Área de trabalho" to "win+d", "Recarregar" to "f5", "Tela cheia" to "f11",
)

private val Bolinhas = VisualTransformation { t -> TransformedText(AnnotatedString(t.text.map { if (it == ANCORA[0]) it else '•' }.joinToString("")), OffsetMapping.Identity) }

/**
 * Cada letra vai para o computador na hora, e apagar aqui apaga la. O campo guarda so o trecho que esta sendo
 * escrito: Enter, setas, atalhos e cliques comecam outro, porque o cursor do computador saiu do lugar.
 * [cliques] muda a cada clique no computador.
 */
@OptIn(ExperimentalLayoutApi::class)
@Composable
internal fun Teclado(cliques: Int, agir: (JSONObject) -> Unit) {
    val c = cores
    val ctx = LocalContext.current
    val aviso = LocalAviso.current
    var campo by remember { mutableStateOf(VAZIO) }
    var escondido by rememberSaveable { mutableStateOf(false) }
    val presas = remember { mutableStateMapOf<String, Boolean>() } // modificador -> travado
    val foco = remember { FocusRequester() }
    val teclado = LocalSoftwareKeyboardController.current
    LaunchedEffect(Unit) {
        foco.requestFocus()
        teclado?.show()
    }
    LaunchedEffect(cliques) { campo = VAZIO }

    val apertar = { t: String -> agir(JSONObject().put("acao", "tecla").put("tecla", t)) }
    val tecla = { t: String ->
        apertar((MODIFICADORES.map { it.second }.filter { it in presas } + t).joinToString("+"))
        presas.entries.removeAll { !it.value }
        campo = VAZIO
    }
    val escrever = { t: String -> agir(JSONObject().put("acao", if (t.length > COLAR_A_PARTIR) "colar" else "digitar").put("texto", t)) }
    val mudou = { novo: TextFieldValue ->
        val antes = campo.text.replace(ANCORA, "")
        val depois = novo.text.replace(ANCORA, "")
        val e = edicao(antes, depois)
        val letra = depois.lastOrNull()?.lowercaseChar()
        when {
            // com Ctrl, Alt ou Win presos, a letra vira atalho
            presas.isNotEmpty() && e.escrever.isNotEmpty() -> if (letra != null && (letra in 'a'..'z' || letra in '0'..'9')) tecla(letra.toString()) else campo = VAZIO
            antes.isEmpty() && depois.isEmpty() && ANCORA !in novo.text -> tecla("backspace")
            else -> {
                repeat(e.apagar) { apertar("backspace") }
                if (e.escrever.isNotEmpty()) escrever(e.escrever)
                campo = when {
                    depois.length > 48 && depois.endsWith(' ') -> VAZIO // trecho novo: uma correcao nunca apaga demais
                    ANCORA in novo.text -> novo
                    else -> TextFieldValue(ANCORA + depois, TextRange(1 + depois.length))
                }
            }
        }
    }
    val colarDoCelular = {
        val t = ctx.getSystemService(ClipboardManager::class.java)?.primaryClip?.takeIf { it.itemCount > 0 }?.getItemAt(0)?.coerceToText(ctx)?.toString().orEmpty().replace(ANCORA, "")
        if (t.isEmpty()) aviso("Nada copiado no celular.") else {
            agir(JSONObject().put("acao", "colar").put("texto", t))
            campo = VAZIO
        }
    }

    Column(verticalArrangement = Arrangement.spacedBy(8.dp)) {
        OutlinedTextField(
            campo, mudou, Modifier.fillMaxWidth().focusRequester(foco), singleLine = true,
            placeholder = null, colors = campoCores(), textStyle = Texto.corpo.copy(color = c.texto), shape = FormaBotao,
            label = { Text("Digite: vai direto para o computador") },
            visualTransformation = if (escondido) Bolinhas else VisualTransformation.None,
            // sem correcao automatica: ela trocaria comandos e nomes de arquivo. Como senha, o teclado nem aprende nem sugere.
            keyboardOptions = KeyboardOptions(autoCorrectEnabled = false, keyboardType = if (escondido) KeyboardType.Password else KeyboardType.Text, imeAction = ImeAction.Send),
            keyboardActions = KeyboardActions(onSend = { tecla("enter") }),
            trailingIcon = {
                IconButton({ escondido = !escondido }) { Icon(if (escondido) Icons.Rounded.VisibilityOff else Icons.Rounded.Visibility, if (escondido) "Mostrar o texto" else "Esconder o texto", tint = c.apoio) }
            },
        )
        val teclas = @Composable {
            Tecla("Apagar", Icons.AutoMirrored.Rounded.Backspace, repete = true) { tecla("backspace") }
            Tecla("Enter", Icons.AutoMirrored.Rounded.KeyboardReturn) { tecla("enter") }
            Tecla("Esc") { tecla("esc") }
            Tecla("Tab") { tecla("tab") }
            for ((rotulo, t) in MODIFICADORES) {
                // um toque vale para a proxima tecla, dois toques prendem, o terceiro solta
                Tecla(rotulo, ligada = t in presas, travada = presas[t] == true) {
                    when (presas[t]) { null -> presas[t] = false; false -> presas[t] = true; true -> presas.remove(t) }
                }
            }
            Tecla("Seta para a esquerda", Icons.AutoMirrored.Rounded.KeyboardArrowLeft, repete = true) { tecla("left") }
            Tecla("Seta para cima", Icons.Rounded.KeyboardArrowUp, repete = true) { tecla("up") }
            Tecla("Seta para baixo", Icons.Rounded.KeyboardArrowDown, repete = true) { tecla("down") }
            Tecla("Seta para a direita", Icons.AutoMirrored.Rounded.KeyboardArrowRight, repete = true) { tecla("right") }
            Tecla("Delete", repete = true) { tecla("delete") }
            Tecla("Home") { tecla("home") }
            Tecla("End") { tecla("end") }
        }
        val atalhos = @Composable {
            Tecla("Colar do celular", Icons.Rounded.ContentPaste, comRotulo = true, aoTocar = colarDoCelular)
            for ((rotulo, t) in ATALHOS) Tecla(rotulo) { apertar(t); campo = VAZIO }
        }
        // com o teclado do celular aberto sobra pouca altura: duas fileiras que deslizam; sem ele, tudo a vista
        val vao = Arrangement.spacedBy(6.dp)
        if (WindowInsets.isImeVisible) {
            Row(Modifier.horizontalScroll(rememberScrollState()), vao) { teclas() }
            Row(Modifier.horizontalScroll(rememberScrollState()), vao) { atalhos() }
        } else {
            FlowRow(horizontalArrangement = vao, verticalArrangement = vao) { teclas() }
            FlowRow(horizontalArrangement = vao, verticalArrangement = vao) { atalhos() }
        }
    }
}

/** Uma tecla do computador. Com [repete], segurar repete, como no teclado de verdade. */
@Composable
private fun Tecla(
    rotulo: String, icone: ImageVector? = null, comRotulo: Boolean = icone == null, ligada: Boolean = false, travada: Boolean = false, repete: Boolean = false, aoTocar: () -> Unit,
) {
    val c = cores
    val tato = LocalHapticFeedback.current
    val escopo = rememberCoroutineScope()
    var apertada by remember { mutableStateOf(false) }
    val tocar by rememberUpdatedState { tato.performHapticFeedback(HapticFeedbackType.TextHandleMove); Sons.clique(); aoTocar() }
    val frente = if (ligada) c.noPrimario else c.texto
    Row(
        Modifier.heightIn(min = 48.dp).widthIn(min = 48.dp).clip(FormaBotao).background(if (ligada) c.primario else if (apertada) c.marcado else c.cartao)
            .pointerInput(repete) {
                var repetiu = false
                detectTapGestures(
                    onPress = {
                        repetiu = false
                        apertada = true
                        val rep = if (repete) escopo.launch {
                            delay(400)
                            repetiu = true
                            while (true) { tocar(); delay(70) }
                        } else null
                        tryAwaitRelease()
                        rep?.cancel()
                        apertada = false
                    },
                    onTap = { if (!repetiu) tocar() },
                )
            }
            .semantics(mergeDescendants = true) {
                role = Role.Button
                contentDescription = if (travada) "$rotulo, preso" else rotulo
                if (ligada) selected = true
                onClick { tocar(); true }
            }
            .padding(horizontal = 12.dp),
        horizontalArrangement = Arrangement.spacedBy(8.dp, Alignment.CenterHorizontally), verticalAlignment = Alignment.CenterVertically,
    ) {
        if (icone != null) Icon(icone, null, tint = frente, modifier = Modifier.size(20.dp))
        if (comRotulo) Text(rotulo, style = Texto.rotulo.copy(textDecoration = if (travada) TextDecoration.Underline else null), color = frente, maxLines = 1)
    }
}

// ------------------------------------------------------------ mousepad

/**
 * O mousepad de um notebook: o ponteiro anda o quanto o dedo anda, e o clique cai onde ele esta. Toque clica, segurar
 * ou dois dedos e o botao direito, dois dedos deslizando rolam, toque duplo e segurar arrasta.
 */
@Composable
internal fun Mousepad(
    arrastar: Boolean, modifier: Modifier, aoMover: (Offset) -> Unit, aoSoltar: () -> Unit, aoClicar: (direito: Boolean) -> Unit, aoRolar: (Int) -> Unit, aoArrastar: (comecou: Boolean) -> Unit,
) {
    val c = cores
    val tato = LocalHapticFeedback.current
    val arrasta by rememberUpdatedState(arrastar)
    val mover by rememberUpdatedState(aoMover)
    val soltar by rememberUpdatedState(aoSoltar)
    val clicar by rememberUpdatedState(aoClicar)
    val rolar by rememberUpdatedState(aoRolar)
    val arrasto by rememberUpdatedState(aoArrastar)
    Column(modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        Box(
            Modifier.weight(1f).fillMaxWidth().clip(FormaCartao).background(c.cartao).border(1.dp, c.linha, FormaCartao)
                .semantics { contentDescription = "Mousepad: deslize para mover o ponteiro, toque para clicar" }
                .pointerInput(Unit) {
                    var ultimoToque = 0L
                    awaitEachGesture {
                        val primeiro = awaitFirstDown()
                        val duplo = primeiro.uptimeMillis - ultimoToque < viewConfiguration.doubleTapTimeoutMillis
                        val longo = SystemClock.uptimeMillis() + viewConfiguration.longPressTimeoutMillis
                        var ultimo = primeiro.position
                        var gesto = "toque"
                        var dois = false
                        var resto = 0f
                        while (true) {
                            val ev = if (gesto != "toque") awaitPointerEvent()
                            else withTimeoutOrNull((longo - SystemClock.uptimeMillis()).coerceAtLeast(1)) { awaitPointerEvent() }
                            if (ev == null) {
                                tato.performHapticFeedback(HapticFeedbackType.LongPress)
                                if (duplo && !dois) { gesto = "arrasto"; arrasto(true) } else { gesto = "feito"; clicar(true) }
                                continue
                            }
                            val dedos = ev.changes.filter { it.pressed }
                            if (dedos.isEmpty()) {
                                when (gesto) {
                                    "toque" -> { clicar(dois); ultimoToque = if (dois) 0 else ev.changes.first().uptimeMillis }
                                    "mover" -> soltar()
                                    "arrasto" -> arrasto(false)
                                }
                                ev.changes.forEach { it.consume() }
                                break
                            }
                            if (dedos.size > 1 && gesto != "arrasto") {
                                dois = true
                                resto += ev.calculatePan().y
                                if (gesto == "toque" && abs(resto) > viewConfiguration.touchSlop) gesto = "rolar"
                                val passos = if (gesto == "rolar") truncate(resto / 22.dp.toPx()).toInt() else 0
                                if (passos != 0) { resto -= passos * 22.dp.toPx(); rolar(passos) }
                            } else if (!dois) {
                                val p = dedos.first().position
                                if (gesto == "toque" && (p - ultimo).getDistance() > viewConfiguration.touchSlop) {
                                    gesto = if (duplo || arrasta) "arrasto" else "mover"
                                    if (gesto == "arrasto") arrasto(true)
                                    ultimo = p
                                }
                                if (gesto == "mover" || gesto == "arrasto") { mover(p - ultimo); ultimo = p }
                            }
                            ev.changes.forEach { it.consume() }
                        }
                    }
                },
            contentAlignment = Alignment.Center,
        ) {
            Text(
                if (arrastar) "Deslize para arrastar no computador" else "Deslize para mover o mouse\nToque para clicar, dois dedos para rolar",
                style = Texto.apoio, color = c.apoio, textAlign = TextAlign.Center, modifier = Modifier.padding(16.dp),
            )
        }
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Botao("Clicar", { clicar(false) }, Modifier.weight(1.6f), altura = 52.dp, linhas = 1)
            Botao("Direito", { clicar(true) }, Modifier.weight(1f), altura = 52.dp, linhas = 1, descricao = "Clicar com o botão direito")
        }
    }
}
