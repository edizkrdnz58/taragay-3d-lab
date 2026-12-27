@echo off
title TARAGAY 3D Donanim ve Devre Simulasyon Laboratuvari
cd /d "%~dp0"
echo Sunucu baslatiliyor: http://localhost:4173
start "" "http://localhost:4173"
node server.mjs
pause
