--[[ =====================================================================
  COHAB 2 · cohab2_loja
  Busca no site as compras pagas e entrega na conta do jogador.
  · A base (Creative, vRPex, QBCore, ESX ou personalizada) é escolhida no
    painel do site (ou forçada no config.lua).
  · Jogador offline: fica aguardando e é entregue quando ele entrar.
  · Cada entrega fica registrada aqui (KVP) pra nunca entregar 2 vezes,
    mesmo se a internet cair entre a entrega e a confirmação.
===================================================================== ]]
local VERSION = '1.3.0'
local ACTIVE = nil              -- base em uso: creative | vrpex | qbcore | esx | custom
local vRP, QBCore, ESX

local function log(...) if Config.Debug then print('^3[cohab2_loja]^7', ...) end end
local function warn(...) print('^1[cohab2_loja]^7', ...) end
local NOMES = { creative = 'Creative', vrpex = 'vRPex', qbcore = 'QBCore', esx = 'ESX', custom = 'Personalizada' }

-- ------------------------------------------------------------ carrega a base escolhida
local function loadVrp()
  if vRP then return true end
  if GetResourceState('vrp') ~= 'started' then return false, 'resource "vrp" não está iniciado' end
  if not module then
    local code = LoadResourceFile('vrp', 'lib/utils.lua')
    if not code then return false, 'não achei vrp/lib/utils.lua' end
    local fn, err = load(code, '@vrp/lib/utils.lua')
    if not fn then return false, err end
    local ok, e = pcall(fn); if not ok then return false, e end
  end
  local ok, Proxy = pcall(function() return module('vrp', 'lib/Proxy') end)
  if not ok or not Proxy then return false, 'não consegui carregar o Proxy do vRP' end
  vRP = Proxy.getInterface('vRP')
  return true
end

local function ensureBase(name)
  if name == 'creative' or name == 'vrpex' then return loadVrp() end
  if name == 'qbcore' then
    if QBCore then return true end
    local ok, obj = pcall(function() return exports['qb-core']:GetCoreObject() end)
    if ok and obj then QBCore = obj return true end
    return false, 'não achei o qb-core'
  end
  if name == 'esx' then
    if ESX then return true end
    local ok, obj = pcall(function() return exports['es_extended']:getSharedObject() end)
    if ok and obj then ESX = obj return true end
    return false, 'não achei o es_extended'
  end
  if name == 'custom' then return true end
  return false, 'base desconhecida: ' .. tostring(name)
end

local function setBase(name)
  if not name or name == '' then return false end
  if ACTIVE == name then return true end
  local ok, err = ensureBase(name)
  if not ok then warn(('Não consegui usar a base %s: %s'):format(NOMES[name] or name, tostring(err))) return false end
  ACTIVE = name
  print(('^2[cohab2_loja]^7 Base em uso: %s'):format(NOMES[name] or name))
  return true
end

-- ------------------------------------------------------------ utilidades
local function sql(query, params)
  if GetResourceState('oxmysql') ~= 'started' then return false, 'oxmysql não iniciado' end
  local ok, err = pcall(function() return exports.oxmysql:insert_async(query, params) end)
  if not ok then return false, err end
  return true
end
local function randomPlate()
  local chars, p = 'ABCDEFGHJKLMNPQRSTUVWXYZ', ''
  for i = 1, 8 do
    if i <= 2 or i >= 6 then local n = math.random(1, #chars) p = p .. chars:sub(n, n)
    else p = p .. tostring(math.random(0, 9)) end
  end
  return p
end
local function idFor(raw)
  if ACTIVE == 'creative' or ACTIVE == 'vrpex' then return tonumber(raw) end
  return tostring(raw)
end


-- placa no padrão Mercosul (ABC1D23), sem repetir nenhuma que já exista na tabela
local function mercosulPlate()
  local L, p = 'ABCDEFGHJKLMNPQRSTUVWXYZ', ''
  local function l() local n = math.random(1, #L) return L:sub(n, n) end
  return l() .. l() .. l() .. math.random(0, 9) .. l() .. math.random(0, 9) .. math.random(0, 9)
end
local function q(query, params, kind)
  if GetResourceState('oxmysql') ~= 'started' then return nil, 'oxmysql não iniciado' end
  local ok, res = pcall(function() return exports.oxmysql[kind or 'scalar_async'](exports.oxmysql, query, params) end)
  if not ok then return nil, tostring(res) end
  return res
end
-- Creative: grava a linha completa na tabela de veículos (colunas em Config.Creative.vehicleColumns)
local function creativeVehicle(passport, model)
  local C = Config.Creative
  local tbl = C.vehicleTable or 'vehicles'
  local colP, colV, colPlate = C.colPassport or 'Passport', C.colVehicle or 'Vehicle', C.colPlate or 'Plate'
  if C.vehicleUppercase then model = string.upper(model) end
  -- já tem esse carro? não duplica (a garagem da Creative costuma aceitar 1 de cada modelo)
  local has = q(('SELECT COUNT(*) FROM `%s` WHERE `%s` = ? AND `%s` = ?'):format(tbl, colP, colV), { passport, model })
  if has and tonumber(has) > 0 then return false, 'o jogador já tem o veículo ' .. model end
  local plate
  local okGen, gen = pcall(function() return vRP.GeneratePlate and vRP.GeneratePlate() end)
  if okGen and type(gen) == 'string' and gen ~= '' then plate = gen end
  for _ = 1, 20 do
    if plate then
      local used = q(('SELECT COUNT(*) FROM `%s` WHERE `%s` = ?'):format(tbl, colPlate), { plate })
      if not used or tonumber(used) == 0 then break end
    end
    plate = mercosulPlate()
  end
  local cols, marks, vals = {}, {}, {}
  for col, v in pairs(C.vehicleColumns or {}) do
    if v == '{passport}' then v = passport elseif v == '{model}' then v = model elseif v == '{plate}' then v = plate elseif v == '{time}' then v = os.time() end
    cols[#cols + 1] = '`' .. col .. '`'; marks[#marks + 1] = '?'; vals[#vals + 1] = v
  end
  local res, err = q(('INSERT INTO `%s` (%s) VALUES (%s)'):format(tbl, table.concat(cols, ', '), table.concat(marks, ', ')), vals, 'insert_async')
  if res == nil then return false, 'erro ao gravar o veículo: ' .. tostring(err) end
  log(('Veículo %s (placa %s) gravado para o passaporte %s'):format(model, plate, tostring(passport)))
  return true
end

-- ------------------------------------------------------------ funções de cada base
local F = {}

F.creative = {
  getSource = function(id) return vRP.Source(id) end,
  myId      = function(src) return vRP.Passport(src) end,
  money     = function(id, src, v) vRP.GiveBank(id, v) return true end,
  item      = function(id, src, item, n) vRP.GenerateItem(id, item, n, true) return true end,
  vehicle   = function(id, src, model)
    return creativeVehicle(id, model)
  end,
  group     = function(id, src, g) vRP.SetPermission(id, g, Config.Creative.groupLevel or 1) return true end,
  ungroup   = function(id, g) vRP.RemovePermission(id, g) return true end,
  notify    = function(src, msg) Config.Creative.notify(src, msg) end,
}

F.vrpex = {
  getSource = function(id) return vRP.getUserSource(id) end,
  myId      = function(src) return vRP.getUserId(src) end,
  money     = function(id, src, v) vRP.giveBankMoney(id, v) return true end,
  item      = function(id, src, item, n) vRP.giveInventoryItem(id, item, n, true) return true end,
  vehicle   = function(id, src, model)
    local t = Config.Vrpex
    return sql(('INSERT IGNORE INTO %s (%s, %s) VALUES (?, ?)'):format(t.vehicleTable, t.idColumn, t.modelColumn), { id, model })
  end,
  group     = function(id, src, g) vRP.addUserGroup(id, g) return true end,
  ungroup   = function(id, g) vRP.removeUserGroup(id, g) return true end,
  notify    = function(src, msg) Config.Vrpex.notify(src, msg) end,
}

F.qbcore = {
  getSource = function(cid) local P = QBCore.Functions.GetPlayerByCitizenId(cid) return P and P.PlayerData.source end,
  myId      = function(src) local P = QBCore.Functions.GetPlayer(src) return P and P.PlayerData.citizenid end,
  money     = function(cid, src, v) local P = QBCore.Functions.GetPlayer(src) return P.Functions.AddMoney('bank', v, 'loja-cohab2') ~= false end,
  item      = function(cid, src, item, n)
    local P = QBCore.Functions.GetPlayer(src)
    local ok = P.Functions.AddItem(item, n)
    if ok and QBCore.Shared.Items[item] then TriggerClientEvent('inventory:client:ItemBox', src, QBCore.Shared.Items[item], 'add', n) end
    return ok ~= false
  end,
  vehicle   = function(cid, src, model)
    local P = QBCore.Functions.GetPlayer(src)
    local Q = Config.QBCore
    return sql(Q.vehicleSql, { P.PlayerData.license, cid, model, GetHashKey(model), '{}', randomPlate(), Q.garage, 1 })
  end,
  group     = function(cid, src, g) QBCore.Functions.AddPermission(src, g) return true end,
  ungroup   = function(cid, g)
    local P = QBCore.Functions.GetPlayerByCitizenId(cid)
    if not P then return false end
    QBCore.Functions.RemovePermission(P.PlayerData.source, g) return true
  end,
  notify    = function(src, msg) TriggerClientEvent('QBCore:Notify', src, msg, 'success', 10000) end,
}

F.esx = {
  getSource = function(identifier) local x = ESX.GetPlayerFromIdentifier(identifier) return x and x.source end,
  myId      = function(src) local x = ESX.GetPlayerFromId(src) return x and x.identifier end,
  money     = function(idf, src, v) ESX.GetPlayerFromId(src).addAccountMoney('bank', v) return true end,
  item      = function(idf, src, item, n) ESX.GetPlayerFromId(src).addInventoryItem(item, n) return true end,
  vehicle   = function(idf, src, model)
    local plate = randomPlate()
    local props = json.encode({ model = GetHashKey(model), plate = plate })
    return sql(Config.ESX.vehicleSql, { idf, plate, props })
  end,
  group     = function() return false, 'no ESX use a entrega do tipo "comando" para VIP' end,
  ungroup   = function() return false end,
  notify    = function(src, msg) TriggerClientEvent('esx:showNotification', src, msg) end,
}

F.custom = Config.Custom
local function fw() return F[ACTIVE] or F.custom end

-- ------------------------------------------------------------ VIPs com prazo (KVP)
local function kvpGet(k) local v = GetResourceKvpString(k) return v and json.decode(v) or nil end
local function kvpSet(k, v) SetResourceKvp(k, json.encode(v)) end
local function addExpiry(id, group, days)
  if not days or days <= 0 then return end
  local list, now = kvpGet('c2_vips') or {}, os.time()
  local base = now
  for _, v in ipairs(list) do if v.id == id and v.group == group and v.exp > now then base = v.exp end end
  for i = #list, 1, -1 do if list[i].id == id and list[i].group == group then table.remove(list, i) end end
  list[#list + 1] = { id = id, group = group, exp = base + days * 86400 }
  kvpSet('c2_vips', list)
end
CreateThread(function()
  while true do
    Wait(10 * 60 * 1000)
    if ACTIVE then
      local list, keep, now = kvpGet('c2_vips') or {}, {}, os.time()
      for _, v in ipairs(list) do
        if v.exp <= now then
          local ok, res = pcall(fw().ungroup, v.id, v.group)
          if ok and res ~= false then print(('[cohab2_loja] VIP %s do ID %s venceu e foi removido'):format(v.group, tostring(v.id)))
          else keep[#keep + 1] = v end -- tenta de novo depois (ex.: jogador offline no QBCore)
        else keep[#keep + 1] = v end
      end
      kvpSet('c2_vips', keep)
    end
  end
end)

-- ------------------------------------------------------------ comunicação com o site
local function http(method, path, body, cb)
  PerformHttpRequest(Config.ApiUrl .. path, function(status, text)
    local ok, data = pcall(function() return text and text ~= '' and json.decode(text) or nil end)
    cb(status, ok and data or nil)
  end, method, body and json.encode(body) or '', { ['Content-Type'] = 'application/json', ['X-Api-Key'] = Config.ApiKey })
end
local function ack(orderId, status, message, player)
  http('POST', '/api/fivem/ack', { orderId = orderId, status = status, message = message, player = player }, function(code)
    if code ~= 200 then warn('Falha ao confirmar pedido ' .. orderId .. ' (HTTP ' .. tostring(code) .. ')') end
  end)
end

-- ------------------------------------------------------------ entrega
local function runAction(f, id, src, a)
  if a.type == 'money' then return f.money(id, src, tonumber(a.value) or 0)
  elseif a.type == 'item' then return f.item(id, src, tostring(a.value), tonumber(a.amount) or 1)
  elseif a.type == 'vehicle' then return f.vehicle(id, src, tostring(a.value))
  elseif a.type == 'group' then
    local ok, err = f.group(id, src, tostring(a.value))
    if ok then addExpiry(id, tostring(a.value), tonumber(a.days) or 0) end
    return ok, err
  elseif a.type == 'command' then
    local cmd = tostring(a.value):gsub('{id}', tostring(id)):gsub('{source}', tostring(src or 0))
    ExecuteCommand(cmd)
    return true
  end
  return false, 'tipo desconhecido: ' .. tostring(a.type)
end

-- tela exclusiva no jogo + anúncio para a cidade
local ANNOUNCE, CITY = true, 'COHAB 2'
local LAYOUT, LAYOUT_JSON = nil, ''
local function setLayout(l)
  if type(l) ~= 'table' then return end
  local j = json.encode(l)
  if j == LAYOUT_JSON then return end
  LAYOUT, LAYOUT_JSON = l, j
  TriggerClientEvent('cohab2_loja:layout', -1, l)
end
local function showDelivery(src, f, d, nome)
  local itens = {}
  for _, a in ipairs(d.actions or {}) do
    local l = a.label or (a.type .. ' ' .. tostring(a.value))
    local repetido = false
    for _, x in ipairs(itens) do if x.label == l then repetido = true break end end
    if not repetido then itens[#itens + 1] = { label = l, type = a.type } end
  end
  local payload = { code = d.code, title = d.title or 'Sua compra', items = itens, player = nome, city = CITY, color = d.color, test = d.test and true or false, message = Config.Message:format(d.code) }
  if Config.TelaExclusiva ~= false then
    TriggerClientEvent('cohab2_loja:entregue', src, payload)
  else
    pcall(f.notify, src, payload.message)
  end
  if ANNOUNCE and Config.AnunciarParaTodos ~= false and not d.test then
    TriggerClientEvent('cohab2_loja:anuncio', -1, { player = nome, title = payload.title, city = CITY, color = d.color, except = src })
  end
end

local waitingNotified = {}
local function deliver(d)
  local key = 'c2_done_' .. d.orderId .. '_' .. (d.nonce or 'x')
  if GetResourceKvpInt(key) == 1 then return ack(d.orderId, 'delivered', 'já entregue anteriormente') end

  local f = fw()
  local id = idFor(d.gameId)
  local ok, src = pcall(f.getSource, id)
  if not ok or not src then
    if not waitingNotified[d.orderId] then waitingNotified[d.orderId] = true ack(d.orderId, 'waiting') end
    return
  end

  local errors = {}
  for i, a in ipairs(d.actions or {}) do
    local good, res, err = pcall(runAction, f, id, src, a)
    if not good or res == false then errors[#errors + 1] = ('#%d %s: %s'):format(i, a.type, tostring(good and err or res)) end
  end
  if #errors > 0 then
    warn(('Pedido %s com erro: %s'):format(d.code, table.concat(errors, ' | ')))
    return ack(d.orderId, 'error', table.concat(errors, ' | '))
  end

  SetResourceKvpInt(key, 1)
  waitingNotified[d.orderId] = nil
  local nome = GetPlayerName(src) or ''
  showDelivery(src, f, d, nome)
  print(('^2[cohab2_loja]^7 Pedido %s entregue ao ID %s (%s)'):format(d.code, tostring(id), nome))
  ack(d.orderId, 'delivered', nil, nome)
end

local polling, avisouBase = false, false
local function poll()
  if polling then return end
  polling = true
  http('GET', '/api/fivem/pending', nil, function(code, data)
    polling = false
    if code ~= 200 or not data then
      if code == 401 then warn('Chave da API inválida. Confira Config.ApiKey') else log('Sem resposta do site (HTTP ' .. tostring(code) .. ')') end
      return
    end
    local escolhida = (Config.Framework ~= 'painel' and Config.Framework) or data.framework
    if not escolhida or escolhida == '' then
      if not avisouBase then avisouBase = true warn('Escolha a base do servidor no painel do site (Integração FiveM). Entregas pausadas até lá.') end
      return
    end
    avisouBase = false
    if not setBase(escolhida) then return end
    if data.announce ~= nil then ANNOUNCE = data.announce and true or false end
    if data.city then CITY = data.city end
    if data.nui then setLayout(data.nui) end
    for _, d in ipairs(data.deliveries or {}) do deliver(d) end
  end)
end

CreateThread(function()
  Wait(5000)
  print(('^2[cohab2_loja]^7 v%s iniciado · base: %s · site: %s'):format(VERSION, Config.Framework == 'painel' and 'escolhida no painel' or (NOMES[Config.Framework] or Config.Framework), Config.ApiUrl))
  while true do poll() Wait(Config.PollSeconds * 1000) end
end)

-- quando alguém entra, tenta entregar logo (sem esperar o ciclo)
AddEventHandler('playerJoining', function() SetTimeout(20000, poll) end)
AddEventHandler('vRP:playerSpawn', function() SetTimeout(5000, poll) end)
AddEventHandler('QBCore:Server:PlayerLoaded', function() SetTimeout(5000, poll) end)
AddEventHandler('esx:playerLoaded', function() SetTimeout(5000, poll) end)

-- status do servidor para o site
CreateThread(function()
  while true do
    http('POST', '/api/fivem/heartbeat', { players = #GetPlayers(), maxPlayers = GetConvarInt('sv_maxclients', 0), version = VERSION, base = ACTIVE }, function() end)
    Wait(60000)
  end
end)

-- /meuid: mostra pro jogador o código que ele digita na loja do site
RegisterCommand('meuid', function(src)
  if src == 0 then return end
  if not ACTIVE then TriggerClientEvent('chat:addMessage', src, { args = { 'LOJA', 'A loja ainda está carregando. Tente de novo em alguns segundos.' } }) return end
  local ok, myId = pcall(fw().myId or function() return nil end, src)
  local msg = (ok and myId) and ('Seu código para a loja do site: ' .. tostring(myId)) or 'Não consegui ler o seu código. Avise a staff.'
  TriggerClientEvent('chat:addMessage', src, { args = { 'LOJA', msg } })
  pcall(fw().notify, src, msg)
end, false)

-- console: força uma busca agora
RegisterCommand('cohab2_loja', function(src) if src == 0 then print('[cohab2_loja] buscando entregas...') poll() end end, true)

--[[ TESTE DE ENTREGA (só pelo console do servidor / txAdmin). O jogador precisa estar online.
  cohab2_teste <ID> money 1000
  cohab2_teste <ID> item <nome_do_item> 1
  cohab2_teste <ID> vehicle <modelo>
  cohab2_teste <ID> group <Grupo> 1
  cohab2_teste <ID> command "say teste {id}"
  <ID> = passaporte (Creative/vRPex), citizenid (QBCore) ou identifier (ESX). Veja com /meuid.
]]
RegisterCommand('cohab2_teste', function(src, args)
  if src ~= 0 then return end
  if not ACTIVE then
    local base = Config.Framework ~= 'painel' and Config.Framework or nil
    if not base or not setBase(base) then print('^3[cohab2_teste] A base ainda não foi carregada. Escolha a base no painel e aguarde 30 segundos (ou rode cohab2_loja).^7') return end
  end
  local rawId, tipo, valor, extra = args[1], args[2], args[3], args[4]
  if not rawId or not tipo or not valor then
    print('^3uso: cohab2_teste <ID> <money|item|vehicle|group|command> <valor> [quantidade/dias]^7')
    return
  end
  local id = idFor(rawId)
  local f = fw()
  local okSrc, psrc = pcall(f.getSource, id)
  if (not okSrc or not psrc) and tipo ~= 'command' then
    print(('^1[cohab2_teste] O ID %s não está online (base %s). Entre na cidade e tente de novo.^7'):format(tostring(rawId), NOMES[ACTIVE] or ACTIVE))
    return
  end
  local a = { type = tipo, value = tipo == 'money' and tonumber(valor) or valor, amount = tonumber(extra) or 1, days = tonumber(extra) or 0 }
  local ok, res, err = pcall(runAction, f, id, psrc, a)
  if ok and res ~= false then
    print(('^2[cohab2_teste] OK: %s "%s" entregue ao ID %s (base %s). Confira no jogo.^7'):format(tipo, valor, tostring(rawId), NOMES[ACTIVE] or ACTIVE))
    if psrc then showDelivery(psrc, f, { code = 'TESTE', title = 'Teste de entrega', test = true, actions = { { label = tipo .. ': ' .. valor, type = tipo } } }, GetPlayerName(psrc) or '') end
  else
    print(('^1[cohab2_teste] FALHOU: %s^7'):format(tostring(ok and err or res)))
    print('^1Se o erro fala de função "nil", a sua versão da base usa outro nome. Ajuste no config.lua ou use a base Personalizada.^7')
  end
end, true)

-- ------------------------------------------------------------ editor da tela de entrega dentro do jogo
-- /cohab2_tela abre o editor (só quem tem a permissão command.cohab2_tela, ex.: add_ace group.admin command.cohab2_tela allow)
RegisterNetEvent('cohab2_loja:pedirLayout', function()
  if LAYOUT then TriggerClientEvent('cohab2_loja:layout', source, LAYOUT) end
end)
RegisterCommand('cohab2_tela', function(src)
  if src == 0 then print('[cohab2_tela] use dentro do jogo') return end
  TriggerClientEvent('cohab2_loja:editor', src, LAYOUT or {})
end, true)
local NUM = { scale = { 40, 180 }, width = { 300, 700 }, mx = { 0, 20 }, my = { -40, 40 }, seconds = { 4, 30 }, volume = { 0, 100 }, annScale = { 50, 160 } }
local OPT = { style = { neon = 1, vidro = 1, compacto = 1, cinema = 1 }, pos = { tl = 1, tc = 1, tr = 1, ml = 1, mc = 1, mr = 1, bl = 1, bc = 1, br = 1 }, annPos = { top = 1, bottom = 1 } }
RegisterNetEvent('cohab2_loja:salvarTela', function(d)
  local src = source
  if not IsPlayerAceAllowed(src, 'command.cohab2_tela') then return end
  if type(d) ~= 'table' then return end
  local l = {}
  for k, r in pairs(NUM) do local n = tonumber(d[k]) if n then l[k] = math.max(r[1], math.min(r[2], math.floor(n))) end end
  for k, ok in pairs(OPT) do if ok[d[k]] then l[k] = d[k] end end
  for _, k in ipairs({ 'sound', 'particles', 'annOn' }) do l[k] = d[k] and true or false end
  if type(d.color) == 'string' and d.color:match('^#%x%x%x%x%x%x$') then l.color = d.color end
  http('POST', '/api/fivem/nui', { layout = l, by = GetPlayerName(src) }, function(code, res)
    if code == 200 then
      setLayout(res and res.nui or l)
      TriggerClientEvent('cohab2_loja:salvo', src, true)
    else
      TriggerClientEvent('cohab2_loja:salvo', src, false, 'O site não aceitou (HTTP ' .. tostring(code) .. '). Atualize o servidor da loja.')
    end
  end)
end)
