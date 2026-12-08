const { app, BrowserWindow, shell } = require('electron');
const { spawn } = require('node:child_process');
const path = require('node:path');
const http = require('node:http');

const PORT = Number(process.env.PATCHBAY_PORT || 3478);
const URL = `http://127.0.0.1:${PORT}`;
let serverProc = null;
let mainWindow = null;

function waitForServer(url, timeoutMs = 25000) {
  const start = Date.now();
  return new Promise((resolve, reject) => {
    const attempt = () => {
      const req = http.get(url, (res) => {
        res.resume();
        if (res.statusCode && res.statusCode < 500) {
          resolve();
        } else {
          retry();
        }
      });
      req.on('error', retry);
      req.setTimeout(1500, () => {
        req.destroy();
        retry();
      });
    };

    const retry = () => {
      if (Date.now() - start > timeoutMs) {
        reject(new Error(`Patchbay local server did not start on ${url}`));
        return;
      }
      setTimeout(attempt, 300);
    };

    attempt();
  });
}

function startLocalNextServer() {
  const webDir = path.resolve(__dirname, '..', 'web');
  const nextBin = path.resolve(__dirname, '..', '..', 'node_modules', '.bin', 'next');

  // Bind strictly to 127.0.0.1 so the local daemon is never exposed on LAN
  serverProc = spawn(nextBin, ['start', '-H', '127.0.0.1', '-p', String(PORT)], {
    cwd: webDir,
    env: {
      ...process.env,
      NODE_ENV: 'production',
      PATH: `/opt/homebrew/bin:/usr/local/bin:${process.env.PATH || ''}`,
    },
    stdio: 'pipe',
  });

  serverProc.stderr?.on('data', (chunk) => {
    process.stderr.write(`[patchbay-server] ${chunk}`);
  });
}

async function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1360,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    backgroundColor: '#0c0f16',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 14, y: 15 },
    webPreferences: {
      // Hardened Electron sandbox security settings
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  // Open external links (GitHub repos, docs) safely in the OS browser
  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      if (!url.startsWith(URL)) {
        shell.openExternal(url);
        return { action: 'deny' };
      }
    }
    return { action: 'allow' };
  });

  await mainWindow.loadURL(URL);

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    startLocalNextServer();
    await waitForServer(URL);
    await createWindow();
  } catch (err) {
    console.error('Failed to launch Patchbay Desktop:', err);
    app.quit();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('before-quit', () => {
  if (serverProc && !serverProc.killed) {
    serverProc.kill('SIGTERM');
  }
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});
