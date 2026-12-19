// Minimum displayed stat and inclusive bonus. Sources and caps in SOURCES.md.
type Steps = [number, number][];
const ap: Steps = [
  [100, 5], [140, 10], [170, 15], [184, 20], [209, 30], [235, 40], [245, 48],
  [249, 57], [253, 69], [257, 83], [261, 101], [265, 122], [269, 137], [273, 142],
  [277, 148], [281, 154], [285, 160], [289, 167], [293, 174], [297, 181], [301, 188],
  [305, 196], [309, 200], [316, 203], [321, 205], [328, 208], [332, 211], [337, 214],
  [342, 217], [347, 220], [352, 223], [358, 225], [364, 227], [369, 230], [375, 233],
  [381, 236], [386, 239], [392, 242],
];
for (let point = 397; point <= 449; point += 2) ap.push([point, point - 152]);

const dr: Steps = [
  [253, 2], [256, 4], [259, 6], [262, 8], [265, 10], [270, 12], [275, 14], [279, 16],
  [283, 18], [287, 20], [290, 22], [293, 24], [296, 26], [299, 28], [302, 31],
  [305, 35], [308, 37], [311, 40], [314, 43], [317, 46], [321, 50], [324, 51],
  [326, 52], [328, 53], [330, 54], [332, 55], [334, 56], [336, 57], [338, 58],
  [340, 59], [342, 60], [345, 61], [348, 63], [351, 64], [357, 65], [360, 66],
  [363, 67], [366, 68], [369, 69], [371, 70], [374, 71], [377, 72], [380, 73],
  [383, 74], [387, 75], [390, 76], [392, 77], [395, 78], [400, 81], [405, 82],
  [410, 83], [415, 84], [420, 85], [426, 86], [440, 87], [455, 88],
];
for (let point = 476; point <= 531; point += 5) dr.push([point, 90 + (point - 476) / 5]);

const rate: Steps = [
  203, 211, 218, 226, 233, 241, 248, 256, 263, 271, 278, 286, 293, 301, 308,
  315, 322, 329, 335, 341, 347, 353, 359, 365, 371, 377, 383, 389, 395, 401,
].map((threshold, i) => [threshold, i + 1]);

function bracket(value: number, steps: Steps, max: number) {
  const next = steps.find(([start]) => start > value);
  const bonus = steps.findLast(([start]) => start <= value)?.[1] ?? 0;
  return { bonus: value <= max ? bonus : null, next };
}

export function attack(value: number) {
  const monster = value > 450 ? null :
    Math.max(0, Math.min(400, value) - 309) * 8 + Math.max(0, value - 400) * 16;
  return { ...bracket(value, ap, 450), monster };
}

export function defense(value: number) {
  return { ...bracket(value, dr, 531), rate: bracket(value, rate, 531) };
}
