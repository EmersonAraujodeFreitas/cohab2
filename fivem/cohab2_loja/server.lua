--[[ =====================================================================
  COHAB 2 — cohab2_loja
  Busca no site as compras pagas e entrega na conta do jogador (pelo ID).
  · Jogador offline  → fica aguardando e é entregue quando ele entrar.
  · Cada entrega é registrada localmente (KVP) para nunca entregar 2x,
    mesmo se a internet cair entre a entrega e a confirmação.
===================================================================== ]]
local VERSION = '1.0.0'
local vRP

local function log(...) if Config.Debug then print('^3[cohab2_loja]^7', ...) end end
local function warn(...) print('^1[cohab2_loja]^7', ...) end

-- ------------------------------------------------------------ framework
CreateThread(function()
  if Config.Framework == 'vrpex' or Config.Framework == 'creative' then
    local ok, Proxy = pcall(function() return module('vrp', 'lib/Proxy') end)
    if ok and Proxy then vRP = Proxy.getInterface('vRP') else warn('Não encontrei o vRP. Confira Config.Framework e a linha @vrp/lib/utils.lua no fxmanifest.') end
  end
end)

local function sql(query, params)
  if GetResourceState('oxmysql') ~= 'started' then return false, 'oxmysql não iniciado' end
  local ok, err = pcall(function() return exports.oxmysql:insert_async(query, params) end)
  return ok, err
end

local F = {}
F.vrpex = {
  getSource = function(id) return vRP.getUserSource(id) end,
  money     = function(id, src, v) vRP.giveBankMoney(id, v) return true end,
  item      = function(id, src, item, n) vRP.giveInventoryItem(id, item, n, true) return true end,
  vehicle   = function(id, src, model)
    local t = Config.VehicleTable.vrpex
    return sql(('INSERT IGNORE INTO %s (%s, %s) VALUES (?, ?)'):format(t.table, t.idColumn, t.modelColumn), { id, model })
  end,
  group     = function(id, src, g) vRP.addUserGroup(id, g) return true end,
  ungroup   = function(id, g) vRP.removeUserGroup(id, g) return true end,
  notify    = function(src, msg) TriggerClientEvent('Notify', src, 'sucesso', msg, 10000) end,
}
local function randomPlate()
  local chars, p = 'ABCDEFGHJKLMNPQRSTUVWXYZ', ''
  for i = 1, 8 do
    if i == 1 or i == 2 or i == 6 or i == 7 or i == 8 then local n = math.random(1, #chars) p = p .. chars:sub(n, n)
    else p = p .. tostring(math.random(0, 9)) end
  end
  return p
end

F.creative = {
  getSource = function(id) return vRP.Source(id) end,
  money     = function(id, src, v) vRP.GiveBank(id, v) return true end,
  item      = function(id, src, item, n) vRP.GenerateItem(id, item, n, true) return true end,
  vehicle   = function(id, src, model)
    local C = Config.Creative
    local plate
    local okPlate, gen = pcall(function() return vRP.GeneratePlate() end)
    plate = (okPlate and gen) or randomPlate()
    -- 1º: query pronta da base Creative
    local ok = pcall(function()
      vRP.Query(C.vehicleQuery, { Passport = id, vehicle = model, plate = plate, work = 'false', tax = os.time() })
    end)
    if ok then return true end
    -- 2º: SQL direto pelo oxmysql
    return sql(C.vehicleSql, { id, model, plate, 'false', os.time() })
  end,
  group     = function(id, src, g) vRP.SetPermission(id, g, Config.Creative.groupLevel or 1) return true end,
  ungroup   = function(id, g) vRP.RemovePermission(id, g) return true end,
  notify    = function(src, msg) Config.Creative.notify(src, msg) end,
}
F.custom = Config.Custom
local function fw() return F[Config.Framework] or F.custom end

-- ------------------------------------------------------------ controle local (KVP)
local function kvpGet(k) local v = GetResourceKvpString(k) return v and json.decode(v) or nil end
local function kvpSet(k, v) SetResourceKvp(k, json.encode(v)) end

-- VIPs com prazo: { {id=, group=, exp=os.time()} }
local function addExpiry(id, group, days)
  if not days or days <= 0 then return end
  local list = kvpGet('c2_vips') or {}
  local now = os.time()
  local base = now
  for _, v in ipairs(list) do if v.id == id and v.group == group and v.exp > now then base = v.exp end end -- renova somando
  for i = #list, 1, -1 do if list[i].id == id and list[i].group == group then table.remove(list, i) end end
  list[#list + 1] = { id = id, group = group, exp = base + days * 86400 }
  kvpSet('c2_vips', list)
end
CreateThread(function()
  while true do
    Wait(10 * 60 * 1000)
    local list, keep, now = kvpGet('c2_vips') or {}, {}, os.time()
    for _, v in ipairs(list) do
      if v.exp <= now then
        local ok = pcall(fw().ungroup, v.id, v.group)
        print(('[cohab2_loja] VIP %s do ID %s venceu%s'):format(v.group, v.id, ok and '' or ' (falha ao remover)'))
      else keep[#keep + 1] = v end
    end
    kvpSet('c2_vips', keep)
  end
end)

-- ------------------------------------------------------------ HTTP
local function http(method, path, body, cb)
  PerformHttpRequest(Config.ApiUrl .. path, function(status, text)
    local data = text and text ~= '' and json.decode(text) or nil
    cb(status, data)
  end, method, body and json.encode(body) or '', { ['Content-Type'] = 'application/json', ['X-Api-Key'] = Config.ApiKey })
end
local function ack(orderId, status, message)
  http('POST', '/api/fivem/ack', { orderId = orderId, status = status, message = message }, function(code)
    if code ~= 200 then warn('Falha ao confirmar pedido ' .. orderId .. ' (HTTP ' .. tostring(code) .. ')') end
  end)
end

-- ------------------------------------------------------------ entrega
local function runAction(f, id, src, a)
  if a.type == 'money' then return f.money(id, src, tonumber(a.value) or 0)
  elseif a.type == 'item' then return f.item(id, src, tostring(a.value), tonumber(a.amount) or 1)
  elseif a.type == 'vehicle' then return f.vehicle(id, src, tostring(a.value))
  elseif a.type == 'group' then
    local ok = f.group(id, src, tostring(a.value))
    if ok then addExpiry(id, tostring(a.value), tonumber(a.days) or 0) end
    return ok
  elseif a.type == 'command' then
    local cmd = tostring(a.value):gsub('{id}', tostring(id)):gsub('{source}', tostring(src or 0))
    ExecuteCommand(cmd)
    return true
  end
  return false, 'tipo desconhecido: ' .. tostring(a.type)
end

local waitingNotified = {}
local function deliver(d)
  local key = 'c2_done_' .. d.orderId .. '_' .. (d.nonce or 'x')
  if GetResourceKvpInt(key) == 1 then return ack(d.orderId, 'delivered', 'já entregue anteriormente') end

  local f = fw()
  local id = tonumber(d.gameId)
  local ok, src = pcall(f.getSource, id)
  if not ok or not src then
    if not waitingNotified[d.orderId] then waitingNotified[d.orderId] = true ack(d.orderId, 'waiting') end
    return
  end

  local errors = {}
  for i, a in ipairs(d.actions or {}) do
    local good, res, err = pcall(runAction, f, id, src, a)
    if not good or res == false then errors[#errors + 1] = ('#%d %s: %s'):format(i, a.type, tostring(err or res)) end
  end
  if #errors > 0 then
    warn(('Pedido %s com erro: %s'):format(d.code, table.concat(errors, ' | ')))
    return ack(d.orderId, 'error', table.concat(errors, ' | '))
  end

  SetResourceKvpInt(key, 1)
  waitingNotified[d.orderId] = nil
  local msg = Config.Message:format(d.code)
  pcall(f.notify, src, msg)
  TriggerClientEvent('cohab2_loja:entregue', src, msg)
  print(('^2[cohab2_loja]^7 Pedido %s entregue ao ID %s'):format(d.code, id))
  ack(d.orderId, 'delivered')
end

local polling = false
local function poll()
  if polling then return end
  polling = true
  http('GET', '/api/fivem/pending', nil, function(code, data)
    polling = false
    if code ~= 200 or not data then
      if code == 401 then warn('Chave da API inválida — confira Config.ApiKey') else log('Sem resposta do site (HTTP ' .. tostring(code) .. ')') end
      return
    end
    for _, d in ipairs(data.deliveries or {}) do deliver(d) end
  end)
end

CreateThread(function()
  Wait(5000)
  print(('^2[cohab2_loja]^7 v%s iniciado · %s · %s'):format(VERSION, Config.Framework, Config.ApiUrl))
  while true do poll() Wait(Config.PollSeconds * 1000) end
end)

-- quando alguém entra, tenta entregar logo (sem esperar o ciclo)
AddEventHandler('playerJoining', function() SetTimeout(20000, poll) end)
AddEventHandler('vRP:playerSpawn', function() SetTimeout(5000, poll) end)

-- status do servidor para o site
CreateThread(function()
  while true do
    http('POST', '/api/fivem/heartbeat', { players = #GetPlayers(), maxPlayers = GetConvarInt('sv_maxclients', 0), version = VERSION }, function() end)
    Wait(60000)
  end
end)

-- comando de console para forçar uma busca: cohab2_loja
RegisterCommand('cohab2_loja', function(src) if src == 0 then print('[cohab2_loja] buscando entregas...') poll() end end, true)

--[[ TESTE DE ENTREGA (só pelo console do servidor / txAdmin)
  cohab2_teste <ID> money 1000
  cohab2_teste <ID> item <nome_do_item> 1
  cohab2_teste <ID> vehicle <modelo>
  cohab2_teste <ID> group <Grupo> 1
  cohab2_teste <ID> command "say teste {id}"
  O jogador precisa estar online (menos no command).
]]
RegisterCommand('cohab2_teste', function(src, args)
  if src ~= 0 then return end
  local id, tipo, valor, extra = tonumber(args[1]), args[2], args[3], args[4]
  if not id or not tipo or not valor then
    print('^3uso: cohab2_teste <ID> <money|item|vehicle|group|command> <valor> [quantidade/dias]^7')
    return
  end
  local f = fw()
  local okSrc, psrc = pcall(f.getSource, id)
  if (not okSrc or not psrc) and tipo ~= 'command' then
    print(('^1[cohab2_teste] O ID %s não está online. Entre na cidade e tente de novo.^7'):format(id))
    return
  end
  local a = { type = tipo, value = tipo == 'money' and tonumber(valor) or valor, amount = tonumber(extra) or 1, days = tonumber(extra) or 0 }
  local ok, res, err = pcall(runAction, f, id, psrc, a)
  if ok and res ~= false then
    print(('^2[cohab2_teste] OK: %s "%s" entregue ao ID %s. Confira no jogo.^7'):format(tipo, valor, id))
    if psrc then pcall(f.notify, psrc, 'Teste de entrega da loja: ' .. tipo .. ' ' .. valor) end
  else
    print(('^1[cohab2_teste] FALHOU: %s^7'):format(tostring(err or res)))
    print('^1Se a mensagem fala de função "nil", a sua versão da Creative usa outro nome. Mande o erro pro suporte do site.^7')
  end
end, true)
