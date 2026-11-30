Config = {}

-- Endereço do site (sem barra no final) e chave copiada do painel → Integração FiveM
Config.ApiUrl      = 'https://SEU-SITE.squareweb.app'
Config.ApiKey      = 'COLE_A_CHAVE_DO_PAINEL_AQUI'

-- 'vrpex' (vRP clássico / vRPex) | 'creative' (Creative v5+) | 'custom' (edite as funções abaixo)
Config.Framework   = 'vrpex'

Config.PollSeconds = 30     -- de quanto em quanto tempo busca entregas
Config.Debug       = false

-- Tabela de veículos (precisa do oxmysql). Ajuste para o banco da sua base.
Config.VehicleTable = {
  vrpex    = { table = 'vrp_user_vehicles', idColumn = 'user_id',  modelColumn = 'vehicle' },
  creative = { table = 'vehicles',          idColumn = 'Passport', modelColumn = 'vehicle' },
}

-- Mensagem que aparece para o jogador quando a compra cai
Config.Message = 'Sua compra %s foi entregue! Obrigado por apoiar a COHAB 2.'

--[[ FRAMEWORK CUSTOM ------------------------------------------------------
  Se a sua base não for vRPex/Creative, use Config.Framework = 'custom'
  e implemente as funções abaixo. Cada uma recebe o ID (passaporte) do
  jogador. Devolva true quando der certo.
---------------------------------------------------------------------------]]
Config.Custom = {
  getSource = function(id) return nil end,                 -- source do jogador online ou nil
  money     = function(id, src, amount) return false end,
  item      = function(id, src, item, amount) return false end,
  vehicle   = function(id, src, model) return false end,
  group     = function(id, src, group) return false end,
  ungroup   = function(id, group) return false end,         -- usado quando o VIP vence
  notify    = function(src, msg) TriggerClientEvent('chat:addMessage', src, { args = { 'LOJA', msg } }) end,
}
