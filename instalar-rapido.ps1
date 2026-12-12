# Instalacao rapida do duckV no Windows, com um comando so (no PowerShell):
#
#   irm https://raw.githubusercontent.com/victor-kauan-coder/duckv/main/instalar-rapido.ps1 | iex
#
# Baixa o duckV para %USERPROFILE%\duckv (ou atualiza, se ja estiver la), instala o Node.js pelo
# winget quando falta e roda a instalacao sem perguntas: as contas entram depois pelo celular,
# no botao "Entrar nesta conta".
#
# Opcoes, por variavel de ambiente (antes do comando: $env:DUCKV_PASTA = 'D:\duckv'):
#   DUCKV_PASTA      onde instalar (padrao: %USERPROFILE%\duckv)
#   DUCKV_BRANCH     branch do GitHub a baixar (padrao: main)
#   DUCKV_PERGUNTAR  1 faz as perguntas de sempre (S ou N) em vez de usar as respostas padrao
$ErrorActionPreference = 'Stop'
$ProgressPreference = 'SilentlyContinue'

$repo = 'victor-kauan-coder/duckv'
$branch = if ($env:DUCKV_BRANCH) { $env:DUCKV_BRANCH } else { 'main' }
$pasta = if ($env:DUCKV_PASTA) { $env:DUCKV_PASTA } else { Join-Path $env:USERPROFILE 'duckv' }

function Falha($msg) { Write-Host "`n Erro: $msg" -ForegroundColor Red; exit 1 }

Write-Host ''
Write-Host ' duckV - instalacao rapida'
Write-Host ' ========================='
Write-Host ''

# ---------------------------------------------------------------- Node.js 22+
function VersaoNode {
  try { [int]((& node -v) -replace '^v', '' -split '\.')[0] } catch { 0 }
}
if ((VersaoNode) -lt 22) {
  Write-Host ' O duckV precisa do Node.js 22 ou mais novo. Instalando pelo winget...'
  if (-not (Get-Command winget -ErrorAction SilentlyContinue)) { Falha 'o winget nao esta disponivel. Instale o Node.js em https://nodejs.org e rode de novo.' }
  winget install -e --id OpenJS.NodeJS.LTS --force --accept-package-agreements --accept-source-agreements
  if ($LASTEXITCODE -ne 0) { Falha 'nao consegui instalar o Node.js. Instale em https://nodejs.org e rode de novo.' }
  # Esta janela ainda tem o PATH antigo: aponta direto para onde o Node.js foi instalado.
  $env:Path = "$env:ProgramFiles\nodejs;$env:APPDATA\npm;$env:Path"
  if ((VersaoNode) -lt 22) { Falha 'o Node.js foi instalado, mas esta janela nao o encontra. Abra o PowerShell de novo e repita o comando.' }
}

# ---------------------------------------------------------------- codigo do duckV
$git = Get-Command git -ErrorAction SilentlyContinue
if ((Test-Path (Join-Path $pasta '.git')) -and $git) {
  Write-Host " Atualizando o duckV em $pasta..."
  git -C $pasta pull --ff-only --quiet
  if ($LASTEXITCODE -ne 0) { Write-Host ' Nao consegui atualizar pelo git; sigo com a versao que ja esta la.' }
} elseif ((Test-Path $pasta) -and (Get-ChildItem $pasta -Force | Select-Object -First 1) -and -not (Test-Path (Join-Path $pasta 'setup.mjs'))) {
  Falha "a pasta $pasta ja existe e nao e do duckV. Escolha outra com `$env:DUCKV_PASTA."
} else {
  # Sem git, ou instalado antes sem git: o ZIP vai por cima, e contas.json, data\ e os atalhos ficam.
  Write-Host " Baixando o duckV para $pasta..."
  $tmp = Join-Path ([IO.Path]::GetTempPath()) ("duckv-" + [guid]::NewGuid())
  New-Item -ItemType Directory -Path $tmp | Out-Null
  try {
    $zip = Join-Path $tmp 'duckv.zip'
    Invoke-WebRequest -UseBasicParsing "https://codeload.github.com/$repo/zip/refs/heads/$branch" -OutFile $zip
    Expand-Archive $zip -DestinationPath $tmp
    $origem = Get-ChildItem $tmp -Directory | Select-Object -First 1
    New-Item -ItemType Directory -Force -Path $pasta | Out-Null
    Copy-Item -Path (Join-Path $origem.FullName '*') -Destination $pasta -Recurse -Force
  } catch { Falha "o download do duckV falhou: $_" } finally { Remove-Item $tmp -Recurse -Force -ErrorAction SilentlyContinue }
}

Set-Location $pasta
Write-Host ' Baixando as dependencias, isso leva um minuto...'
npm install --omit=dev --no-fund --no-audit --loglevel=error
if ($LASTEXITCODE -ne 0) { Falha 'a instalacao das dependencias falhou. Confira a internet e tente de novo.' }

if ($env:DUCKV_PERGUNTAR -eq '1') { node setup.mjs } else { node setup.mjs --rapido }
