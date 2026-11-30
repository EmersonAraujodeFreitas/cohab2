#!/usr/bin/env bash
# COHAB 2 · instalação do site na VPS (Ubuntu/Debian)
# Uso:  sudo bash instalar-vps.sh loja.seudominio.com.br
#       (sem domínio: sudo bash instalar-vps.sh   → site em http://IP-DA-VPS:3000)
set -e
DOMINIO="${1:-}"

echo "==> Instalando Node.js 20 e Git"
if ! command -v node >/dev/null 2>&1 || [ "$(node -v | cut -d. -f1 | tr -d v)" -lt 18 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | bash -
  apt-get install -y nodejs
fi
apt-get install -y git

echo "==> Baixando o site do GitHub"
if [ -d /opt/cohab2/.git ]; then
  git -C /opt/cohab2 pull
else
  git clone https://github.com/EmersonAraujodeFreitas/cohab2.git /opt/cohab2
fi

if [ ! -f /etc/cohab2.env ]; then
  SENHA=$(tr -dc 'A-Za-z0-9' </dev/urandom | head -c 14)
  printf "PORT=3000\nADMIN_USER=admin\nADMIN_PASSWORD=%s\n" "$SENHA" > /etc/cohab2.env
  chmod 600 /etc/cohab2.env
fi

echo "==> Ligando o site como serviço (liga sozinho quando a VPS reinicia)"
cp /opt/cohab2/deploy/cohab2.service /etc/systemd/system/cohab2.service
systemctl daemon-reload
systemctl enable --now cohab2
systemctl restart cohab2

if [ -n "$DOMINIO" ]; then
  echo "==> Instalando Caddy (HTTPS automático) para $DOMINIO"
  apt-get install -y debian-keyring debian-archive-keyring apt-transport-https curl gnupg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor --yes -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update && apt-get install -y caddy
  printf "%s {\n  encode gzip\n  reverse_proxy 127.0.0.1:3000\n}\n" "$DOMINIO" > /etc/caddy/Caddyfile
  systemctl reload caddy || systemctl restart caddy
  ENDERECO="https://$DOMINIO"
else
  ENDERECO="http://$(curl -s ifconfig.me || echo IP-DA-VPS):3000"
fi

echo ""
echo "=============================================="
echo " Site no ar:   $ENDERECO"
echo " Painel:       $ENDERECO/admin"
echo " Usuário:      admin"
echo " Senha:        $(grep ADMIN_PASSWORD /etc/cohab2.env | cut -d= -f2)"
echo "=============================================="
echo " Atualizar depois:  cd /opt/cohab2 && git pull && systemctl restart cohab2"
