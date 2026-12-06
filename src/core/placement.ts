// Where the popup appears: centered at the pointer, on the monitor the pointer
// is on, and kept fully inside that monitor's work area (the screen minus the
// taskbar). User stories 20 and 21.
//
// Positions and monitor areas are physical pixels on the shared desktop, the way
// Windows (and Tauri's `cursorPosition` and `Monitor`) report them; they can be
// negative for monitors left of or above the main one. The popup's size is in
// logical pixels, so it is scaled by the chosen monitor's scale factor.

export interface Point {
  x: number;
  y: number;
}

export interface Size {
  width: number;
  height: number;
}

export interface Rect extends Point, Size {}

export interface Monitor {
  /** The whole monitor. */
  bounds: Rect;
  /** The part of the monitor not covered by the taskbar. */
  workArea: Rect;
  /** Physical pixels per logical pixel, e.g. 1.5 at 150 % display scaling. */
  scaleFactor: number;
}

/**
 * Returns where the popup goes, in physical pixels: its top-left corner and its
 * size on the chosen monitor. A popup larger than the work area is pinned to the
 * work area's top-left corner, so its start stays visible.
 *
 * The caller must give the popup window exactly this physical position and size,
 * not the logical size: on a monitor with another scale factor the logical size
 * would come out different.
 */
export function placePopup(pointer: Point, monitors: readonly Monitor[], popupSize: Size): Rect {
  const monitor = monitorAt(pointer, monitors);
  const width = Math.round(popupSize.width * monitor.scaleFactor);
  const height = Math.round(popupSize.height * monitor.scaleFactor);
  const area = monitor.workArea;
  return {
    x: clamp(pointer.x - Math.floor(width / 2), area.x, area.x + area.width - width),
    y: clamp(pointer.y - Math.floor(height / 2), area.y, area.y + area.height - height),
    width,
    height,
  };
}

/**
 * The monitor under the pointer, or the nearest one if the pointer is in a gap
 * between monitors. On an exact tie in a gap, the monitor listed first wins.
 */
function monitorAt(pointer: Point, monitors: readonly Monitor[]): Monitor {
  if (monitors.length === 0) throw new Error("Cannot place the popup: no monitor");
  return monitors.reduce((nearest, monitor) =>
    distance(pointer, monitor.bounds) < distance(pointer, nearest.bounds) ? monitor : nearest,
  );
}

/** How far a point is from a rectangle; 0 inside it. The right and bottom edges belong to the next monitor. */
function distance(point: Point, rect: Rect): number {
  const dx = Math.max(rect.x - point.x, 0, point.x - (rect.x + rect.width - 1));
  const dy = Math.max(rect.y - point.y, 0, point.y - (rect.y + rect.height - 1));
  return Math.hypot(dx, dy);
}

/** Keeps `value` between `min` and `max`; `min` wins when the range is empty. */
function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(value, max));
}
