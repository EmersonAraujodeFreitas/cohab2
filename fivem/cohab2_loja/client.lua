-- COHAB 2 · Loja: tela exclusiva de entrega + anúncio para a cidade
local function nui(data) SendNUIMessage(data) end

RegisterNetEvent('cohab2_loja:entregue', function(p)
  if type(p) ~= 'table' then p = { title = 'Sua compra', items = {}, message = tostring(p) } end
  p.type = 'delivery'
  p.seconds = Config.TempoNaTela or 10
  PlaySoundFrontend(-1, 'PURCHASE', 'HUD_LIQUOR_STORE_SOUNDSET', true)
  nui(p)
  -- flash dourado curto na tela
  AnimpostfxPlay('SuccessFranklin', 1200, false)
end)

RegisterNetEvent('cohab2_loja:anuncio', function(p)
  if type(p) ~= 'table' then return end
  if p.except and p.except == GetPlayerServerId(PlayerId()) then return end
  p.type = 'announce'
  nui(p)
end)

-- /cohab2_checar fusca kombi urus  -> mostra quais modelos de carro existem no servidor
RegisterCommand('cohab2_checar', function(_, args)
  if #args == 0 then
    TriggerEvent('chat:addMessage', { args = { 'COHAB 2', 'Use: /cohab2_checar nome1 nome2 nome3 (nomes de spawn)' } })
    return
  end
  local ok, nao = {}, {}
  for _, nome in ipairs(args) do
    local h = GetHashKey(nome)
    if IsModelInCdimage(h) and IsModelAVehicle(h) then ok[#ok + 1] = nome else nao[#nao + 1] = nome end
  end
  if #ok > 0 then TriggerEvent('chat:addMessage', { color = { 39, 209, 127 }, args = { 'Existem', table.concat(ok, ', ') } }) end
  if #nao > 0 then TriggerEvent('chat:addMessage', { color = { 255, 90, 90 }, args = { 'Não existem', table.concat(nao, ', ') } }) end
  print('[cohab2_checar] existem: ' .. table.concat(ok, ', ') .. ' | nao existem: ' .. table.concat(nao, ', '))
end, false)
