package io.github.duckv.app

import org.junit.Assert.assertEquals
import org.junit.Test

class ACaminhoTest {
    private fun m(t: String, em: Long, solta: Long = em) = ACaminho("s", t, em, solta)
    private fun voce(t: String, ts: Long) = Msg("$t$ts", "user", t, null, false, ts = ts)
    private fun textos(l: List<ACaminho>) = l.map { it.texto }

    @Test fun someQuandoVolta() = assertEquals(emptyList<ACaminho>(), aindaACaminho(listOf(m("a\tb ", 10_000)), listOf(voce("a b", 10_500)), emptyList(), 11_000))

    @Test fun textoIgualAntigoNaoConta() = assertEquals(listOf("oi"), textos(aindaACaminho(listOf(m("oi", 100_000)), listOf(voce("oi", 50_000)), emptyList(), 101_000)))

    @Test fun duasIguaisSaemUmaDeCadaVez() = assertEquals(1, aindaACaminho(listOf(m("oi", 10_000), m("oi", 10_100)), listOf(voce("oi", 10_500)), emptyList(), 11_000).size)

    @Test fun imagemVoltaComOutroTexto() = assertEquals(emptyList<ACaminho>(), aindaACaminho(listOf(m("veja C:/x.png", 10_000)), listOf(voce("[Image #1] veja", 10_900)), emptyList(), 11_000))

    @Test fun naFilaEsperaQuantoFor() {
        val r = aindaACaminho(listOf(m("depois", 10_000)), listOf(voce("outra", 60_000)), listOf(NaFila("f1", "depois")), 900_000)
        assertEquals(listOf(m("depois", 10_000, 900_000)), r)
        // saiu da fila: a mensagem antiga nao conta como a volta dela
        assertEquals(r, aindaACaminho(r, listOf(voce("outra", 60_000)), emptyList(), 901_000))
    }

    @Test fun temPrazo() {
        assertEquals(1, aindaACaminho(listOf(m("oi", 10_000)), emptyList(), emptyList(), 29_000).size)
        assertEquals(0, aindaACaminho(listOf(m("oi", 10_000)), emptyList(), emptyList(), 30_001).size)
        assertEquals(0, aindaACaminho(listOf(m("/clear", 10_000)), emptyList(), emptyList(), 14_001).size)
    }
}
