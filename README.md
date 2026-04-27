# MES Log Fetcher Setup Guide

## Structure

```
C:\mes_log_fetcher\
├── start.bat            ← Double-click to launch
├── install-node.bat     ← First time only
├── server.js            ← Server (do not edit)
├── config.json          ← Equipment/auth (edit when needed)
├── pagent.exe           ← SSH helper (do not edit)
└── static\
    └── index.html       ← ★ Only file you edit day-to-day
```

## First-Time Setup (once only)

### Step 1: Extract

Extract `mes_log_fetcher.zip` to `C:\mes_log_fetcher\`

### Step 2: Node.js (offline)

1. **On your PC** (with internet), download:
   <https://nodejs.org/dist/v20.18.1/node-v20.18.1-win-x64.zip>

2. Copy that zip to `C:\mes_log_fetcher\`

3. Double-click `install-node.bat`
   -> Extracts Node.js into `node\` subfolder. No system install.

### Step 3: Launch

Double-click `start.bat` -> open <http://localhost:5000>

**Setup complete.**

## Daily Use

1. `start.bat` to launch
2. Browser -> `http://localhost:5000`
3. Check equipment -> select dates -> fetch
4. Or drag & drop files as before

**Updated HTML?** Just replace `static\index.html`. No restart needed.

## Log Storage

```
C:\Users\<username>\mes_logs\
├── KE1\
├── KA1_MC\
└── _uploads\
```

Change via `config.json` -> `"logStorageDir": "D:\\your\\path"`
