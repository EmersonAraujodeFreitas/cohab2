fx_version 'cerulean'
game 'gta5'
lua54 'yes'

name 'cohab2_loja'
description 'COHAB 2 — entrega automática das compras do site'
version '1.0.0'

shared_script 'config.lua'
server_scripts {
  '@vrp/lib/utils.lua',   -- remova esta linha se a sua base não for vRP/Creative
  'server.lua',
}
client_script 'client.lua'
