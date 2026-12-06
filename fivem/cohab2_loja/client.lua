-- COHAB 2 · Loja: tela exclusiva de entrega + anúncio para a cidade + editor da tela (/cohab2_tela)
local function nui(data) SendNUIMessage(data) end
local temLayout = false

RegisterNetEvent('cohab2_loja:layout', function(layout)
  if type(layout) ~= 'table' then return end
  temLayout = true
  nui({ type = 'layout', layout = layout })
end)

RegisterNetEvent('cohab2_loja:entregue', function(p)
  if type(p) ~= 'table' then p = { title = 'Sua compra', items = {}, message = tostring(p) } end
  p.type = 'delivery'
  if not temLayout then p.seconds = Config.TempoNaTela or 10 end
  PlaySoundFrontend(-1, 'PURCHASE', 'HUD_LIQUOR_STORE_SOUNDSET', true)
  nui(p)
  AnimpostfxPlay('SuccessFranklin', 1200, false) -- flash curto na tela
end)

RegisterNetEvent('cohab2_loja:anuncio', function(p)
  if type(p) ~= 'table' then return end
  if p.except and p.except == GetPlayerServerId(PlayerId()) then return end
  p.type = 'announce'
  nui(p)
end)

-- editor da tela (o servidor só manda para quem tem permissão)
RegisterNetEvent('cohab2_loja:editor', function(layout)
  SetNuiFocus(true, true)
  nui({ type = 'editor', open = true, layout = layout })
end)
RegisterNetEvent('cohab2_loja:salvo', function(ok, err)
  nui({ type = 'saved', ok = ok, error = err })
end)
RegisterNUICallback('salvar', function(data, cb)
  TriggerServerEvent('cohab2_loja:salvarTela', data)
  cb('ok')
end)
RegisterNUICallback('fechar', function(_, cb)
  SetNuiFocus(false, false)
  cb('ok')
end)
AddEventHandler('onResourceStop', function(res) if res == GetCurrentResourceName() then SetNuiFocus(false, false) end end)

CreateThread(function()
  Wait(3000)
  TriggerServerEvent('cohab2_loja:pedirLayout')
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
