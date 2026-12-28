export const KERALA_CORRIDORS = {
  'GUV-TCR': {
    label: 'Guruvayur – Thrissur',
    coords: [
      [10.594, 76.040],
      [10.588, 76.105],
      [10.545, 76.175],
      [10.516, 76.206]
    ],
    trains: [
      { train: '56044', dir: 'A->B', depMin: 6 * 60 + 15, durMin: 45 },
      { train: '56043', dir: 'B->A', depMin: 7 * 60 + 30, durMin: 45 },
      { train: '16342', dir: 'A->B', depMin: 8 * 60 + 50, durMin: 42 },
      { train: '56046', dir: 'A->B', depMin: 12 * 60 + 10, durMin: 45 },
      { train: '56045', dir: 'B->A', depMin: 14 * 60 + 5, durMin: 45 },
      { train: '16341', dir: 'B->A', depMin: 17 * 60 + 20, durMin: 42 },
      { train: '56048', dir: 'A->B', depMin: 19 * 60 + 0, durMin: 45 },
      { train: '56047', dir: 'B->A', depMin: 20 * 60 + 45, durMin: 45 }
    ]
  },
  'ERS-SRR': {
    label: 'Ernakulam – Shoranur',
    coords: [
      [9.982, 76.282],
      [10.109, 76.350],
      [10.516, 76.206],
      [10.766, 76.364]
    ],
    trains: [
      { train: '16302', dir: 'A->B', depMin: 12 * 60 + 20, durMin: 135 },
      { train: '16649', dir: 'A->B', depMin: 11 * 60 + 5, durMin: 140 }
    ]
  },
  'TVC-ERS': {
    label: 'Thiruvananthapuram – Ernakulam',
    coords: [
      [8.487, 76.952],
      [8.893, 76.614],
      [9.498, 76.338],
      [9.982, 76.282]
    ],
    trains: [
      { train: '12625', dir: 'A->B', depMin: 10 * 60 + 46, durMin: 230 },
      { train: '16302', dir: 'A->B', depMin: 8 * 60 + 30, durMin: 235 }
    ]
  },
  'SRR-CAN': {
    label: 'Shoranur – Kannur',
    coords: [
      [10.766, 76.364],
      [11.051, 76.071],
      [11.258, 75.780],
      [11.874, 75.370]
    ],
    trains: [
      { train: '16649', dir: 'A->B', depMin: 13 * 60 + 25, durMin: 185 },
      { train: '12618', dir: 'B->A', depMin: 11 * 60 + 52, durMin: 195 }
    ]
  }
};

function haversineKm(a, b) {
  const R = 6371;
  const toRad = (d) => (d * Math.PI) / 180;
  const dLat = toRad(b[0] - a[0]);
  const dLng = toRad(b[1] - a[1]);
  const s =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(a[0])) * Math.cos(toRad(b[0])) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(s)));
}

const trackCache = new Map();

export function getTrackIndex(corridorKey) {
  const corridor = KERALA_CORRIDORS[corridorKey] || KERALA_CORRIDORS['GUV-TCR'];
  if (trackCache.has(corridorKey)) return trackCache.get(corridorKey);

  const coords = corridor.coords;
  const cumKm = [0];
  for (let i = 1; i < coords.length; i++) {
    cumKm.push(cumKm[i - 1] + haversineKm(coords[i - 1], coords[i]));
  }
  const idx = {
    key: corridorKey,
    label: corridor.label,
    coords,
    cumKm,
    totalKm: cumKm[cumKm.length - 1] || 1,
    trains: corridor.trains
  };
  trackCache.set(corridorKey, idx);
  return idx;
}

export function detectCorridor(gate) {
  if (gate.corridor && KERALA_CORRIDORS[gate.corridor]) return gate.corridor;

  let bestKey = 'GUV-TCR';
  let bestDist = Infinity;
  for (const [key, c] of Object.entries(KERALA_CORRIDORS)) {
    for (const pt of c.coords) {
      const d = haversineKm([gate.lat, gate.lng], pt);
      if (d < bestDist) {
        bestDist = d;
        bestKey = key;
      }
    }
  }
  return bestKey;
}

export function trackFraction(lat, lng, track) {
  let bestDist = Infinity;
  let bestKm = 0;

  for (let i = 0; i < track.coords.length - 1; i++) {
    const [lat1, lng1] = track.coords[i];
    const [lat2, lng2] = track.coords[i + 1];
    const dx = lat2 - lat1;
    const dy = lng2 - lng1;
    const lenSq = dx * dx + dy * dy || 1e-12;
    const t = Math.max(0, Math.min(1, ((lat - lat1) * dx + (lng - lng1) * dy) / lenSq));
    const projLat = lat1 + t * dx;
    const projLng = lng1 + t * dy;
    const d = haversineKm([lat, lng], [projLat, projLng]);

    if (d < bestDist) {
      bestDist = d;
      const segKm = track.cumKm[i + 1] - track.cumKm[i];
      bestKm = track.cumKm[i] + t * segKm;
    }
  }
  return bestKm / track.totalKm;
}
