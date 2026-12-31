package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"io"
	"net"
	"net/http"
	"net/http/httptest"
	"net/url"
	"os"
	"os/exec"
	"path/filepath"
	"strings"
	"testing"
	"time"

	"tailscale.com/tailcfg"
	"tailscale.com/tstest/integration"
	"tailscale.com/tstest/integration/testcontrol"
	"tailscale.com/types/logger"
)

// O proprio teste se abre de novo como se fosse o programa: a conversa e pelas mesmas linhas que o duckV usa.
func TestMain(m *testing.M) {
	if os.Getenv("DUCKV_REDE_FILHO") == "1" {
		main()
		return
	}
	os.Exit(m.Run())
}

type filho struct {
	t       *testing.T
	entrada io.WriteCloser
	recados chan recado
	fim     chan error
}

func abrir(t *testing.T, controle, pasta, nome, modo, porta string) *filho {
	c := exec.Command(os.Args[0], "-modo", modo, "-pasta", pasta, "-nome", nome, "-porta", porta)
	c.Env = append(os.Environ(), "DUCKV_REDE_FILHO=1", "TS_CONTROL_URL="+controle)
	entrada, _ := c.StdinPipe()
	saida, _ := c.StdoutPipe()
	if err := c.Start(); err != nil {
		t.Fatal(err)
	}
	f := &filho{t, entrada, make(chan recado, 100), make(chan error, 1)}
	go func() {
		for l := bufio.NewScanner(saida); l.Scan(); {
			var r recado
			if json.Unmarshal(l.Bytes(), &r) == nil {
				f.recados <- r
			}
		}
		f.fim <- c.Wait()
	}()
	t.Cleanup(func() { c.Process.Kill() })
	return f
}

func (f *filho) espera(quer string) recado {
	f.t.Helper()
	limite := time.After(40 * time.Second)
	for {
		select {
		case r := <-f.recados:
			if r.T == quer {
				return r
			}
			if r.T != "ligando" {
				f.t.Fatalf("esperava %q e veio %+v", quer, r)
			}
		case <-limite:
			f.t.Fatalf("nao veio %q", quer)
		}
	}
}

func (f *filho) encerra() {
	f.t.Helper()
	select {
	case err := <-f.fim:
		if err != nil {
			f.t.Fatalf("encerrou com erro: %v", err)
		}
	case <-time.After(20 * time.Second):
		f.t.Fatal("nao encerrou")
	}
}

func TestCelularAlcancaOComputador(t *testing.T) {
	duckv := httptest.NewServer(http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
		fmt.Fprintf(w, "%s|%s", r.Header.Get("X-Forwarded-For"), r.Host)
	}))
	defer duckv.Close()
	_, porta, _ := net.SplitHostPort(strings.TrimPrefix(duckv.URL, "http://"))

	controle := &testcontrol.Server{
		DERPMap:         integration.RunDERPAndSTUN(t, logger.Discard, "127.0.0.1"),
		DNSConfig:       &tailcfg.DNSConfig{Proxied: true},
		MagicDNSDomain:  "rede.ts.net",
		RequireAuth:     true,
		ExplicitBaseURL: "https://login.tailscale.com",
		Logf:            logger.Discard,
	}
	controle.HTTPTestServer = httptest.NewUnstartedServer(controle)
	controle.HTTPTestServer.Start()
	defer controle.HTTPTestServer.Close()
	endereco := controle.HTTPTestServer.URL
	pastas := t.TempDir()

	entrar := func(nome, modo string) (*filho, recado) {
		f := abrir(t, endereco, filepath.Join(pastas, nome), nome, modo, porta)
		link := f.espera("entrar").URL
		if !strings.HasPrefix(link, "https://login.tailscale.com/") || !controle.CompleteAuth(link) {
			t.Fatalf("link de login estranho: %s", link)
		}
		return f, f.espera("ligado")
	}
	pc, noPC := entrar("duckv-pc", "pc")
	celular, noCelular := entrar("duckv-celular", "celular")
	if noPC.Nome != "duckv-pc.rede.ts.net" || noPC.HTTPS || noCelular.Senha == "" {
		t.Fatalf("pc %+v, celular %+v", noPC, noCelular)
	}

	pedir := func(r recado, senha, alvo string) (string, error) {
		proxy := &url.URL{Scheme: "socks5h", Host: r.Proxy, User: url.UserPassword("duckv", senha)}
		c := &http.Client{Timeout: 5 * time.Second, Transport: &http.Transport{Proxy: http.ProxyURL(proxy), DisableKeepAlives: true}}
		res, err := c.Get(alvo)
		if err != nil {
			return "", err
		}
		defer res.Body.Close()
		corpo, _ := io.ReadAll(res.Body)
		return string(corpo), nil
	}
	alcanca := func(r recado) {
		t.Helper()
		var corpo string
		var err error
		for fim := time.Now().Add(40 * time.Second); time.Now().Before(fim); time.Sleep(300 * time.Millisecond) {
			if corpo, err = pedir(r, r.Senha, "http://"+noPC.Nome+"/"); err == nil {
				break
			}
		}
		if err != nil || !strings.HasPrefix(corpo, "100.") || !strings.HasSuffix(corpo, "|"+noPC.Nome) {
			t.Fatalf("o celular nao alcancou o duckV do computador: %q %v", corpo, err)
		}
	}
	alcanca(noCelular)

	if c, err := pedir(noCelular, "errada", "http://"+noPC.Nome+"/"); err == nil {
		t.Errorf("senha errada passou: %q", c)
	}
	if c, err := pedir(noCelular, noCelular.Senha, duckv.URL); err == nil {
		t.Errorf("o proxy saiu da rede do Tailscale: %q", c)
	}

	// Fechar e abrir de novo nao pede login outra vez.
	celular.entrada.Close()
	celular.encerra()
	celular = abrir(t, endereco, filepath.Join(pastas, "duckv-celular"), "duckv-celular", "celular", porta)
	noCelular = celular.espera("ligado")
	alcanca(noCelular)

	// A rede mudou: continua funcionando.
	io.WriteString(celular.entrada, "{\"t\":\"rede\"}\n")
	time.Sleep(time.Second)
	alcanca(noCelular)

	// Sair da conta: na proxima vez, pede login.
	io.WriteString(pc.entrada, "{\"t\":\"sair\"}\n")
	pc.encerra()
	abrir(t, endereco, filepath.Join(pastas, "duckv-pc"), "duckv-pc", "pc", porta).espera("entrar")
}
