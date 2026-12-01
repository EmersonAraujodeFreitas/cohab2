# Loja da COHAB 2 na Cloudflare: passo a passo completo

O site continua no **GitHub Pages**. A Cloudflare roda só o **servidor da loja**
(pedidos, Mercado Pago, entrega no FiveM e perfis da staff). É grátis para o
tamanho de uma cidade e o token do Mercado Pago fica guardado em segredo lá.

```
Jogador ──► site (GitHub Pages) ──► servidor da loja (Cloudflare) ──► Mercado Pago
                                          ▲                │
                         resource FiveM ──┘                └──► Discord da cidade
```

Tempo total: uns 30 minutos. Faça na ordem.

---

## Parte 1 a 4. Servidor da loja na Cloudflare (já feito)

O repositório **cohab2** está conectado direto na Cloudflare (Workers & Pages → `cohab2`).
Cada atualização no GitHub publica sozinha o servidor da loja, e o banco de dados D1
`cohab2-loja` foi criado automaticamente.

- Endereço do servidor da loja: **https://cohab2.skylleres12.workers.dev**
- Teste: abrir `https://cohab2.skylleres12.workers.dev/api/public` mostra as regras e os pacotes.

**Falta só a senha do dono** (usuário `admin`):
1. Cloudflare → **Workers & Pages → cohab2 → Settings → Variables and Secrets** (Variáveis e segredos) → **+ Add**.
2. Tipo: **Secret** · Nome: `ADMIN_PASSWORD` · Valor: a senha que você vai usar → **Deploy**.
3. Opcional: crie também o secret `MP_ACCESS_TOKEN` com o Access Token do Mercado Pago
   (ou cole o token depois pela aba Financeiro do painel).

## Parte 5. Ligar o site ao servidor da loja (2 min)

1. Abra o painel do site (cadeado no canto do site) e entre com o token do GitHub.
2. **Configurações → Loja e pagamento → Servidor da loja**: cole `https://cohab2.skylleres12.workers.dev` e clique em **Testar**.
3. **Salvar configurações**. Em cerca de 1 minuto a loja do site passa a vender.

## Parte 6. Conectar o Mercado Pago (5 min, só o dono)

**Pegar o token:**
1. Entre em **https://www.mercadopago.com.br/developers/panel/app** com a conta que vai **receber** o dinheiro.
2. **Criar aplicação** → nome `COHAB 2 Loja` → tipo **Pagamentos online** → produto **Checkout Pro** → criar.
3. Abra a aplicação → **Credenciais de produção** (se pedir, preencha os dados do negócio para ativar).
4. Copie o **Access Token** (começa com `APP_USR-`).

**Colar no painel:**
1. Aba **Financeiro** → **Entrar no servidor da loja** com usuário `admin` e a senha do secret `ADMIN_PASSWORD`.
2. Cole o Access Token → **Testar** (mostra o nome da sua conta do Mercado Pago) → **Salvar token**.
3. Em **Formas de pagamento**: deixe **Pix no site** e **Cartão, boleto e saldo** como preferir.
4. **Endereço do site para voltar depois de pagar**: `https://emersonaraujodefreitas.github.io/cohab2/public/` → **Salvar**.

Não precisa cadastrar webhook no Mercado Pago: o servidor manda o endereço em cada cobrança.

## Parte 7. Avisos no Discord (2 min)

1. No Discord: configurações do canal de entregas → **Integrações → Webhooks → Novo webhook → Copiar URL**.
2. Painel → **Configurações → Notificações de entrega** → cole no campo **Webhook do canal de entregas**.
3. **Enviar exemplo no Discord** para conferir → **Salvar configurações**.

## Parte 8. Instalar no servidor FiveM (10 min)

1. Painel → **Integração FiveM**: escolha a **base** (Creative, vRPex, QBCore, ESX) e salve.
2. Na mesma aba, copie a **Chave da API** e o bloco **config.lua** (já vem com o endereço da Cloudflare).
3. Baixe o resource (botão **Baixar (ZIP)**) e copie a pasta `fivem/cohab2_loja` para a pasta `resources` do servidor.
4. Abra `resources/cohab2_loja/config.lua` e deixe assim:
   ```lua
   Config.ApiUrl    = 'https://cohab2.skylleres12.workers.dev'
   Config.ApiKey    = 'A CHAVE COPIADA DO PAINEL'
   Config.Framework = 'painel'
   ```
5. No `server.cfg`, adicione `ensure cohab2_loja` (depois da sua base) e reinicie o servidor.
6. No console deve aparecer `[cohab2_loja] v1.2.0 iniciado`. No painel, o topo muda para **Cidade online**.

## Parte 9. Testar antes de abrir as vendas (5 min)

1. Entre na cidade e digite `/meuid` para ver o seu ID.
2. Painel → **Integração FiveM → Enviar entrega de teste** → seu ID → pacote **Teste de Entrega** → **Enviar teste**.
   Em até 30 segundos aparece a tela da COHAB 2 no jogo e o pedido vira **Entregue** no painel.
3. Teste de verdade: no site, compre o pacote de **R$ 1,00** com Pix. O pedido deve aprovar sozinho,
   cair no jogo e avisar no Discord.
4. Tudo certo? Ajuste o preço desse pacote ou oculte ele na aba **Loja e pacotes**.

## Parte 10. Equipe

Painel → **Equipe e backup** → **Novo perfil**:
- **Administrador**: regras, páginas, loja, pedidos, VIPs, FiveM, itens do jogo e configurações.
- **Staff**: só regras e páginas (vê pedidos sem valores).
- **Financeiro, vendas, equipe e backup**: só o dono.

Cada pessoa entra no painel com o próprio token do GitHub e, nas abas da loja, com o usuário criado aqui.

---

## Problemas comuns

| O que aparece | O que fazer |
|---|---|
| Painel: *Defina o segredo ADMIN_PASSWORD* | Crie o secret `ADMIN_PASSWORD` na Cloudflare (Parte 1 a 4). |
| Site: *Pagamento pelo site em manutenção* | O endereço do servidor da loja está errado ou vazio (Parte 5). |
| Pedido fica *Aguardando Pix* com Mercado Pago conectado | Abra **Meu pedido** de novo: o servidor confere o pagamento a cada consulta. Se seguir, confira o token em **Financeiro → Testar**. |
| Pedido *Pago* mas não cai no jogo | Console do FiveM: chave errada (`Chave da API inválida`) ou jogador offline (fica *Aguardando jogador* até ele entrar). |
| Mudei a loja e o servidor não viu | Espere 1 a 2 minutos: o GitHub publica e o servidor relê os pacotes a cada minuto. |

## Limites do plano grátis

Workers: 100 mil requisições por dia. Banco D1: 5 milhões de leituras e 100 mil gravações por dia.
O resource do FiveM usa umas 4 mil por dia, então sobra muito para as vendas.
