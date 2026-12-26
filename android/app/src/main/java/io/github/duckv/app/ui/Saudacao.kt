package io.github.duckv.app.ui

import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.duckv.app.Conta
import io.github.duckv.app.Estado
import java.util.Calendar

/** Sol de dia. */
private val SOL = listOf(
    "....#....",
    ".#.....#.",
    "...###...",
    "..#####..",
    "#.#####.#",
    "..#####..",
    "...###...",
    ".#.....#.",
    "....#....",
)

/** Lua de noite, com duas estrelinhas. */
private val LUA = listOf(
    "..####..o",
    ".###.....",
    "###......",
    "###....o.",
    "###......",
    "###......",
    ".###.....",
    "..####...",
)

private data class Periodo(val oi: String, val noite: Boolean, val madrugada: Boolean)

private fun periodo(agora: Long): Periodo {
    val h = Calendar.getInstance().apply { timeInMillis = agora }.get(Calendar.HOUR_OF_DAY)
    return when (h) {
        in 5..11 -> Periodo("Bom dia", noite = false, madrugada = false)
        in 12..17 -> Periodo("Boa tarde", noite = false, madrugada = false)
        in 18..23 -> Periodo("Boa noite", noite = true, madrugada = false)
        else -> Periodo("Boa noite", noite = true, madrugada = true)
    }
}

// Fileiras de nuvem, em pixels.
private val NUVEM_DO_CEU = listOf("...####.....", ".########...", "############")

private data class Ceu(val alto: Color, val baixo: Color, val texto: Color)

private fun ceu(hora: Int, escuro: Boolean): Ceu = when {
    hora < 5 || hora >= 18 -> Ceu(Color(0xFF1A2140), Color(0xFF41406B), Creme)
    hora < 8 -> if (escuro) Ceu(Color(0xFF4A3247), Color(0xFF7A4E48), Creme) else Ceu(Color(0xFFF3BFA6), Color(0xFFFBE7CB), Tinta)
    hora < 16 -> if (escuro) Ceu(Color(0xFF1D3D4E), Color(0xFF33626B), Creme) else Ceu(Color(0xFF9FD0E6), Color(0xFFE0F1EC), Tinta)
    else -> if (escuro) Ceu(Color(0xFF54302F), Color(0xFF86533A), Creme) else Ceu(Color(0xFFEDA283), Color(0xFFF9DBA9), Tinta)
}

/** Ceu em faixas, astro, nuvens ou estrelas e dois morros na cor da conta: tudo na mesma grade de pixels. */
@Composable
private fun Paisagem(ceu: Ceu, cor: Color, noite: Boolean, modifier: Modifier) {
    Canvas(modifier) {
        val u = kotlin.math.round(4.dp.toPx()) // inteiro: sem frestas entre os pixels
        val colunas = kotlin.math.ceil(size.width / u).toInt()
        val linhas = kotlin.math.ceil(size.height / u).toInt()
        val ponto = { x: Int, y: Int, w: Int, h: Int, q: Color -> drawRect(q, Offset(x * u, y * u), Size(w * u, h * u)) }
        val faixas = 7
        for (f in 0 until faixas) {
            val y0 = linhas * f / faixas
            ponto(0, y0, colunas, linhas * (f + 1) / faixas - y0, lerp(ceu.alto, ceu.baixo, f / (faixas - 1f)))
        }
        val desenho = { d: List<String>, x0: Int, y0: Int, q: Color -> d.forEachIndexed { y, l -> l.forEachIndexed { x, ch -> if (ch == '#') ponto(x0 + x, y0 + y, 1, 1, q) } } }
        desenho(if (noite) LUA else SOL, colunas - 14, 4, if (noite) Color(0xFFF2E3A6) else Color(0xFFFFC94D))
        if (noite) for (i in 0 until 16) ponto((i * 37 + 11) % colunas, (i * 13 + 3) % (linhas * 3 / 5), 1, 1, Creme.copy(alpha = if (i % 3 == 0) 0.8f else 0.4f))
        else {
            desenho(NUVEM_DO_CEU, colunas * 5 / 9, linhas / 2 - 3, Color.White.copy(alpha = 0.5f))
            desenho(NUVEM_DO_CEU, colunas / 12, linhas / 2 + 2, Color.White.copy(alpha = 0.35f))
        }
        for (x in 0 until colunas) {
            val longe = (9 + 4 * kotlin.math.sin(x * 0.085 + 0.6) + 2 * kotlin.math.sin(x * 0.21)).toInt()
            ponto(x, linhas - longe, 1, longe, lerp(cor, ceu.baixo, 0.62f))
            val perto = (6 + 2.5 * kotlin.math.sin(x * 0.06 + 3.4)).toInt()
            ponto(x, linhas - perto, 1, perto, lerp(cor, ceu.baixo, 0.34f))
        }
        // o chao onde o pato pisa, com tufos na borda
        val chao = lerp(cor, Color.Black, 0.3f)
        ponto(0, linhas - 2, colunas, 2, chao)
        for (x in 0 until colunas step 7) ponto(x + x % 3, linhas - 3, 1, 1, chao)
    }
}

/** A cena da conta: cumprimenta conforme a hora, diz como o bando esta, e o pato da conta vive nela. */
@Composable
fun Cena(e: Estado, conta: Conta, agora: Long, pato: String, modifier: Modifier = Modifier) {
    val c = cores
    val p = periodo(agora)
    val cor = Color(conta.cor)
    val ceu = ceu(Calendar.getInstance().apply { timeInMillis = agora }.get(Calendar.HOUR_OF_DAY), c.escuro)
    // O nome vem do e-mail da primeira conta logada ("maria.silva@..." vira "Maria").
    val nome = e.contas.firstNotNullOfOrNull { it.email?.takeIf { m -> '@' in m } }
        ?.substringBefore('@')?.split('.', '_', '-')?.firstOrNull()?.takeIf { it.length in 2..16 && it.all(Char::isLetter) }
        ?.replaceFirstChar { it.uppercase() }
    val vivas = e.sessoes.filter { it.viva && !it.login }
    val trabalhando = vivas.count { it.status == "working" }
    val pedindo = e.contas.filter { ct -> vivas.any { it.conta == ct.id && it.precisa } }

    val frase = when {
        pedindo.size == 1 -> "${pedindo[0].nome} precisa de você."
        pedindo.size > 1 -> "${pedindo.size} contas precisam de você."
        trabalhando > 0 && p.madrugada -> "Ainda acordado? O bando segue trabalhando em ${sessoes(trabalhando)}."
        trabalhando > 0 -> "Seus patinhos estão trabalhando em ${sessoes(trabalhando)}."
        p.madrugada -> "Ainda acordado? Tudo quieto por aqui. Bom descanso."
        vivas.isNotEmpty() -> "Tudo pronto, esperando você."
        p.oi == "Bom dia" -> "Que tal começar o dia abrindo uma sessão?"
        p.noite -> "Tudo tranquilo. O bando descansa."
        else -> "Tudo calmo por aqui."
    }

    Box(modifier.fillMaxWidth().clip(RoundedCornerShape(28.dp))) {
        Paisagem(ceu, cor, p.noite, Modifier.matchParentSize())
        Column {
            Column(Modifier.padding(start = 20.dp, end = 64.dp, top = 16.dp)) {
                Text(if (nome != null) "${p.oi}, $nome" else p.oi, style = Texto.saudacao, color = ceu.texto, maxLines = 1, overflow = TextOverflow.Ellipsis)
                Text(frase, style = Texto.apoio.copy(fontWeight = FontWeight.Medium), color = ceu.texto, maxLines = 2, overflow = TextOverflow.Ellipsis, modifier = Modifier.padding(top = 2.dp))
            }
            Box(Modifier.fillMaxWidth().height(92.dp).padding(horizontal = 12.dp), contentAlignment = Alignment.BottomCenter) {
                Pato(estadoDaConta(e, conta, agora).bicho, pato, cor, Modifier.fillMaxWidth().height(76.dp).padding(bottom = 7.dp), andar = true, tipo = conta.pato)
            }
        }
    }
}

private fun sessoes(n: Int) = if (n == 1) "1 sessão" else "$n sessões"
