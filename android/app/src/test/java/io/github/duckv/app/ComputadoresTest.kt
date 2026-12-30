package io.github.duckv.app

import org.junit.Assert.assertEquals
import org.junit.Assert.assertFalse
import org.junit.Test

class ComputadoresTest {
    @Test fun nomeVemDoEndereco() = assertEquals("pc-de-casa", nomeDoEndereco("https://pc-de-casa.rede.ts.net"))
    @Test fun nomeComPorta() = assertEquals("localhost", nomeDoEndereco("http://localhost:8765"))
    @Test fun ipFicaInteiro() = assertEquals("192.168.0.10", nomeDoEndereco("http://192.168.0.10:8765"))
    @Test fun aChaveNaoApareceEmTexto() = assertFalse(Pc("1", "Casa", "https://x", "segredo-da-chave").toString().contains("segredo"))
}
