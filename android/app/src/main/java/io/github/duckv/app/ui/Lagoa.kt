package io.github.duckv.app.ui

import android.graphics.Bitmap
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.State
import androidx.compose.runtime.produceState
import androidx.compose.runtime.remember
import androidx.compose.runtime.withFrameMillis
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.FilterQuality
import androidx.compose.ui.graphics.asImageBitmap
import androidx.compose.ui.graphics.drawscope.DrawScope
import androidx.compose.ui.graphics.lerp
import androidx.compose.ui.graphics.toArgb
import androidx.compose.ui.unit.Dp
import androidx.compose.ui.unit.IntSize
import androidx.compose.ui.unit.dp
import kotlinx.coroutines.delay
import java.util.Calendar
import kotlin.math.floor
import kotlin.math.roundToInt
import kotlin.math.sin

// A lagoa: a paisagem do inicio, numa grade de pixels (1 pixel = 3 dp).
// Ela e um medidor: cada conta e uma comporta, e o nivel da agua e o que resta do limite de 5 horas. O pato boia
// nele; trabalhando, nada; pedindo voce, sobe no cais; sem limite, dorme no fundo seco. O ceu segue a hora.

/** So a lagoa e os patos sao em pixel: o que se toca e se le tem canto redondo. */
val FormaCartao = RoundedCornerShape(20.dp)
val FormaBotao = RoundedCornerShape(14.dp)

class Paisagem internal constructor(
    internal val ceu: List<Color>, internal val longe: Color, internal val perto: Color, internal val mato: Color,
    internal val agua: List<Color>, internal val brilho: Color, internal val astro: Color, internal val pedra: Color, internal val junta: Color,
    internal val madeira: Color, internal val sombra: Color, internal val nuvem: Color,
    /** O que se le em cima do ceu. */
    val texto: Color, val noite: Boolean = false,
) {
    internal fun rumoA(o: Paisagem, f: Float) = Paisagem(
        ceu.zip(o.ceu) { a, b -> lerp(a, b, f) }, lerp(longe, o.longe, f), lerp(perto, o.perto, f), lerp(mato, o.mato, f), agua.zip(o.agua) { a, b -> lerp(a, b, f) },
        lerp(brilho, o.brilho, f), astro, lerp(pedra, o.pedra, f), lerp(junta, o.junta, f), lerp(madeira, o.madeira, f), lerp(sombra, o.sombra, f), lerp(nuvem, o.nuvem, f), o.texto,
    )
}

private fun cor(h: Long) = Color(0xFF000000 or h)
private fun lista(vararg h: Long) = h.map(::cor)
private val Noite = Paisagem(lista(0x0B1533, 0x152450, 0x233A6B, 0x3A5784), cor(0x22395F), cor(0x15293F), cor(0x0F2030), lista(0x4C8FA8, 0x23607C, 0x17485F, 0x0F3448), cor(0xBFE3EA), cor(0xF4E9BE), cor(0x2B3F4E), cor(0x22333F), cor(0x6B5444), cor(0x4A392F), cor(0x2C4470), cor(0xF3F8F4), noite = true)
private val Aurora = Paisagem(lista(0x93A2D0, 0xC0A0C4, 0xF3B09A, 0xFFDDA8), cor(0x8E7FA6), cor(0x4F6B7A), cor(0x2F4F55), lista(0xFFD3AE, 0x7FB0B8, 0x3F8391, 0x276272), cor(0xFFF1D6), cor(0xFFF0B8), cor(0x5E6C74), cor(0x4C5962), cor(0x9A7454), cor(0x6C4E3B), cor(0xFFD2BC), cor(0x10272A))
private val Dia = Paisagem(lista(0x5FB4DC, 0x86CCE6, 0xB1E0EA, 0xDDF2EA), cor(0x8CC3BC), cor(0x5FA486), cor(0x3C7F62), lista(0xB9ECE4, 0x4FB3B5, 0x2B8E99, 0x1C6D7C), cor(0xF2FFFB), cor(0xFFE27A), cor(0x7C9095), cor(0x687C82), cor(0xB98A5C), cor(0x87603F), cor(0xF7FDFB), cor(0x10272A))
private val Tarde = Paisagem(lista(0x2E3A75, 0x74427F, 0xC05468, 0xFFB066), cor(0x74476F), cor(0x483B5F), cor(0x292E49), lista(0xFFC08A, 0xB96F7E, 0x6A5480, 0x3C3D66), cor(0xFFE8C2), cor(0xFFE3A0), cor(0x5E5670), cor(0x4D465E), cor(0x9C6A50), cor(0x6B4639), cor(0xE0707A), cor(0xF3F8F4))

// Nas cores do Claude o ceu nao segue a hora: papel e barro no claro, brasa no escuro, e a agua azul para o nivel saltar.
private val Papel = Paisagem(lista(0xF5F1E8, 0xF3EADD, 0xF1E0CF, 0xEFD3BC), cor(0xE3BBA2), cor(0xCC9477), cor(0x9C6A52), lista(0xD3E2EF, 0x8DB2D6, 0x6A9BCC, 0x4A79A8), cor(0xFFFFFF), cor(0xD97757), cor(0xB9B2A2), cor(0xA39C8C), cor(0xA9805F), cor(0x7A5940), cor(0xFFFFFF), Tinta)
private val Brasa = Paisagem(lista(0x1F1E1D, 0x292624, 0x3B2D27, 0x57392D), cor(0x4A342B), cor(0x35271F), cor(0x251D18), lista(0x7FA6CC, 0x456B92, 0x33526F, 0x243C54), cor(0xD3E2EF), cor(0xF0D9B5), cor(0x45423C), cor(0x37342F), cor(0x7A5C48), cor(0x4F3C30), cor(0x5A5248), Creme, noite = true)

/** O ceu da hora de agora. No tema escuro, o dia tambem escurece: nada de clarao na tela. */
fun paisagem(agora: Long, c: Cores): Paisagem {
    if (c.claude) return if (c.escuro) Brasa else Papel
    val p = when (Calendar.getInstance().apply { timeInMillis = agora }.get(Calendar.HOUR_OF_DAY)) {
        in 5..7 -> Aurora
        in 8..16 -> Dia
        in 17..18 -> Tarde
        else -> Noite
    }
    return if (c.escuro && !p.noite) p.rumoA(Noite, 0.68f) else p
}

/** Uma conta na lagoa: quanto do limite ja foi (0 a 100), o que ela faz e quem e o pato. */
data class Comporta(val uso: Double, val estado: String, val tipo: String?)

private val BAYER = arrayOf(intArrayOf(0, 8, 2, 10), intArrayOf(12, 4, 14, 6), intArrayOf(3, 11, 1, 9), intArrayOf(15, 7, 13, 5))
private fun ponto(x: Int, y: Int) = (BAYER[y and 3][x and 3] + 0.5f) / 16
private val Contorno = cor(0x1C2A2C).toArgb()

/** A tela de pixels: uma imagem pequena que o Canvas amplia sem borrar. */
private class Tela(val w: Int, val h: Int) {
    val px = IntArray(w * h)
    private val bmp = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888)
    fun p(x: Int, y: Int, c: Int) { if (x in 0 until w && y in 0 until h) px[y * w + x] = c }
    fun r(x: Int, y: Int, l: Int, a: Int, c: Int) { for (j in y until y + a) for (i in x until x + l) p(i, j, c) }
    fun imagem() = bmp.apply { setPixels(px, 0, w, 0, 0, w, h) }.asImageBitmap()

    fun pato(x: Int, y: Int, tp: TipoPato, esquerda: Boolean, estado: String, t: Int, pes: Boolean) {
        val dorme = estado == "dorme" || estado == "cansado"
        val pisca = dorme || t % 37 == 0
        val abre = estado == "pede" && (t / 3) % 2 == 0
        fun cel(cx: Int, cy: Int, c: Int) = p(if (esquerda) x + 15 - cx else x + cx, y + cy, c)
        val contorno = tp.contorno?.toArgb() ?: Contorno
        for ((cx, cy, ch) in CELULAS) when (ch) {
            'O', 'o', 'T' -> cel(cx, cy, contorno)
            'B' -> cel(cx, cy, (if (cy < 4) tp.cabeca ?: tp.penas else tp.penas).toArgb())
            'b', 't' -> cel(cx, cy, tp.penas.toArgb())
            'w' -> cel(cx, if (estado == "pede" && (t / 2) % 2 == 0) cy - 1 else cy, tp.asa.toArgb())
            'k' -> cel(cx, cy, tp.bico.toArgb())
            'q' -> cel(cx, if (abre) cy + 1 else cy, Contorno)
            'e' -> cel(cx, cy, if (pisca) (tp.cabeca ?: tp.penas).toArgb() else Contorno)
            else -> if (pes) cel(cx, cy, tp.pes.toArgb())
        }
        if (dorme) {
            cel(10, 2, Contorno); cel(11, 2, Contorno)
            val sobe = (t / 6) % 4
            if (sobe < 3) for ((zx, zy) in SONO) cel(zx, zy - sobe, cor(0xF3F8F4).toArgb())
        }
        if (estado == "pede" && t % 8 < 5) for (k in intArrayOf(-6, -5, -4, -2)) { cel(11, k, Laranja.toArgb()); cel(12, k, Laranja.toArgb()) }
    }

    /** Agua em faixas pontilhadas de [topo] ate [fim]; quem trabalha faz onda. */
    fun agua(x0: Int, x1: Int, topo: Int, fim: Int, a: IntArray, t: Int, fase: Int, onda: Boolean) {
        val fundo = (fim - topo - 1).coerceAtLeast(1)
        for (x in x0 until x1) {
            for (y in topo until fim) {
                val f = ((y - topo).toFloat() / fundo).coerceAtMost(1f) * 2
                val k = 1 + floor(f).toInt().coerceAtMost(1)
                p(x, y, a[if (f - floor(f) > ponto(x, y)) k + 1 else k])
            }
            val o = (sin(x * 0.5 + t * (if (onda) 0.5 else 0.2) + fase) * (if (onda) 1.0 else 0.6)).roundToInt()
            p(x, topo + minOf(o, 0), a[0])
            if (o < 0) p(x, topo, a[1])
        }
    }

    /** A barriga some na agua, com o reflexo embaixo e a esteira de quem nada. */
    fun mergulhar(x: Int, nivel: Int, a: IntArray, brilho: Int, esquerda: Boolean, nada: Boolean, t: Int, pista: IntRange = 0 until w) {
        for (i in x until x + 16) if ((i + nivel) and 1 == 0) p(i, nivel, a[0]) else p(i, nivel + 1, a[1])
        r(x + 1, nivel + 2, 14, 1, a[1]); r(x + 3, nivel + 3, 10, 1, a[2])
        if (nada) for (k in 0 until 4) { val d = 2 + k * 3 + (t / 2) % 3; val e = if (esquerda) x + 14 + d else x - d; if (e in pista) r(e, nivel + k % 2, 2, 1, brilho) }
    }
}

private fun IntRange.vaiEVolta(t: Int): Pair<Int, Boolean> {
    val n = (last - first).coerceAtLeast(1)
    val k = Math.floorMod(t, n * 2)
    return if (k < n) first + k to false else first + n * 2 - k to true
}

private fun Tela.lagoa(p: Paisagem, contas: List<Comporta>, t: Int, livre: Int, comPato: Boolean) {
    val cais = h - 32
    val horizonte = cais - 3
    val ceu = IntArray(p.ceu.size) { p.ceu[it].toArgb() }
    val a = IntArray(p.agua.size) { p.agua[it].toArgb() }
    val brilho = p.brilho.toArgb()
    for (y in 0 until horizonte) {
        val f = y.toFloat() / horizonte * (ceu.size - 1)
        val i = f.toInt().coerceAtMost(ceu.size - 2)
        val m = (f - i - 0.5f) * 1.9f + 0.5f
        for (x in 0 until w) p(x, y, ceu[if (m > ponto(x, y)) i + 1 else i])
    }
    // o astro fica a direita, embaixo dos botoes; [livre] e ate onde vai o titulo, que nao tem estrela nem nuvem
    val ax = w - 20
    val ay = horizonte - 21
    if (p.noite) for (i in 0 until w / 3) {
        val x = (i * 47 + 13) % w
        val y = (i * 29 + 5) % (horizonte - 12)
        if (y in 14 until 50 && x < livre) continue
        p(x, y, (if (i % 5 == 0) p.astro else p.nuvem).toArgb())
        if (i % 11 == 0) { val c = if ((t / 9 + i) % 3 == 0) p.brilho else p.nuvem; r(x - 1, y, 3, 1, c.toArgb()); r(x, y - 1, 1, 3, c.toArgb()); p(x, y, p.texto.toArgb()) }
    }
    for (y in -7..7) for (x in -7..7) if (x * x + y * y <= 50 && !(p.noite && (x - 3) * (x - 3) + (y + 2) * (y + 2) < 41)) p(ax + x, ay + y, p.astro.toArgb())
    if (!p.noite) for ((ini, y, v) in listOf(Triple(0, horizonte - 9, 26), Triple(w / 2, horizonte - 26, 41))) {
        val x = Math.floorMod(ini + t / v + w * 2 / 3, w + 20) - 16
        if (y < 50 && x < livre) continue
        r(x + 3, y, 5, 1, p.nuvem.toArgb()); r(x + 1, y + 1, 10, 1, p.nuvem.toArgb()); r(x, y + 2, 14, 1, p.nuvem.toArgb()); r(x + 2, y + 3, 9, 1, p.nuvem.toArgb())
    }
    for (x in 0 until w) {
        val l = (9 + 4 * sin(x * .07 + .8) + 2.5 * sin(x * .19)).roundToInt()
        r(x, horizonte - l, 1, l + 3, p.longe.toArgb())
        val b = (5 + 2.5 * sin(x * .055 + 3.1) + 1.5 * sin(x * .23 + 1)).roundToInt()
        r(x, horizonte - b, 1, b + 3, p.perto.toArgb())
        if (x % 3 != 1) { val g = 2 + (x * 7) % 5; r(x, horizonte - g + 2, 1, g, p.mato.toArgb()) }
    }
    // taboas na margem
    for (x in intArrayOf(4, 7, 9, w - 6, w - 10, w * 45 / 100, w * 45 / 100 + 3)) { val g = 9 + (x * 5) % 6; r(x, horizonte - g + 2, 1, g, p.mato.toArgb()); r(x, horizonte - g - 2, 1, 4, p.sombra.toArgb()) }

    val n = contas.size
    fun borda(i: Int) = (i * w / n.toFloat()).roundToInt()
    fun nivel(c: Comporta) = if (c.uso >= 100) h - 4 else (cais + 6 + (h - cais - 12) * c.uso.coerceAtLeast(0.0) / 100).roundToInt()
    val limo = lerp(p.junta, p.mato, 0.45f).toArgb()
    val pedra = p.pedra.toArgb()
    val junta = p.junta.toArgb()
    contas.forEachIndexed { i, c ->
        val x0 = borda(i)
        val x1 = borda(i + 1)
        val nv = nivel(c)
        for (y in cais until h) for (x in x0 until x1) {
            val fiada = (y - cais) / 5
            // limo onde a agua ja esteve
            p(x, y, if (y in cais + 4 until nv && ponto(x, y) < .22f) limo else if ((y - cais) % 5 == 4 || (x + fiada % 2 * 5) % 11 == 0) junta else pedra)
        }
        for (q in 1..3) r(x1 - 7, cais + 6 + (h - cais - 12) * q / 4, 4, 1, cor(0xE9E2C8).toArgb())
        agua(x0, x1, nv, h, a, t, i * 2, c.estado == "trabalha" || c.estado == "festa")
        if (c.uso < 100) for (k in 0 until 4) {
            val y = nv + 5 + k * 6
            if (y < h - 2) r(x0 + 4 + Math.floorMod(k * 13 + i * 7 + t / 5 * (if (k % 2 == 0) 1 else -1), (x1 - x0 - 11).coerceAtLeast(1)), y, 3 + k % 3, 1, a[1])
        }
    }
    val claro = lerp(p.madeira, Color.White, 0.25f).toArgb()
    r(0, cais, w, 1, claro); r(0, cais + 1, w, 2, p.madeira.toArgb()); r(0, cais + 3, w, 1, p.sombra.toArgb())
    for (x in 5 until w step 9) r(x, cais + 1, 1, 2, p.sombra.toArgb())
    for (i in 0..n) {
        val x = (borda(i) - 1).coerceIn(0, w - 3)
        r(x, cais - 3, 1, h, claro); r(x + 1, cais - 3, 1, h, p.madeira.toArgb()); r(x + 2, cais - 3, 1, h, p.sombra.toArgb()); r(x, cais - 4, 3, 1, p.sombra.toArgb())
    }
    if (comPato) contas.forEachIndexed { i, c ->
        val x0 = borda(i) + 3
        val folga = (borda(i + 1) - 3 - x0 - 16).coerceAtLeast(0)
        val nv = nivel(c)
        val tp = tipoPato(c.tipo)
        val seco = c.uso >= 100
        when {
            c.estado == "pede" -> pato(x0 + folga / 2, cais - 12, tp, i % 2 == 1, "pede", t, pes = true)
            seco -> pato(x0 + folga / 2, h - 12, tp, i % 2 == 1, "cansado", t, pes = false)
            else -> {
                val nada = c.estado == "trabalha" || c.estado == "festa"
                val (x, esq) = if (nada) (x0..x0 + folga).vaiEVolta(t / 2 + i * 11) else x0 + folga / 2 to (i % 2 == 1)
                val sobe = if ((t / 7 + i) % 2 == 0) 0 else 1
                pato(x, nv - 8 + sobe, tp, esq, c.estado, t, pes = false)
                mergulhar(x, nv, a, brilho, esq, nada, t, x0..x0 + folga + 14)
            }
        }
    }
}

/** Uma lagoa do tamanho de um cartao: o mesmo medidor do inicio, com os patos de [contas] dividindo a agua. */
@Composable
fun MiniLagoa(contas: List<Comporta>, comPato: Boolean, modifier: Modifier = Modifier) {
    val c = cores
    val p = remember(c) { paisagem(System.currentTimeMillis(), c) }
    PixelsVivos(modifier, compasso(contas.any { it.estado == "trabalha" })) { t ->
        val ceu = IntArray(p.ceu.size) { p.ceu[it].toArgb() }
        val a = IntArray(p.agua.size) { p.agua[it].toArgb() }
        val seco = contas.all { it.uso >= 100 }
        val nv = if (seco) h - 3 else (11 + (h - 16) * contas.minOf { it.uso }.coerceIn(0.0, 100.0) / 100).roundToInt()
        for (y in 0 until h) {
            val f = y.toFloat() / h * (ceu.size - 1)
            val i = f.toInt().coerceAtMost(ceu.size - 2)
            for (x in 0 until w) p(x, y, ceu[if (f - i > ponto(x, y)) i + 1 else i])
        }
        for (x in 0 until w) {
            val l = (h - 12 + 2.5 * sin(x * .13 + .8)).roundToInt()
            r(x, l, 1, h - l, p.longe.toArgb())
        }
        agua(0, w, nv, h, a, t, 0, contas.any { it.estado == "trabalha" })
        if (comPato) contas.forEachIndexed { i, ct ->
            val folga = (w - 4 - 16).coerceAtLeast(0)
            val lugar = if (contas.size == 1) folga / 2 else folga * i / (contas.size - 1)
            // sozinho, quem foi escolhido nada de um lado ao outro
            val (x, esq) = if (ct.estado == "trabalha" && contas.size == 1) (2..2 + folga).vaiEVolta(t / 2 + folga / 2) else 2 + lugar to false
            if (seco) pato(x, h - 12, tipoPato(ct.tipo), esq, "cansado", t, pes = false)
            else {
                pato(x, nv - 8 + (t / 7 + i) % 2, tipoPato(ct.tipo), esq, ct.estado, t, pes = false)
                mergulhar(x, nv, a, p.brilho.toArgb(), esq, ct.estado == "trabalha" && contas.size == 1, t)
            }
        }
    }
}

/** O compasso da agua: 8 quadros por segundo, parado fora da tela e com as animacoes desligadas. */
@Composable
private fun compasso(anda: Boolean): State<Int> {
    val liga = anda && !semMovimento()
    return produceState(1, liga) {
        while (liga) {
            withFrameMillis { }
            delay(110)
            value++
        }
    }
}

@Composable
private fun PixelsVivos(modifier: Modifier, t: State<Int>, pintar: Tela.(Int) -> Unit) {
    val guarda = remember { arrayOfNulls<Tela>(1) }
    Canvas(modifier) {
        val u = 3.dp.toPx().roundToInt().coerceAtLeast(1)
        val w = kotlin.math.ceil(size.width / u).toInt()
        val h = kotlin.math.ceil(size.height / u).toInt()
        if (w < 40 || h < 5) return@Canvas
        val tela = guarda[0]?.takeIf { it.w == w && it.h == h } ?: Tela(w, h).also { guarda[0] = it }
        tela.pintar(t.value)
        ampliar(tela, u)
    }
}

private fun DrawScope.ampliar(tela: Tela, u: Int) =
    drawImage(tela.imagem(), dstSize = IntSize(tela.w * u, tela.h * u), filterQuality = FilterQuality.None)

/** [tituloAte]: a largura do titulo escrito no ceu, que fica sem estrelas nem nuvens. */
@Composable
fun Lagoa(p: Paisagem, contas: List<Comporta>, pato: String, modifier: Modifier = Modifier, tituloAte: Dp = 280.dp) {
    val t = compasso(pato != "parado")
    PixelsVivos(modifier.fillMaxWidth(), t) { lagoa(p, contas, it, (tituloAte.value / 3).toInt(), pato != "nenhum") }
}
