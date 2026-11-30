Config = {}

-- Endereço do site. Se o site roda na MESMA VPS do FiveM, use o endereço local (mais rápido):
--   Config.ApiUrl = 'http://127.0.0.1:3000'
-- Se roda em outra máquina, use o domínio: 'https://loja.seudominio.com.br'
Config.ApiUrl      = 'http://127.0.0.1:3000'

-- Chave copiada do painel do site → Integração FiveM
Config.ApiKey      = 'COLE_A_CHAVE_DO_PAINEL_AQUI'

-- 'creative' (Creative v5/v6) | 'vrpex' | 'custom'
Config.Framework   = 'creative'

Config.PollSeconds = 30     -- de quanto em quanto tempo busca entregas
Config.Debug       = false  -- true mostra mais detalhes no console

-- Mensagem que aparece pro jogador quando a compra cai
Config.Message = 'Sua compra %s foi entregue! Obrigado por apoiar a COHAB 2.'

------------------------------------------------------------------------
-- CREATIVE
------------------------------------------------------------------------
Config.Creative = {
  -- Nível da permissão dada nos pacotes de VIP (vRP.SetPermission(Passaporte, Grupo, Nivel))
  groupLevel = 1,

  -- Carro na garagem. Primeiro tenta a query pronta da base; se não existir, usa o SQL abaixo (oxmysql).
  vehicleQuery = 'vehicles/addVehicles',
  vehicleSql   = 'INSERT IGNORE INTO vehicles (Passport, vehicle, plate, work, tax) VALUES (?, ?, ?, ?, ?)',

  -- Aviso na tela (Notify da Creative). A ordem dos parâmetros muda entre versões:
  --   v5:  TriggerClientEvent('Notify', src, 'verde', msg, 10000)
  --   v6:  TriggerClientEvent('Notify', src, 'Loja', msg, 'verde', 10000)
  notify = function(src, msg)
    TriggerClientEvent('Notify', src, 'verde', msg, 10000)
  end,
}

------------------------------------------------------------------------
-- VRPEX (vRP clássico)
------------------------------------------------------------------------
Config.VehicleTable = {
  vrpex = { table = 'vrp_user_vehicles', idColumn = 'user_id', modelColumn = 'vehicle' },
}

------------------------------------------------------------------------
-- CUSTOM: outra base? Use Config.Framework = 'custom' e preencha.
-- Cada função recebe o ID (passaporte). Devolva true quando der certo.
------------------------------------------------------------------------
Config.Custom = {
  getSource = function(id) return nil end,
  money     = function(id, src, amount) return false end,
  item      = function(id, src, item, amount) return false end,
  vehicle   = function(id, src, model) return false end,
  group     = function(id, src, group) return false end,
  ungroup   = function(id, group) return false end,
  notify    = function(src, msg) TriggerClientEvent('chat:addMessage', src, { args = { 'LOJA', msg } }) end,
}
