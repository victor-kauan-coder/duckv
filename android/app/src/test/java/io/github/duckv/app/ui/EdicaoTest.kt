package io.github.duckv.app.ui

import org.junit.Assert.assertEquals
import org.junit.Test

class EdicaoTest {
    @Test fun escreveSoOQueEntrou() = assertEquals(Edicao(0, "a"), edicao("ol", "ola"))
    @Test fun apagaDoFim() = assertEquals(Edicao(2, ""), edicao("ola", "o"))
    @Test fun sugestaoTrocaAPalavra() = assertEquals(Edicao(1, "ê "), edicao("voce", "você "))
    @Test fun mudancaNoMeioRefazOFim() = assertEquals(Edicao(3, "ma"), edicao("abc", "ma"))
    @Test fun emojiContaUmaVez() = assertEquals(Edicao(1, "😁"), edicao("oi😀", "oi😁"))
}
