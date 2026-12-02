import { app } from 'electron';
import fs from 'node:fs';
import path from 'node:path';
import { UserState } from '../../shared/types';

const DEFAULT_STATE: UserState = {
  favorites: [],
  notes: {},
  workplace: null,
  rentCastApiKey: '',
  theme: 'dark',
  showCostco: false,
  showSupermarketsOnMap: true,
  verifiedOnly: true,
};

function getStateFilePath(): string {
  const dir = app.getPath('userData');
  fs.mkdirSync(dir, { recursive: true });
  return path.join(dir, 'apartmos-state.json');
}

export function loadUserState(): UserState {
  try {
    const filePath = getStateFilePath();
    if (!fs.existsSync(filePath)) return { ...DEFAULT_STATE };
    const parsed = JSON.parse(fs.readFileSync(filePath, 'utf-8')) as Partial<UserState>;
    return {
      favorites: Array.isArray(parsed.favorites) ? parsed.favorites : [],
      notes: parsed.notes && typeof parsed.notes === 'object' ? parsed.notes : {},
      workplace: parsed.workplace ?? null,
      rentCastApiKey: typeof parsed.rentCastApiKey === 'string' ? parsed.rentCastApiKey : '',
      theme: parsed.theme === 'light' ? 'light' : 'dark',
      showCostco: typeof parsed.showCostco === 'boolean' ? parsed.showCostco : false,
      showSupermarketsOnMap:
        typeof parsed.showSupermarketsOnMap === 'boolean' ? parsed.showSupermarketsOnMap : true,
      verifiedOnly: typeof parsed.verifiedOnly === 'boolean' ? parsed.verifiedOnly : true,
    };
  } catch {
    return { ...DEFAULT_STATE };
  }
}

export function saveUserState(patch: Partial<UserState>): UserState {
  const current = loadUserState();
  const next: UserState = {
    ...current,
    ...patch,
    notes: patch.notes !== undefined ? patch.notes : current.notes,
    favorites: patch.favorites !== undefined ? patch.favorites : current.favorites,
  };
  try {
    fs.writeFileSync(getStateFilePath(), JSON.stringify(next, null, 2), 'utf-8');
  } catch {
    // ignore disk errors silently
  }
  return next;
}
