# Agent Instructions for MES Log Fetcher

This repository contains a deployment artifact for the MES Log Fetcher, designed to run offline on a Windows machine.

## Core Rules & Boundaries

- **Not a standard source repo:** This is a compiled deployment package.
- **DO NOT EDIT `server.js`:** It is a minified/bundled Webpack artifact, not the raw source code.
- **Frontend changes:** `static/index.html` contains all HTML/CSS/JS. **This is the only file you should modify for application changes.**
- **Configuration:** `config.json` can be edited to update equipment IPs, credentials, or the `logStorageDir` path.
- **Binaries:** Ignore `pagent.exe` (SSH helper).

## Running the Application

- Execute `start.bat` to launch the server on Windows (starts at `http://localhost:5000`).
- If Node.js is not initialized, run `install-node.bat` first.
- **No restart required for UI changes:** Modifying `static/index.html` takes effect immediately upon browser refresh. You do not need to restart the server to see frontend changes.

