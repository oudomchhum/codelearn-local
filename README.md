# CodeLearn Local

Local-only coding learning app focused on C, C++ and C#.

Learn syntax and variables, run/check real code, pick-the-right-one quizzes, debug broken code, explain while wrong, and build small projects step by step toward a Shop Inventory system.

## Features
- 198 lessons: C, C++, C#
- Full skeleton starters: C `#include <stdio.h>`, C++ `#include <iostream>` + `using namespace std;`, C# `using System;` + `class Program` + `static void Main()`
- Real compile/run: gcc, g++, .NET SDK
- Editor with line numbers, syntax colour, auto-indent, format, search lessons, scrollable journey
- Run, Check, Hint 1/2/3, Explain while wrong, XP, daily goal
- Quiz: pick the right one
- Debug training: find bug and fix code
- Medium Shop Inventory project steps
- Games: Bug Hunt, Output Race, Typing Race, Memory Match, Boss Debug, Shop Builder
- Streak, badges, daily challenge, weak review, picture diagram, Khmer glossary, predict output, fill blank, export/import progress
- Transfer: git clone or copy zip, install tools, start bat; export progress JSON from app for other machine

## Run on Windows
Install:
- Node.js LTS
- MSYS2 UCRT64 gcc/g++ at `C:\msys64\ucrt64\bin`
- .NET SDK 8: `winget install Microsoft.DotNet.SDK.8`

Then double-click `start-codelearn.bat` and open http://127.0.0.1:17322

## Safety
Local only on 127.0.0.1. Code runs on your PC as your Windows user. Do not run code from strangers.

Lesson topics follow common beginner sequence; lesson text/examples/exercises are original.

## Khmer AI voice
Optional online Khmer voice Sreymom/Piseth via edge-tts:
```powershell
python -m pip install --user edge-tts
```
CodeLearn server `/api/tts` generates/caches MP3 locally. Needs internet. Personal/local learning use; check licence before commercial use.
