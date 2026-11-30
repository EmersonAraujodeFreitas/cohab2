-- Aviso na tela quando a compra é entregue
RegisterNetEvent('cohab2_loja:entregue', function(msg)
  PlaySoundFrontend(-1, 'PURCHASE', 'HUD_LIQUOR_STORE_SOUNDSET', true)
  BeginTextCommandThefeedPost('STRING')
  AddTextComponentSubstringPlayerName(msg)
  EndTextCommandThefeedPostMessagetext('CHAR_BANK_MAZE', 'CHAR_BANK_MAZE', false, 9, 'COHAB 2 · LOJA', 'Compra entregue')
  EndTextCommandThefeedPostTicker(true, true)
end)
