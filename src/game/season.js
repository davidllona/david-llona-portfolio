// Del 10 de diciembre al 6 de enero, ambos incluidos, con la fecha local de quien visita
export function isChristmas(date) {
 const month = date.getMonth(), day = date.getDate();
 return (month === 11 && day >= 10) || (month === 0 && day <= 6);
}

const forced = import.meta.env?.DEV && typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("navidad") : null;
export const christmas = forced === "1" || (forced !== "0" && isChristmas(new Date()));
