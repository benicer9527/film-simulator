export interface Size {
  width: number;
  height: number;
}

/** Scale dimensions so the longest edge is <= maxEdge, preserving aspect ratio. */
export function fitWithinMaxEdge(size: Size, maxEdge: number): Size {
  const { width, height } = size;
  if (width <= 0 || height <= 0) return { width: 1, height: 1 };
  const scale = Math.min(1, maxEdge / Math.max(width, height));
  return {
    width: Math.max(1, Math.round(width * scale)),
    height: Math.max(1, Math.round(height * scale)),
  };
}

/** Compute export dimensions from user-specified longest edge (or original when null). */
export function computeExportSize(original: Size, maxEdge: number | null): Size {
  if (maxEdge === null) return original;
  return fitWithinMaxEdge(original, Math.max(1, Math.floor(maxEdge)));
}
