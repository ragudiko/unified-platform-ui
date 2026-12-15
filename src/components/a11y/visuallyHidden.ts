/**
 * Hides content on screen but keeps it for screen readers (sx style).
 * left/top pin it to its containing block: inside a scrolling table, an absolute
 * element left at its natural position would widen the page instead.
 */
export const visuallyHidden = {
  border: 0,
  left: 0,
  top: 0,
  clip: "rect(0 0 0 0)",
  height: 1,
  margin: -1,
  overflow: "hidden",
  padding: 0,
  position: "absolute",
  whiteSpace: "nowrap",
  width: 1,
} as const;
