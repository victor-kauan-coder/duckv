package io.github.duckv.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.automirrored.rounded.Login
import androidx.compose.material.icons.automirrored.rounded.Logout
import androidx.compose.material.icons.rounded.Close
import androidx.compose.material.icons.rounded.Refresh
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.LiveRegionMode
import androidx.compose.ui.semantics.liveRegion
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.unit.dp
import io.github.duckv.app.Rede
import io.github.duckv.app.RedePropria

/** Entrar na conta do Tailscale por dentro do duckV, sem instalar outro app. Some onde o app nao traz o programa. */
@Composable
fun RedeNoCelular(modifier: Modifier = Modifier) {
    if (!RedePropria.existe) return
    val r by RedePropria.rede.collectAsState()
    CartaoDaRede(r, modifier, RedePropria::ligar, RedePropria::pausar, RedePropria::sair)
}

@Composable
internal fun CartaoDaRede(r: Rede, modifier: Modifier, aoLigar: () -> Unit, aoCancelar: () -> Unit, aoSair: () -> Unit) {
    val c = cores
    val ctx = LocalContext.current
    val pagina = lembrarPagina()
    // o link que ja abriu sozinho: girar o celular nao abre de novo
    var aberta by rememberSaveable { mutableStateOf<String?>(null) }
    var pedi by rememberSaveable { mutableStateOf(false) }
    LaunchedEffect(r) {
        if (r.passo == "entrar" && pedi && aberta != r.url) {
            aberta = r.url
            pagina(r.url!!)
        }
        if (r.passo == "ligada" && aberta != null) {
            aberta = null
            pedi = false
            fecharPagina(ctx)
        }
    }
    val (titulo, texto) = when (r.passo) {
        "ligando" -> "Conectando ao Tailscale…" to "Leva alguns segundos."
        "entrar" -> "Falta entrar na sua conta" to "Entre na página do Tailscale. Ela fecha sozinha."
        "aprovar" -> "Falta aprovar este celular" to "Quem cuida da sua rede do Tailscale precisa aprovar o aparelho no painel dela."
        "ligada" -> "Tailscale conectado" to "O duckV alcança seus computadores de qualquer lugar, sem o app do Tailscale."
        "saindo" -> "Saindo do Tailscale…" to "Leva alguns segundos."
        "erro" -> "Não consegui conectar" to (r.texto ?: "Tente de novo.")
        else -> "Para usar fora de casa" to "Entre com a mesma conta do Tailscale do computador. Não precisa instalar o app dele."
    }
    Column(modifier.fillMaxWidth().clip(FormaCartao).background(c.cartao).padding(16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.semantics { liveRegion = LiveRegionMode.Polite }, verticalArrangement = Arrangement.spacedBy(4.dp)) {
            Text(titulo, style = Texto.rotulo.copy(fontWeight = FontWeight.SemiBold), color = c.texto)
            Text(texto, style = Texto.apoio, color = c.apoio)
        }
        when (r.passo) {
            "desligada" -> Botao("Entrar com Tailscale", { pedi = true; aoLigar() }, Modifier.fillMaxWidth(), Icons.AutoMirrored.Rounded.Login)
            "erro" -> Botao("Tentar de novo", { pedi = true; aoCancelar(); aoLigar() }, Modifier.fillMaxWidth(), Icons.Rounded.Refresh)
            "entrar" -> Botao("Abrir a página de login", { pedi = true; aberta = r.url; pagina(r.url!!) }, Modifier.fillMaxWidth(), Icons.AutoMirrored.Rounded.Login)
            "ligada" -> BotaoConfirma("Sair do Tailscale", Icons.AutoMirrored.Rounded.Logout, aoSair, Modifier.fillMaxWidth())
        }
        if (r.passo in setOf("ligando", "entrar", "aprovar")) Botao("Cancelar", { pedi = false; aoCancelar() }, Modifier.fillMaxWidth(), Icons.Rounded.Close)
    }
}
