export const armorFactsSource = 'https://garmoth.com/character/default';

type ArmorFact = {
  dp: number;
  reduction: number;
  hiddenDr: number;
  evasion: number;
  hiddenEvasion: number;
  hp: number;
  monsterDr: number;
  allResistance?: number;
  accuracy?: number;
  mp?: number;
  moveSpeedLevel?: number;
};

// Rows are indexed by the item's raw enhancement level, starting at Base.
export const armorFacts: Partial<Record<number, readonly ArmorFact[]>> = {
  719897: [
    { dp: 90, reduction: 57, hiddenDr: 27, evasion: 33, hiddenEvasion: 66, hp: 210, monsterDr: 10, allResistance: 5 },
    { dp: 93, reduction: 58, hiddenDr: 29, evasion: 35, hiddenEvasion: 67, hp: 240, monsterDr: 10, allResistance: 5 },
    { dp: 96, reduction: 60, hiddenDr: 30, evasion: 36, hiddenEvasion: 68, hp: 260, monsterDr: 10, allResistance: 5 },
    { dp: 99, reduction: 61, hiddenDr: 32, evasion: 38, hiddenEvasion: 70, hp: 260, monsterDr: 10, allResistance: 5 },
    { dp: 102, reduction: 62, hiddenDr: 34, evasion: 40, hiddenEvasion: 72, hp: 260, monsterDr: 10, allResistance: 5 },
    { dp: 105, reduction: 63, hiddenDr: 36, evasion: 42, hiddenEvasion: 74, hp: 260, monsterDr: 10, allResistance: 5 },
  ],
  719898: [
    { dp: 99, reduction: 54, hiddenDr: 29, evasion: 45, hiddenEvasion: 126, hp: 310, monsterDr: 13, mp: 100 },
    { dp: 102, reduction: 55, hiddenDr: 31, evasion: 47, hiddenEvasion: 127, hp: 340, monsterDr: 13, mp: 100 },
    { dp: 105, reduction: 57, hiddenDr: 32, evasion: 48, hiddenEvasion: 128, hp: 360, monsterDr: 13, mp: 100 },
    { dp: 108, reduction: 58, hiddenDr: 34, evasion: 50, hiddenEvasion: 130, hp: 360, monsterDr: 13, mp: 100 },
    { dp: 111, reduction: 59, hiddenDr: 36, evasion: 52, hiddenEvasion: 132, hp: 360, monsterDr: 13, mp: 100 },
    { dp: 114, reduction: 60, hiddenDr: 38, evasion: 54, hiddenEvasion: 134, hp: 360, monsterDr: 13, mp: 100 },
  ],
  719899: [
    { dp: 72, reduction: 41, hiddenDr: 24, evasion: 31, hiddenEvasion: 84, hp: 110, monsterDr: 10, accuracy: 50 },
    { dp: 75, reduction: 42, hiddenDr: 26, evasion: 33, hiddenEvasion: 85, hp: 140, monsterDr: 10, accuracy: 50 },
    { dp: 78, reduction: 44, hiddenDr: 27, evasion: 34, hiddenEvasion: 86, hp: 160, monsterDr: 10, accuracy: 50 },
    { dp: 81, reduction: 45, hiddenDr: 29, evasion: 36, hiddenEvasion: 88, hp: 160, monsterDr: 10, accuracy: 50 },
    { dp: 84, reduction: 46, hiddenDr: 31, evasion: 38, hiddenEvasion: 90, hp: 160, monsterDr: 10, accuracy: 50 },
    { dp: 87, reduction: 47, hiddenDr: 33, evasion: 40, hiddenEvasion: 92, hp: 160, monsterDr: 10, accuracy: 50 },
  ],
  719900: [
    { dp: 89, reduction: 41, hiddenDr: 46, evasion: 48, hiddenEvasion: 51, hp: 110, monsterDr: 10, moveSpeedLevel: 1 },
    { dp: 92, reduction: 42, hiddenDr: 48, evasion: 50, hiddenEvasion: 52, hp: 140, monsterDr: 10, moveSpeedLevel: 1 },
    { dp: 95, reduction: 44, hiddenDr: 49, evasion: 51, hiddenEvasion: 53, hp: 160, monsterDr: 10, moveSpeedLevel: 1 },
    { dp: 98, reduction: 45, hiddenDr: 51, evasion: 53, hiddenEvasion: 55, hp: 160, monsterDr: 10, moveSpeedLevel: 1 },
    { dp: 101, reduction: 46, hiddenDr: 53, evasion: 55, hiddenEvasion: 57, hp: 160, monsterDr: 10, moveSpeedLevel: 1 },
    { dp: 104, reduction: 47, hiddenDr: 55, evasion: 57, hiddenEvasion: 59, hp: 160, monsterDr: 10, moveSpeedLevel: 1 },
  ],
  719955: [
    { dp: 72, reduction: 34, hiddenDr: 22, evasion: 38, hiddenEvasion: 109, hp: 110, monsterDr: 10, accuracy: 50 },
    { dp: 75, reduction: 35, hiddenDr: 24, evasion: 40, hiddenEvasion: 110, hp: 140, monsterDr: 10, accuracy: 50 },
    { dp: 78, reduction: 37, hiddenDr: 25, evasion: 41, hiddenEvasion: 111, hp: 160, monsterDr: 10, accuracy: 50 },
    { dp: 81, reduction: 38, hiddenDr: 27, evasion: 43, hiddenEvasion: 113, hp: 160, monsterDr: 10, accuracy: 50 },
    { dp: 84, reduction: 39, hiddenDr: 29, evasion: 45, hiddenEvasion: 115, hp: 160, monsterDr: 10, accuracy: 50 },
    { dp: 87, reduction: 40, hiddenDr: 31, evasion: 47, hiddenEvasion: 117, hp: 160, monsterDr: 10, accuracy: 50 },
  ],
  719956: [
    { dp: 89, reduction: 39, hiddenDr: 19, evasion: 50, hiddenEvasion: 96, hp: 110, monsterDr: 10, moveSpeedLevel: 1 },
    { dp: 92, reduction: 40, hiddenDr: 21, evasion: 52, hiddenEvasion: 97, hp: 140, monsterDr: 10, moveSpeedLevel: 1 },
    { dp: 95, reduction: 42, hiddenDr: 22, evasion: 53, hiddenEvasion: 98, hp: 160, monsterDr: 10, moveSpeedLevel: 1 },
    { dp: 98, reduction: 43, hiddenDr: 24, evasion: 55, hiddenEvasion: 100, hp: 160, monsterDr: 10, moveSpeedLevel: 1 },
    { dp: 101, reduction: 44, hiddenDr: 26, evasion: 57, hiddenEvasion: 102, hp: 160, monsterDr: 10, moveSpeedLevel: 1 },
    { dp: 104, reduction: 45, hiddenDr: 28, evasion: 59, hiddenEvasion: 104, hp: 160, monsterDr: 10, moveSpeedLevel: 1 },
  ],
  930601: [
    { dp: 102, reduction: 62, hiddenDr: 45, evasion: 40, hiddenEvasion: 72, hp: 300, monsterDr: 10, allResistance: 5 },
    { dp: 103, reduction: 62, hiddenDr: 46, evasion: 41, hiddenEvasion: 72, hp: 330, monsterDr: 11, allResistance: 5 },
    { dp: 104, reduction: 63, hiddenDr: 46, evasion: 41, hiddenEvasion: 73, hp: 360, monsterDr: 12, allResistance: 5 },
    { dp: 105, reduction: 63, hiddenDr: 47, evasion: 42, hiddenEvasion: 73, hp: 390, monsterDr: 13, allResistance: 5 },
    { dp: 106, reduction: 64, hiddenDr: 47, evasion: 42, hiddenEvasion: 74, hp: 420, monsterDr: 14, allResistance: 5 },
    { dp: 107, reduction: 64, hiddenDr: 48, evasion: 43, hiddenEvasion: 74, hp: 470, monsterDr: 15, allResistance: 5 },
    { dp: 108, reduction: 65, hiddenDr: 48, evasion: 43, hiddenEvasion: 75, hp: 520, monsterDr: 16, allResistance: 5 },
    { dp: 109, reduction: 65, hiddenDr: 49, evasion: 44, hiddenEvasion: 76, hp: 570, monsterDr: 17, allResistance: 5 },
    { dp: 111, reduction: 66, hiddenDr: 49, evasion: 45, hiddenEvasion: 77, hp: 630, monsterDr: 18, allResistance: 5 },
    { dp: 113, reduction: 67, hiddenDr: 49, evasion: 46, hiddenEvasion: 78, hp: 690, monsterDr: 19, allResistance: 5 },
    { dp: 115, reduction: 68, hiddenDr: 50, evasion: 47, hiddenEvasion: 78, hp: 750, monsterDr: 20, allResistance: 5 },
  ],
  930602: [
    { dp: 111, reduction: 59, hiddenDr: 47, evasion: 52, hiddenEvasion: 132, hp: 400, monsterDr: 13, mp: 100 },
    { dp: 112, reduction: 59, hiddenDr: 48, evasion: 53, hiddenEvasion: 132, hp: 430, monsterDr: 14, mp: 100 },
    { dp: 113, reduction: 60, hiddenDr: 48, evasion: 53, hiddenEvasion: 133, hp: 460, monsterDr: 15, mp: 100 },
    { dp: 114, reduction: 60, hiddenDr: 49, evasion: 54, hiddenEvasion: 133, hp: 490, monsterDr: 16, mp: 100 },
    { dp: 115, reduction: 61, hiddenDr: 49, evasion: 54, hiddenEvasion: 134, hp: 520, monsterDr: 17, mp: 100 },
    { dp: 116, reduction: 61, hiddenDr: 50, evasion: 55, hiddenEvasion: 134, hp: 570, monsterDr: 18, mp: 100 },
    { dp: 117, reduction: 62, hiddenDr: 50, evasion: 55, hiddenEvasion: 135, hp: 620, monsterDr: 19, mp: 100 },
    { dp: 118, reduction: 62, hiddenDr: 51, evasion: 56, hiddenEvasion: 136, hp: 670, monsterDr: 20, mp: 100 },
    { dp: 120, reduction: 63, hiddenDr: 51, evasion: 57, hiddenEvasion: 137, hp: 730, monsterDr: 21, mp: 100 },
    { dp: 122, reduction: 64, hiddenDr: 51, evasion: 58, hiddenEvasion: 138, hp: 790, monsterDr: 22, mp: 100 },
    { dp: 124, reduction: 65, hiddenDr: 52, evasion: 59, hiddenEvasion: 138, hp: 850, monsterDr: 23, mp: 100 },
  ],
  930603: [
    { dp: 84, reduction: 42, hiddenDr: 35, evasion: 42, hiddenEvasion: 118, hp: 200, monsterDr: 10, accuracy: 100 },
    { dp: 85, reduction: 42, hiddenDr: 36, evasion: 43, hiddenEvasion: 118, hp: 230, monsterDr: 11, accuracy: 100 },
    { dp: 86, reduction: 43, hiddenDr: 36, evasion: 43, hiddenEvasion: 119, hp: 260, monsterDr: 12, accuracy: 100 },
    { dp: 87, reduction: 43, hiddenDr: 37, evasion: 44, hiddenEvasion: 119, hp: 290, monsterDr: 13, accuracy: 100 },
    { dp: 88, reduction: 44, hiddenDr: 37, evasion: 44, hiddenEvasion: 120, hp: 320, monsterDr: 14, accuracy: 100 },
    { dp: 89, reduction: 44, hiddenDr: 38, evasion: 45, hiddenEvasion: 120, hp: 370, monsterDr: 15, accuracy: 100 },
    { dp: 90, reduction: 45, hiddenDr: 38, evasion: 45, hiddenEvasion: 121, hp: 420, monsterDr: 16, accuracy: 100 },
    { dp: 91, reduction: 45, hiddenDr: 39, evasion: 46, hiddenEvasion: 122, hp: 470, monsterDr: 17, accuracy: 100 },
    { dp: 93, reduction: 46, hiddenDr: 39, evasion: 47, hiddenEvasion: 123, hp: 530, monsterDr: 18, accuracy: 100 },
    { dp: 95, reduction: 47, hiddenDr: 39, evasion: 48, hiddenEvasion: 124, hp: 590, monsterDr: 19, accuracy: 100 },
    { dp: 97, reduction: 48, hiddenDr: 40, evasion: 49, hiddenEvasion: 124, hp: 650, monsterDr: 20, accuracy: 100 },
  ],
  930604: [
    { dp: 101, reduction: 45, hiddenDr: 54, evasion: 56, hiddenEvasion: 103, hp: 200, monsterDr: 10, moveSpeedLevel: 1 },
    { dp: 102, reduction: 45, hiddenDr: 55, evasion: 57, hiddenEvasion: 103, hp: 230, monsterDr: 11, moveSpeedLevel: 1 },
    { dp: 103, reduction: 46, hiddenDr: 55, evasion: 57, hiddenEvasion: 104, hp: 260, monsterDr: 12, moveSpeedLevel: 1 },
    { dp: 104, reduction: 46, hiddenDr: 56, evasion: 58, hiddenEvasion: 104, hp: 290, monsterDr: 13, moveSpeedLevel: 1 },
    { dp: 105, reduction: 47, hiddenDr: 56, evasion: 58, hiddenEvasion: 105, hp: 320, monsterDr: 14, moveSpeedLevel: 1 },
    { dp: 106, reduction: 47, hiddenDr: 57, evasion: 59, hiddenEvasion: 105, hp: 370, monsterDr: 15, moveSpeedLevel: 1 },
    { dp: 107, reduction: 48, hiddenDr: 57, evasion: 59, hiddenEvasion: 106, hp: 420, monsterDr: 16, moveSpeedLevel: 1 },
    { dp: 108, reduction: 48, hiddenDr: 58, evasion: 60, hiddenEvasion: 107, hp: 470, monsterDr: 17, moveSpeedLevel: 1 },
    { dp: 110, reduction: 49, hiddenDr: 58, evasion: 61, hiddenEvasion: 108, hp: 530, monsterDr: 18, moveSpeedLevel: 1 },
    { dp: 112, reduction: 50, hiddenDr: 58, evasion: 62, hiddenEvasion: 109, hp: 590, monsterDr: 19, moveSpeedLevel: 1 },
    { dp: 114, reduction: 51, hiddenDr: 59, evasion: 63, hiddenEvasion: 109, hp: 650, monsterDr: 20, moveSpeedLevel: 1 },
  ],
};
