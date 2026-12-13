import { Color, DirectionalLight, EdgesGeometry, HemisphereLight, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial } from 'three';
import type { AppContext } from '../contracts';
import { DEFAULT_THEME, PALETTES, THEME_CYCLE, type ThemeName } from '../theme/palette';
import { getPostfx } from './postfx';
import { buildRoads, cityReady } from './city';
import { startHoloClock, syncHolo } from './holo';

/** Los vertex colors de la ciudad son de Atardecer; en Neón se multiplican por este tinte oscuro. */
const NEON_TINT = new Color('#7aa8d0'); // design-lint: ok
const NEON_EMISSIVE = new Color('#ffd27a'); // design-lint: ok
const NEON_EMISSIVE_INTENSITY = 1.6;
/** Aristas de Holograma: cian contenido para que el tul no se lave. */
const HOLO_EDGE = '#1c9db8'; // design-lint: ok
/** El agua de Atardecer recoge un poco de la luz cálida del sol, sin dejar de ser azul-grisácea. */
const WATER_SUN_WARMTH = 0.14;

function syncRoads(ctx: AppContext, neon: boolean, color: string): void {
  let roads = ctx.scene.getObjectByName('roads');
  // Compatibilidad con escenas sin capas de suelo: la cinta solo se ve en Neón.
  if (!roads) {
    roads = ctx.scene.getObjectByName('avenues');
    if (!roads) {
      const parent = ctx.scene.getObjectByName('buildings')?.parent;
      if (!neon || !parent) return;
      roads = buildRoads(ctx.data.roads);
      roads.name = 'avenues';
      parent.add(roads);
    }
    roads.visible = neon;
  }
  if (roads instanceof Mesh) {
    const mat = roads.material as MeshStandardMaterial;
    mat.color.set(neon ? 0 : color);
    mat.emissive.set(neon ? color : 0);
    mat.emissiveIntensity = neon ? 1.5 : 0;
  }
}

function syncEdges(buildings: Mesh, neon: boolean, color: string): void {
  const existing = buildings.getObjectByName('building-edges');
  if (existing) {
    existing.visible = neon;
    if (neon) ((existing as LineSegments).material as LineBasicMaterial).color.set(color);
    return;
  }
  if (!neon) return;
  const edges = new LineSegments(
    new EdgesGeometry(buildings.geometry, 30),
    new LineBasicMaterial({ color, depthWrite: false }),
  );
  edges.name = 'building-edges';
  edges.renderOrder = 1;
  buildings.add(edges);
}

export function syncIsland(name: ThemeName, ctx: AppContext): void {
  const pal = PALETTES[name];
  const holo = name === 'holo';
  const neon = name === 'neon' || holo; // ambos encienden avenidas y aristas luminosas

  const buildings = ctx.scene.getObjectByName('buildings');
  if (buildings instanceof Mesh) {
    const mat = buildings.material as MeshStandardMaterial;
    mat.color.set(name === 'neon' ? NEON_TINT : '#ffffff'); // design-lint: ok
    mat.emissive.copy(NEON_EMISSIVE);
    mat.emissiveIntensity = name === 'neon' ? NEON_EMISSIVE_INTENSITY : 0;
    syncEdges(buildings, neon, holo ? HOLO_EDGE : pal.building.roof);
  }
  syncRoads(ctx, neon, pal.road);
  for (const [layer, color] of Object.entries({ ground: pal.ground, parks: pal.park, water: pal.water })) {
    const mesh = ctx.scene.getObjectByName(layer);
    if (!(mesh instanceof Mesh)) continue;
    const target = (mesh.material as MeshStandardMaterial).color.set(color);
    if (layer === 'water' && name === 'atardecer') target.lerp(new Color(pal.sun), WATER_SUN_WARMTH);
  }
  const edge = ctx.scene.getObjectByName('island-edge');
  if (edge instanceof Mesh) (edge.material as MeshStandardMaterial).color.set(holo ? '#00080d' : neon ? '#0c1420' : '#2b2622'); // design-lint: ok zócalo oscuro
  syncHolo(ctx.scene, holo);
}

/** Cambia en vivo la ciudad, las luces y el postproceso al tema pedido; sin recargar nada. */
export function applyTheme(name: ThemeName, ctx: AppContext): void {
  const pal = PALETTES[name];
  const dark = name !== 'atardecer';
  syncIsland(name, ctx);
  ctx.scene.traverse((o) => {
    if (o instanceof DirectionalLight) {
      o.color.set(pal.sun);
      o.intensity = name === 'holo' ? 0.8 : dark ? 0.9 : 3.2;
    } else if (o instanceof HemisphereLight) {
      o.color.set(pal.ambient);
      o.groundColor.set(pal.ground);
      o.intensity = name === 'holo' ? 0.6 : dark ? 0.7 : 0.9;
    }
  });

  getPostfx()?.setPreset(name);
}

export function init(ctx: AppContext): void {
  let current: ThemeName = DEFAULT_THEME;
  let replaying = false;
  let stopClock: (() => void) | undefined;
  const show = (): void => {
    document.documentElement.dataset.theme = current;
    if (current === 'holo' && !stopClock) stopClock = startHoloClock();
    if (current !== 'holo') {
      stopClock?.();
      stopClock = undefined;
    }
  };
  applyTheme(current, ctx);
  show();
  // Si cambió el tema durante la carga, colorear la isla nueva sin reiniciar el brillo.
  void cityReady(ctx).then(() => {
    if (current !== 'atardecer') syncIsland(current, ctx);
  });
  ctx.bus.on('theme-toggle', () => {
    if (replaying) return;
    const from = current;
    current = THEME_CYCLE[(THEME_CYCLE.indexOf(current) + 1) % THEME_CYCLE.length];
    applyTheme(current, ctx);
    show();
    // El resto de módulos alterna entre dos estados con este mismo evento: de Holograma a Atardecer
    // lo repetimos una vez para que su paridad siga coincidiendo con Atardecer/Neón.
    if (from === 'holo') {
      replaying = true;
      try {
        ctx.bus.emit({ type: 'theme-toggle' });
      } finally {
        replaying = false;
      }
    }
    // Los demás módulos (HUD, tráfico, árboles) reaccionan al mismo evento después de nosotros.
    queueMicrotask(() => {
      show();
      if (current === 'holo') syncHolo(ctx.scene, true);
    });
  });
}
