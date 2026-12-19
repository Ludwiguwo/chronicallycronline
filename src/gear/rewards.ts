// Confirm the entitlement in game before including a one-time reward.
// Keep both sides of the December Olvia migration under one family key.
export const journals = [
  { id: 'bartali', name: 'Igor Bartali', ap: 6, dp: 6, need: 'All 15 volumes. Use base stats for partial credit.' },
  { id: 'anniversary', name: '10th Anniversary', ap: 1, dp: 1, need: 'Event Log, volume 1.' },
  { id: 'kzarka', name: 'Barrier of Infestation', ap: 1, dp: 1, need: 'Kzarka III for DP and V for AP.' },
  { id: 'olvia', name: 'Olvia Academy', ap: 2, dp: 2, need: 'Lv. 60, Combat Course, A Gift for the Student. Includes migrated Kama, O\'dyllita and Morning Light rewards.' },
];
export const gifts = [
  { id: 'pen', name: 'One PEN Blackstar', need: 'Lv. 61 and Epilogue III, Seungsan\'s Secret or Fughar chapter 11. Unused weapon choice.' },
  { id: 'challenge', name: 'Challenge Inverted Heart', need: '50 hours played and [The Magnus] Revelations. Unused challenge reward.' },
  { id: 'heart', name: 'Olvia Inverted Heart', need: 'All Olvia combat courses complete. Heart still available for a Sovereign weapon.' },
];
export const armor = [
  { id: 'pig', name: 'Golden Pig King', item: 719897 },
  { id: 'changui', name: 'Apex Changui', item: 719898 },
  { id: 'sangoon', name: 'Sangoon', item: 719899 },
  { id: 'gumiho', name: 'Gumiho', item: 719900 },
];
export const crafts = ['Necklace', 'Belt', 'Ring I', 'Ring II', 'Earring I', 'Earring II']
  .map((name, i) => ({ id: 'alustin' + i, slot: 7 + i, name }));
export const materials = [
  { id: 820979, count: 10, name: 'Essence of Dawn' },
  { id: 4998, count: 50, name: 'Sharp Black Crystal Shard' },
];
export const recipe = 'https://support.pearlabyss.com/blackdesert_naeu/en-US/Faq/Home/Detail?_faqNo=655';
export const exchange = 'https://garmoth.com/guides/post/ekleta-apeiron-accessories';
export const stones = [
  { id: 'origin1', name: 'Distorted Black Stone 1' },
  { id: 'origin2', name: 'Distorted Black Stone 2' },
];
export const allRewards = [...journals, ...gifts, ...stones, ...armor, ...crafts];
export const faq = 'https://support.pearlabyss.com/blackdesert_naeu/en-US/Faq/Home/Detail?_faqNo=656';
export const changes = 'https://garmoth.com/guides/post/hyperboost-olvia-academy-changes';
export const logs = 'https://www.blackdesertfoundry.com/adventure-logs-overview/';
export const origin = 'https://blackdesert.pearlabyss.com/Asia/en-us/News/Notice/Detail?_boardNo=34962';
