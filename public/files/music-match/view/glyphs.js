/*
 * Music symbols as SVG path data. Ten units are one staff space, and y goes down.
 * Curved symbols are described as brush strokes: points along the middle, each with a width.
 */

const round = (n) => Math.round(n * 100) / 100;
const point = ([x, y]) => `${round(x)} ${round(y)}`;

/** A smooth curve through the points, as cubic segments (Catmull-Rom). */
function curveThrough(points) {
  let path = '';
  for (let i = 0; i < points.length - 1; i++) {
    const [p0, p1, p2, p3] = [points[i - 1] ?? points[i], points[i], points[i + 1], points[i + 2] ?? points[i + 1]];
    const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
    const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
    path += `C${point(c1)} ${point(c2)} ${point(p2)}`;
  }
  return path;
}

/** Outline of a stroke through [x, y, width] points. */
function brush(points) {
  const sides = points.map(([x, y, width], i) => {
    const before = points[i - 1] ?? points[i];
    const after = points[i + 1] ?? points[i];
    const [dx, dy] = [after[0] - before[0], after[1] - before[1]];
    const length = Math.hypot(dx, dy);
    const [nx, ny] = [(-dy / length) * (width / 2), (dx / length) * (width / 2)];
    return [[x + nx, y + ny], [x - nx, y - ny]];
  });
  const left = sides.map(([side]) => side);
  const right = sides.map(([, side]) => side).reverse();
  return `M${point(left[0])}${curveThrough(left)}L${point(right[0])}${curveThrough(right)}Z`;
}

const dot = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0Z`;

/** Drawn around the G line, which is y = 0. */
export const CLEF =
  brush([
    [11, 5.5, 0.8], [8.6, 1, 2], [10.5, -4.8, 2.8], [16, -6.6, 3.4], [22, -3.4, 3.8], [23.4, 3, 3.6],
    [19.5, 8.6, 2.6], [12.5, 10.2, 2], [5, 7.4, 3.2], [1.8, 0, 4], [3.6, -8.5, 4], [9, -16.5, 3.6],
    [15.5, -24, 3.6], [19.4, -32, 3.4], [19.6, -39.5, 2.8], [17, -44.5, 1.2], [13.6, -40, 2], [11.8, -31, 2.2],
    [12.6, -20, 1.8], [14.8, -4, 1.7], [17, 12, 1.7], [17.4, 19, 1.8], [14.6, 24.4, 1.8], [9.6, 24.8, 1.6], [6.4, 21, 1],
  ]) + dot(9, 20.4, 3.4);

/** Accidentals are drawn around the middle of the notehead, from x = 0. */
export const ACCIDENTALS = {
  1: 'M2.2 -12.6h1.3v25.2h-1.3zM5.9 -13.8h1.3v25.2h-1.3zM0 -3.4L9.4 -6.6V-3.2L0 0zM0 4.2L9.4 1V4.4L0 7.6z',
  0: 'M0.6 -13.5h1.3V-3.6L7.4 -5.6V13.5H6.1V3.8L0.6 5.8zM1.9 -0.2V2L6.1 0.5V-1.7z',
  '-1': 'M0.6 -17h1.4V-2.6C4.6 -5.4 8.6 -5 8.4 -1.4C8.2 2 4.4 4.4 0.6 7.4zM2 -0.6V4C4.4 2.2 5.6 0.4 5.6 -1.4C5.6 -3.6 3.2 -3 2 -0.6z',
};
export const ACCIDENTAL_WIDTH = 9;

/** Noteheads are centered on (0, 0). */
export const HEAD_HALF_WIDTH = 6.1;
export const FILLED_HEAD = '<ellipse rx="6.3" ry="4.4" transform="rotate(-20)"/>';
export const OPEN_HEAD =
  '<path fill-rule="evenodd" transform="rotate(-24)" d="M-6.6 0a6.6 4.5 0 1 0 13.2 0a6.6 4.5 0 1 0 -13.2 0zM-5.5 0a5.5 2.4 0 1 0 11 0a5.5 2.4 0 1 0 -11 0z"/>';

/** A flag hangs from the end of an upward stem at (0, 0). */
export const FLAG = 'M-1.2 0H0C0.6 6.6 9.4 10.6 8.4 19C8.2 21.4 7.6 23.4 6.4 25.6C7.6 18.4 5.4 13.4 -1.2 10.6Z';

/** Rests are drawn around the middle line, from x = 0. */
export const RESTS = {
  4: 'M2.2 -15L9.2 -6.4C5.6 -2.6 6 0.4 10 5.6L9.4 6.2C5.4 4.4 3.6 7.6 6.6 13L6 13.6C0.6 10 -0.6 4 5.6 3.6L0.8 -2.6C4.4 -6.2 4.6 -9.6 1.6 -14.4Z',
  2: `${dot(2.8, -5.2, 2.7)}M2 -3.4C5 -2 7.6 -4 9 -7.4L10 -7L5.4 9.8H3.8L7.8 -3.6C5.8 -1.8 3.6 -1.6 2 -3.4Z`,
};

/** Time signature numbers fill two staff spaces, from the top. */
export const DIGITS = {
  2: `${brush([[2.4, 6.6, 1], [3.6, 2.6, 2], [7, 1.3, 2.4], [10.2, 3.2, 3.6], [10, 7.4, 4], [6.6, 11.4, 3], [2.4, 16, 2], [1, 19, 1.4]])}${brush([[1, 18.8, 1.4], [3.6, 16.4, 3], [7, 17.4, 4], [10.4, 17.8, 3], [12.8, 13.6, 1]])}${dot(3.6, 6, 2.3)}`,
  3: `${brush([[2.2, 5.4, 1], [3.6, 2, 2], [7, 1.2, 2.2], [9.8, 3.2, 3.4], [9.4, 7.2, 3.4], [5, 9.4, 1.6]])}${brush([[5, 9.4, 1.6], [9.6, 11, 3.4], [10.4, 15.2, 4], [7, 18.6, 2.4], [3.4, 18, 2], [1.8, 14.8, 1]])}${dot(3.5, 5.2, 2.2)}${dot(3.3, 14.8, 2.2)}`,
  4: 'M4.6 0.4H9.4C8 5 5 9.6 2.4 12.6H7V8L10.6 4.6V12.6H13V14.4H10.6V17.4L12.6 18.2V19.6H5V18.2L7 17.4V14.4H0.2V13C3 9.4 4.6 5 4.6 0.4Z',
};
