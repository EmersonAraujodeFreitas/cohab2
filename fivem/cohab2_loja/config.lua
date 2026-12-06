Config = {}

-- Endereço do site. Site na MESMA VPS do FiveM: use o endereço local (mais rápido).
-- Em outra máquina: o domínio, ex.: 'https://loja.seudominio.com.br'
Config.ApiUrl      = 'http://127.0.0.1:3000'

-- Chave copiada do painel do site → Integração FiveM
Config.ApiKey      = 'COLE_A_CHAVE_DO_PAINEL_AQUI'

-- Base do servidor:
--   'painel'   → usa a base escolhida no painel do site (recomendado)
--   ou force aqui: 'creative' | 'vrpex' | 'qbcore' | 'esx' | 'custom'
Config.Framework   = 'painel'

Config.PollSeconds = 30     -- de quanto em quanto tempo busca entregas
Config.Debug       = false  -- true mostra mais detalhes no console

-- Mensagem que aparece pro jogador quando a compra cai
Config.Message = 'Sua compra %s foi entregue! Obrigado por apoiar a COHAB 2.'

-- Tela exclusiva da COHAB 2 quando a compra cai (cartão animado com som).
-- false = usa o aviso padrão da sua base.
Config.TelaExclusiva     = true
-- Faixa no topo da tela de todos: "Fulano acabou de garantir VIP Ouro na loja oficial".
-- Também dá pra desligar pelo painel do site (Configurações → Notificações de entrega).
Config.AnunciarParaTodos = true
-- Segundos que o cartão fica na tela (usado só até o painel mandar o tamanho e o tempo
-- escolhidos em Aparência → Tela no jogo, ou no jogo com /cohab2_tela)
Config.TempoNaTela       = 10

------------------------------------------------------------------------
-- CREATIVE
------------------------------------------------------------------------
Config.Creative = {
  groupLevel   = 1, -- nível da permissão dada nos VIPs: vRP.SetPermission(Passaporte, Grupo, Nivel)
  -- Carro: a linha completa gravada na tabela de veículos da Creative.
  -- Nomes das colunas iguais aos da sua tabela. Ajuste os valores se quiser
  -- (ex.: Fuel 100 = tanque cheio, Engine/Body/Health 1000 = carro novo).
  vehicleTable     = 'vehicles',
  colPassport      = 'Passport', colVehicle = 'Vehicle', colPlate = 'Plate',
  vehicleUppercase = false, -- true se na sua tabela o modelo fica em MAIÚSCULAS (ex.: SULTAN)
  vehicleColumns   = {
    Passport = '{passport}', Vehicle = '{model}', Plate = '{plate}', Tax = '{time}',
    Weight = 0, Save = 1, Rental = 0, Arrest = 0, Block = 0,
    Engine = 1000, Body = 1000, Health = 1000, Fuel = 100,
    Nitro = 0, Work = 0, Seatbelt = 0, Drift = 0,
    -- Doors, Windows e Tyres ficam vazios (NULL), igual a um carro novo
  },
  -- Aviso na tela. A ordem muda entre versões:
  --   v5: TriggerClientEvent('Notify', src, 'verde', msg, 10000)
  --   v6: TriggerClientEvent('Notify', src, 'Loja', msg, 'verde', 10000)
  notify = function(src, msg) TriggerClientEvent('Notify', src, 'verde', msg, 10000) end,
}

------------------------------------------------------------------------
-- VRPEX (vRP clássico)
------------------------------------------------------------------------
Config.Vrpex = {
  vehicleTable = 'vrp_user_vehicles', idColumn = 'user_id', modelColumn = 'vehicle',
  notify = function(src, msg) TriggerClientEvent('Notify', src, 'sucesso', msg, 10000) end,
}

------------------------------------------------------------------------
-- QBCORE (o jogador usa o citizenid, que aparece com /meuid)
------------------------------------------------------------------------
Config.QBCore = {
  garage     = 'pillboxgarage',
  vehicleSql = 'INSERT INTO player_vehicles (license, citizenid, vehicle, hash, mods, plate, garage, state) VALUES (?, ?, ?, ?, ?, ?, ?, ?)',
}

------------------------------------------------------------------------
-- ESX (o jogador usa o identifier, que aparece com /meuid)
-- VIP no ESX: use a entrega do tipo "comando" no painel.
------------------------------------------------------------------------
Config.ESX = {
  vehicleSql = "INSERT INTO owned_vehicles (owner, plate, vehicle, type, stored) VALUES (?, ?, ?, 'car', 1)",
}

------------------------------------------------------------------------
-- PERSONALIZADA: outra base? Escolha "Personalizada" no painel e preencha.
-- Cada função recebe o ID que o jogador digitou na loja. Devolva true quando der certo.
------------------------------------------------------------------------
Config.Custom = {
  getSource = function(id) return nil end,          -- source do jogador online, ou nil
  myId      = function(src) return nil end,         -- o que o /meuid mostra
  money     = function(id, src, amount) return false end,
  item      = function(id, src, item, amount) return false end,
  vehicle   = function(id, src, model) return false end,
  group     = function(id, src, group) return false end,
  ungroup   = function(id, group) return false end,
  notify    = function(src, msg) TriggerClientEvent('chat:addMessage', src, { args = { 'LOJA', msg } }) end,
}
