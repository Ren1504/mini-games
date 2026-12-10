/**
 * Lives outside the "use client" theme hook on purpose: the root layout (a
 * server component) inlines this string, and a value exported from a
 * client module reaches the server only as a client reference, not text.
 */
export const THEME_KEY = "doodle-arcade:theme";

/**
 * Runs inline in <head> before first paint: stored choice, else the
 * system setting. Keeps the page from flashing the wrong theme.
 */
export const themeInitScript = `(function(){var d=document.documentElement;try{var t=localStorage.getItem("${THEME_KEY}");if(t!=="light"&&t!=="dark"){t=matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"}d.dataset.theme=t}catch(e){d.dataset.theme="light"}})();`;
