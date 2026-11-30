@echo off
REM COHAB 2 · inicia o site numa VPS Windows (deixe esta janela aberta, ou use o Agendador de Tarefas)
REM Troque a senha abaixo antes de usar.
cd /d C:\cohab2
set PORT=3000
set ADMIN_USER=admin
set ADMIN_PASSWORD=TROQUE_ESTA_SENHA
:loop
node server.js
echo O site parou. Reiniciando em 3 segundos...
timeout /t 3 >nul
goto loop
