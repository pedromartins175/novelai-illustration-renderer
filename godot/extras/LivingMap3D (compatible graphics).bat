@echo off
rem Starts Living Map 3D with the simpler graphics (OpenGL) - for a computer where the normal start shows a black window, glitches or runs slowly.
start "" "%~dp0LivingMap3D.exe" --rendering-method gl_compatibility --rendering-driver opengl3
