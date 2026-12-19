export function isLegible(row) {
  return row.confidence >= 80 && Number.isInteger(row.quantity) && row.quantity > 0;
}

function matches(a, b) {
  return a.item.toLowerCase() === b.item.toLowerCase() &&
    (a.quantity === b.quantity || !isLegible(a) || !isLegible(b));
}

function overlap(previous, rows) {
  // A scrolling feed keeps an exact tail at the top. Prefer this evidence
  // over matching a burst of new pickups to scattered, older occurrences.
  const limit = Math.min(previous.length, rows.length);
  if (!limit) return 0;
  const stationary = matches(previous[0], rows[0]) && matches(previous.at(-1), rows.at(-1));
  for (let count = limit; count > 0; count--) {
    if (stationary && count < limit) break;
    if (previous.slice(-count).every((old, i) => matches(old, rows[i]))) return count;
  }

  // No scroll and every row above the last one is still anchored. A
  // changing reading in that last slot is not evidence of another pickup.
  if (limit > 1 && previous.length === rows.length &&
      previous.slice(0, -1).every((old, i) => matches(old, rows[i]))) return limit;

  // With missing or garbled rows, align the longest common subsequence.
  // Prefer the earliest finish so an identical appended pickup still counts.
  const lengths = new Uint16Array(rows.length + 1);
  for (const old of previous) {
    let diagonal = 0;
    for (let i = 1; i <= rows.length; i++) {
      const above = lengths[i];
      lengths[i] = matches(old, rows[i - 1]) ? diagonal + 1 : Math.max(above, lengths[i - 1]);
      diagonal = above;
    }
  }
  return lengths.indexOf(lengths.at(-1));
}

export function createTracker() {
  let frames = [];
  let started = false;
  return {
    push(rows, now = performance.now()) {
      // Hold shorter and blank readings briefly, so a fading tail returning
      // does not count twice. A continuously visible feed never expires.
      frames = frames.filter((frame, i) =>
        now - frame.time < 1800 || (i === 0 && frame.rows.length));
      let seen = started ? 0 : rows.length;
      for (const frame of frames) {
        seen = Math.max(seen, overlap(frame.rows, rows));
        if (seen === rows.length) break;
      }
      started = true;
      // Once the feed advances, old windows cannot mask the next cycle of
      // identical drops (e.g. alternating A B A / B A B / A B A).
      if (seen < rows.length) frames = [];
      frames.unshift({ rows, time: now });
      frames.length = Math.min(frames.length, 12);
      const accepted = [], review = [];
      for (const row of rows.slice(seen)) {
        (isLegible(row) ? accepted : review).push(row);
      }
      return { accepted, review };
    },
  };
}
