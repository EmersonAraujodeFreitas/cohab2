# COHAB 2 · Instalar a loja na VPS e testar a entrega no jogo

Com o site rodando na VPS, a loja vende com Pix e o resource `cohab2_loja` entrega a compra direto na conta do jogador. Funciona com **Creative, vRPex, QBCore, ESX** ou outra base (personalizada): você escolhe no painel.

## 1. Subir o site na VPS

### VPS Linux (Ubuntu/Debian)
Conectado como root na VPS, rode:

```bash
curl -fsSL https://raw.githubusercontent.com/EmersonAraujodeFreitas/cohab2/main/deploy/instalar-vps.sh -o instalar.sh
sudo bash instalar.sh loja.seudominio.com.br
```

- Com domínio: aponte antes um registro **A** do domínio para o IP da VPS. O HTTPS é configurado sozinho.
- Sem domínio: rode só `sudo bash instalar.sh` e o site fica em `http://IP-DA-VPS:3000`. Libere a porta 3000 no firewall.
- No fim aparecem o endereço do painel, o usuário `admin` e a senha.
- Atualizar depois: `cd /opt/cohab2 && git pull && systemctl restart cohab2`

### VPS Windows
1. Instale o **Node.js LTS** (nodejs.org) e o **Git** (git-scm.com).
2. No PowerShell: `git clone https://github.com/EmersonAraujodeFreitas/cohab2.git C:\cohab2`
3. Abra `C:\cohab2\deploy\iniciar-site-windows.bat` no bloco de notas, troque a senha e salve.
4. Dê dois cliques no `.bat`. O site fica em `http://IP-DA-VPS:3000` (libere a porta 3000 no Firewall do Windows).
5. Para ligar sozinho quando a VPS reiniciar: Agendador de Tarefas → Criar tarefa → Disparador "Ao iniciar o sistema" → Ação: o `.bat`.

## 2. Configurar no painel (`/admin`)
1. **Integração FiveM → Base do servidor**: escolha a sua base. Enquanto não escolher, as entregas ficam pausadas.
2. **Configurações → Loja e pagamento**: cole o **Access Token de produção do Mercado Pago** (Mercado Pago → Suas integrações → Credenciais de produção). Escolha as formas de pagamento: **Pix com QR Code no site** e/ou **Cartão, boleto e saldo** (página segura do Mercado Pago). Pagou e aprovou, o pedido vira Pago e a entrega cai sozinha.
3. **Configurações → Endereço do site para voltar depois de pagar**: o link do site (ex.: `https://emersonaraujodefreitas.github.io/cohab2/`).
4. **Integração FiveM**: copie a **chave da API**.
5. **Loja e pacotes**: em cada pacote, abra **Editar → Entrega automática** e coloque o que ele entrega:
   - Dinheiro (banco): valor, ex. `500000`
   - Item: nome do item igual ao da sua base + quantidade
   - Veículo: nome de spawn do carro
   - Grupo / VIP: nome da permissão da Creative (ex. `Ouro`) + dias
   - Comando: qualquer comando de console, `{id}` vira o passaporte

### Site no GitHub Pages + loja na VPS
O site pode continuar no GitHub Pages. No painel do GitHub, em **Configurações → Servidor da loja**, coloque o endereço HTTPS da VPS (ex.: `https://loja.seudominio.com.br`) e clique em **Testar**. A loja do site passa a criar os pedidos e cobrar pelo Mercado Pago nesse servidor. Se a VPS cair, a loja mostra "pagamento em manutenção" e nada é cobrado.

## 3. Instalar no servidor FiveM
1. Copie a pasta `fivem/cohab2_loja` para `resources/`.
2. Em `config.lua`:
   - `Config.ApiUrl = 'http://127.0.0.1:3000'` (site na mesma VPS) ou o domínio do site
   - `Config.ApiKey = '...'` (a chave do painel)
   - `Config.Framework = 'painel'` (usa a base escolhida no painel; ou force `'creative'`, `'vrpex'`, `'qbcore'`, `'esx'`, `'custom'`)
3. No `server.cfg`, depois da base (`vrp`, `qb-core` ou `es_extended`) e do `oxmysql`: `ensure cohab2_loja`
4. Reinicie. No console deve aparecer `[cohab2_loja] v1.1.0 iniciado` e, em até 30 segundos, `Base em uso: <sua base>`.
5. No painel → **Integração FiveM**, o status muda para **Conectado** em até 1 minuto.

## 4. Confirmar que chega no jogo (passo a passo)

**Qual é o meu ID?** Dentro da cidade digite **/meuid**. Na Creative/vRPex é o passaporte; no QBCore é o citizenid; no ESX é o identifier. É esse código que o jogador digita na loja.

**Teste rápido no console:** entre na cidade e, no console do servidor/txAdmin, rode com o seu ID:

```
cohab2_teste 1 money 1000
cohab2_teste 1 item <nome_do_item> 1
cohab2_teste 1 vehicle <modelo>
cohab2_teste 1 group <Permissao> 1
```

Cada linha deve responder `OK` e a coisa aparecer no jogo. Se der `FALHOU`, o console mostra o motivo (normalmente nome de item/permissão errado ou função com outro nome na sua versão da base).

**Teste completo (site → jogo):**
1. Painel → **Integração FiveM → Enviar entrega de teste**: seu ID + pacote **Teste de Entrega** (R$ 1.000 no banco).
2. Em até 30 segundos: aviso na tela, saldo do banco +1000 e o painel mostra **Entregue no jogo!**
3. Repita com o jogo fechado: o pedido fica **Aguardando o jogador** e cai quando você entrar.
4. Faça o mesmo com cada pacote de verdade antes de liberar a venda.

**Teste de compra de verdade:** deixe um pacote disponível, compre pelo site com o seu ID e pague o Pix (ou aprove em **Pedidos**). O fluxo é o mesmo do teste.

## Se não chegar
| O que aparece | O que fazer |
|---|---|
| Console: `Chave da API inválida` | Copie de novo a chave do painel para o `config.lua` |
| Console: `Sem resposta do site` | Confira `Config.ApiUrl` e se o site está no ar |
| Console: `Escolha a base do servidor no painel` | Escolha a base em Integração FiveM |
| Pedido fica "Aguardando o jogador" com você online | O ID informado não é o seu. Confira com /meuid |
| Pedido com "Erro" | Abra o pedido no painel: o motivo está no histórico |
| Carro não aparece na garagem | Ajuste `Config.Creative.vehicleSql` para as colunas da sua tabela `vehicles` |
| Sem aviso na tela | Ajuste `Config.Creative.notify` para a versão do seu Notify |
