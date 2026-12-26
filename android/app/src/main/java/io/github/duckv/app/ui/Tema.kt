package io.github.duckv.app.ui

import androidx.compose.foundation.isSystemInDarkTheme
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
import androidx.compose.ui.unit.sp
import io.github.duckv.app.R

// A mesma paleta da janela do computador e da pagina do celular (app/style.css): neutros quentes de papel,
// um barro so para a acao principal e para o que pede voce, e o resto em tinta.
val Laranja = Color(0xFFD97757)
val Tinta = Color(0xFF1F1E1D)
val Creme = Color(0xFFFAF9F5)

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
    fundo = Color(0xFFFAF9F5), superficie = Color(0xFFFFFFFF), elevada = Color(0xFFF0EEE6),
    linha = Color(0xFFE0DDD2), vazio = Color(0xFF87847A), texto = Color(0xFF1A1918), apoio = Color(0xFF5B5953),
    realce = Color(0xFF9C4526), perigo = Color(0xFFA3271F), ok = Color(0xFF3F7A43),
    invFundo = Color(0xFFF6E7DF), invTexto = Color(0xFF2B1A13), invApoio = Color(0xFF6B4B3D), invLinha = Color(0xFFE3BFAE),
    escuro = false,
    primario = Color(0xFFB5522F), noPrimario = Color(0xFFFFFFFF),
    cartao = Color(0xFFF3F1E9), cartaoAlto = Color(0xFFE9E6DC), marcado = Color(0xFFE9E6DC), balao = Color(0xFFF0EEE6),
    erroCont = Color(0xFFFBE6E3), noErroCont = Color(0xFF6E1A14),
)
private val Escuro = Cores(
    fundo = Color(0xFF262624), superficie = Color(0xFF1F1E1D), elevada = Color(0xFF3A3937),
    linha = Color(0xFF3F3E3A), vazio = Color(0xFF8F8D84), texto = Color(0xFFF5F4EF), apoio = Color(0xFFC2C0B6),
    realce = Color(0xFFEB9A7C), perigo = Color(0xFFF0938A), ok = Color(0xFF8CC08A),
    invFundo = Color(0xFF43302A), invTexto = Color(0xFFF9ECE6), invApoio = Color(0xFFDCB9AA), invLinha = Color(0xFF7C4F3E),
    escuro = true,
    primario = Color(0xFFD97757), noPrimario = Color(0xFF1F1412),
    cartao = Color(0xFF30302E), cartaoAlto = Color(0xFF3D3C39), marcado = Color(0xFF3D3C39), balao = Color(0xFF141413),
    erroCont = Color(0xFF4A2320), noErroCont = Color(0xFFF7CFCA),
)

val LocalCores = staticCompositionLocalOf { Claro }
val cores: Cores @Composable get() = LocalCores.current

// Roboto, a letra do sistema, nos controles. A fonte de pixel mora so no V do logo e no pato.
val Ui = FontFamily.Default
// A serifa do sistema (Noto Serif): o cumprimento, o titulo das telas e o que o agente responde.
val Serifa = FontFamily.Serif
val Pixel = FontFamily(Font(R.font.pixelify_medium, FontWeight.Medium))
val Mono = FontFamily(Font(R.font.jetbrains_mono, FontWeight.Normal))

/** Escala tipografica do Material 3, com os nomes que o app ja usa. */
object Texto {
    val marca = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Medium, fontSize = 22.sp, lineHeight = 28.sp)
    val conta = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Medium, fontSize = 16.sp, lineHeight = 24.sp, letterSpacing = 0.15.sp)
    val numero = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Normal, fontSize = 28.sp, lineHeight = 36.sp)
    val titulo = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Normal, fontSize = 22.sp, lineHeight = 28.sp)
    val tela = TextStyle(fontFamily = Serifa, fontWeight = FontWeight.Normal, fontSize = 22.sp, lineHeight = 28.sp)
    val saudacao = TextStyle(fontFamily = Serifa, fontWeight = FontWeight.Normal, fontSize = 26.sp, lineHeight = 32.sp, letterSpacing = (-0.2).sp)
    val leitura = TextStyle(fontFamily = Serifa, fontWeight = FontWeight.Normal, fontSize = 16.5.sp, lineHeight = 26.sp)
    val secao = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Medium, fontSize = 14.sp, lineHeight = 20.sp, letterSpacing = 0.1.sp)
    val corpo = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Normal, fontSize = 16.sp, lineHeight = 24.sp, letterSpacing = 0.1.sp)
    val rotulo = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Medium, fontSize = 14.sp, lineHeight = 20.sp, letterSpacing = 0.1.sp)
    val apoio = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Normal, fontSize = 14.sp, lineHeight = 20.sp, letterSpacing = 0.25.sp)
    val pequeno = TextStyle(fontFamily = Ui, fontWeight = FontWeight.Normal, fontSize = 12.sp, lineHeight = 16.sp, letterSpacing = 0.4.sp)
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
            surfaceContainerLowest = Color(0xFF1A1918), surfaceContainerLow = c.superficie, surfaceContainer = c.cartao,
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
        labelLarge = Texto.rotulo, labelMedium = Texto.pequeno.copy(fontWeight = FontWeight.Medium, letterSpacing = 0.5.sp),
        labelSmall = Texto.pequeno.copy(fontSize = 11.sp, fontWeight = FontWeight.Medium, letterSpacing = 0.5.sp),
        headlineSmall = Texto.numero.copy(fontSize = 24.sp, lineHeight = 32.sp),
    )
    CompositionLocalProvider(LocalCores provides c) {
        MaterialTheme(colorScheme = esquema, typography = tipos, content = conteudo)
    }
}
