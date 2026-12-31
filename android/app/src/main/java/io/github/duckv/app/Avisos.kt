package io.github.duckv.app

import android.app.Application
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.widget.Toast
import androidx.core.app.NotificationCompat
import androidx.core.app.NotificationManagerCompat
import androidx.core.app.Person
import androidx.core.app.RemoteInput
import androidx.core.app.ServiceCompat
import androidx.core.content.ContextCompat
import androidx.lifecycle.DefaultLifecycleObserver
import androidx.lifecycle.LifecycleOwner
import androidx.lifecycle.ProcessLifecycleOwner
import org.json.JSONObject
import kotlin.concurrent.thread

class App : Application() {
    override fun onCreate() {
        super.onCreate()
        RedePropria.iniciar(this)
        Hub.iniciar(this)
        Sons.iniciar(this)
        Avisos.iniciar(this)
        // fotos ja mandadas ao computador nao ficam no celular
        thread { java.io.File(cacheDir, "fotos").listFiles()?.filter { System.currentTimeMillis() - it.lastModified() > 86_400_000 }?.forEach { it.delete() } }
        // o widget refaz o toque dele a cada vez que o app liga (um "forcar parada" cancela o anterior)
        WidgetRapido.atualizarTodos(this, 0)
        Hub.aoMudarEstado = { pc, e ->
            Avisos.observar(pc, e)
            Atalhos.estadoMudou(this)
        }
        Hub.aoTirar = { pc ->
            Avisos.esquecer(pc.id)
            Atalhos.estadoMudou(this)
            Vigia.ajustar(this)
        }
        ProcessLifecycleOwner.get().lifecycle.addObserver(object : DefaultLifecycleObserver {
            override fun onStart(owner: LifecycleOwner) {
                Avisos.appVisivel = true
                Hub.visibilidade(true)
                Hub.ligar()
                Vigia.ajustar(this@App)
            }

            override fun onStop(owner: LifecycleOwner) {
                Avisos.appVisivel = false
                Hub.visibilidade(false)
                if (!Hub.opcoes.value.segundoPlano) Hub.desligar()
            }
        })
    }
}

// Avisos nativos: pedido de permissao (com Aceitar e Recusar na propria
// notificacao), fim de vez e reinicio de limite. Saem daqui, comparando um
// estado com o anterior, enquanto o app esta fora da tela.
object Avisos {
    private const val PEDIDOS = "pedidos"
    private const val FIM = "fim"
    private const val LIMITE = "limite"
    private const val VERSAO = "versao"
    const val LIGACAO = "ligacao"

    @Volatile var appVisivel = false
    private lateinit var ctx: Context

    /** O que ja foi avisado de um computador. */
    private class Memoria {
        var anterior: Estado? = null
        val vistos = HashSet<String>()
        var telaVista: String? = null
        val perguntas = HashMap<String, String>()
        val papos = HashMap<String, Papo>()
    }
    private val memorias = HashMap<String, Memoria>()
    private fun memoria(pc: String) = memorias.getOrPut(pc) { Memoria() }

    // Dois computadores podem ter sessoes e pedidos com o mesmo nome: todo aviso, e todo botao dele, leva o seu.
    // O endereco no Intent (data) faz o Android tratar cada botao como um PendingIntent proprio, sem trocar um pelo outro.
    private fun idDe(pc: String, vararg partes: Any) = (listOf(pc) + partes).joinToString("/").hashCode()
    private fun endereco(pc: String, vararg partes: Any) = android.net.Uri.Builder().scheme("duckv").authority(pc).apply { partes.forEach { appendPath(it.toString()) } }.build()

    /** Computador que saiu da lista: os avisos dele tambem saem. */
    fun esquecer(pc: String) {
        val m = memorias.remove(pc) ?: return
        val nm = NotificationManagerCompat.from(ctx)
        m.vistos.forEach { nm.cancel(idDe(pc, "perm", it)) }
        m.perguntas.keys.forEach { nm.cancel(idDe(pc, "perg", it)) }
        m.papos.keys.forEach { nm.cancel(idDe(pc, "fim", it)) }
        nm.cancel(idDe(pc, "tela"))
    }

    fun iniciar(c: Context) {
        ctx = c
        val nm = c.getSystemService(NotificationManager::class.java)
        nm.createNotificationChannels(
            listOf(
                NotificationChannel(PEDIDOS, "Pedidos de permissão", NotificationManager.IMPORTANCE_HIGH).apply {
                    description = "Quando uma conta pede para rodar um comando ou editar um arquivo."
                },
                NotificationChannel(FIM, "Fim de tarefa", NotificationManager.IMPORTANCE_DEFAULT).apply {
                    description = "Quando uma conversa termina a vez e espera você."
                },
                NotificationChannel(LIMITE, "Limite reiniciado", NotificationManager.IMPORTANCE_DEFAULT),
                NotificationChannel(VERSAO, "Versão nova do app", NotificationManager.IMPORTANCE_LOW).apply {
                    description = "Quando o computador trouxer uma versão nova do duckV para instalar."
                },
                NotificationChannel(LIGACAO, "Ligação com o computador", NotificationManager.IMPORTANCE_MIN).apply {
                    description = "Mantém o duckV atento enquanto o app está fechado."
                    setShowBadge(false)
                },
            ),
        )
    }

    private fun abrirApp(pc: String?, codigo: Int, extra: Intent.() -> Unit = {}): PendingIntent {
        val i = Intent(ctx, MainActivity::class.java)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP)
            .apply { if (pc != null) putExtra("pc", pc) }.apply(extra)
        return PendingIntent.getActivity(ctx, codigo, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun responder(pc: String, s: Sessao, p: Perm, aceitar: Boolean): PendingIntent {
        val i = Intent(ctx, Resposta::class.java).setData(endereco(pc, "perm", s.id, p.id, aceitar))
            .putExtra("pc", pc).putExtra("sessao", s.id).putExtra("pedido", p.id).putExtra("aceitar", aceitar)
        return PendingIntent.getBroadcast(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    fun cancelarPergunta(pc: String, sessao: String) = NotificationManagerCompat.from(ctx).cancel(idDe(pc, "perg", sessao))

    private fun tecla(pc: String, sessao: String, k: String): PendingIntent {
        val i = Intent(ctx, RespostaTecla::class.java).setData(endereco(pc, "tecla", sessao, k)).putExtra("pc", pc).putExtra("sessao", sessao).putExtra("tecla", k)
        return PendingIntent.getBroadcast(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE)
    }

    private fun mostrar(id: Int, n: NotificationCompat.Builder) {
        if (!NotificationManagerCompat.from(ctx).areNotificationsEnabled()) return
        try {
            NotificationManagerCompat.from(ctx).notify(id, n.build())
        } catch (_: SecurityException) {
            // permissao de notificacao recusada
        }
    }

    fun cancelarPedido(pc: String, pedido: String) = NotificationManagerCompat.from(ctx).cancel(idDe(pc, "perm", pedido))

    // ------------------------------------------------------------ conversa na notificacao

    const val TEXTO = "texto"
    private val VOCE = Person.Builder().setName("Você").build()

    // A notificacao de fim de vez funciona como a de um app de mensagens: mostra a fala da conta,
    // aceita resposta escrita ali mesmo e guarda as ultimas falas enquanto a notificacao existe.
    private class Papo(val titulo: String, val conta: String, val cor: Int, val falas: MutableList<NotificationCompat.MessagingStyle.Message>)

    private fun acaoResponder(pc: String, sessao: String, conta: String): NotificationCompat.Action {
        val i = Intent(ctx, RespostaTexto::class.java).setData(endereco(pc, "texto", sessao)).putExtra("pc", pc).putExtra("sessao", sessao)
        // O campo de texto precisa de PendingIntent mutavel: o Android escreve a resposta dentro dele.
        val pi = PendingIntent.getBroadcast(ctx, 0, i, PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_MUTABLE)
        return NotificationCompat.Action.Builder(0, "Responder", pi)
            .addRemoteInput(RemoteInput.Builder(TEXTO).setLabel("Escreva para ${conta}").build())
            .setSemanticAction(NotificationCompat.Action.SEMANTIC_ACTION_REPLY)
            .setShowsUserInterface(false)
            // mandar mensagem para um agente exige desbloquear, como Aceitar
            .setAuthenticationRequired(true)
            .build()
    }

    /** Conversa aberta no app, ou ja respondida em outro lugar: o aviso de fim nao tem mais o que dizer. */
    fun cancelarPapo(pc: String, sessao: String) {
        if (memorias[pc]?.papos?.remove(sessao) != null) NotificationManagerCompat.from(ctx).cancel(idDe(pc, "fim", sessao))
    }

    /** De qual computador e o aviso; com um so, nao precisa dizer. */
    private fun origem(pc: String) = if (Hub.pcs.value.size > 1) Hub.pc(pc)?.nome else null

    private fun mostrarPapo(pc: String, sessao: String, alertar: Boolean, podeResponder: Boolean = true) {
        val p = memorias[pc]?.papos?.get(sessao) ?: return
        val estilo = NotificationCompat.MessagingStyle(VOCE).setConversationTitle(p.titulo).setGroupConversation(false)
        p.falas.forEach { estilo.addMessage(it) }
        val ultima = p.falas.lastOrNull()
        val b = NotificationCompat.Builder(ctx, FIM)
            .setSmallIcon(R.drawable.ic_aviso)
            .setColor(p.cor)
            .setContentTitle("${p.conta} terminou em ${p.titulo}")
            .setContentText(ultima?.text ?: "A conversa está esperando você.")
            .setStyle(estilo)
            .setCategory(NotificationCompat.CATEGORY_MESSAGE)
            .setContentIntent(abrirApp(pc, idDe(pc, "fim", sessao)) { putExtra("sessao", sessao) })
            .setSubText(origem(pc))
            .setOnlyAlertOnce(!alertar)
            .setAutoCancel(true)
        if (podeResponder) b.addAction(acaoResponder(pc, sessao, p.conta))
        mostrar(idDe(pc, "fim", sessao), b)
    }

    /** A resposta escrita na notificacao saiu (ou nao): entra na conversa da notificacao, sem tocar de novo. */
    fun respondido(pc: String, sessao: String, texto: String, erro: String?) {
        val p = memorias[pc]?.papos?.get(sessao) ?: return
        val agora = System.currentTimeMillis()
        p.falas += NotificationCompat.MessagingStyle.Message(texto, agora, null as Person?)
        if (erro != null) p.falas += NotificationCompat.MessagingStyle.Message("Não foi: $erro", agora, Person.Builder().setName("duckV").build())
        while (p.falas.size > 8) p.falas.removeAt(0)
        mostrarPapo(pc, sessao, alertar = false)
    }

    fun observar(maquina: Pc, e: Estado) {
        val pc = maquina.id
        val m = memoria(pc)
        val antes = m.anterior
        m.anterior = e
        val vistos = m.vistos
        val papos = m.papos
        val perguntasVistas = m.perguntas
        val av = e.prefs.avisos

        // Pedidos de permissao
        val atuais = e.sessoes.filter { it.viva }.flatMap { s -> s.perms.map { s to it } }
        val ids = atuais.map { it.second.id }.toSet()
        for (velho in vistos - ids) cancelarPedido(pc, velho)
        vistos.retainAll(ids)
        for ((s, p) in atuais) {
            if (!vistos.add(p.id) || appVisivel || !av.perm) continue
            val conta = e.conta(s.conta)
            // O comando real vem primeiro: a descricao e escrita pelo proprio modelo e pode enganar.
            val corpo = listOf(p.preview, p.desc).filter { it.isNotBlank() }.distinct().joinToString("\n")
            // Aceitar exige ver o comando inteiro: ele cabe na notificacao aberta (ate 15 linhas e 900 letras)
            // e nao chegou cortado. Comando maior so se aceita dentro do app.
            val daPraVer = p.preview.isNotBlank() && !p.preview.endsWith("…") && p.preview.length <= 900 && p.preview.count { it == '\n' } < 15
            val titulo = "${conta.nome}: ${io.github.duckv.app.ui.querFazer(p.tool).replaceFirstChar { it.lowercase() }}"
            val b = NotificationCompat.Builder(ctx, PEDIDOS)
                .setSmallIcon(R.drawable.ic_aviso)
                    .setColor(conta.cor.toInt())
                    .setContentTitle(titulo)
                    .setContentText(p.preview.ifBlank { p.desc })
                    .setStyle(NotificationCompat.BigTextStyle().bigText(corpo).setSummaryText(s.titulo))
                    .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                    .setPriority(NotificationCompat.PRIORITY_HIGH)
                    .setContentIntent(abrirApp(pc, idDe(pc, "perm", p.id)) { putExtra("sessao", s.id) })
                    .setSubText(origem(pc))
                    // Na tela bloqueada aparece so quem pede; responder exige desbloquear.
                    .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                    .setPublicVersion(
                        NotificationCompat.Builder(ctx, PEDIDOS).setSmallIcon(R.drawable.ic_aviso).setColor(conta.cor.toInt())
                            .setContentTitle("${conta.nome} pede permissão").setContentText("Desbloqueie para ver o comando.").build(),
                    )
                    .addAction(acao("Recusar", responder(pc, s, p, false)))
            if (daPraVer) b.addAction(acao("Aceitar", responder(pc, s, p, true)))
            mostrar(idDe(pc, "perm", p.id), b.setAutoCancel(true))
        }

        // Perguntas das sessoes abertas pelo duckV (menus numerados na tela do agente): as opcoes viram botoes.
        val perguntas = e.sessoes.filter { it.viva && it.hospedada && it.pergunta != null && it.perms.isEmpty() }
            .associate { s -> s.id to (s to "${s.pergunta!!.titulo}|${s.pergunta.opcoes.joinToString("|") { it.rotulo }}") }
        for ((sid, chave) in perguntasVistas.toMap()) if (perguntas[sid]?.second != chave) {
            cancelarPergunta(pc, sid)
            perguntasVistas.remove(sid)
        }
        for ((sid, par) in perguntas) {
            val (s, chave) = par
            if (perguntasVistas[sid] == chave) continue
            perguntasVistas[sid] = chave
            if (appVisivel || !av.perm) continue
            val q = s.pergunta!!
            val conta = e.conta(s.conta)
            val contexto = q.contexto.lines().takeLast(12).joinToString("\n").trim()
            val b = NotificationCompat.Builder(ctx, PEDIDOS)
                .setSmallIcon(R.drawable.ic_aviso)
                .setColor(conta.cor.toInt())
                .setContentTitle("${conta.nome} pergunta: ${q.titulo.ifBlank { s.titulo }}")
                .setContentText(q.opcoes.joinToString(", ") { "${it.tecla}. ${it.rotulo}" })
                .setStyle(NotificationCompat.BigTextStyle().bigText(listOf(contexto, q.opcoes.joinToString("\n") { "${it.tecla}. ${it.rotulo}" }).filter { it.isNotBlank() }.joinToString("\n\n")).setSummaryText(s.titulo))
                .setCategory(NotificationCompat.CATEGORY_MESSAGE)
                .setPriority(NotificationCompat.PRIORITY_HIGH)
                .setContentIntent(abrirApp(pc, idDe(pc, "perg", sid)) { putExtra("sessao", s.id) })
                .setSubText(origem(pc))
                .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                .setPublicVersion(
                    NotificationCompat.Builder(ctx, PEDIDOS).setSmallIcon(R.drawable.ic_aviso).setColor(conta.cor.toInt())
                        .setContentTitle("${conta.nome} pergunta algo").setContentText("Desbloqueie para ver.").build(),
                )
                .setAutoCancel(true)
            // O Android mostra ate 3 botoes. Opcoes que valem para sempre ou pedem texto ficam para o app.
            q.opcoes.filter { !it.confirmar && !it.livre }.take(3).forEach { o -> b.addAction(acao(o.rotulo.take(30), tecla(pc, s.id, o.tecla))) }
            mostrar(idDe(pc, "perg", sid), b)
        }
        // Um agente usando a tela do computador parou para pedir algo (entrar numa conta, resolver um CAPTCHA).
        val uso = e.computador?.uso
        val pedidoTela = uso?.pedido?.let { "${uso.sessao}|$it" }
        if (pedidoTela != m.telaVista) {
            m.telaVista = pedidoTela
            if (pedidoTela == null) NotificationManagerCompat.from(ctx).cancel(idDe(pc, "tela"))
            else if (!appVisivel && av.perm) {
                val abrir = abrirApp(pc, idDe(pc, "tela")) { putExtra("computador", true) }
                mostrar(
                    idDe(pc, "tela"),
                    NotificationCompat.Builder(ctx, PEDIDOS)
                        .setSmallIcon(R.drawable.ic_aviso)
                        .setColor(0xFFFF8A3D.toInt())
                        .setContentTitle("Precisam de você na tela do computador")
                        .setSubText(origem(pc))
                        .setContentText(uso?.pedido.orEmpty())
                        .setStyle(NotificationCompat.BigTextStyle().bigText(uso?.pedido.orEmpty()))
                        .setPriority(NotificationCompat.PRIORITY_HIGH)
                        .setVisibility(NotificationCompat.VISIBILITY_PRIVATE)
                        .setContentIntent(abrir)
                        .setAutoCancel(true),
                )
            }
        }
        // Versao nova do app: um aviso por versao, so com o app fora da tela (dentro dele, o cartao do inicio avisa).
        Atualizacao.disponivel(ctx, e)?.let { v ->
            if (!appVisivel && Atualizacao.avisarUmaVez(ctx, v)) {
                val abrir = abrirApp(pc, 3) { putExtra("atualizar", true) }
                mostrar(
                    "versao".hashCode(),
                    NotificationCompat.Builder(ctx, VERSAO)
                        .setSmallIcon(R.drawable.ic_aviso)
                        .setColor(0xFFFF8A3D.toInt())
                        .setContentTitle("duckV ${v.versao} chegou")
                        .setContentText("Toque para ver o que mudou e instalar.")
                        .setContentIntent(abrir)
                        .setAutoCancel(true),
                )
            }
        }
        for (sid in papos.keys.toList()) {
            val s = e.sessoes.find { it.id == sid }
            if (s == null || s.status != "idle") cancelarPapo(pc, sid)
        }
        if (antes == null) return

        // Fim de vez: a sessao estava trabalhando e agora espera.
        if (!appVisivel && av.fim) {
            for (s in e.sessoes) {
                val velha = antes.sessoes.find { it.id == s.id } ?: continue
                if (velha.status == "working" && s.status == "idle") {
                    val conta = e.conta(s.conta)
                    // Notificacao que ja sumiu da barra comeca uma conversa nova.
                    val aberta = ctx.getSystemService(NotificationManager::class.java).activeNotifications.any { it.id == idDe(pc, "fim", s.id) }
                    val p = papos[s.id]?.takeIf { aberta } ?: Papo(s.titulo, conta.nome, conta.cor.toInt(), mutableListOf()).also { papos[s.id] = it }
                    p.falas += NotificationCompat.MessagingStyle.Message(
                        s.ultimoTexto.ifBlank { "A conversa está esperando você." }, System.currentTimeMillis(), Person.Builder().setName(conta.nome).build(),
                    )
                    while (p.falas.size > 8) p.falas.removeAt(0)
                    mostrarPapo(pc, s.id, alertar = true, podeResponder = s.podeEnviar && !s.desktop)
                }
            }
        }

        // Limite reiniciado
        if (av.reset) {
            for (c in e.contas) {
                val r = c.reinicio ?: continue
                val velho = antes.contas.find { it.id == c.id }?.reinicio
                if (velho?.em == r.em || r.era < av.limiar) continue
                mostrar(
                    idDe(pc, "reset", c.id),
                    NotificationCompat.Builder(ctx, LIMITE)
                        .setSmallIcon(R.drawable.ic_aviso)
                        .setColor(c.cor.toInt())
                        .setContentTitle("${c.nome}: limite reiniciado")
                        .setContentText(if (r.janela == "five_hour") "O limite de 5 horas voltou a zero." else "O limite semanal voltou a zero.")
                        .setContentIntent(abrirApp(pc, idDe(pc, "reset")))
                        .setSubText(origem(pc))
                        .setAutoCancel(true),
                )
            }
        }
    }

    fun ligacao(ctx: Context) = NotificationCompat.Builder(ctx, LIGACAO)
        .setSmallIcon(R.drawable.ic_aviso)
        .setContentTitle("duckV atento às suas contas")
        .setContentText("Avisa quando uma conta pedir permissão ou terminar.")
        .setOngoing(true)
        .setSilent(true)
        .setContentIntent(abrirApp(null, 2))
        .build()
}

// Mantem a ligacao viva com o app fechado, para os avisos chegarem na hora.
class Vigia : Service() {
    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (!Hub.pareado.value || !Hub.opcoes.value.segundoPlano) {
            stopSelf()
            return START_NOT_STICKY
        }
        val tipo = if (Build.VERSION.SDK_INT >= 34) ServiceInfo.FOREGROUND_SERVICE_TYPE_REMOTE_MESSAGING else 0
        ServiceCompat.startForeground(this, 7, Avisos.ligacao(this), tipo)
        Hub.ligar()
        return START_STICKY
    }

    companion object {
        fun ajustar(ctx: Context) {
            val i = Intent(ctx, Vigia::class.java)
            if (Hub.pareado.value && Hub.opcoes.value.segundoPlano) {
                runCatching { ContextCompat.startForegroundService(ctx, i) }
            } else ctx.stopService(i)
        }
    }
}

// Responder pela notificacao exige desbloquear o celular.
private fun acao(rotulo: String, intent: android.app.PendingIntent) =
    NotificationCompat.Action.Builder(0, rotulo, intent).setAuthenticationRequired(true).build()

// O computador que fez o aviso. Aviso sem ele e de antes da 2.27, quando havia um so: so vale se ainda houver um so.
private fun pcDo(i: Intent): Pc? = if (i.hasExtra("pc")) Hub.pc(i.getStringExtra("pc")) else Hub.pcs.value.singleOrNull()

/** Manda a resposta so para o computador que perguntou e conta como foi, na thread principal. */
private fun BroadcastReceiver.responder(context: Context, intent: Intent, caminho: String, corpo: JSONObject, pronto: (Pc, String?) -> Unit) {
    // setAuthenticationRequired so existe do Android 12 em diante; antes dele, a tela bloqueada e conferida aqui
    if (Build.VERSION.SDK_INT < 31 && context.getSystemService(android.app.KeyguardManager::class.java).isDeviceLocked) {
        Toast.makeText(context, "Desbloqueie o celular para responder.", Toast.LENGTH_LONG).show()
        return
    }
    val pc = pcDo(intent)
    if (pc == null) {
        Toast.makeText(context, "Esse computador não está mais ligado a este celular.", Toast.LENGTH_LONG).show()
        return
    }
    val pendente = goAsync()
    thread {
        val erro = Hub.postar(pc, caminho, corpo)
        android.os.Handler(android.os.Looper.getMainLooper()).post {
            pronto(pc, erro)
            pendente.finish()
        }
    }
}

// "Responder" da notificacao de fim de vez: manda o texto e poe a resposta na conversa da notificacao.
class RespostaTexto : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val sessao = intent.getStringExtra("sessao") ?: return
        val texto = RemoteInput.getResultsFromIntent(intent)?.getCharSequence(Avisos.TEXTO)?.toString()?.trim().orEmpty()
        if (texto.isEmpty()) return
        responder(context, intent, "/api/send", JSONObject().put("instance", sessao).put("text", texto)) { pc, erro ->
            Avisos.respondido(pc.id, sessao, texto, erro)
            if (erro == null && pc.id == Hub.ativo.value) Hub.marcarACaminho(sessao, texto)
        }
    }
}

// Botao de uma opcao de pergunta na notificacao: o computador aperta a tecla, so se a pergunta ainda estiver na tela.
class RespostaTecla : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val sessao = intent.getStringExtra("sessao") ?: return
        val tecla = intent.getStringExtra("tecla") ?: return
        responder(context, intent, "/api/tecla", JSONObject().put("instance", sessao).put("key", tecla)) { pc, erro ->
            Avisos.cancelarPergunta(pc.id, sessao)
            Toast.makeText(context, erro ?: "Respondido", Toast.LENGTH_SHORT).show()
        }
    }
}

// Botoes Aceitar e Recusar da notificacao.
class Resposta : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val sessao = intent.getStringExtra("sessao") ?: return
        val pedido = intent.getStringExtra("pedido") ?: return
        val aceitar = intent.getBooleanExtra("aceitar", false)
        responder(context, intent, "/api/verdict", JSONObject().put("instance", sessao).put("request_id", pedido).put("behavior", if (aceitar) "allow" else "deny")) { pc, erro ->
            Avisos.cancelarPedido(pc.id, pedido)
            Toast.makeText(context, erro ?: if (aceitar) "Aceito" else "Recusado", Toast.LENGTH_SHORT).show()
        }
    }
}
