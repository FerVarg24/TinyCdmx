import { Color, DirectionalLight, EdgesGeometry, HemisphereLight, LineBasicMaterial, LineSegments, Mesh, MeshStandardMaterial } from 'three';
import type { AppContext } from '../contracts';
import { PALETTES, type ThemeName } from '../theme/palette';
import { getPostfx } from './postfx';
import { buildRoads, cityReady } from './city';

/** Los vertex colors de la ciudad son de Atardecer; en Neón se multiplican por este tinte oscuro. */
const NEON_TINT = new Color('#7aa8d0'); // design-lint: ok
const NEON_EMISSIVE = new Color('#ffd27a'); // design-lint: ok
const NEON_EMISSIVE_INTENSITY = 1.6;

/** Ventanas: rejilla en coordenadas de mundo sobre las paredes (normal casi horizontal). */
const WINDOW_GLSL = /* glsl */ `
  float wall = 1.0 - smoothstep(0.2, 0.5, abs(vNormalW.y));
  vec2 cell = vec2((vWorld.x + vWorld.z) / 5.0, vWorld.y / 3.2);
  vec2 f = fract(cell);
  float lit = step(0.25, f.x) * step(f.x, 0.75) * step(0.3, f.y) * step(f.y, 0.7);
  float on = step(0.55, fract(sin(dot(floor(cell), vec2(12.9898, 78.233))) * 43758.5453));
  totalEmissiveRadiance *= wall * lit * on;
`;

function addWindowShader(mat: MeshStandardMaterial): void {
  if (mat.userData.windows) return;
  mat.userData.windows = true;
  mat.onBeforeCompile = (shader) => {
    shader.vertexShader = shader.vertexShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\nvarying vec3 vNormalW;')
      .replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\nvWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;\nvNormalW = normalize(mat3(modelMatrix) * objectNormal);',
      );
    shader.fragmentShader = shader.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying vec3 vWorld;\nvarying vec3 vNormalW;')
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${WINDOW_GLSL}`);
  };
  mat.needsUpdate = true;
}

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

function syncIsland(name: ThemeName, ctx: AppContext): void {
  const pal = PALETTES[name];
  const neon = name === 'neon';

  const buildings = ctx.scene.getObjectByName('buildings');
  if (buildings instanceof Mesh) {
    const mat = buildings.material as MeshStandardMaterial;
    mat.color.set(neon ? NEON_TINT : '#ffffff'); // design-lint: ok
    mat.emissive.copy(NEON_EMISSIVE);
    mat.emissiveIntensity = neon ? NEON_EMISSIVE_INTENSITY : 0;
    if (neon) addWindowShader(mat);
    syncEdges(buildings, neon, pal.building.roof);
  }
  syncRoads(ctx, neon, pal.road);
  for (const [layer, color] of Object.entries({ ground: pal.ground, parks: pal.park, water: pal.water })) {
    const mesh = ctx.scene.getObjectByName(layer);
    if (mesh instanceof Mesh) (mesh.material as MeshStandardMaterial).color.set(color);
  }
  const edge = ctx.scene.getObjectByName('island-edge');
  if (edge instanceof Mesh) (edge.material as MeshStandardMaterial).color.set(pal.ground).multiplyScalar(0.78);
}

/** Cambia en vivo la ciudad, las luces y el postproceso al tema pedido; sin recargar nada. */
export function applyTheme(name: ThemeName, ctx: AppContext): void {
  const pal = PALETTES[name];
  const neon = name === 'neon';
  syncIsland(name, ctx);
  ctx.scene.traverse((o) => {
    if (o instanceof DirectionalLight) {
      o.color.set(pal.sun);
      o.intensity = neon ? 0.9 : 3.2;
    } else if (o instanceof HemisphereLight) {
      o.color.set(pal.ambient);
      o.groundColor.set(pal.ground);
      o.intensity = neon ? 0.7 : 0.9;
    }
  });

  getPostfx()?.setPreset(name);
}

export function init(ctx: AppContext): void {
  let current: ThemeName = 'atardecer';
  // Si cambió el tema durante la carga, colorear la isla nueva sin reiniciar el brillo.
  void cityReady(ctx).then(() => {
    if (current === 'neon') syncIsland(current, ctx);
  });
  ctx.bus.on('theme-toggle', () => {
    current = current === 'atardecer' ? 'neon' : 'atardecer';
    applyTheme(current, ctx);
  });
}
