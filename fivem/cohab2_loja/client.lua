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
