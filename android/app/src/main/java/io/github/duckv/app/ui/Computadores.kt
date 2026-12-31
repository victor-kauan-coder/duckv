package io.github.duckv.app.ui

import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
import androidx.compose.foundation.horizontalScroll
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.heightIn
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.KeyboardActions
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material.icons.Icons
import androidx.compose.material.icons.rounded.Add
import androidx.compose.material.icons.rounded.Check
import androidx.compose.material.icons.rounded.DesktopWindows
import androidx.compose.material.icons.rounded.KeyboardArrowDown
import androidx.compose.material.icons.rounded.LinkOff
import androidx.compose.material.icons.rounded.MoreVert
import androidx.compose.material3.ExperimentalMaterial3Api
import androidx.compose.material3.Icon
import androidx.compose.material3.IconButton
import androidx.compose.material3.ModalBottomSheet
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.Text
import androidx.compose.material3.rememberModalBottomSheetState
import androidx.compose.runtime.Composable
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.semantics.Role
import androidx.compose.ui.semantics.contentDescription
import androidx.compose.ui.semantics.selected
import androidx.compose.ui.semantics.semantics
import androidx.compose.ui.text.input.ImeAction
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import io.github.duckv.app.Atalhos
import io.github.duckv.app.Hub
import io.github.duckv.app.Pc
import io.github.duckv.app.Situacao

// Mais de um computador no mesmo celular. O nome do que esta na tela fica sempre a vista no inicio: e nele que caem
// as mensagens e as permissoes. Os outros continuam ligados e avisam daqui.

/** O que um computador esta fazendo, numa linha. */
internal fun resumoDoPc(s: Situacao?): String {
    val pedem = Atalhos.pedidos(s?.estado)
    val rodando = s?.estado?.sessoes?.count { it.viva && it.status == "working" } ?: 0
    return when {
        s?.ligado == null -> "Conectando"
        s.ligado == false -> "Fora do alcance"
        pedem > 0 -> Atalhos.subtitulo(pedem)
        rodando == 1 -> "1 conversa trabalhando"
        rodando > 1 -> "$rodando conversas trabalhando"
        else -> "Nada rodando"
    }
}

/** O computador que esta na tela; tocar abre a lista. */
@Composable
fun SeletorDeComputador(cor: Color, modifier: Modifier = Modifier, aoTocar: () -> Unit) {
    val pcs by Hub.pcs.collectAsState()
    val ativo by Hub.ativo.collectAsState()
    val nome = pcs.find { it.id == ativo }?.nome ?: return
    Row(
        modifier.clip(FormaBotao).clickable(role = Role.Button, onClickLabel = "Trocar de computador", onClick = aoTocar).heightIn(min = 48.dp).padding(horizontal = 8.dp),
        verticalAlignment = Alignment.CenterVertically,
    ) {
        Icon(Icons.Rounded.DesktopWindows, null, tint = cor, modifier = Modifier.size(18.dp))
        Text(nome, style = Texto.rotulo, color = cor, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false).padding(horizontal = 6.dp))
        Icon(Icons.Rounded.KeyboardArrowDown, null, tint = cor, modifier = Modifier.size(20.dp))
    }
}

/** Outro computador que espera voce: um toque leva ate ele. */
@Composable
fun OutrosQuePedem(modifier: Modifier = Modifier) {
    val c = cores
    val pcs by Hub.pcs.collectAsState()
    val ativo by Hub.ativo.collectAsState()
    val situacoes by Hub.situacoes.collectAsState()
    val pedem = pcs.filter { it.id != ativo && situacoes[it.id]?.ligado == true && Atalhos.pedidos(situacoes[it.id]?.estado) > 0 }
    if (pedem.isEmpty()) return
    Column(modifier, verticalArrangement = Arrangement.spacedBy(8.dp)) {
        for (p in pedem) Row(
            Modifier.fillMaxWidth().clip(FormaCartao).background(c.invFundo).clickable(role = Role.Button, onClickLabel = "Ver este computador") { Hub.escolher(p.id) }
                .heightIn(min = 56.dp).padding(horizontal = 16.dp, vertical = 8.dp),
            verticalAlignment = Alignment.CenterVertically,
        ) {
            Icon(Icons.Rounded.DesktopWindows, null, tint = c.invTexto, modifier = Modifier.size(20.dp))
            Text(
                "${p.nome}: ${resumoDoPc(situacoes[p.id])}", style = Texto.rotulo, color = c.invTexto, maxLines = 2, overflow = TextOverflow.Ellipsis,
                modifier = Modifier.weight(1f).padding(horizontal = 12.dp),
            )
            Text("Ver", style = Texto.rotulo, color = c.invRealce)
        }
    }
}

/** Escolha rapida entre os computadores, para a folha que abre por cima de outros apps. */
@Composable
fun ChipsDeComputador(modifier: Modifier = Modifier) {
    val pcs by Hub.pcs.collectAsState()
    val ativo by Hub.ativo.collectAsState()
    if (pcs.size < 2) return
    Row(modifier.horizontalScroll(rememberScrollState()), Arrangement.spacedBy(8.dp)) {
        for (p in pcs) Escolha(p.nome, p.id == ativo, { Hub.escolher(p.id) })
    }
}

@OptIn(ExperimentalMaterial3Api::class)
@Composable
fun FolhaComputadores(aoConectar: () -> Unit, aoFechar: () -> Unit) {
    val c = cores
    ModalBottomSheet(aoFechar, sheetState = rememberModalBottomSheetState(skipPartiallyExpanded = true), containerColor = c.fundo) {
        Column(Modifier.verticalScroll(rememberScrollState()).padding(start = 16.dp, end = 16.dp, bottom = 16.dp).navigationBarsPadding()) {
            Text("Computadores", style = Texto.tela, color = c.texto, modifier = Modifier.padding(start = 4.dp, bottom = 12.dp))
            ListaDeComputadores({ aoFechar(); aoConectar() }, aoTirar = aoFechar) { Hub.escolher(it); aoFechar() }
            RedeNoCelular(Modifier.padding(top = 12.dp))
        }
    }
}

/** Os computadores pareados: tocar mostra, os tres pontos mudam o nome ou desconectam. */
@Composable
fun ListaDeComputadores(aoConectar: () -> Unit, aoTirar: () -> Unit = {}, aoEscolher: (String) -> Unit) {
    val c = cores
    val pcs by Hub.pcs.collectAsState()
    val ativo by Hub.ativo.collectAsState()
    val situacoes by Hub.situacoes.collectAsState()
    var aberto by remember { mutableStateOf<String?>(null) }
    Column(verticalArrangement = Arrangement.spacedBy(12.dp)) {
        Column(Modifier.fillMaxWidth().clip(FormaCartao).background(c.cartao)) {
            for ((i, p) in pcs.withIndex()) {
                if (i > 0) Divisoria(Modifier.padding(start = 16.dp))
                val s = situacoes[p.id]
                Row(
                    Modifier.fillMaxWidth().clickable(role = Role.RadioButton, onClickLabel = "Usar este computador") { aoEscolher(p.id) }
                        .semantics { selected = p.id == ativo }.heightIn(min = 64.dp).padding(start = 16.dp, end = 4.dp),
                    verticalAlignment = Alignment.CenterVertically,
                ) {
                    Column(Modifier.weight(1f).padding(vertical = 10.dp)) {
                        Text(p.nome, style = Texto.conta, color = c.texto, maxLines = 1, overflow = TextOverflow.Ellipsis)
                        Text(resumoDoPc(s), style = Texto.apoio, color = if (s?.ligado == true && Atalhos.pedidos(s.estado) > 0) c.realce else c.apoio)
                    }
                    if (p.id == ativo) Icon(Icons.Rounded.Check, "Na tela agora", tint = c.realce, modifier = Modifier.size(24.dp))
                    IconButton({ aberto = if (aberto == p.id) null else p.id }, Modifier.size(48.dp)) { Icon(Icons.Rounded.MoreVert, "Mudar o nome ou desconectar ${p.nome}", tint = c.apoio) }
                }
                if (aberto == p.id) AjustesDoPc(p, aoTirar) { aberto = null }
            }
        }
        Botao("Conectar outro computador", aoConectar, Modifier.fillMaxWidth(), Icons.Rounded.Add, altura = 52.dp)
    }
}

@Composable
private fun AjustesDoPc(p: Pc, aoTirar: () -> Unit, aoFechar: () -> Unit) {
    val c = cores
    val aviso = LocalAviso.current
    var nome by remember(p.id) { mutableStateOf(p.nome) }
    val salvar = { Hub.renomear(p.id, nome); aoFechar() }
    Column(Modifier.fillMaxWidth().padding(start = 16.dp, end = 16.dp, bottom = 16.dp), verticalArrangement = Arrangement.spacedBy(12.dp)) {
        OutlinedTextField(
            nome, { nome = it.take(40) }, Modifier.fillMaxWidth(), singleLine = true, label = { Text("Nome neste celular") }, shape = FormaBotao, colors = campoCores(),
            textStyle = Texto.corpo.copy(color = c.texto), keyboardOptions = KeyboardOptions(imeAction = ImeAction.Done), keyboardActions = KeyboardActions(onDone = { salvar() }),
        )
        if (nome.trim() != p.nome) Botao("Salvar o nome", { salvar() }, Modifier.fillMaxWidth(), peso = Peso.Principal)
        BotaoConfirma("Desconectar deste computador", Icons.Rounded.LinkOff, {
            aoTirar() // a folha cobriria o aviso
            Hub.desparear(p.id) { avisado ->
                aviso(
                    if (avisado) "${p.nome} desconectado."
                    else "${p.nome} saiu deste celular, mas estava fora do alcance. Quando ele ligar, tire este celular em Celulares, na janela do duckV.",
                )
            }
        }, Modifier.fillMaxWidth(), Peso.Perigo)
        Text(p.base, style = Texto.pequeno, color = c.apoio, maxLines = 1, overflow = TextOverflow.Ellipsis)
    }
}
