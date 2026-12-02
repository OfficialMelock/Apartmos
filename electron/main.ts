import { app, BrowserWindow, ipcMain, shell } from 'electron';
import path from 'node:path';
import { ApartmentListing, GeoPoint, SearchParams, UserState } from '../shared/types';
import { geocodeAddress } from './services/geo';
import { enrichApartmentDetails, searchAllProviders } from './services/providers';
import { loadUserState, saveUserState } from './services/storage';

let mainWindow: BrowserWindow | null = null;

function resolveIconPath(): string {
  const candidates = [
    path.join(__dirname, '..', 'build', 'icon.ico'),
    path.join(__dirname, '..', 'build', 'icon.png'),
    path.join(process.resourcesPath || '', 'build', 'icon.ico'),
  ];
  for (const p of candidates) {
    try {
      if (require('node:fs').existsSync(p)) return p;
    } catch {
      // continue
    }
  }
  return candidates[0];
}

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 1460,
    height: 920,
    minWidth: 1080,
    minHeight: 700,
    title: 'Apartmos — Wohnungsfinder für USA & Europa',
    icon: resolveIconPath(),
    frame: false,
    backgroundColor: '#070B14',
    show: false,
    webPreferences: {
      preload: path.join(__dirname, 'preload.cjs'),
      contextIsolation: true,
      nodeIntegration: false,
      webSecurity: true,
    },
  });

  mainWindow.once('ready-to-show', () => {
    mainWindow?.show();
  });

  mainWindow.on('maximize', () => {
    mainWindow?.webContents.send('window-maximized-changed', true);
  });
  mainWindow.on('unmaximize', () => {
    mainWindow?.webContents.send('window-maximized-changed', false);
  });

  mainWindow.webContents.setWindowOpenHandler(({ url }) => {
    if (/^https?:\/\//i.test(url)) {
      shell.openExternal(url);
    }
    return { action: 'deny' };
  });

  if (process.env.VITE_DEV_SERVER_URL) {
    mainWindow.loadURL(process.env.VITE_DEV_SERVER_URL);
  } else {
    mainWindow.loadFile(path.join(__dirname, '..', 'dist', 'index.html'));
  }
}

app.setAppUserModelId('com.officialmelock.apartmos');

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});

// IPC handlers
ipcMain.handle('apartmos:search', async (event, params: SearchParams) => {
  return searchAllProviders(params, (progress) => {
    event.sender.send('apartmos:search-progress', progress);
  });
});

ipcMain.handle('apartmos:geocode', async (_event, query: string, biasCity?: GeoPoint | null) => {
  return geocodeAddress(query, biasCity);
});

ipcMain.handle(
  'apartmos:details',
  async (_event, payload: { listing: ApartmentListing; workplace: GeoPoint | null }) => {
    return enrichApartmentDetails(payload.listing, payload.workplace);
  }
);

ipcMain.handle('apartmos:load-state', async () => loadUserState());
ipcMain.handle('apartmos:save-state', async (_event, patch: Partial<UserState>) =>
  saveUserState(patch)
);

ipcMain.handle('apartmos:open-external', async (_event, url: string) => {
  if (/^https?:\/\//i.test(url)) {
    await shell.openExternal(url);
  }
});

ipcMain.handle('apartmos:window-control', async (_event, action: 'minimize' | 'maximize' | 'close') => {
  if (!mainWindow) return;
  if (action === 'minimize') mainWindow.minimize();
  else if (action === 'maximize') {
    if (mainWindow.isMaximized()) mainWindow.unmaximize();
    else mainWindow.maximize();
  } else if (action === 'close') mainWindow.close();
});

ipcMain.handle('apartmos:is-maximized', async () => {
  return mainWindow ? mainWindow.isMaximized() : false;
});
