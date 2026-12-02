import { contextBridge, ipcRenderer } from 'electron';
import { ApartmentListing, ApartmosAPI, GeoPoint, ProviderId, SearchParams, UserState } from '../shared/types';

const api: ApartmosAPI = {
  searchApartments: (params: SearchParams) => ipcRenderer.invoke('apartmos:search', params),
  geocodeAddress: (query: string, biasCity?: GeoPoint | null) =>
    ipcRenderer.invoke('apartmos:geocode', query, biasCity),
  getApartmentDetails: (payload: { listing: ApartmentListing; workplace: GeoPoint | null }) =>
    ipcRenderer.invoke('apartmos:details', payload),
  loadUserState: () => ipcRenderer.invoke('apartmos:load-state'),
  saveUserState: (state: Partial<UserState>) => ipcRenderer.invoke('apartmos:save-state', state),
  openExternal: (url: string) => ipcRenderer.invoke('apartmos:open-external', url),
  windowControl: (action) => ipcRenderer.invoke('apartmos:window-control', action),
  isWindowMaximized: () => ipcRenderer.invoke('apartmos:is-maximized'),
  onWindowStateChange: (cb: (maximized: boolean) => void) => {
    const listener = (_event: Electron.IpcRendererEvent, maximized: boolean) => cb(maximized);
    ipcRenderer.on('window-maximized-changed', listener);
    return () => ipcRenderer.removeListener('window-maximized-changed', listener);
  },
  onSearchProgress: (cb: (msg: { provider: ProviderId | 'system'; text: string }) => void) => {
    const listener = (
      _event: Electron.IpcRendererEvent,
      msg: { provider: ProviderId | 'system'; text: string }
    ) => cb(msg);
    ipcRenderer.on('apartmos:search-progress', listener);
    return () => ipcRenderer.removeListener('apartmos:search-progress', listener);
  },
};

contextBridge.exposeInMainWorld('apartmos', api);
