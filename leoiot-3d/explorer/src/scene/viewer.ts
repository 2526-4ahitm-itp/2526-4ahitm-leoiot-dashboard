// The three.js scene: renderer, camera, controls, lights, picking and labels.

import {
  ACESFilmicToneMapping,
  AmbientLight,
  Box3,
  CurvePath,
  DirectionalLight,
  EdgesGeometry,
  LineBasicMaterial,
  LineCurve3,
  LineSegments,
  type Material,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  type Object3D,
  OrthographicCamera,
  PCFSoftShadowMap,
  PerspectiveCamera,
  Raycaster,
  Scene,
  SphereGeometry,
  TubeGeometry,
  Vector2,
  Vector3,
  WebGLRenderer,
} from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DObject, CSS2DRenderer } from 'three/addons/renderers/CSS2DRenderer.js';
import { floorOf, type FloorId } from '../core/rooms';
import { floorOfNode, roomOf } from './names';
import type { WorldPoint } from '../nav/route';
import { isPhone } from '../ui/phone';

// Start camera relative to the centre of the whole building (legacy: (100, 80, 100))
const START_OFFSET = new Vector3(100, 80, 100);
// The phone layout starts closer, so the building appears larger on a small screen (spec model3d/building-viewer)
const PHONE_START_SCALE = 0.75;
// A pointer that moved further than this between down and up was a drag, not a click
const CLICK_TOLERANCE_PX = 5;
// Lifts the drawn route clear of the floor slab it's drawn on, to avoid z-fighting.
const ROUTE_Y_OFFSET = 0.2;
const ROUTE_RADIUS = 0.25;
const ROUTE_COLOUR = '#2ecc71';
// A turn/stairs marker, drawn as a real mesh (not a CSS2DObject like the heatmap
// labels) so it's depth-tested against the building the same way the route tube
// already is, instead of always drawing on top of walls regardless of distance.
const ROUTE_MARKER_RADIUS = 0.3;
// How long a newly-revealed stretch of the route (model3d/room-navigation,
// advancing to the next floor) takes to draw itself in.
const ROUTE_GROW_DURATION_MS = 600;
// Room meshes are flat patches lying almost on the floor slab (checked
// 2026-10-30: often 0.15–0.5 units apart). Hits this close to the nearest one
// count as the same surface, so the room wins over the slab under it.
const SAME_SURFACE = 0.5;
// A printed floor picture looks straight down the building, like a floor plan, from well above the tallest floor.
const PRINT_HEIGHT = 1000;
// Extra room framed around the route, as a fraction of its size, so it doesn't touch the picture's edge.
const PRINT_MARGIN = 1.2;
// On a change between floors, the floors above the lower view float away upwards
// or float in from above, so the change is clearly seen (spec model3d/building-viewer).
const FLOAT_DURATION_MS = 500;
const FLOAT_RISE = 60;
// The level of each floor's node group in the model files, from the bottom up, the
// same order as the views' levels in app.ts; the roof (ceiling_floor) only in the whole building
const GROUP_LEVEL: Record<string, number> = { basement: 0, cellar: 0, ground_floor: 1, first_floor: 2, second_floor: 3, ceiling_floor: 4 };
const ROOM_FLOOR_LEVEL: Record<string, number> = { U: 0, E: 1, '1': 2, '2': 3 };

/** The level of the floor a mesh belongs to: its floor group's, or its room's floor; null if neither is known. */
function levelOf(mesh: Object3D): number | null {
  for (let o: Object3D | null = mesh; o; o = o.parent) {
    const name = o.userData.name;
    if (typeof name === 'string' && name in GROUP_LEVEL) return GROUP_LEVEL[name];
  }
  const room = roomOf(mesh);
  const floor = room === null ? null : floorOf(room);
  return floor !== null && floor in ROOM_FLOOR_LEVEL ? ROOM_FLOOR_LEVEL[floor] : null;
}
// The smallest size framed, so a short route still keeps some surroundings instead of filling the picture.
const PRINT_MIN_SIZE = 40;
// Wall/structure edges are flattened fills too, so they're drawn back in as lines — the printed plan's wall lines.
const PRINT_WALL_COLOUR = '#333333';
const PRINT_OUTLINE_MATERIAL = new LineBasicMaterial({ color: PRINT_WALL_COLOUR, depthTest: false });
// The route and its markers print in plain black, not their on-screen colours — colour ink costs more, and a printed floor plan is black-and-white anyway.
const PRINT_ROUTE_COLOUR = '#000000';
// Room code labels: font size in CSS px (scaled to the canvas's own pixel ratio) and a white halo so they read over any fill or route colour underneath.
const PRINT_LABEL_FONT_PX = 14;
const PRINT_LABEL_HALO_PX = 3;
// Each marker's own step number, printed on a small white badge over its dot — numbers, not colour, are what match a step to its place in the picture now.
const PRINT_MARKER_FONT_PX = 12;
const PRINT_MARKER_BADGE_PX = 8;

/** Smoother finish than a linear draw-in. */
function easeOutCubic(t: number): number {
  return 1 - (1 - t) ** 3;
}

/** One stretch of the route to draw as its own tube, in its own colour (one per leg — see `nav/markers.ts`'s `legColour` — so a multi-stop tour's legs are visually distinct). */
export interface RouteRun {
  readonly points: readonly WorldPoint[];
  readonly colour: string;
}

/** Whether two runs are the same points, in the same order and colour — by each point's own identity, not the (possibly freshly built) array holding them, since `onScreenRoute`/`visibleRuns` return a new array every render even when nothing actually changed. */
function sameRun(a: RouteRun, b: RouteRun): boolean {
  return a.colour === b.colour && a.points.length === b.points.length && a.points.every((p, i) => p === b.points[i]);
}

export interface Label {
  position: Vector3;
  element: HTMLElement;
}

export interface RouteMarkerDot {
  position: Vector3;
  colour: string;
  /** Bigger than a marker for the route's start; a marker's size if left out. */
  radius?: number;
}

interface Floating {
  /** The model that moves: the higher one, showing only its floors above the lower one. */
  readonly mover: Object3D;
  /** Going up: the model shown before, kept as the floors beneath until the arriving ones have landed. */
  readonly base: Object3D | null;
  readonly down: boolean;
  /** Meshes given a copy of a shared material, with the original to put back. */
  readonly swapped: Map<Mesh, Mesh['material']>;
  /** Parts of the mover hidden while it moves. */
  readonly hidden: Object3D[];
  /** Going up: the top of the floors already shown; route parts above it wait for the landing. */
  readonly baseTop: number;
  readonly faded: { mat: Material; opacity: number; transparent: boolean }[];
  readonly startY: number;
  readonly start: number;
}

/** A room's id and its centre in world space, printed as a code over the room on the floor plan. */
export interface RoomLabel {
  readonly id: string;
  readonly position: Vector3;
}

interface Growing {
  readonly mesh: Mesh;
  readonly totalIndexCount: number;
  readonly start: number;
}

export class Viewer {
  private readonly renderer: WebGLRenderer;
  private readonly labelRenderer = new CSS2DRenderer();
  private readonly scene = new Scene();
  private readonly camera: PerspectiveCamera;
  private readonly controls: OrbitControls;
  private readonly raycaster = new Raycaster();
  private readonly startTarget = new Vector3();
  private current: Object3D | null = null;
  private labels: CSS2DObject[] = [];
  // One mesh per revealed stretch of the active route (the initial segment, plus
  // one more per "next floor"/floor-button reveal); never rebuilt once drawn, see showRoute.
  private segments: Mesh[] = [];
  // One array per run of the route that's geometrically connected to itself —
  // normally just one, covering the whole thing, but two when a floor kept
  // only for its own history (the stacking rule) has nothing left to connect
  // to on the stop's own floor, because confirming arrival there cleared the
  // leg that led in. Each run gets its own tube; drawing every run as one
  // combined line would draw a stray straight segment across whatever gap
  // confirming arrival left between them.
  private routeRuns: readonly RouteRun[] = [];
  private growing: Growing | null = null;
  private floating: Floating | null = null;
  private currentLevel: number | null = null;
  private routeMarkers: Mesh[] = [];

  /** Called with the room id of a clicked room, or null for a click elsewhere. */
  onPick: (room: string | null) => void = () => undefined;

  constructor(private readonly container: HTMLElement) {
    // Transparent, so the room watermark behind the canvas shows through and a printed picture has no background
    this.renderer = new WebGLRenderer({ antialias: true, alpha: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = PCFSoftShadowMap;
    this.renderer.toneMapping = ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.2;
    container.appendChild(this.renderer.domElement);

    this.labelRenderer.domElement.className = 'labels';
    container.appendChild(this.labelRenderer.domElement);

    this.scene.add(new AmbientLight('#ffffff', 1.4));
    const sun = new DirectionalLight('#ffffff', 0.8);
    sun.position.set(200, 300, 100);
    sun.castShadow = true;
    sun.shadow.mapSize.set(2048, 2048);
    Object.assign(sun.shadow.camera, { left: -150, right: 150, top: 150, bottom: -150, near: 1, far: 1000 });
    this.scene.add(sun);

    this.camera = new PerspectiveCamera(45, 1, 1, 100000);
    this.controls = new OrbitControls(this.camera, this.renderer.domElement);
    this.controls.enableDamping = true;

    this.listenForClicks();
    new ResizeObserver(() => this.resize()).observe(container);
    this.resize();
    this.renderer.setAnimationLoop(() => {
      this.controls.update();
      this.updateGrow();
      this.updateFloat();
      this.renderer.render(this.scene, this.camera);
      this.labelRenderer.render(this.scene, this.camera);
    });
  }

  /** Sets the start camera from the model of the whole building. */
  setStart(full: Object3D): void {
    new Box3().setFromObject(full).getCenter(this.startTarget);
    this.resetCamera();
  }

  /** Back to the start camera: after loading and on Reset View; rotating a phone does not call it. */
  resetCamera(): void {
    const offset = START_OFFSET.clone().multiplyScalar(isPhone() ? PHONE_START_SCALE : 1);
    this.camera.position.copy(this.startTarget).add(offset);
    this.controls.target.copy(this.startTarget);
    this.controls.update();
  }

  /**
   * Shows `root`. `level` orders the views from the bottom up (null: not part
   * of that order, e.g. the gym); between two ordered views the explorer
   * animates the change (spec model3d/building-viewer).
   */
  show(root: Object3D, level: number | null = null): void {
    if (this.current === root) return;
    // A change still running finishes at once
    this.endFloat();
    const previous = this.current;
    const previousLevel = this.currentLevel;
    this.scene.add(root);
    this.current = root;
    this.currentLevel = level;
    if (!previous) return;
    const animate =
      level !== null && previousLevel !== null && level !== previousLevel && !matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (animate) this.startFloat(root, previous, level, previousLevel);
    else this.scene.remove(previous);
  }

  /**
   * Animates the floors of the higher of two models that the
   * lower one does not have. Going down, they float up and fade out of
   * `previous` over `root`; going up, they float down and fade in onto
   * `previous`, which stays as the floors beneath until they have landed.
   * The other parts of the moving model are hidden meanwhile, since the
   * model that stays shows them.
   */
  private startFloat(root: Object3D, previous: Object3D, level: number, previousLevel: number): void {
    const down = level < previousLevel;
    const mover = down ? previous : root;
    const lowerLevel = Math.min(level, previousLevel);
    const swapped = new Map<Mesh, Mesh['material']>();
    const hidden: Object3D[] = [];
    const faded: { mat: Material; opacity: number; transparent: boolean }[] = [];
    mover.traverse((o) => {
      const mesh = o as Mesh;
      if (!mesh.isMesh || !mesh.visible) return;
      const meshLevel = levelOf(mesh);
      if (meshLevel === null || meshLevel <= lowerLevel) {
        mesh.visible = false;
        hidden.push(mesh);
        return;
      }
      // Glass, metal and walls share one material across all models: fade a copy. A room part has its own.
      if (roomOf(mesh) === null) {
        swapped.set(mesh, mesh.material);
        mesh.material = Array.isArray(mesh.material) ? mesh.material.map((m) => m.clone()) : mesh.material.clone();
      }
      for (const mat of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) {
        faded.push({ mat, opacity: mat.opacity, transparent: mat.transparent });
        mat.transparent = true;
      }
    });
    // Going up: what lies above the floors already shown arrives with the floor, the route on it after it
    const baseTop = down ? Infinity : new Box3().setFromObject(previous).max.y;
    this.floating = { mover, base: down ? null : previous, down, swapped, hidden, faded, baseTop, startY: mover.position.y, start: performance.now() };
    this.updateFloat();
  }

  private updateFloat(): void {
    if (!this.floating) return;
    const { mover, down, faded, startY, start } = this.floating;
    const t = Math.min(1, (performance.now() - start) / FLOAT_DURATION_MS);
    // Going down they linger a moment, then speed away; going up they arrive fast and settle
    const away = down ? t * t : (1 - t) * (1 - t);
    mover.position.y = startY + FLOAT_RISE * away;
    for (const { mat, opacity } of faded) mat.opacity = opacity * (1 - away);
    if (t >= 1) this.endFloat();
  }

  /** Ends the animation at once: removes what was left behind and restores the moved model. */
  private endFloat(): void {
    if (!this.floating) return;
    const { mover, base, swapped, hidden, faded, startY } = this.floating;
    this.floating = null;
    if (mover !== this.current) this.scene.remove(mover);
    if (base && base !== this.current) this.scene.remove(base);
    mover.position.y = startY;
    for (const o of hidden) o.visible = true;
    for (const f of faded) Object.assign(f.mat, { opacity: f.opacity, transparent: f.transparent });
    for (const [mesh, original] of swapped) {
      for (const m of Array.isArray(mesh.material) ? mesh.material : [mesh.material]) m.dispose();
      mesh.material = original;
    }
  }

  setLabels(labels: Label[]): void {
    for (const l of this.labels) {
      this.scene.remove(l);
      l.element.remove();
    }
    this.labels = labels.map(({ position, element }) => {
      const obj = new CSS2DObject(element);
      obj.position.copy(position);
      this.scene.add(obj);
      return obj;
    });
  }

  /**
   * Draws a navigation route as one tube per run of `runs`, each in its own
   * colour — see {@link routeRuns} for why there's normally one run,
   * sometimes two, and `nav/markers.ts`'s `legColour` for why a multi-stop
   * tour's later legs get further runs here even where the stacking rule
   * alone would have kept them joined, so each leg reads as its own colour.
   * When the last run simply extends what was already drawn there, and every
   * earlier run is exactly as it was (advancing to the next floor within the
   * same leg), that already-drawn portion is left exactly as it was, as its
   * own segment, and only the new tail grows in, over
   * {@link ROUTE_GROW_DURATION_MS}. Confirming arrival at a stop on the same
   * floor instead appends a wholly new, differently-coloured run right after
   * the one it continues from — that new run grows in the same way, from its
   * own first point (the shared stop it continues from), while every
   * already-drawn run, including the one it continues from, is left
   * untouched. Anything else (a new route, fewer points than before, or an
   * earlier run split differently — leaving or entering the stacking case)
   * redraws every run instantly.
   */
  showRoute(runs: readonly RouteRun[]): void {
    const previous = this.routeRuns;
    // Unchanged (a re-render for new readings): keep it as drawn, so a running grow or a held arriving part is not cut short
    if (runs.length === previous.length && previous.every((run, i) => sameRun(run, runs[i]))) return;
    const oldLast = previous[previous.length - 1];
    const newLast = runs[runs.length - 1];
    const isGrowth =
      previous.length > 0 &&
      runs.length === previous.length &&
      previous.slice(0, -1).every((run, i) => sameRun(run, runs[i])) &&
      oldLast.colour === newLast.colour &&
      newLast.points.length > oldLast.points.length &&
      oldLast.points.every((p, i) => p === newLast.points[i]);
    const isAppendedLeg =
      !isGrowth && previous.length > 0 && runs.length === previous.length + 1 && previous.every((run, i) => sameRun(run, runs[i]));
    this.routeRuns = runs;
    if (isGrowth) this.startGrow(oldLast.points, newLast.points, newLast.colour);
    else if (isAppendedLeg) this.startGrow([newLast.points[0]], newLast.points, newLast.colour);
    else this.rebuildRoute(runs);
    this.holdArrivingRoute();
  }

  /** Removes every segment drawn by {@link showRoute}, if any, and any markers drawn by {@link setRouteMarkers}. */
  clearRoute(): void {
    this.growing = null;
    this.routeRuns = [];
    this.disposeSegments();
    this.setRouteMarkers([]);
  }

  /** Replaces the shown turn/stairs markers with one small, fully coloured sphere per marker, at its exact point. A real mesh, not a CSS2DObject, so it's hidden behind a wall the same way the route tube is. */
  setRouteMarkers(markers: readonly RouteMarkerDot[]): void {
    for (const mesh of this.routeMarkers) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as MeshBasicMaterial).dispose();
    }
    this.routeMarkers = markers.map((marker) => {
      const mesh = this.buildMarker(marker);
      this.scene.add(mesh);
      return mesh;
    });
    this.holdArrivingRoute();
  }

  /** Going up a floor: hides the route parts and markers on the arriving floors until they have landed. */
  private holdArrivingRoute(): void {
    const f = this.floating;
    if (!f || f.down) return;
    for (const mesh of [...this.segments, ...this.routeMarkers]) {
      if (mesh === this.growing?.mesh || !mesh.visible) continue;
      if (new Box3().setFromObject(mesh).min.y > f.baseTop) {
        mesh.visible = false;
        f.hidden.push(mesh);
      }
    }
  }

  /**
   * A picture of `root` with `route` and `markers` drawn fully (no grow
   * animation), straight down like a floor plan and framed on the route, as
   * a PNG data URL — for the printed route. The building is flattened to
   * its plain colours with no shading, `floor`'s own walls redrawn as lines
   * (flat fills alone hide them from directly above, and `root` also carries
   * every floor beneath `floor`, whose walls would otherwise show straight
   * through), `rooms`' ids printed over their rooms, and `markerLabels`'
   * step numbers over their markers. The route and its markers print in
   * plain black — colour ink costs more, and the numbers (matching the
   * printed step list) do the job colour-matching did on screen. The live
   * view is left exactly as it was.
   */
  snapshot(
    root: Object3D,
    floor: FloorId,
    route: WorldPoint[],
    markers: readonly RouteMarkerDot[],
    rooms: readonly RoomLabel[],
    markerLabels: readonly RoomLabel[],
  ): string {
    // A floor still floating must not end up in the picture
    this.endFloat();
    const live = [...this.segments, ...this.routeMarkers].filter((m) => m.visible);
    for (const m of live) m.visible = false;
    const shown = this.current;
    if (shown) this.scene.remove(shown);
    this.scene.add(root);
    const extra = markers.map(({ position }) => this.buildMarker({ position, colour: PRINT_ROUTE_COLOUR }));
    if (route.length >= 2) extra.push(this.buildTube(route, PRINT_ROUTE_COLOUR));
    for (const m of extra) this.scene.add(m);
    const outlines = this.buildOutlines(root, floor);
    for (const o of outlines) this.scene.add(o);

    const box = route.length > 0 ? new Box3().setFromPoints(route.map((p) => new Vector3(p.x, p.y, p.z))) : new Box3().setFromObject(root);
    const target = box.getCenter(new Vector3());
    const size = Math.max(box.max.x - box.min.x, box.max.z - box.min.z, PRINT_MIN_SIZE) * PRINT_MARGIN;
    const aspect = this.camera.aspect || 1;
    const halfWidth = aspect >= 1 ? (size / 2) * aspect : size / 2;
    const halfHeight = aspect >= 1 ? size / 2 : (size / 2) / aspect;
    const camera = new OrthographicCamera(-halfWidth, halfWidth, halfHeight, -halfHeight, 1, PRINT_HEIGHT * 2);
    camera.position.set(target.x, target.y + PRINT_HEIGHT, target.z);
    camera.up.set(0, 0, -1);
    camera.lookAt(target);

    const shadowsWereEnabled = this.renderer.shadowMap.enabled;
    this.renderer.shadowMap.enabled = false;
    const image = this.withFlatMaterials(root, () => {
      // Read right after rendering, before the frame is handed to the screen (no preserveDrawingBuffer needed)
      this.renderer.render(this.scene, camera);
      return this.compose(camera, rooms, markerLabels);
    });
    this.renderer.shadowMap.enabled = shadowsWereEnabled;

    for (const o of outlines) {
      this.scene.remove(o);
      o.geometry.dispose();
    }
    for (const m of extra) {
      this.scene.remove(m);
      m.geometry.dispose();
      (m.material as MeshBasicMaterial).dispose();
    }
    this.scene.remove(root);
    if (shown) this.scene.add(shown);
    for (const m of live) m.visible = true;
    return image;
  }

  /**
   * One outline, in world space, per mesh of `root` that belongs to `floor`
   * — the hard edges of its geometry, as flat fills alone leave the walls of
   * a straight-down picture indistinguishable from the floor. Restricted to
   * `floor` because outlines aren't depth-tested (so they draw over the fill
   * they trace regardless of z-fighting) and `root` also carries every floor
   * beneath `floor`; left unfiltered, their walls would show through just as
   * visibly as `floor`'s own.
   */
  private buildOutlines(root: Object3D, floor: FloorId): LineSegments[] {
    const lines: LineSegments[] = [];
    root.traverse((obj) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh || floorOfNode(mesh) !== floor) return;
      const line = new LineSegments(new EdgesGeometry(mesh.geometry), PRINT_OUTLINE_MATERIAL);
      line.matrixAutoUpdate = false;
      line.matrix.copy(mesh.matrixWorld);
      line.renderOrder = 1;
      lines.push(line);
    });
    return lines;
  }

  /** The just-rendered frame, with `rooms`' ids over their (projected) centres and `markerLabels`' step numbers on a small badge over their markers, as a PNG data URL. */
  private compose(camera: OrthographicCamera, rooms: readonly RoomLabel[], markerLabels: readonly RoomLabel[]): string {
    const source = this.renderer.domElement;
    const canvas = document.createElement('canvas');
    canvas.width = source.width;
    canvas.height = source.height;
    const ctx = canvas.getContext('2d')!;
    ctx.drawImage(source, 0, 0);

    const scale = this.renderer.getPixelRatio();
    const projected = new Vector3();
    const toPixel = (position: Vector3): { x: number; y: number } | null => {
      projected.copy(position).project(camera);
      if (projected.x < -1 || projected.x > 1 || projected.y < -1 || projected.y > 1) return null;
      return { x: ((projected.x + 1) / 2) * canvas.width, y: ((1 - projected.y) / 2) * canvas.height };
    };

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.font = `${PRINT_LABEL_FONT_PX * scale}px sans-serif`;
    ctx.lineWidth = PRINT_LABEL_HALO_PX * scale;
    ctx.strokeStyle = '#ffffff';
    ctx.fillStyle = PRINT_WALL_COLOUR;
    for (const { id, position } of rooms) {
      const p = toPixel(position);
      if (!p) continue;
      ctx.strokeText(id, p.x, p.y);
      ctx.fillText(id, p.x, p.y);
    }

    ctx.font = `bold ${PRINT_MARKER_FONT_PX * scale}px sans-serif`;
    for (const { id, position } of markerLabels) {
      const p = toPixel(position);
      if (!p) continue;
      ctx.beginPath();
      ctx.arc(p.x, p.y, PRINT_MARKER_BADGE_PX * scale, 0, Math.PI * 2);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = PRINT_ROUTE_COLOUR;
      ctx.lineWidth = scale;
      ctx.stroke();
      ctx.fillStyle = PRINT_ROUTE_COLOUR;
      ctx.fillText(id, p.x, p.y);
    }
    return canvas.toDataURL('image/png');
  }

  /** Swaps every mesh of `root` for a flat, unlit copy of its own colour — no shading, shadows or glass reflections — for the printed floor plan's simpler style; restored once `render` returns. */
  private withFlatMaterials<T>(root: Object3D, render: () => T): T {
    const originals: [Mesh, Mesh['material']][] = [];
    root.traverse((obj) => {
      const mesh = obj as Mesh;
      if (!mesh.isMesh) return;
      const material = mesh.material as MeshStandardMaterial;
      originals.push([mesh, mesh.material]);
      mesh.material = new MeshBasicMaterial({
        color: material.color.clone(),
        transparent: material.transparent,
        opacity: material.opacity,
        depthWrite: material.depthWrite,
      });
    });
    try {
      return render();
    } finally {
      for (const [mesh, material] of originals) {
        (mesh.material as MeshBasicMaterial).dispose();
        mesh.material = material;
      }
    }
  }

  private buildMarker({ position, colour, radius = ROUTE_MARKER_RADIUS }: RouteMarkerDot): Mesh {
    const mesh = new Mesh(new SphereGeometry(radius, 16, 16), new MeshBasicMaterial({ color: colour }));
    mesh.position.copy(position);
    return mesh;
  }

  /** A tube mesh along straight segments between `points`, not a smoothed spline: a smoothed curve looks vague and can bow away from the corridor it's meant to follow, especially at a sharp turn. `colour` defaults to the route's own on-screen colour; the print snapshot overrides it to plain black. */
  private buildTube(points: readonly WorldPoint[], colour: string = ROUTE_COLOUR): Mesh {
    const lifted = points.map((p) => new Vector3(p.x, p.y + ROUTE_Y_OFFSET, p.z));
    const curve = new CurvePath<Vector3>();
    for (let i = 1; i < lifted.length; i++) curve.add(new LineCurve3(lifted[i - 1], lifted[i]));
    const geometry = new TubeGeometry(curve, Math.max(points.length * 2, 4), ROUTE_RADIUS, 8, false);
    return new Mesh(geometry, new MeshBasicMaterial({ color: colour }));
  }

  private rebuildRoute(runs: readonly RouteRun[]): void {
    this.growing = null;
    this.disposeSegments();
    for (const run of runs) {
      if (run.points.length < 2) continue;
      const mesh = this.buildTube(run.points, run.colour);
      this.scene.add(mesh);
      this.segments.push(mesh);
    }
  }

  private disposeSegments(): void {
    for (const mesh of this.segments) {
      this.scene.remove(mesh);
      mesh.geometry.dispose();
      (mesh.material as MeshBasicMaterial).dispose();
    }
    this.segments = [];
  }

  /**
   * Starts growing `newPoints`' tail in from the end of `oldPoints`, which
   * stays exactly as already drawn, as its own segment, never touched again.
   * The tail's own geometry (and the Frenet frames `buildTube` derives it
   * from) is built once, up front, at its final, full length — only its
   * `drawRange` changes per animation frame — rather than being rebuilt from
   * a changing, partial point list on every frame, which is what used to
   * make the tube visibly twist and wobble while it grew in (three.js
   * recomputes frames fresh each time, and that's numerically unstable for a
   * straight-segment path with sharp corners).
   */
  private startGrow(oldPoints: readonly WorldPoint[], newPoints: readonly WorldPoint[], colour: string): void {
    this.settleGrowing();
    const tailFull = [oldPoints[oldPoints.length - 1], ...newPoints.slice(oldPoints.length)];
    if (tailFull.length < 2) return;
    const mesh = this.buildTube(tailFull, colour);
    const totalIndexCount = mesh.geometry.getIndex()?.count ?? 0;
    mesh.geometry.setDrawRange(0, 0);
    this.scene.add(mesh);
    this.segments.push(mesh);
    // Going up a floor, the route grows on only once the arriving floor has landed
    const arriving = this.floating && !this.floating.down ? this.floating : null;
    this.growing = { mesh, totalIndexCount, start: arriving ? arriving.start + FLOAT_DURATION_MS : performance.now() };
  }

  /** Snaps an in-flight reveal to fully drawn and stops animating it, so starting another grow (or clearing the route) leaves it exactly as it is instead of cutting it off mid-way. */
  private settleGrowing(): void {
    if (!this.growing) return;
    this.growing.mesh.geometry.setDrawRange(0, this.growing.totalIndexCount);
    this.growing = null;
  }

  private updateGrow(): void {
    if (!this.growing) return;
    const { mesh, totalIndexCount, start } = this.growing;
    // Not before its start, which may lie ahead (a floor still arriving)
    const t = Math.max(0, Math.min(1, (performance.now() - start) / ROUTE_GROW_DURATION_MS));
    // Reveal whole rings' worth of triangles (6 indices each), matching how buildTube indexes the tube.
    const revealedIndexCount = Math.round((totalIndexCount / 6) * easeOutCubic(t)) * 6;
    mesh.geometry.setDrawRange(0, revealedIndexCount);
    if (t >= 1) this.growing = null; // finished — stays exactly as drawn until the next showRoute call
  }

  /**
   * The room under a point of the canvas: the nearest hit decides, and a room
   * lying on the nearest surface wins over it. Walls, roof and windows block.
   */
  private pick(clientX: number, clientY: number): string | null {
    if (!this.current) return null;
    const rect = this.renderer.domElement.getBoundingClientRect();
    const ndc = new Vector2(((clientX - rect.left) / rect.width) * 2 - 1, -((clientY - rect.top) / rect.height) * 2 + 1);
    this.raycaster.setFromCamera(ndc, this.camera);
    let nearest: number | null = null;
    for (const hit of this.raycaster.intersectObject(this.current, true)) {
      nearest ??= hit.distance;
      if (hit.distance > nearest + SAME_SURFACE) break;
      const room = roomOf(hit.object);
      if (room !== null) return room;
    }
    return null;
  }

  private listenForClicks(): void {
    const canvas = this.renderer.domElement;
    let down: { x: number; y: number } | null = null;
    canvas.addEventListener('pointerdown', (e) => {
      down = e.isPrimary ? { x: e.clientX, y: e.clientY } : null;
    });
    canvas.addEventListener('pointerup', (e) => {
      if (!down || !e.isPrimary) return;
      const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      down = null;
      if (moved <= CLICK_TOLERANCE_PX) this.onPick(this.pick(e.clientX, e.clientY));
    });
  }

  private resize(): void {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (w === 0 || h === 0) return;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
    this.labelRenderer.setSize(w, h);
  }
}
