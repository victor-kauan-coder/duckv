package io.github.duckv.app.ui

import androidx.compose.foundation.isSystemInDarkTheme
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.Typography
import androidx.compose.material3.darkColorScheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.CompositionLocalProvider
import androidx.compose.runtime.Immutable
import androidx.compose.runtime.staticCompositionLocalOf
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.luminance
import androidx.compose.ui.text.TextStyle
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import io.github.duckv.app.R

// As cores saem da lagoa (Lagoa.kt): os neutros puxam para a agua, e o laranja do bico fica so para a acao
// principal e para o que pede voce. O cartao de pedido inverte o tema, para nao se perder na tela.
val Laranja = Color(0xFFFF8A3D)
val Tinta = Color(0xFF10272A)
val Creme = Color(0xFFF3F8F4)

@Immutable
data class Cores(
    val fundo: Color, // surface
    val superficie: Color, // surfaceContainerLow: campos e listas
    val elevada: Color, // surfaceContainerHigh
    val linha: Color, // outlineVariant
    val vazio: Color, // outline
    val texto: Color, // onSurface
    val apoio: Color, // onSurfaceVariant
    val realce: Color, // primary como texto
    val perigo: Color,
    val ok: Color,
    val invFundo: Color, // primaryContainer: o que precisa de voce
    val invTexto: Color,
    val invApoio: Color,
    val invLinha: Color,
    val escuro: Boolean,
    val primario: Color = Laranja,
    val noPrimario: Color = Color(0xFF2B1200),
    val cartao: Color = superficie, // surfaceContainer: cartoes tonais
    val cartaoAlto: Color = elevada, // surfaceContainerHighest
    val marcado: Color, // opcao escolhida: neutra, para nao confundir com "precisa de voce"
    val balao: Color, // o que voce escreveu na conversa
    val erroCont: Color = Color(0xFFFFDAD6),
    val noErroCont: Color = Color(0xFF410002),
)

private val Claro = Cores(
    fundo = Color(0xFFF1F6F3), superficie = Color(0xFFFFFFFF), elevada = Color(0xFFE4EEE9),
    linha = Color(0xFFC6D6D0), vazio = Color(0xFF6E8783), texto = Color(0xFF10272A), apoio = Color(0xFF47605F),
    realce = Color(0xFF9E4409), perigo = Color(0xFFA8261C), ok = Color(0xFF2B7A57),
    invFundo = Color(0xFF12302F), invTexto = Color(0xFFF3F8F4), invApoio = Color(0xFFA9C6BE), invLinha = Color(0xFF3B5F5A),
    escuro = false,
    primario = Laranja, noPrimario = Tinta,
    cartao = Color(0xFFE4EEE9), cartaoAlto = Color(0xFFD5E3DD), marcado = Color(0xFFD5E3DD), balao = Color(0xFFCDE5E2),
    erroCont = Color(0xFFFBE3DE), noErroCont = Color(0xFF6E1A14),
)
private val Escuro = Cores(
    fundo = Color(0xFF0B1A1F), superficie = Color(0xFF10242A), elevada = Color(0xFF1C393F),
    linha = Color(0xFF25444A), vazio = Color(0xFF7C9994), texto = Color(0xFFE8F1EC), apoio = Color(0xFFA3BCB7),
    realce = Color(0xFFFFA564), perigo = Color(0xFFFF9C8F), ok = Color(0xFF7CCBA0),
    invFundo = Color(0xFFF5E6CB), invTexto = Color(0xFF10272A), invApoio = Color(0xFF4D5F58), invLinha = Color(0xFFD8C49E),
    escuro = true,
    primario = Laranja, noPrimario = Tinta,
    cartao = Color(0xFF132A30), cartaoAlto = Color(0xFF1C393F), marcado = Color(0xFF1C393F), balao = Color(0xFF1D4A50),
    erroCont = Color(0xFF4A2320), noErroCont = Color(0xFFF9D2CB),
)

// Folhas, dialogos, menus e chips do Material tambem ganham os cantos em pixel.
private val Formas = androidx.compose.material3.Shapes(
    extraSmall = RoundedCornerShape(12.dp), small = RoundedCornerShape(14.dp), medium = RoundedCornerShape(20.dp), large = RoundedCornerShape(20.dp), extraLarge = RoundedCornerShape(28.dp),
)

val LocalCores = staticCompositionLocalOf { Claro }
val cores: Cores @Composable get() = LocalCores.current

// Atkinson Hyperlegible Next (Braille Institute): feita para nao confundir letra com letra, na tela inteira.
// A fonte de pixel mora so no logo.
@OptIn(androidx.compose.ui.text.ExperimentalTextApi::class)
val Ui = FontFamily(listOf(FontWeight.Normal, FontWeight.Medium, FontWeight.SemiBold, FontWeight.Bold).map {
    Font(R.font.atkinson, it, variationSettings = androidx.compose.ui.text.font.FontVariation.Settings(androidx.compose.ui.text.font.FontVariation.weight(it.weight)))
})
val Pixel = FontFamily(Font(R.font.pixelify_medium, FontWeight.Medium))
val Mono = FontFamily(Font(R.font.jetbrains_mono, FontWeight.Normal))

/** Escala tipografica do Material 3, com os nomes que o app ja usa. */
object Texto {
    val marca = TextStyle(fontFamily = Pixel, fontWeight = FontWeight.Medium, fontSize = 24.sp, lineHeight = 28.sp)
    val conta = TextStyle(fontFamily = Ui, fontWeight = FontWeight.SemiBold, fontSize = 18.sp, lineHeight = 24.sp)
    val numero = TextStyle(fontFamily = Ui, fontWeight = FontWeight.SemiBold, fontSize = 28.sp, lineHeight = 34.sp, letterSpacing = (-0.4).sp)
    val titulo = TextStyle(fontFamily = Ui, fontWeight = FontWeight.SemiBold, fontSize = 19.sp, lineHeight = 24.sp)
    val tela = TextStyle(fontFamily = Ui, fontWeight = FontWeight.SemiBold, fontSize = 22.sp, lineHeight = 28.sp, letterSpacing = (-0.2).sp)
    val saudacao = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Bold, fontSize = 25.sp, lineHeight = 29.sp, letterSpacing = (-0.3).sp)
    val leitura = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Normal, fontSize = 16.5.sp, lineHeight = 25.sp)
    val secao = TextStyle(fontFamily = Ui, fontWeight = FontWeight.SemiBold, fontSize = 14.5.sp, lineHeight = 20.sp)
    val corpo = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Normal, fontSize = 16.5.sp, lineHeight = 24.sp)
    val rotulo = TextStyle(fontFamily = Ui, fontWeight = FontWeight.SemiBold, fontSize = 15.sp, lineHeight = 20.sp)
    val apoio = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Normal, fontSize = 15.sp, lineHeight = 20.sp)
    val pequeno = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Normal, fontSize = 13.sp, lineHeight = 17.sp)
    val codigo = TextStyle(fontFamily = Mono, fontSize = 13.sp, lineHeight = 19.sp)
}

// Texto legivel em cima da cor de uma conta.
fun sobre(c: Color) = if (c.luminance() > 0.33f) Tinta else Creme

@Composable
fun TemaClaudeV(tema: String, conteudo: @Composable () -> Unit) {
    val escuro = when (tema) {
        "claro" -> false
        "escuro" -> true
        else -> isSystemInDarkTheme()
    }
    val c = if (escuro) Escuro else Claro
    val esquema = if (escuro) {
        darkColorScheme(
            primary = c.primario, onPrimary = c.noPrimario, primaryContainer = c.invFundo, onPrimaryContainer = c.invTexto,
            secondary = c.realce, onSecondary = c.noPrimario, secondaryContainer = c.elevada, onSecondaryContainer = c.texto,
            background = c.fundo, onBackground = c.texto, surface = c.fundo, onSurface = c.texto,
            surfaceVariant = c.cartaoAlto, onSurfaceVariant = c.apoio, outline = c.vazio, outlineVariant = c.linha,
            error = c.perigo, errorContainer = c.erroCont, onErrorContainer = c.noErroCont,
            surfaceContainerLowest = Color(0xFF081418), surfaceContainerLow = c.superficie, surfaceContainer = c.cartao,
            surfaceContainerHigh = c.elevada, surfaceContainerHighest = c.cartaoAlto,
            inverseSurface = c.texto, inverseOnSurface = c.fundo, inversePrimary = Claro.realce,
        )
    } else {
        lightColorScheme(
            primary = c.primario, onPrimary = c.noPrimario, primaryContainer = c.invFundo, onPrimaryContainer = c.invTexto,
            secondary = c.realce, onSecondary = Color.White, secondaryContainer = c.marcado, onSecondaryContainer = c.texto,
            background = c.fundo, onBackground = c.texto, surface = c.fundo, onSurface = c.texto,
            surfaceVariant = c.cartaoAlto, onSurfaceVariant = c.apoio, outline = c.vazio, outlineVariant = c.linha,
            error = c.perigo, errorContainer = c.erroCont, onErrorContainer = c.noErroCont,
            surfaceContainerLowest = Color.White, surfaceContainerLow = c.superficie, surfaceContainer = c.cartao,
            surfaceContainerHigh = c.elevada, surfaceContainerHighest = c.cartaoAlto,
            inverseSurface = Escuro.cartao, inverseOnSurface = Escuro.texto, inversePrimary = Escuro.realce,
        )
    }
    val tipos = Typography(
        titleLarge = Texto.titulo, titleMedium = Texto.conta, titleSmall = Texto.secao,
        bodyLarge = Texto.corpo, bodyMedium = Texto.apoio, bodySmall = Texto.pequeno,
        labelLarge = Texto.rotulo, labelMedium = Texto.pequeno.copy(fontWeight = FontWeight.Medium),
        labelSmall = Texto.pequeno.copy(fontSize = 12.sp, fontWeight = FontWeight.Medium),
        headlineSmall = Texto.numero.copy(fontSize = 24.sp, lineHeight = 32.sp),
    )
    CompositionLocalProvider(LocalCores provides c) {
        MaterialTheme(colorScheme = esquema, typography = tipos, shapes = Formas, content = conteudo)
    }
}
