/**
 * Christmas season: Dec 1 – Jan 6 in the visitor's own time zone.
 *
 * The inline script below runs in <head> before first paint (next to the
 * theme script) and marks <html data-xmas>; every festive touch is CSS or
 * inline SVG keyed off that attribute, so out of season nothing shows and
 * nothing extra is fetched.
 */
export const SNOW_KEY = "doodle-arcade:snow";
export const SNOW_EVENT = "doodle-arcade:snow-change";

export function isChristmasSeason(d: Date): boolean {
  const month = d.getMonth();
  return month === 11 || (month === 0 && d.getDate() <= 6);
}

export const seasonInitScript = `(function(){var d=document.documentElement,n=new Date(),m=n.getMonth();if(m===11||(m===0&&n.getDate()<=6)){d.dataset.xmas="";try{if(localStorage.getItem("${SNOW_KEY}")==="off")d.dataset.snow="off"}catch(e){}}})();`;
