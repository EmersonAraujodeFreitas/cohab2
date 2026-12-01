# COHAB 2 · Site de regras, loja e entrega automática

> **Vender pelo site com Mercado Pago:** siga o [GUIA-CLOUDFLARE.md](GUIA-CLOUDFLARE.md) (servidor da loja grátis na Cloudflare, site continua no GitHub Pages).

Tudo em um só projeto, sem `npm install` (Node 18+ puro):

| Parte | Onde |
|---|---|
| Site público (início, regras, loja, rastreio de pedido) | `/` |
| Central da Staff (editar regras, pacotes, cupons, pedidos, configurações) | `/admin` |
| Resource do FiveM que entrega as compras | `fivem/cohab2_loja` |

---

> **Loja com entrega no jogo (VPS, base Creative, vRPex, QBCore, ESX ou outra):** siga o guia [INSTALAR-VPS.md](INSTALAR-VPS.md).

## Painel administrativo no GitHub Pages

Abra `emersonaraujodefreitas.github.io/cohab2/public/admin.html` e entre com um token do GitHub:

1. Acesse github.com/settings/personal-access-tokens/new
2. Repository access: **Only select repositories** → `cohab2`
3. Permissions → Repository permissions → **Contents: Read and write**
4. Gere o token e cole no painel

No painel você edita regras, loja, textos, links, logo e cor, conecta o servidor FiveM (código do cfx.re/join) e faz backup.
Cada publicação vira um commit em `public/site.json` e o site atualiza em cerca de 1 minuto.

## O que o painel faz

| Aba | GitHub Pages | VPS |
|---|---|---|
| Regras (com pré-visualização, registro de mudanças e aviso no Discord) | sim | sim |
| Loja e pacotes (com pré-visualização) | sim | sim |
| Páginas do site: Avisos, Eventos, Facções, Streamers, Galeria, Como entrar | sim | sim |
| Versões (desfazer qualquer publicação) | sim (histórico do GitHub) | sim |
| Configurações (inclui webhook do Discord) | sim | sim |
| Integração FiveM | parcial | completa (chave, entrega de teste) |
| Pedidos, Vendas (relatório mensal) e VIPs (vencimentos) | não | sim |

## GitHub Pages × servidor próprio

- **GitHub Pages** (`emersonaraujodefreitas.github.io/cohab2`) mostra só a **vitrine**: início, regras e loja, usando os dados de `public/demo.json`. Lá não funcionam painel, Pix nem entrega no FiveM, porque o Pages não roda servidor.
- **Square Cloud** roda o `server.js`: painel `/admin`, regras editáveis, pedidos, Pix e entrega automática. É o site "de verdade".

## 1. Subir o site na Square Cloud

1. Envie o **cohab2-squarecloud.zip** em *Nova aplicação → Upload*.
   O arquivo `squarecloud.app` já vem pronto (subdomínio `cohab2` · troque se já estiver em uso).
2. Em **Variáveis de ambiente**, crie `ADMIN_PASSWORD` com a senha do painel (usuário: `admin`).
   Se não criar, a senha é gerada sozinha e aparece no **log** da aplicação na primeira inicialização.
3. Abra `https://cohab2.squareweb.app/admin`, entre e vá em **Configurações**:
   - **Endereço público do site** → `https://cohab2.squareweb.app` (ou seu domínio)
   - **Endereço de conexão** → `cfx.re/join/xxxxx`
   - **Discord**, redes sociais, logo, cor de destaque

> **Antes de reenviar uma nova versão do zip**, baixe o backup em *Equipe e backup → Baixar backup*
> e restaure depois. O banco fica em `data/db.json`, criado na primeira execução.

## 2. Ativar o Pix automático (Mercado Pago)

1. Mercado Pago → *Suas integrações* → crie uma aplicação → **Credenciais de produção** → copie o **Access Token** (`APP_USR-...`).
2. Cole em **Configurações → Access Token do Mercado Pago** e salve.
3. Pronto: o site gera QR Code + Pix Copia e Cola, e a aprovação é automática (webhook + verificação direta na API do MP · o site nunca confia só no aviso recebido).

Sem o token, a loja funciona em **modo manual**: mostra sua chave Pix e a staff aprova o pedido no painel (*Pedidos → Aprovar*). A entrega no jogo continua automática.

## 3. Instalar a entrega no servidor FiveM

1. Copie a pasta `fivem/cohab2_loja` para `resources/` do servidor.
2. Edite `config.lua`:
   - `Config.ApiUrl` → endereço do site
   - `Config.ApiKey` → chave em **Painel → Integração FiveM**
   - `Config.Framework` → `painel` (a base é escolhida no painel do site) (outras bases: `custom`, implementando as funções no próprio config)
3. No `server.cfg`: `ensure cohab2_loja` (depois do `vrp` e do `oxmysql`).
4. Se a base não for vRP/Creative, apague a linha `@vrp/lib/utils.lua` do `fxmanifest.lua`.

**Como a entrega funciona**
- A cada 30 s o resource busca pedidos pagos. Se o jogador do ID estiver online, entrega e mostra o aviso na tela; se estiver offline, o pedido fica "Aguardando jogador" e cai quando ele entrar.
- Tipos de entrega por pacote (configurados no painel): **dinheiro no banco**, **item**, **veículo na garagem** (usa oxmysql · ajuste a tabela em `Config.VehicleTable`), **grupo/VIP com prazo em dias** (remove sozinho no vencimento) e **comando de console** (`{id}` = ID do jogador).
- Cada entrega é registrada no próprio servidor, então nunca entrega duas vezes por queda de internet. O botão **Reenviar** do painel gera uma nova entrega de propósito.
- No console do servidor, `cohab2_loja` força uma busca na hora.
- O resource envia a contagem de jogadores a cada minuto → o site mostra "X/Y na quebrada agora".

> ⚠️ Os nomes de grupos (`VipOuro`…), itens e modelos de veículos dos pacotes de exemplo são **ilustrativos**.
> Troque pelos nomes reais da sua base em **Loja e pacotes → Editar → Entrega automática** antes de vender.
> Os preços e pacotes de exemplo também devem ser revisados.

## 4. Editando as regras

*Painel → Regras*: renomeie seções e grupos, reordene, crie/edite/exclua regras. Nada vai ao ar até clicar **Publicar regras** (com uma nota do que mudou · aparece no site como "atualizado por").

No texto da regra, cada linha vira um parágrafo. Comece a linha com:
`•` lista · `❌`/`🚫` proibição (vermelho) · `💡` dica (azul) · `⚠️`/`📌` aviso (amarelo) · termine com `:` para subtítulo.
Os emojis são convertidos automaticamente em ícones SVG no site.

## Estrutura

```
server.js            servidor HTTP + API (público, admin, FiveM, webhook MP)
data/seed.json       dados iniciais (120 regras importadas do site antigo + loja exemplo)
public/              site (index.html, app.js, style.css, icons.js) e painel (admin.*)
fivem/cohab2_loja/   resource de entrega
squarecloud.app      configuração da Square Cloud
```

Site produzido por Delmondes Store.
