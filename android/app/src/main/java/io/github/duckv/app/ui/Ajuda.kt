package io.github.duckv.app.ui

import android.content.Context
import androidx.activity.compose.BackHandler
import androidx.compose.animation.AnimatedVisibility
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.AccountCircle
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.BatteryAlert
import androidx.compose.material.icons.rounded.DesktopWindows
import androidx.compose.material.icons.rounded.Devices
import androidx.compose.material.icons.rounded.Difference
import androidx.compose.material.icons.rounded.Groups
import androidx.compose.material.icons.rounded.History
import androidx.compose.material.icons.rounded.Image
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.KeyboardArrowUp
import androidx.compose.material.icons.rounded.Mic
import androidx.compose.material.icons.rounded.NotificationsOff
import androidx.compose.material.icons.rounded.PanTool
import androidx.compose.material.icons.rounded.Queue
import androidx.compose.material.icons.rounded.Schedule
import androidx.compose.material.icons.rounded.Shield
import androidx.compose.material.icons.rounded.Translate
import androidx.compose.material.icons.rounded.Tune
import androidx.compose.material.icons.rounded.Visibility
import androidx.compose.material.icons.rounded.WifiOff
import androidx.compose.material3.Icon
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.saveable.rememberSaveable
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.vector.ImageVector
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.heading
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.semantics.stateDescription
import androidx.compose.ui.unit.dp

// Duas ajudas: a dica, que aparece uma vez na primeira visita a uma tela e diz o que cada desenho faz, e o guia
// "Como usar", com o passo a passo de cada tarefa, sempre em Opcoes.

private fun vistas(ctx: Context) = ctx.getSharedPreferences("dicas", Context.MODE_PRIVATE)

/** Cartao que aparece so ate o primeiro "Entendi". [itens]: o desenho que esta na tela e o que ele faz. */
@Composable
fun Dica(chave: String, titulo: String, itens: List<Pair<ImageVector, String>>, modifier: Modifier = Modifier, aoGuia: (() -> Unit)? = null) {
    val c = cores
    val ctx = LocalContext.current
    var vista by remember(chave) { mutableStateOf(vistas(ctx).getBoolean(chave, false)) }
    if (vista) return
    Column(modifier.fillMaxWidth().clip(FormaCartao).background(c.cartao).padding(start = 16.dp, end = 16.dp, top = 16.dp, bottom = 10.dp)) {
        Text(titulo, style = Texto.rotulo, color = c.texto, modifier = Modifier.padding(bottom = 6.dp).semantics { heading() })
        for ((icone, texto) in itens) Row(Modifier.padding(vertical = 6.dp), horizontalArrangement = Arrangement.spacedBy(12.dp)) {
            Icon(icone, null, tint = c.realce, modifier = Modifier.size(20.dp))
            Text(texto, style = Texto.apoio, color = c.texto)
        }
        Row(Modifier.padding(top = 8.dp), horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Botao("Entendi", { vistas(ctx).edit().putBoolean(chave, true).apply(); vista = true }, peso = Peso.Principal)
            if (aoGuia != null) Botao("Como usar", aoGuia, peso = Peso.Quieto)
        }
    }
}

private class Topico(val icone: ImageVector, val titulo: String, val passos: List<String>, val ir: String? = null, val rotuloIr: String = "")

private val GUIA = listOf(
    "Conversar" to listOf(
        Topico(Icons.Rounded.Add, "Começar uma conversa", listOf(
            "Na tela inicial, toque em \"O que vamos fazer?\" e escreva a tarefa, como você pediria a uma pessoa.",
            "Escolha quem faz (a conta) e onde (a pasta do projeto no computador).",
            "Toque em Começar. O agente trabalha no computador e você acompanha daqui, mesmo longe.",
        )),
        Topico(Icons.Rounded.Mic, "Falar em vez de digitar", listOf(
            "Segure o microfone na caixa de mensagem e fale.",
            "Ao soltar, o texto aparece na caixa. Confira e envie.",
            "Enquanto segura: arraste para a esquerda para cancelar, ou para cima para travar e soltar o dedo.",
        )),
        Topico(Icons.Rounded.Image, "Mandar foto, arquivo ou print", listOf(
            "Na conversa, toque no + ao lado da caixa de mensagem.",
            "Escolha câmera, galeria, arquivo, colar, ou uma foto da tela do computador.",
            "O anexo fica na caixa e só vai quando você enviar.",
        )),
        Topico(Icons.Rounded.Queue, "Pedir outra coisa enquanto ele trabalha", listOf(
            "Escreva e envie normalmente. A mensagem fica na fila, logo acima da caixa.",
            "Quando ele terminar, ela vai sozinha. Até lá, dá para editar ou tirar da fila.",
        )),
        Topico(Icons.Rounded.History, "Continuar uma conversa antiga", listOf(
            "Na tela inicial, toque em \"Ver antigas\" e escolha a conversa.",
            "Toque em \"Continuar pelo celular\". Ela volta de onde parou.",
        )),
    ),
    "Acompanhar" to listOf(
        Topico(Icons.Rounded.Shield, "Responder um pedido de permissão", listOf(
            "Quando o agente quer rodar um comando ou mexer num arquivo, chega um aviso e um cartão mostra o que ele vai fazer.",
            "Leia e toque em Aceitar ou Recusar. Em \"Recusar e dizer o que fazer\", você escreve o que ele deve fazer no lugar.",
            "Para ele perguntar menos, ou mais, toque no nome do modelo na caixa de mensagem e mude as Permissões.",
        )),
        Topico(Icons.Rounded.Difference, "Ver o que mudou nos arquivos", listOf(
            "Na conversa, toque no botão de mudanças, no alto. Um ponto nele avisa que algo mudou.",
            "Verde entrou, vermelho saiu.",
        )),
        Topico(Icons.Rounded.Visibility, "Abrir o site ou o arquivo que ele fez", listOf(
            "Toque no endereço (localhost) ou no nome do arquivo, dentro da conversa.",
            "O botão de olho, no alto, mostra tudo o que ele já criou.",
        )),
        Topico(Icons.Rounded.PanTool, "Parar ou encerrar", listOf(
            "Enquanto ele responde, o botão de enviar vira o de parar.",
            "Para encerrar, abra os três pontinhos da conversa e toque em Controles. A conversa continua em \"Ver antigas\".",
        )),
    ),
    "Ir além" to listOf(
        Topico(Icons.Rounded.DesktopWindows, "Ver e controlar a tela do computador", listOf(
            "Na primeira vez, libere no computador: janela do duckV, em Computador, na linha deste celular, escolha \"Só ver\" ou \"Ver e controlar\".",
            "Deslize para mover o mouse, toque para clicar e use dois dedos para rolar.",
            "O teclado, as janelas abertas e a foto da tela ficam na barra de baixo.",
        ), "tela", "Abrir a tela"),
        Topico(Icons.Rounded.Groups, "Pôr várias contas na mesma tarefa", listOf(
            "Na tela inicial, toque em \"O que vamos fazer?\" e, em \"Quem faz\", escolha \"Todas juntas\".",
            "Escreva a tarefa. Cada conta abre uma conversa, e elas dividem o trabalho.",
        )),
        Topico(Icons.Rounded.Schedule, "Deixar uma tarefa agendada", listOf(
            "Escolha a hora, a conta, a pasta e a primeira mensagem.",
            "Na hora marcada, com o computador ligado, ele começa sozinho e você recebe o aviso.",
        ), "automacoes", "Abrir as automações"),
        Topico(Icons.Rounded.Devices, "Usar mais de um computador", listOf(
            "Instale o duckV no outro computador e entre lá com a mesma conta do Tailscale.",
            "Escaneie o código dele. Para trocar de um para o outro, toque no nome do computador, no alto da tela inicial.",
        ), "conectar", "Conectar outro computador"),
        Topico(Icons.Rounded.Tune, "Escolher o modelo e o quanto ele pensa", listOf(
            "Na conversa, toque no nome do modelo, dentro da caixa de mensagem.",
            "Rápido gasta menos do seu limite. A fundo pensa mais e serve para problemas difíceis.",
        )),
    ),
    "Se algo não funcionar" to listOf(
        Topico(Icons.Rounded.WifiOff, "Aparece \"Sem conexão com o computador\"", listOf(
            "O computador precisa estar ligado, acordado e com o duckV aberto.",
            "O Tailscale leva a conversa até o computador. Toque no nome do computador, no alto da tela inicial, e veja se ele aparece conectado, com a mesma conta.",
            "Se você usa o aplicativo do Tailscale, veja se ele está ativo.",
            "O app continua tentando e volta sozinho.",
        )),
        Topico(Icons.Rounded.NotificationsOff, "Os avisos não chegam", listOf(
            "Em Opções, deixe ligado \"Ficar atento com o app fechado\" e libere o duckV da economia de bateria.",
            "Confira ali também quais avisos estão ligados.",
        ), "opcoes", "Abrir as opções"),
        Topico(Icons.Rounded.AccountCircle, "A conta saiu do login", listOf(
            "Na tela inicial, toque no pato da conta e em \"Entrar nesta conta\".",
            "A página abre por cima do app e fecha sozinha quando terminar.",
        )),
        Topico(Icons.Rounded.BatteryAlert, "Acabou o limite da conta", listOf(
            "A água da lagoa mostra quanto resta. Seca, o limite acabou, e embaixo aparece a hora em que ele volta.",
            "Enquanto isso, comece a tarefa com outra conta.",
        )),
    ),
    "Palavras que aparecem no app" to listOf(
        Topico(Icons.Rounded.Translate, "O que cada uma quer dizer", listOf(
            "Agente: o programa que faz o trabalho no computador, como o Claude Code ou o Codex.",
            "Conta: o seu login em um agente. Cada conta tem um pato e um limite próprio.",
            "Contexto: quanto da conversa o agente consegue lembrar de uma vez. Quando enche, ele resume o começo.",
            "Compactar: pedir esse resumo agora, para liberar espaço sem perder o assunto.",
            "Token: um pedacinho de palavra. É como se mede o quanto foi usado.",
            "Esforço: quanto ele pensa antes de responder. Mais esforço demora e gasta mais.",
            "Skill: uma receita pronta que o agente sabe seguir. Digite / na mensagem para ver as suas.",
        )),
    ),
)

/** O guia: perguntas fechadas, uma aberta por vez. [aoIr] leva a tela de que o topico fala. */
@Composable
fun TelaAjuda(temTela: Boolean, aoIr: (String) -> Unit, aoVoltar: () -> Unit) {
    val c = cores
    var aberto by rememberSaveable { mutableStateOf<String?>(null) }
    BackHandler(aberto != null) { aberto = null }
    Column(Modifier.fillMaxSize().background(c.fundo)) {
        Topo("Como usar", "Toque no que você quer fazer.", aoVoltar)
        Column(
            Modifier.fillMaxSize().verticalScroll(rememberScrollState()).padding(16.dp).navigationBarsPadding(),
            verticalArrangement = Arrangement.spacedBy(24.dp),
        ) {
            for ((secao, topicos) in GUIA) Column {
                TituloSecao(secao, Modifier.semantics { heading() })
                Column(Modifier.clip(FormaCartao).background(c.cartao)) {
                    topicos.forEachIndexed { i, t ->
                        if (i > 0) Divisoria(Modifier.padding(start = 52.dp))
                        val este = aberto == t.titulo
                        Row(
                            Modifier.fillMaxWidth().clickable(role = Role.Button) { aberto = if (este) null else t.titulo }
                                .semantics { stateDescription = if (este) "Aberto" else "Fechado" }.heightIn(min = 56.dp).padding(horizontal = 16.dp, vertical = 12.dp),
                            horizontalArrangement = Arrangement.spacedBy(16.dp), verticalAlignment = Alignment.CenterVertically,
                        ) {
                            Icon(t.icone, null, tint = if (este) c.realce else c.apoio, modifier = Modifier.size(20.dp))
                            Text(t.titulo, style = Texto.rotulo, color = c.texto, modifier = Modifier.weight(1f))
                            Icon(if (este) Icons.Rounded.KeyboardArrowUp else Icons.Rounded.KeyboardArrowDown, null, tint = c.apoio)
                        }
                        AnimatedVisibility(este) {
                            Column(Modifier.padding(start = 52.dp, end = 16.dp, bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(10.dp)) {
                                val glossario = t.icone == Icons.Rounded.Translate
                                t.passos.forEachIndexed { n, p ->
                                    Row(horizontalArrangement = Arrangement.spacedBy(10.dp)) {
                                        if (!glossario) Text("${n + 1}", style = Texto.rotulo, color = c.realce)
                                        Text(p, style = Texto.apoio, color = c.texto)
                                    }
                                }
                                if (t.ir != null && (t.ir != "tela" || temTela)) Botao(t.rotuloIr, { aoIr(t.ir) }, peso = Peso.Quieto)
                            }
                        }
                    }
                }
            }
        }
    }
}
