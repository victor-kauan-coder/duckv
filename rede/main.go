// duckv-rede: o Tailscale embutido do duckV (tsnet), sem instalar o Tailscale e sem usar a VPN do aparelho.
//
// Roda como programa filho, no computador (chamado por hub/rede-embutida.mjs) e no celular (RedePropria.kt).
// Os dois conversam por linhas JSON:
//
//	saida:   {"t":"entrar","url":"https://login.tailscale.com/..."}  falta entrar na conta
//	         {"t":"aprovar"}                                        falta o dono da rede aprovar o aparelho
//	         {"t":"ligado","nome":"duckv-pc.rede.ts.net","https":true}            no computador
//	         {"t":"ligado","nome":"...","proxy":"127.0.0.1:123","senha":"..."}    no celular
//	         {"t":"ligando"}  {"t":"erro","texto":"..."}
//	entrada: {"t":"rede"} a rede do aparelho mudou; {"t":"sair"} sai da conta.
//
// Fechar a entrada encerra o programa: ele nunca fica rodando sem o duckV.
package main

import (
	"bufio"
	"context"
	"crypto/rand"
	"encoding/hex"
	"encoding/json"
	"errors"
	"flag"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"net/http/httputil"
	"net/netip"
	"net/url"
	"os"
	"strings"
	"sync"
	"time"

	"tailscale.com/client/local"
	"tailscale.com/envknob"
	"tailscale.com/ipn"
	"tailscale.com/ipn/ipnstate"
	"tailscale.com/net/socks5"
	"tailscale.com/tsnet"
)

type recado struct {
	T     string `json:"t"`
	URL   string `json:"url,omitempty"`
	Nome  string `json:"nome,omitempty"`
	HTTPS bool   `json:"https,omitempty"`
	Proxy string `json:"proxy,omitempty"`
	Senha string `json:"senha,omitempty"`
	Texto string `json:"texto,omitempty"`
}

var falar = func() func(recado) {
	var mu sync.Mutex
	saida := json.NewEncoder(os.Stdout)
	return func(r recado) {
		mu.Lock()
		defer mu.Unlock()
		saida.Encode(r)
	}
}()

func main() {
	modo := flag.String("modo", "", "pc ou celular")
	pasta := flag.String("pasta", "", "onde fica a identidade deste aparelho na rede")
	nome := flag.String("nome", "duckv", "nome do aparelho na rede")
	porta := flag.Int("porta", 8765, "porta do duckV neste computador")
	flag.Parse()
	if (*modo != "pc" && *modo != "celular") || *pasta == "" {
		fmt.Fprintln(os.Stderr, "uso: duckv-rede -modo pc|celular -pasta PASTA [-nome NOME] [-porta N]")
		os.Exit(2)
	}
	// Nada de registros enviados para a Tailscale, nem de links de login no terminal.
	envknob.SetNoLogsNoSupport()
	log.SetOutput(io.Discard)

	ctx, parar := context.WithCancel(context.Background())
	defer parar()
	s := &tsnet.Server{
		Dir:      *pasta,
		Hostname: *nome,
		Logf:     func(string, ...any) {},
		UserLogf: func(string, ...any) {},
	}
	if err := rodar(ctx, parar, s, *modo, *porta); err != nil && ctx.Err() == nil {
		falar(recado{T: "erro", Texto: err.Error()})
		s.Close()
		os.Exit(1)
	}
	s.Close()
}

func rodar(ctx context.Context, parar func(), s *tsnet.Server, modo string, porta int) error {
	falar(recado{T: "ligando"})
	lc, err := s.LocalClient() // liga o servidor
	if err != nil {
		return err
	}
	go ouvirPai(ctx, parar, s, lc)

	bus, err := lc.WatchIPNBus(ctx, ipn.NotifyInitialState)
	if err != nil {
		return err
	}
	defer bus.Close()
	var pronto *recado // o que foi publicado; so se publica uma vez
	pediu := false
	for {
		n, err := bus.Next()
		if err != nil {
			return err
		}
		if n.ErrMessage != nil {
			return errors.New(*n.ErrMessage)
		}
		if n.State == nil && n.BrowseToURL == nil {
			continue
		}
		st, err := lc.StatusWithoutPeers(ctx)
		if err != nil {
			return err
		}
		switch st.BackendState {
		case ipn.NeedsLogin.String():
			if st.AuthURL != "" {
				falar(recado{T: "entrar", URL: st.AuthURL})
			} else if pronto != nil && !pediu {
				// A chave do aparelho venceu, ou ele foi tirado da rede: pede um link novo. O primeiro o tsnet ja pede.
				pediu = true
				if err := lc.StartLoginInteractive(ctx); err != nil {
					return err
				}
			}
		case ipn.NeedsMachineAuth.String():
			falar(recado{T: "aprovar"})
		case ipn.Running.String():
			pediu = false
			if pronto == nil {
				if modo == "pc" {
					pronto, err = publicar(ctx, s, lc, st, porta)
				} else {
					pronto, err = abrirProxy(s, lc)
				}
				if err != nil {
					return err
				}
			}
			pronto.Nome = nomeDe(st)
			falar(*pronto)
		default:
			falar(recado{T: "ligando"})
		}
	}
}

func ouvirPai(ctx context.Context, parar func(), s *tsnet.Server, lc *local.Client) {
	defer parar()
	linhas := bufio.NewScanner(os.Stdin)
	for linhas.Scan() {
		var r recado
		if json.Unmarshal(linhas.Bytes(), &r) != nil {
			continue
		}
		switch r.T {
		case "rede":
			// No Android o programa nao e avisado quando o Wi-Fi vira dados moveis: quem conta e o app.
			if m, ok := s.Sys().NetMon.GetOK(); ok {
				m.InjectEvent()
			}
		case "sair":
			c, fim := context.WithTimeout(ctx, 10*time.Second)
			lc.Logout(c)
			fim()
			return
		}
	}
}

func nomeDe(st *ipnstate.Status) string {
	if st.Self != nil && st.Self.DNSName != "" {
		return strings.ToLower(strings.TrimSuffix(st.Self.DNSName, "."))
	}
	if len(st.TailscaleIPs) > 0 {
		return st.TailscaleIPs[0].String()
	}
	return ""
}

// ---------------------------------------------------------------- computador

// publicar abre o duckV deste computador so para a rede do Tailscale: em HTTPS se os certificados estiverem
// ligados no painel, senao em HTTP, que dentro dela ja viaja criptografado.
func publicar(ctx context.Context, s *tsnet.Server, lc *local.Client, st *ipnstate.Status, porta int) (*recado, error) {
	comHTTPS := false
	var ouvinte net.Listener
	if len(st.CertDomains) > 0 {
		// Tira o certificado antes de anunciar o endereco: no primeiro acesso, ele demora mais do que o celular espera.
		c, fim := context.WithTimeout(ctx, 90*time.Second)
		_, _, err := lc.CertPair(c, st.CertDomains[0])
		fim()
		if err == nil {
			if l, err := s.ListenTLS("tcp", ":443"); err == nil {
				ouvinte, comHTTPS = l, true
			}
		}
	}
	if ouvinte == nil {
		l, err := s.Listen("tcp", ":80")
		if err != nil {
			return nil, err
		}
		ouvinte = l
	}
	servidor := &http.Server{Handler: ponte(porta), ReadHeaderTimeout: 15 * time.Second, ErrorLog: log.Default()}
	go func() {
		err := servidor.Serve(ouvinte)
		if ctx.Err() != nil {
			return // fechando de proposito: main termina de salvar e encerra
		}
		falar(recado{T: "erro", Texto: err.Error()})
		os.Exit(1) // sem o servidor nao ha o que manter; o duckV liga de novo
	}()
	return &recado{T: "ligado", HTTPS: comHTTPS}, nil
}

// ponte entrega cada pedido ao duckV, que so escuta em 127.0.0.1.
func ponte(porta int) http.Handler {
	destino := &url.URL{Scheme: "http", Host: fmt.Sprintf("127.0.0.1:%d", porta)}
	return &httputil.ReverseProxy{
		Rewrite: func(r *httputil.ProxyRequest) {
			r.SetURL(destino)
			r.Out.Host = r.In.Host // o duckV confere o nome (DNS rebinding)
			r.SetXForwarded()
			// E por este cabecalho que o duckV sabe que o pedido veio da rede, e nao deste computador.
			if r.Out.Header.Get("X-Forwarded-For") == "" {
				r.Out.Header.Set("X-Forwarded-For", "rede")
			}
		},
		Transport: &http.Transport{MaxIdleConnsPerHost: 16, IdleConnTimeout: 90 * time.Second, DisableCompression: true},
		ErrorHandler: func(w http.ResponseWriter, _ *http.Request, _ error) {
			http.Error(w, "O duckV deste computador nao respondeu.", http.StatusBadGateway)
		},
	}
}

// ---------------------------------------------------------------- celular

// abrirProxy da ao app um SOCKS5 em 127.0.0.1. Outros apps do celular alcancam essa porta, entao ela pede senha,
// nova a cada vez, e so leva a aparelhos da propria rede do Tailscale.
func abrirProxy(s *tsnet.Server, lc *local.Client) (*recado, error) {
	sorteio := make([]byte, 24)
	if _, err := rand.Read(sorteio); err != nil {
		return nil, err
	}
	senha := hex.EncodeToString(sorteio)
	ouvinte, err := net.Listen("tcp", "127.0.0.1:0")
	if err != nil {
		return nil, err
	}
	servidor := &socks5.Server{
		Logf:     func(string, ...any) {},
		Username: "duckv",
		Password: senha,
		Dialer: func(ctx context.Context, rede, endereco string) (net.Conn, error) {
			if !strings.HasPrefix(rede, "tcp") {
				return nil, errors.New("so TCP")
			}
			st, err := lc.Status(ctx)
			if err != nil {
				return nil, err
			}
			destino, err := naRede(st, endereco)
			if err != nil {
				return nil, err
			}
			return s.Dial(ctx, "tcp", destino.String())
		},
	}
	go func() {
		servidor.Serve(ouvinte)
		os.Exit(1)
	}()
	return &recado{T: "ligado", Proxy: ouvinte.Addr().String(), Senha: senha}, nil
}

// naRede troca nome:porta pelo IP do aparelho na rede do Tailscale. O que nao e um aparelho dela e recusado: sem
// isso, um nome desconhecido iria para o DNS comum e a chave do celular poderia parar em outro lugar.
func naRede(st *ipnstate.Status, endereco string) (netip.AddrPort, error) {
	nada := netip.AddrPort{}
	host, porta, err := net.SplitHostPort(endereco)
	if err != nil {
		return nada, err
	}
	ip, _ := netip.ParseAddr(host)
	nome := strings.TrimSuffix(strings.ToLower(host), ".")
	for _, p := range st.Peer {
		if len(p.TailscaleIPs) == 0 {
			continue
		}
		achou := nome != "" && nome == strings.TrimSuffix(strings.ToLower(p.DNSName), ".")
		alvo := p.TailscaleIPs[0]
		for _, i := range p.TailscaleIPs {
			if ip.IsValid() && i == ip.Unmap() {
				achou, alvo = true, i
			}
		}
		if achou {
			return netip.ParseAddrPort(net.JoinHostPort(alvo.String(), porta))
		}
	}
	return nada, fmt.Errorf("%s nao esta na sua rede do Tailscale", host)
}
