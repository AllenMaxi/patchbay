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
      setTimeout(attempt, 250);
    };

    attempt();
  });
}

function startLocalNextServer() {
  const webDir = path.resolve(__dirname, '..', 'web');
  const nextCli = require.resolve('next/dist/bin/next', {
    paths: [webDir, path.resolve(__dirname, '..', '..')],
  });

  // Run Next.js using Electron's own Node runtime so PATH issues never break startup
  serverProc = spawn(process.execPath, [nextCli, 'start', '-H', '127.0.0.1', '-p', String(PORT)], {
    cwd: webDir,
    env: {
      ...process.env,
      ELECTRON_RUN_AS_NODE: '1',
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
    width: 1380,
    height: 860,
    minWidth: 1024,
    minHeight: 680,
    show: true,
    backgroundColor: '#0c0f16',
    title: 'Patchbay — Open-Source Agent Control Room',
    titleBarStyle: process.platform === 'darwin' ? 'hiddenInset' : 'default',
    trafficLightPosition: { x: 14, y: 15 },
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: path.join(__dirname, 'preload.cjs'),
    },
  });

  // Show an immediate calm splash while local server boots (~250ms)
  await mainWindow.loadURL(
    'data:text/html;charset=utf-8,' +
      encodeURIComponent(
        `<!doctype html><html><body style="margin:0;height:100vh;display:flex;align-items:center;justify-content:center;background:#0c0f16;color:#34d399;font-family:ui-monospace,Menlo,monospace;font-size:14px;">Starting Patchbay Desktop...</body></html>`,
      ),
  );
  mainWindow.show();
  mainWindow.focus();
  if (process.platform === 'darwin') {
    app.focus({ steal: true });
  }

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (url.startsWith('https://') || url.startsWith('http://')) {
      if (!url.startsWith(URL)) {
        shell.openExternal(url);
        return { action: 'deny' };
      }
    }
    return { action: 'allow' };
  });

  await waitForServer(URL);
  if (mainWindow && !mainWindow.isDestroyed()) {
    await mainWindow.loadURL(URL);
    mainWindow.focus();
  }

  mainWindow.on('closed', () => {
    mainWindow = null;
  });
}

app.whenReady().then(async () => {
  try {
    startLocalNextServer();
    await createWindow();
  } catch (err) {
    console.error('Failed to launch Patchbay Desktop:', err);
    app.quit();
  }

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    } else if (mainWindow) {
      mainWindow.show();
      mainWindow.focus();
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
