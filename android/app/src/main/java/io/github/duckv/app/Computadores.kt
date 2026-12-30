package io.github.duckv.app

import android.content.SharedPreferences
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import org.json.JSONArray
import org.json.JSONObject
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec

/**
 * Um computador pareado com este celular. Cada um tem a propria chave, que so vale nele: um computador nunca
 * recebe a de outro. [chave] fica aberta so na memoria; no disco, cifrada (veja [Cofre]).
 */
data class Pc(val id: String, val nome: String, val base: String, val chave: String, val renomeado: Boolean = false) {
    override fun toString() = "Pc($nome)" // a chave nunca aparece num registro
}

/** O que o celular sabe de um computador agora. [ligado] nulo: ainda tentando pela primeira vez. */
data class Situacao(val ligado: Boolean? = null, val estado: Estado? = null)

/** Nome provisorio, ate o computador contar o dele: "pc-de-casa" de https://pc-de-casa.rede.ts.net. */
internal fun nomeDoEndereco(base: String): String {
    val host = base.substringAfter("://").substringBefore(':')
    return if (host.any { it.isLetter() }) host.substringBefore('.') else host
}

/**
 * A chave do pareamento comanda o computador. Ela e cifrada com uma chave do cofre do Android (Keystore), que nao sai
 * deste aparelho: copiar os arquivos do app para outro lugar nao basta para entrar.
 */
private object Cofre {
    private const val NOME = "duckv-pareamento"
    private const val CIFRA = "AES/GCM/NoPadding"

    private fun chave(): SecretKey {
        val ks = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (ks.getKey(NOME, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
            init(
                KeyGenParameterSpec.Builder(NOME, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                    .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).setKeySize(256).build(),
            )
        }.generateKey()
    }

    private fun b64(b: ByteArray) = Base64.encodeToString(b, Base64.NO_WRAP)

    /** Com o cofre do aparelho quebrado (acontece em alguns), guarda como antes: na pasta privada do app, fora de backup. */
    fun fechar(t: String): String = runCatching {
        val c = Cipher.getInstance(CIFRA).apply { init(Cipher.ENCRYPT_MODE, chave()) }
        "c:${b64(c.iv)}:${b64(c.doFinal(t.toByteArray()))}"
    }.getOrElse { "p:$t" }

    fun abrir(t: String): String? = when {
        t.startsWith("p:") -> t.drop(2)
        t.startsWith("c:") -> runCatching {
            val (_, iv, dados) = t.split(':')
            val c = Cipher.getInstance(CIFRA).apply { init(Cipher.DECRYPT_MODE, chave(), GCMParameterSpec(128, Base64.decode(iv, Base64.NO_WRAP))) }
            String(c.doFinal(Base64.decode(dados, Base64.NO_WRAP)))
        }.getOrNull()
        else -> null
    }
}

/** A lista de computadores no disco. */
internal object Guardados {
    fun gravar(p: SharedPreferences, pcs: List<Pc>) {
        val a = JSONArray()
        for (x in pcs) a.put(JSONObject().put("id", x.id).put("nome", x.nome).put("base", x.base).put("chave", Cofre.fechar(x.chave)).put("renomeado", x.renomeado))
        p.edit().putString("computadores", a.toString()).apply()
    }

    fun ler(p: SharedPreferences): List<Pc> {
        // ate a 2.26 havia um computador so, com a chave aberta no arquivo: vira o primeiro da lista
        val base = p.getString("base", null)
        val token = p.getString("token", null)
        if (base != null && token != null && !p.contains("computadores")) gravar(p, listOf(Pc("1", nomeDoEndereco(base), base, token)))
        if (p.contains("base") || p.contains("token")) p.edit().remove("base").remove("token").apply()
        val a = runCatching { JSONArray(p.getString("computadores", "[]")) }.getOrNull() ?: return emptyList()
        return List(a.length()) { a.getJSONObject(it) }.mapNotNull { o ->
            Cofre.abrir(o.optString("chave"))?.let { Pc(o.optString("id"), o.optString("nome"), o.optString("base"), it, o.optBoolean("renomeado")) }
        }
    }
}
