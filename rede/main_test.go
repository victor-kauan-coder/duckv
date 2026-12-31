package main

import (
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/netip"
	"net/url"
	"strconv"
	"testing"

	"tailscale.com/ipn/ipnstate"
	"tailscale.com/types/key"
)

func TestSoConectaNaRedeDoTailscale(t *testing.T) {
	st := &ipnstate.Status{Peer: map[key.NodePublic]*ipnstate.PeerStatus{
		key.NewNode().Public(): {DNSName: "pc.rede.ts.net.", TailscaleIPs: []netip.Addr{netip.MustParseAddr("100.64.0.7"), netip.MustParseAddr("fd7a:115c:a1e0::7")}},
		key.NewNode().Public(): {DNSName: "sem-ip.rede.ts.net."},
	}}
	for entra, quer := range map[string]string{
		"pc.rede.ts.net:443":      "100.64.0.7:443",
		"PC.rede.ts.net.:80":      "100.64.0.7:80",
		"100.64.0.7:80":           "100.64.0.7:80",
		"[fd7a:115c:a1e0::7]:443": "[fd7a:115c:a1e0::7]:443",
		"outro.rede.ts.net:443":   "",
		"sem-ip.rede.ts.net:443":  "",
		"exemplo.com:443":         "",
		"127.0.0.1:8765":          "",
		"192.168.0.1:80":          "",
		":80":                     "",
		"pc.rede.ts.net":          "",
		"pc.rede.ts.net:abc":      "",
	} {
		r, err := naRede(st, entra)
		if quer == "" && err == nil {
			t.Errorf("%s: devia recusar, deu %s", entra, r)
		}
		if quer != "" && (err != nil || r.String() != quer) {
			t.Errorf("%s: deu %s (%v), queria %s", entra, r, err, quer)
		}
	}
}

// O duckV trata pedido sem X-Forwarded-For como deste computador: quem vem da rede nao pode apagar nem forjar o cabecalho.
func TestPedidoDaRedeNuncaPareceLocal(t *testing.T) {
	duckv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, "%s|%s", r.Header.Get("X-Forwarded-For"), r.Host)
	}))
	defer duckv.Close()
	u, _ := url.Parse(duckv.URL)
	_, p, _ := net.SplitHostPort(u.Host)
	porta, _ := strconv.Atoi(p)

	for _, remoto := range []string{"100.64.0.9:5000", ""} {
		r := httptest.NewRequest("GET", "http://pc.rede.ts.net/", nil)
		r.RemoteAddr = remoto
		r.Header.Set("X-Forwarded-For", "127.0.0.1")
		r.Header.Set("Connection", "X-Forwarded-For")
		w := httptest.NewRecorder()
		ponte(porta).ServeHTTP(w, r)
		corpo, _ := io.ReadAll(w.Result().Body)
		quer := "rede|pc.rede.ts.net"
		if remoto != "" {
			quer = "100.64.0.9|pc.rede.ts.net"
		}
		if string(corpo) != quer {
			t.Errorf("remoto %q: o duckV recebeu %q, queria %q", remoto, corpo, quer)
		}
	}
}
