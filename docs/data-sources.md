# Data sources and terms

The [MIT licence](../LICENSE) covers the code in this repository. It does not cover the data the app fetches. No third-party data is bundled with the code or the Docker image. Each install fetches data for the games in the profiles you import, from the sources below, and stores it in your local SQLite file.

## Sources

| Source | Used for | Terms | How the app treats it |
| --- | --- | --- | --- |
| [Steam Web API](https://steamcommunity.com/dev) | Library, playtime, profile, achievements, wishlist | [Steam Web API Terms of Use](https://steamcommunity.com/dev/apiterms), limited to 100,000 calls per day per key | Uses your own key. Results stay in your database. |
| Steam storefront (`store.steampowered.com`) | Genres, platforms, release date, Steam Deck rating, Denuvo notices, the Denuvo Watch curator list | Unofficial endpoints with no published API terms | One request every 2 seconds across the whole app, with a cooldown of 30 minutes or more after a 403 or repeated 429. |
| [ProtonDB](https://www.protondb.com) | Linux compatibility tier | Data under the [ODbL](https://opendatacommons.org/licenses/odbl/) | One summary request per game, cached for 7 days. |
| [Are We Anti-Cheat Yet](https://areweanticheatyet.com) | Anti-cheat status on Linux | MIT | Reads `games.json` from the project's GitHub repository. |
| [AppleGamingWiki](https://www.applegamingwiki.com) | Apple Silicon, Rosetta 2 and CrossOver ratings | [CC BY-NC-SA 3.0](https://creativecommons.org/licenses/by-nc-sa/3.0/) | Reads the compatibility table from the wiki's `Special:CargoExport` page. Credited on the About page. |
| [SteamSpy](https://steamspy.com) | Review counts, owner estimates, current players, tags | No stated licence. The API asks for at most 1 request per second. | One request per second, cached for 7 days. |
| [HowLongToBeat](https://howlongtobeat.com) | Completion times | No public API. Its terms were not reviewed for this project. | At most 2 requests at a time, started 1 second apart, cached for 30 days. |
| [Levvvel](https://levvvel.com) | Kernel-level anti-cheat list | Its terms forbid scraping | Off by default. Fetched only when you set `SLM_ENABLE_LEVVVEL=true`. Without it the column reads "Not checked". |
| [SteamDB](https://steamdb.info) | Account value | | A link on the Overview page. Nothing is fetched. |

## What is stored locally

The app stores the public profile fields Steam returns for each imported profile (name, avatar URL, level, country), its library with playtime, achievements and wishlist, your backlog queue, and one cached row per game and source. The app sends no analytics. The server contacts only the sources above, and your browser loads game images and avatars from Steam's CDN.

## Affiliation and change requests

Steam Library Matrix is an independent project. It is not affiliated with Valve or with any of the sources listed here, and the rights to their data stay with them.

If you run one of these sources and want the app to stop using it or to use it differently, open a [GitHub issue](https://github.com/atahan99/Steam-Library-Matrix/issues).

For rate limits, cache lifetimes and how each source is fetched, see [scraping.md](scraping.md).
