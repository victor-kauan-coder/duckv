package io.github.duckv.app

import android.annotation.SuppressLint
import android.content.Context
import android.net.ConnectivityManager
import android.net.LinkProperties
import android.net.Network
import android.os.Handler
import android.os.Looper
import kotlinx.coroutines.flow.MutableStateFlow
import okhttp3.Dns
import org.json.JSONObject
import java.io.File
import java.io.IOException
import java.net.Authenticator
import java.net.InetAddress
import java.net.InetSocketAddress
import java.net.PasswordAuthentication
import java.net.Proxy
import java.net.ProxySelector
import java.net.SocketAddress
import java.net.URI
import java.net.UnknownHostException
import kotlin.concurrent.thread

/** O Tailscale embutido, como a tela o ve. [passo]: desligada, ligando, entrar, aprovar, ligada ou erro. */
data class Rede(val passo: String = "desligada", val url: String? = null, val texto: String? = null)

/** So as redes do Tailscale: 100.64.0.0/10 e fd7a:115c:a1e0::/48. */
internal fun ipDoTailscale(b: ByteArray): Boolean = when (b.size) {
    4 -> b[0] == 100.toByte() && (b[1].toInt() and 0xC0) == 64
    16 -> b.take(6) == listOf(0xfd, 0x7a, 0x11, 0x5c, 0xa1, 0xe0).map { it.toByte() }
    else -> false
}

internal fun nomeDoTailscale(host: String): Boolean {
    val h = host.trim('[', ']').lowercase()
    if (h.endsWith(".ts.net")) return true
    // so numeros: getByName nao consulta o DNS
    return (h.contains(':') || Regex("[0-9.]+").matches(h)) && runCatching { ipDoTailscale(InetAddress.getByName(h).address) }.getOrDefault(false)
}

internal fun linkDeEntrada(u: String) = Regex("https://login\\.tailscale\\.com/[\\w\\-./?=&%]+").matches(u)

/**
 * O Tailscale dentro do app: a pessoa entra na conta dela e pronto, sem instalar outro app nem usar a VPN do Android.
 * Quem fala com a rede e o programa duckv-rede (pasta rede/ do repositorio), filho do app. Ele abre um SOCKS5 com senha
 * so neste celular, por onde passam apenas as conversas com computadores da propria rede do Tailscale.
 */
@SuppressLint("StaticFieldLeak") // guarda so o contexto do aplicativo
object RedePropria {
    val rede = MutableStateFlow(Rede())

    private lateinit var ctx: Context
    private val principal = Handler(Looper.getMainLooper())
    private var processo: Process? = null
    private var espera = 5_000L
    private val religar = Runnable { ligar() }
    @Volatile private var proxy: Proxy? = null

    private val prefs get() = ctx.getSharedPreferences("claudev", Context.MODE_PRIVATE)
    private val programa get() = File(ctx.applicationInfo.nativeLibraryDir, "libduckvrede.so")

    /** O programa vem no app so nos aparelhos em que ele roda; nos outros, vale o app do Tailscale. */
    val existe get() = programa.exists()

    fun iniciar(c: Context) {
        ctx = c.applicationContext
        if (!existe) return
        Authenticator.setDefault(object : Authenticator() {
            override fun getPasswordAuthentication(): PasswordAuthentication? {
                val p = proxy?.address() as? InetSocketAddress ?: return null
                return if (requestingPort == p.port && requestingSite?.isLoopbackAddress == true) PasswordAuthentication("duckv", senha.toCharArray()) else null
            }
        })
        // O Wi-Fi virou dados moveis (ou voltou): o programa procura o novo caminho na hora.
        ctx.getSystemService(ConnectivityManager::class.java).registerDefaultNetworkCallback(object : ConnectivityManager.NetworkCallback() {
            override fun onAvailable(network: Network) = dizer("rede")
            override fun onLinkPropertiesChanged(network: Network, linkProperties: LinkProperties) = dizer("rede")
        })
    }

    @Volatile private var senha = ""

    /** Liga se a pessoa ja entrou na conta por aqui. */
    fun ligarSeUsa() {
        if (existe && processo == null && prefs.getBoolean("redePropria", false)) ligar()
    }

    fun ligar() {
        principal.removeCallbacks(religar)
        if (!existe || processo != null) return
        rede.value = Rede("ligando")
        val nome = "duckv-" + android.os.Build.MODEL.lowercase().replace(Regex("[^a-z0-9]+"), "-").trim('-').take(40).trimEnd('-').ifEmpty { "celular" }
        val p = try {
            ProcessBuilder(programa.path, "-modo", "celular", "-pasta", File(ctx.noBackupFilesDir, "rede").path, "-nome", nome)
                .redirectError(File("/dev/null"))
                .apply { environment().putAll(mapOf("HOME" to ctx.noBackupFilesDir.path, "TMPDIR" to ctx.cacheDir.path)) }
                .start()
        } catch (_: IOException) {
            rede.value = Rede("erro", texto = "O Tailscale embutido não abriu neste celular. Use o app do Tailscale.")
            return
        }
        processo = p
        thread(isDaemon = true) {
            runCatching { p.inputStream.bufferedReader().forEachLine { l -> runCatching { JSONObject(l) }.getOrNull()?.let { m -> principal.post { if (p === processo) ouvir(m) } } } }
            p.waitFor()
            principal.post { if (p === processo) caiu() }
        }
    }

    private fun ouvir(m: JSONObject) {
        when (m.optString("t")) {
            "entrar" -> m.optString("url").takeIf(::linkDeEntrada)?.let { rede.value = Rede("entrar", url = it) }
            "aprovar" -> rede.value = Rede("aprovar")
            "ligando" -> rede.value = Rede("ligando")
            "erro" -> rede.value = Rede("erro", texto = m.optString("texto").take(300))
            "ligado" -> {
                val porta = m.optString("proxy").substringAfterLast(':').toIntOrNull() ?: return
                senha = m.optString("senha")
                proxy = Proxy(Proxy.Type.SOCKS, InetSocketAddress(InetAddress.getByAddress(byteArrayOf(127, 0, 0, 1)), porta))
                espera = 5_000
                prefs.edit().putBoolean("redePropria", true).apply()
                rede.value = Rede("ligada")
                Hub.redeVoltou()
            }
        }
    }

    private fun caiu() {
        processo = null
        proxy = null
        rede.value = Rede("erro", texto = rede.value.texto ?: "A conexão com o Tailscale parou. Tento de novo sozinho.")
        principal.postDelayed(religar, espera)
        espera = (espera * 2).coerceAtMost(300_000)
    }

    /** Desliga sem sair da conta: volta sozinha em [ligarSeUsa]. */
    fun pausar() {
        principal.removeCallbacks(religar)
        val p = processo ?: return
        processo = null
        proxy = null
        rede.value = Rede()
        thread(isDaemon = true) { runCatching { p.outputStream.close() } } // sem entrada, o programa se encerra
    }

    /** Sai da conta e apaga a identidade deste celular na rede. */
    fun sair() {
        prefs.edit().remove("redePropria").apply()
        val p = processo
        principal.removeCallbacks(religar)
        processo = null
        proxy = null
        rede.value = Rede("saindo")
        thread(isDaemon = true) {
            if (p != null) runCatching {
                p.outputStream.run { write("{\"t\":\"sair\"}\n".toByteArray()); flush() }
                if (!p.waitFor(12, java.util.concurrent.TimeUnit.SECONDS)) p.destroy()
            }
            File(ctx.noBackupFilesDir, "rede").deleteRecursively()
            principal.post { if (processo == null) rede.value = Rede() }
        }
    }

    private fun dizer(t: String) {
        val p = processo ?: return
        thread(isDaemon = true) { runCatching { p.outputStream.run { write("{\"t\":\"$t\"}\n".toByteArray()); flush() } } }
    }

    /** Computadores do Tailscale vao pelo embutido; se ele nao alcancar, tenta o caminho comum (o app do Tailscale). */
    val caminho = object : ProxySelector() {
        override fun select(uri: URI?): List<Proxy> {
            val p = proxy
            return if (p != null && nomeDoTailscale(uri?.host.orEmpty())) listOf(p, Proxy.NO_PROXY) else listOf(Proxy.NO_PROXY)
        }
        override fun connectFailed(uri: URI?, sa: SocketAddress?, ioe: IOException?) = Unit
    }

    /**
     * Um nome do Tailscale so vale se apontar para dentro da rede dele. Com o Tailscale desligado, quem responde e o
     * DNS do Wi-Fi em que o celular esta, e ele poderia mandar a chave do pareamento para outro lugar.
     */
    val dns = Dns { host ->
        val ips = Dns.SYSTEM.lookup(host)
        if (host.lowercase().endsWith(".ts.net")) ips.filter { ipDoTailscale(it.address) }.ifEmpty { throw UnknownHostException("$host fora da rede do Tailscale") } else ips
    }
}
