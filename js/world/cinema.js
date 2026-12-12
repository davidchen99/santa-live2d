import * as T from '../../vendor/three.module.min.js';

export const TOUR_SECONDS = 60;

// seconds, camera xyz, point of interest xyz, vertical field of view,
// focus distance. Both tracks use the same clock, with independent tangents.
const frames = [
  [0, 0.02, 1.74, 9.77, 0.48, 2.15, 0.55, 56, 6.8],
  [3.7, -3.02, 2.32, 6.66, 0.13, 2.71, 0, 51, 6.9],
  [7.6, -4.25, 2.12, 3.988, 0, 2.55, 0, 57, 5.1],
  [10.7, -2.287, 1.477, 4.218, 0.123, 2.457, 0, 60, 4.15],
  [12.4, -0.872, 1.175, 4.793, 1.007, 1.511, 1.97, 57, 3.42],
  [15.2, 0.617, 0.933, 5.824, 2.28, 1.068, 3.806, 51, 2.53],
  [18.1, 1.778, 0.852, 5.912, 2.3, 1.016, 3.8, 55, 1.938],
  [21.7, 2.782, 1.059, 5.742, 2.3, 1.028, 3.8, 54, 1.81],
  [23.5, 2.964, 1.216, 6.311, 2.263, 1.05, 3.756, 49, 2.386],
  [26, 1.081, 1.755, 6.333, -0.068, 1.376, 2.993, 56, 3.584],
  [29, -2.294, 1.736, 4.181, -5.715, 1.659, 0.26, 53, 4.428],
  [31.7, -3.825, 1.636, 1.651, -5.466, 1.514, 0.789, 51, 1.897],
  [34, -4.042, 1.521, 0.603, -5.321, 1.393, 0.525, 46, 1.25],
  [35.8, -3.937, 1.607, -0.478, -5.45, 1.429, 0.016, 49, 1.43],
  [37.7, -3.485, 1.715, -1.458, -5.581, 1.691, -2.312, 54, 2.48],
  [39.6, -2.253, 1.93, -3.06, -0.97, 1.713, -6.28, 58, 4.54],
  [41.4, 0.456, 1.78, -3.14, 4.739, 1.654, -4.814, 57, 5.83],
  [43.6, 2.646, 1.266, -1.315, 5.95, 1.65, -4.67, 53, 4.931],
  [46.7, 4.279, 1.442, -2.835, 5.94, 1.343, -4.695, 55, 2.797],
  [48.5, 5.038, 1.488, -3.521, 6.448, 1.167, -4.867, 54, 1.897],
  [50.8, 5.549, 1.167, -4.201, 6.596, 1.016, -5.481, 48, 1.56],
  [52.5, 4.573, 1.311, -3.13, 6.463, 1.132, -5.282, 51, 2.82],
  [54.4, 3.017, 1.86, -0.938, 5.692, 1.657, -4.837, 56, 4.938],
  [56.4, 3.686, 4.937, 3.517, 1.157, 1.82, -1.396, 58, 6.24],
  [58.7, 2.44, 7.505, 8.942, 0.273, 1.416, -0.493, 58, 10.335],
  [60, 1.523, 8.36, 10.212, 0.168, 1.348, -0.456, 59, 12.48],
];

const clamp = T.MathUtils.clamp;
function tangent(i, k) {
  if (i === 0 || i === frames.length - 1) return 0;
  const a = frames[i - 1],
    b = frames[i],
    c = frames[i + 1];
  const before = (b[k] - a[k]) / (b[0] - a[0]);
  const after = (c[k] - b[k]) / (c[0] - b[0]);
  if (before * after <= 0) return 0;
  return (2 * before * after) / (before + after);
}

export function tourFrame(seconds, aspect) {
  const time = clamp(seconds, 0, TOUR_SECONDS);
  let index = 0;
  while (frames[index + 1][0] < time) index++;
  const a = frames[index],
    b = frames[index + 1];
  const span = b[0] - a[0],
    u = (time - a[0]) / span;
  const curve = (k) =>
    a[k] +
    (b[k] - a[k]) * u * u * (3 - 2 * u) +
    span * u * (1 - u) * ((1 - u) * tangent(index, k) - u * tangent(index + 1, k));
  const pos = new T.Vector3(curve(1), curve(2), curve(3));
  const target = new T.Vector3(curve(4), curve(5), curve(6));
  const portrait = 1 - T.MathUtils.smoothstep(aspect, 0.48, 1.18);
  const close = T.MathUtils.smoothstep(time, 12.4, 15.2) * (1 - T.MathUtils.smoothstep(time, 23.5, 26));
  const finish = T.MathUtils.smoothstep(time, 55, 60);
  const open = 1 - T.MathUtils.smoothstep(time, 0, 4);
  pos.x += portrait * (2.1 * open - finish * 1.6);
  target.x += portrait * 0.78 * open;
  pos.z += portrait * (0.66 * close + 2.5 * finish);
  pos.y += portrait * finish * 1.75;
  // Directly interpolating two close points around the reverse turn makes
  // the lens whip past the village. Keep a near-constant angular velocity
  // through the middle and ease both ends of the pan.
  function bearing(key) {
    const p = frames.find((f) => f[0] === key);
    const f = T.MathUtils.smoothstep(key, 55, 60) * portrait;
    return Math.atan2(p[1] - 1.6 * f - p[4], p[3] + 2.5 * f - p[6]);
  }
  function pan(start, end) {
    const t = (time - start) / (end - start);
    if (t < 0 || t > 1) return;
    const ease = 0.18;
    const f = t < ease ? (t * t) / (2 * ease) : t > 1 - ease ? 1 - ease - (1 - t) ** 2 / (2 * ease) : t - ease / 2;
    const yaw = T.MathUtils.lerp(bearing(start), bearing(end), f / (1 - ease));
    const r = Math.hypot(target.x - pos.x, target.z - pos.z);
    target.x = pos.x - r * Math.sin(yaw);
    target.z = pos.z - r * Math.cos(yaw);
  }
  pan(35.8, 41.4);
  pan(52.5, 56.4);
  return {
    pos,
    target,
    fov: curve(7) + portrait * (13 + 5 * close + 7 * finish),
    focus: curve(8) + portrait * (0.62 * close + 2.77 * finish),
  };
}
