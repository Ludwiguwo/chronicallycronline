// Arsha EU catalog, 2026-12-28, plus two Agent awakening listings
// verified directly through regional price ladders on 2026-12-30.
// Zero marks a weapon without a verified matching listing.
type Arms = { names: string[]; ids: number[] }
// prettier-ignore
export const weaponModels: Record<string, Arms> = {
  "Warrior": {"names":["Longsword","Greatsword","Shield"],"ids":[715001,731101,735001,10010,10086,14702,10140,10138]},
  "Ranger": {"names":["Longbow","Kamasylven Sword","Dagger"],"ids":[715003,731104,735002,10210,10286,14732,10340,10338]},
  "Sorceress": {"names":["Amulet","Scythe","Talisman"],"ids":[715005,731102,735003,10410,10486,14712,10540,10538]},
  "Berserker": {"names":["Axe","Iron Buster","Ornamental Knot"],"ids":[715007,731103,735004,10610,10686,14722,10740,10738]},
  "Tamer": {"names":["Shortsword","Celestial Bo Staff","Trinket"],"ids":[715009,731105,735005,13210,13286,14742,13040,13038]},
  "Musa": {"names":["Blade","Crescent Blade","Horn Bow"],"ids":[715011,731107,735006,13310,13386,14762,13140,13138]},
  "Maehwa": {"names":["Blade","Kerispear","Horn Bow"],"ids":[715011,731108,735006,13310,13386,14772,13140,13138]},
  "Valkyrie": {"names":["Longsword","Lancia","Shield"],"ids":[715001,731106,735001,10010,10086,14752,10140,10138]},
  "Kunoichi": {"names":["Shortsword","Sah Chakram","Kunai"],"ids":[715009,731110,735007,13210,13286,14792,14540,14538]},
  "Ninja": {"names":["Shortsword","Sura Katana","Shuriken"],"ids":[715009,731109,735008,13210,13286,14782,14640,14638]},
  "Wizard": {"names":["Staff","Godr Sphera","Dagger"],"ids":[715013,731112,735002,14410,14486,14812,10340,10338]},
  "Witch": {"names":["Staff","Aad Sphera","Dagger"],"ids":[715013,731111,735002,14410,14486,14802,10340,10338]},
  "Striker": {"names":["Gauntlet","Gardbrace","Vambrace"],"ids":[715017,731114,735009,11210,11287,14822,11340,11338]},
  "Mystic": {"names":["Gauntlet","Cestus","Vambrace"],"ids":[715017,731115,735009,11210,11287,14830,11340,11338]},
  "Lahn": {"names":["Crescent Pendulum","Crimson Glaives","Noble Sword"],"ids":[715019,731117,735010,13410,13487,550502,13540,13538]},
  "Archer": {"names":["Crossbow","Greatbow","Ra'ghon"],"ids":[715021,731116,735011,13710,13786,13903,13840,13838]},
  "Dark Knight": {"names":["Kriegsmesser","Vediant","Ornamental Knot"],"ids":[715016,731113,735004,11360,11436,14817,10740,10738]},
  "Shai": {"names":["Florang","","Vitclari"],"ids":[718616,0,735012,718510,718586,0,719040,719038]},
  "Guardian": {"names":["Battle Axe","Jordun","Shield"],"ids":[690563,731118,735001,690513,690541,691503,10140,10138]},
  "Hashashin": {"names":["Shamshir","Dual Glaives","Haladie"],"ids":[692045,731119,735013,692011,692039,692802,692516,692514]},
  "Nova": {"names":["Morning Star","Sting","Quoratum"],"ids":[730564,731120,735014,730511,730539,730903,730716,730714]},
  "Sage": {"names":["Kyve","Kibelius","Talisman"],"ids":[732313,731121,735003,732260,732288,732652,10540,10538]},
  "Corsair": {"names":["Serenaca","Patraca","Mareca"],"ids":[733063,731122,735015,733010,733038,733402,733215,733213]},
  "Drakania": {"names":["Slayer","Trion","Shard"],"ids":[735463,731123,735016,735410,735438,735802,735615,735613]},
  "Woosa": {"names":["Swallowtail Fan","Soul Tome","Do Stave"],"ids":[739463,731124,735017,739410,739438,740402,739916,739914]},
  "Maegu": {"names":["Foxspirit Charm","Foxtail Fans","Binyeo Knife"],"ids":[740763,731125,735018,740710,740738,741702,741015,741013]},
  "Scholar": {"names":["Hammers","Sledgehammer","Gravity Cores"],"ids":[742363,731126,735019,742310,742338,742702,742515,742513]},
  "Dosa": {"names":["Hwando","Enlightened Blade","Gombangdae"],"ids":[746661,731127,735020,746610,746638,747002,746815,746813]},
  "Deadeye": {"names":["Revolvers","Lil' Devil","Shotgun"],"ids":[749261,731128,735021,749210,749238,749602,749415,749413]},
  "Wukong": {"names":["Power Pole","Jade Pillar","Gourd Bottle"],"ids":[749697,731129,735022,749646,749674,749729,749778,749776]},
  "Seraph": {"names":["Sacramentum","Purgatum","Clavis"],"ids":[931761,731130,735023,931710,931738,931853,931806,931804]},
  "Agent": {"names":["Revolvers","Wraith Scythe","Hexround"],"ids":[749261,731131,735024,749210,749238,933202,933015,933013]}
}
export const marketFamilies = ['bs-main', 'bs-awake', 'bs-sub', 'kzarka', 'offin', 'dandelion', 'kutum', 'nouver']
