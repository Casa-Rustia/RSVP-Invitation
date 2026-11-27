@echo off
title RSVP website preview
where py >nul 2>nul
if errorlevel 1 goto python
py -3 "%~dp0preview.py"
goto finished
:python
python "%~dp0preview.py"
:finished
if errorlevel 1 pause
