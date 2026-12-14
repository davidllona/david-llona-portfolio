export function isChristmas(date) {
 const month = date.getMonth(), day = date.getDate();
 return (month === 11 && day >= 10) || (month === 0 && day <= 6);
}

export const isNewYearsEve = (date) => date.getMonth() === 11 && date.getDate() === 31;

const asked = (key) => (import.meta.env?.DEV && typeof window !== "undefined" ? new URLSearchParams(window.location.search).get(key) : null);
const season = (key, test) => {
 const forced = asked(key);
 return forced === "1" || (forced !== "0" && test(new Date()));
};

export const christmas = season("navidad", isChristmas);
export const newYearsEve = season("nochevieja", isNewYearsEve);
export const nextYear = () => new Date().getFullYear() + 1;
