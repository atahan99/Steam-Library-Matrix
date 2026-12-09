import { ACTIVE_THEME_KEY } from "@/lib/theme/active-theme"
import {
  DEFAULT_THEME_ID,
  LIGHT_THEME_IDS,
  THEME_IDS,
} from "@/lib/theme/themes"

/** Inline script to set data-theme and the `dark` class before paint (FOUC guard). */
export const themeInitScript = `(()=>{var e=document.documentElement,d=${JSON.stringify(DEFAULT_THEME_ID)},t=d;try{var v=localStorage.getItem(${JSON.stringify(ACTIVE_THEME_KEY)});if(v&&${JSON.stringify(THEME_IDS)}.indexOf(v)!==-1)t=v}catch(_){}e.dataset.theme=t;e.classList.toggle("dark",${JSON.stringify(LIGHT_THEME_IDS)}.indexOf(t)===-1)})();`
