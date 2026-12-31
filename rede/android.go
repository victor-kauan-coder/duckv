//go:build linux || android

package main

// Sem isto, um programa avulso no Android nao acha a rede, o DNS nem os certificados do aparelho.
import _ "tailscale.com/feature/androidbin"
