package io.github.duckv.app

import org.junit.Assert.assertFalse
import org.junit.Assert.assertTrue
import org.junit.Test

class RedePropriaTest {
    @Test
    fun soOQueEDoTailscalePassaPeloEmbutido() {
        for (h in listOf("pc.rede.ts.net", "PC.Rede.TS.NET", "100.64.0.1", "100.127.255.254", "[fd7a:115c:a1e0::7]")) assertTrue(h, nomeDoTailscale(h))
        for (h in listOf("", "localhost", "192.168.0.10", "100.63.0.1", "100.128.0.1", "10.0.0.1", "ts.net.golpe.com", "pc.rede.ts.net.golpe.com", "fd00::1", "999.1.1.1")) assertFalse(h, nomeDoTailscale(h))
    }

    @Test
    fun soAbreAPaginaDeLoginDoTailscale() {
        assertTrue(linkDeEntrada("https://login.tailscale.com/a/1b2c3d"))
        for (u in listOf("http://login.tailscale.com/a/1", "https://login.tailscale.com.golpe.com/a", "https://golpe.com/https://login.tailscale.com/a", "intent://x", "")) assertFalse(u, linkDeEntrada(u))
    }
}
