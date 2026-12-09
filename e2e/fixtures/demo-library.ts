/**
 * Hand-written demo library for the e2e database. Every game, app id and number here is
 * made up; nothing is copied from Steam or any other source.
 */
export type DemoGame = {
  appid: number
  name: string
  developer: string
  genres: string[]
  /** [windows, mac, linux] */
  platforms: [boolean, boolean, boolean]
  released: string
  deck: "verified" | "playable" | "unsupported" | "unknown"
  playtimeMinutes: number
  recentMinutes?: number
  proton?: "platinum" | "gold" | "silver" | "bronze" | "borked"
  hltbMainMinutes?: number
  /** AWACY-style status plus the anti-cheat product name. */
  antiCheat?: { status: "Supported" | "Running" | "Broken" | "Denied"; software: string }
  reviews?: { positive: number; negative: number }
  achievements?: { unlocked: number; total: number }
}

const WIN: DemoGame["platforms"] = [true, false, false]
const WIN_LINUX: DemoGame["platforms"] = [true, false, true]
const ALL: DemoGame["platforms"] = [true, true, true]

export const DEMO_GAMES: DemoGame[] = [
  { appid: 9900001, name: "Lanternfall", developer: "Pale Harbor Games", genres: ["Action", "Adventure"], platforms: ALL, released: "Mar 14, 2019", deck: "verified", playtimeMinutes: 2140, recentMinutes: 95, proton: "platinum", hltbMainMinutes: 780, reviews: { positive: 18400, negative: 910 }, achievements: { unlocked: 31, total: 42 } },
  { appid: 9900002, name: "Orbit Mechanic", developer: "Tinwhistle", genres: ["Simulation", "Indie"], platforms: WIN_LINUX, released: "Sep 2, 2021", deck: "playable", playtimeMinutes: 640, proton: "gold", hltbMainMinutes: 1260, reviews: { positive: 5200, negative: 480 }, achievements: { unlocked: 9, total: 55 } },
  { appid: 9900003, name: "Saltmarsh Tactics", developer: "Grey Heron Studio", genres: ["Strategy"], platforms: WIN, released: "Nov 20, 2017", deck: "unsupported", playtimeMinutes: 0, proton: "silver", hltbMainMinutes: 2400, reviews: { positive: 2900, negative: 700 } },
  { appid: 9900004, name: "Cinder Rally", developer: "Northgate Interactive", genres: ["Racing", "Sports"], platforms: WIN, released: "Jun 8, 2023", deck: "playable", playtimeMinutes: 415, recentMinutes: 60, proton: "gold", hltbMainMinutes: 540, antiCheat: { status: "Supported", software: "Easy Anti-Cheat" }, reviews: { positive: 7600, negative: 1300 }, achievements: { unlocked: 12, total: 30 } },
  { appid: 9900005, name: "The Quiet Archive", developer: "Pale Harbor Games", genres: ["Adventure", "Indie"], platforms: ALL, released: "Feb 1, 2016", deck: "verified", playtimeMinutes: 380, proton: "platinum", hltbMainMinutes: 330, reviews: { positive: 11200, negative: 240 }, achievements: { unlocked: 18, total: 18 } },
  { appid: 9900006, name: "Breachline", developer: "Ironvale", genres: ["Action", "Free To Play"], platforms: WIN, released: "Oct 30, 2020", deck: "unsupported", playtimeMinutes: 5230, recentMinutes: 210, proton: "borked", antiCheat: { status: "Denied", software: "Sentinel Guard" }, reviews: { positive: 64000, negative: 21000 } },
  { appid: 9900007, name: "Hollow Reef", developer: "Sundial Collective", genres: ["RPG", "Adventure"], platforms: WIN_LINUX, released: "May 17, 2022", deck: "verified", playtimeMinutes: 0, proton: "platinum", hltbMainMinutes: 1980, reviews: { positive: 23100, negative: 1500 } },
  { appid: 9900008, name: "Paper Kingdoms", developer: "Tinwhistle", genres: ["Strategy", "Indie"], platforms: ALL, released: "Aug 9, 2018", deck: "playable", playtimeMinutes: 1320, proton: "gold", hltbMainMinutes: 900, reviews: { positive: 8700, negative: 620 }, achievements: { unlocked: 40, total: 64 } },
  { appid: 9900009, name: "Gridlock Heroes", developer: "Northgate Interactive", genres: ["Action", "Massively Multiplayer"], platforms: WIN, released: "Jan 25, 2024", deck: "playable", playtimeMinutes: 2890, recentMinutes: 340, proton: "gold", antiCheat: { status: "Running", software: "BattlEye" }, reviews: { positive: 41000, negative: 9800 }, achievements: { unlocked: 22, total: 80 } },
  { appid: 9900010, name: "Moss & Mortar", developer: "Sundial Collective", genres: ["Casual", "Simulation"], platforms: ALL, released: "Apr 4, 2020", deck: "verified", playtimeMinutes: 95, proton: "platinum", hltbMainMinutes: 420, reviews: { positive: 3300, negative: 90 }, achievements: { unlocked: 3, total: 25 } },
  { appid: 9900011, name: "Vantage Protocol", developer: "Ironvale", genres: ["Action"], platforms: WIN, released: "Dec 6, 2022", deck: "unsupported", playtimeMinutes: 0, proton: "bronze", hltbMainMinutes: 690, antiCheat: { status: "Broken", software: "Easy Anti-Cheat" }, reviews: { positive: 9100, negative: 5400 } },
  { appid: 9900012, name: "Farthest Shore", developer: "Grey Heron Studio", genres: ["Adventure", "RPG"], platforms: WIN_LINUX, released: "Jul 19, 2015", deck: "verified", playtimeMinutes: 3760, proton: "platinum", hltbMainMinutes: 3120, reviews: { positive: 52000, negative: 2100 }, achievements: { unlocked: 58, total: 70 } },
  { appid: 9900013, name: "Pocket Foundry", developer: "Tinwhistle", genres: ["Simulation", "Strategy"], platforms: ALL, released: "Oct 11, 2021", deck: "playable", playtimeMinutes: 7410, recentMinutes: 480, proton: "gold", hltbMainMinutes: 2700, reviews: { positive: 31000, negative: 1100 }, achievements: { unlocked: 27, total: 48 } },
  { appid: 9900014, name: "Night Shift at Pier 9", developer: "Pale Harbor Games", genres: ["Indie", "Adventure"], platforms: WIN, released: "Mar 3, 2023", deck: "unknown", playtimeMinutes: 0, hltbMainMinutes: 240, reviews: { positive: 640, negative: 55 } },
  { appid: 9900015, name: "Skyhook Couriers", developer: "Northgate Interactive", genres: ["Racing", "Indie"], platforms: WIN_LINUX, released: "Jun 27, 2019", deck: "verified", playtimeMinutes: 220, proton: "platinum", hltbMainMinutes: 360, reviews: { positive: 4100, negative: 300 }, achievements: { unlocked: 14, total: 20 } },
  { appid: 9900016, name: "Ashen Ledger", developer: "Grey Heron Studio", genres: ["RPG", "Strategy"], platforms: WIN, released: "Sep 15, 2014", deck: "playable", playtimeMinutes: 0, proton: "silver", hltbMainMinutes: 2040, reviews: { positive: 6900, negative: 1200 } },
  { appid: 9900017, name: "Tidepool Arena", developer: "Ironvale", genres: ["Sports", "Free To Play"], platforms: WIN, released: "Feb 22, 2021", deck: "playable", playtimeMinutes: 1830, proton: "gold", antiCheat: { status: "Supported", software: "BattlEye" }, reviews: { positive: 15800, negative: 4200 }, achievements: { unlocked: 6, total: 35 } },
  { appid: 9900018, name: "Clockwork Orchard", developer: "Sundial Collective", genres: ["Casual", "Indie"], platforms: ALL, released: "May 5, 2017", deck: "verified", playtimeMinutes: 510, proton: "platinum", hltbMainMinutes: 480, reviews: { positive: 2700, negative: 110 }, achievements: { unlocked: 20, total: 20 } },
  { appid: 9900019, name: "Deep Signal", developer: "Pale Harbor Games", genres: ["Action", "Simulation"], platforms: WIN_LINUX, released: "Nov 1, 2024", deck: "playable", playtimeMinutes: 60, recentMinutes: 60, proton: "gold", hltbMainMinutes: 1140, reviews: { positive: 12400, negative: 2600 }, achievements: { unlocked: 2, total: 50 } },
  { appid: 9900020, name: "Last Train to Vesper", developer: "Tinwhistle", genres: ["Adventure"], platforms: ALL, released: "Aug 30, 2012", deck: "verified", playtimeMinutes: 0, proton: "platinum", hltbMainMinutes: 570, reviews: { positive: 9800, negative: 430 } },
]
