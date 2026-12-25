@echo off
title CodeLearn Local
cd /d %~dp0
start http://127.0.0.1:17322
node server.js
pause
