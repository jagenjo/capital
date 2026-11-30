import type { View, Action } from '../../shared/types.js';
import { api } from './api.js';
import { toast } from './util.js';

export const S = {
  gameId: '', token: '', view: null as View | null, hold: false, // hold: a drag is in progress (the 5 s refresh must not rebuild the screen)
  tab: 'map' as string, cfgTab: 'Production',
  city: 0, costField: null as string | null, showRoutes: true, sel: null as number | null, buildingId: null as string | null,
  world: null as null | { id: string; rev: number; w: number; h: number; tiles: string; qual?: string; inst?: Record<number, { kind: 'bank' | 'media' | 'exchange'; id: string }>; rails: { a: number; b: number; tiles: number[] }[]; img: HTMLCanvasElement; res: number[]; baseTiles?: string; dep?: string },
  offset: 0, render: (() => {}) as () => void,
};

export async function act(a: Action): Promise<string | null> {
  try {
    const r = await api.action(S.gameId, S.token, a);
    S.view = r.view; S.render(); return r.info ?? 'ok';
  } catch (e: any) { toast(e.message, 'err'); return null; }
}
export const myBuilding = (id: string | null) => (id ? S.view!.buildings.find(b => b.id === id) ?? null : null);
const LOCAL_STUB = { name: 'Local business', color: '#b9a27a', isAI: true, portrait: 0 } as unknown as NonNullable<typeof S.view>['companies'][number];
export const companyOf = (id: string) => S.view!.companies.find(c => c.id === id) ?? (id && id === S.view!.localId ? LOCAL_STUB : undefined);
