/** Theme configuration — the single list every switcher and the no-flash script read from. */
export const THEMES = [
  { id: "dark", label: "Dark", hint: "Graphite + indigo", meta: "#0b0c0f" },
  { id: "light", label: "Light", hint: "Neutral + indigo", meta: "#f9f9fa" },
  { id: "lime", label: "Lime", hint: "Obsidian + lime", meta: "#0a0c0b" },
] as const;

export type ThemeId = (typeof THEMES)[number]["id"];
export const THEME_STORAGE_KEY = "ll.theme";
export const DEFAULT_THEME: ThemeId = "dark";

/**
 * Runs in <head> before first paint. Stored choice wins; otherwise the OS
 * preference decides on the first visit only (light → Light, else Dark).
 */
export const themeInitScript = `(function(){try{var k=${JSON.stringify(THEME_STORAGE_KEY)},t=null;try{t=localStorage.getItem(k)}catch(e){}if(t!=="dark"&&t!=="light"&&t!=="lime"){t=window.matchMedia&&window.matchMedia("(prefers-color-scheme: light)").matches?"light":"dark"}document.documentElement.setAttribute("data-theme",t)}catch(e){document.documentElement.setAttribute("data-theme","dark")}})();`;
