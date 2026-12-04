export const VERSION = '0.0.1';
export const WORLD = {
  width: 10800, height: 4096, chunk: 256, cache: 64, surfaceCache: 32,
  shore: 275, centers: [1800, 5400, 9000], villageRadius: 176, kingdomRadius: 218,
  crossingY: 2048, crossingHalfWidth: 22, roadHalfWidth: 19, roadClearance: 36, cell: 32, riverHalfWidth: 24,
  resourcesPerChunk: 9, featuresPerChunk: 64
};
export const BIOMES = [
  { id: 'winter', label: 'Северный Предел', climate: 'Зимние земли', target: 34.5,
    ground: [142,162,160], light: [219,228,223], dark: [84,116,106], road: [167,159,145], map: '#a2b9b6' },
  { id: 'green', label: 'Земли Вереска', climate: 'Умеренные земли', target: 36.8,
    ground: [88,111,63], light: [149,151,83], dark: [38,72,45], road: [167,142,92], map: '#6c854a' },
  { id: 'desert', label: 'Янтарные Пески', climate: 'Пустынные земли', target: 39.3,
    ground: [172,123,73], light: [216,169,103], dark: [128,84,53], road: [180,146,102], map: '#bd935d' }
];
export const CONTINENTS = [...BIOMES.map(biome => biome.id), null];
export const BALANCE = {
  speed: 138, radius: 9, reach: 63, maxHealth: 100, startingNeed: 92, startingTemperature: 36.8,
  hungerPerSecond: .080, thirstPerSecond: .125, heatThirst: 1.35, temperatureRate: .0038,
  lowTemperature: 35.65, highTemperature: 38.25, exposureDamage: .72, starvationDamage: 1.7,
  dehydrationDamage: 2.5, bleedDamage: .28, naturalHealing: .52, lowNeeds: 12,
  spawnProtection: 38, respawnProtection: 22, resourceRegrow: 105,
  strikeRange: 58, strikeCooldown: .48, bareDamage: 13, swordDamage: 25, armorModifier: .68,
  enemyHealth: 50, enemySpeed: 77, enemyDetect: 126, enemyLeash: 235,
  enemyRange: 25, enemyWindup: .38, enemyCooldown: 1.35, enemyDamage: 11, woundEvery: 2,
  maxWounds: 4, lootCoins: 5, killXp: 26, nodeXp: 2, firstLevelXp: 60, levelStep: 32,
  restCost: 4, healingCost: 6, questCoins: 14, questXp: 32, gatherCount: 3, saveInterval: 4,
  maxHistory: 40, legacySlots: 10
};
export const ITEMS = {
  berries: { name: 'Лесные ягоды', type: 'food', icon: 'berries', price: 4, hunger: 22 },
  bread: { name: 'Хлеб', type: 'food', icon: 'bread', price: 6, hunger: 36 },
  water: { name: 'Вода', type: 'water', icon: 'water', price: 3, thirst: 34, temper: true },
  herb: { name: 'Целебная трава', type: 'medicine', icon: 'herb', price: 5, heal: 16, wounds: 1 },
  bandage: { name: 'Повязка', type: 'medicine', icon: 'bandage', price: 8, heal: 34, wounds: 2 },
  wood: { name: 'Хворост', type: 'resource', icon: 'wood', price: 4 },
  hide: { name: 'Шкура', type: 'goods', icon: 'hide', price: 8 },
  sword: { name: 'Железный меч', type: 'weapon', icon: 'sword', price: 25 },
  coat: { name: 'Дорожный стёганый доспех', type: 'armor', icon: 'coat', price: 20 },
  letter: { name: 'Письмо старосты', type: 'goods', icon: 'letter', price: 0 }
};
export const SKILLS = {
  combat: { name: 'Бой', detail: '+3 к урону за ранг' },
  survival: { name: 'Выживание', detail: 'Голод и жажда растут медленнее' },
  endurance: { name: 'Стойкость', detail: '+10 к запасу здоровья за ранг' }
};
export const START_LABELS = ['Морозная Заводь', 'Ольховый Брод', 'Тихий Оазис'];
export const KINGDOM_LABELS = ['Королевство Серого Шпиля', 'Королевство Вереска', 'Янтарное королевство'];
