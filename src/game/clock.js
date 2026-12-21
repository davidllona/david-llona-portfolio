import { override } from "./overrides.js";

const EVENT_DAYS = { navidad: [12, 24], halloween: [10, 31], estreno: [3, 7] };
const STATION_DAYS = { primavera: [4, 20], verano: [7, 20], otono: [10, 20], invierno: [1, 20] };
const EVE = { day: [12, 31], time: "23:59:30" };

// Las horas de amanecer y anochecer van con el mes, como en Madrid
export function bands(month) {
 const season = Math.cos(((month - 6.7) / 12) * Math.PI * 2);
 return { dawn: 7 - season, day: 8 - season, dusk: 17.5 + season * 1.25, night: 20.5 + season * 1.25 };
}
const monthOf = (date) => date.getMonth() + 1 + date.getDate() / 31;
const MOMENTS = { amanecer: ({ dawn }) => dawn + 0.5, mediodia: () => 13, atardecer: ({ dusk }) => dusk + 1, noche: () => 22.5, medianoche: () => 23 + 59.5 / 60 };

export const today = () => new Date();

const eve = () => override("nochevieja") === "1";

function askedDay() {
 if (eve()) return EVE.day;
 const month = Number(override("mes"));
 if (month >= 1 && month < 13) return [Math.floor(month), Math.max(1, Math.round((month % 1) * 31))];
 return EVENT_DAYS[override("temporada")] ?? STATION_DAYS[override("estacion")] ?? null;
}

function askedSeconds(date) {
 const asked = override("hora") ?? (eve() ? EVE.time : "");
 if (MOMENTS[asked]) return MOMENTS[asked](bands(monthOf(date))) * 3600;
 const found = /^(\d{1,2})(?::(\d{2}))?(?::(\d{2}))?$/.exec(asked);
 return found && Number(found[1]) < 24 ? Number(found[1]) * 3600 + Number(found[2] ?? 0) * 60 + Number(found[3] ?? 0) : null;
}

function simulate() {
 const date = today(), day = askedDay();
 if (day) date.setMonth(day[0] - 1, day[1]);
 const seconds = askedSeconds(date);
 if (seconds !== null) date.setHours(0, 0, Math.round(seconds), 0);
 return day || seconds !== null ? { from: date.getTime(), held: seconds !== null, since: Date.now() } : null;
}
const simulated = simulate();

// El reloj de todo el juego. El simulado espera a que se aterrice: si no, las campanadas sonarían durante la carga
export const now = () => (simulated ? new Date(simulated.from + (simulated.held ? 0 : Date.now() - simulated.since)) : today());
export function startClock() {
 if (simulated?.held) Object.assign(simulated, { held: false, since: Date.now() });
}

export function clock() {
 const date = now();
 return { hour: date.getHours() + date.getMinutes() / 60 + date.getSeconds() / 3600, month: monthOf(date) };
}
export const toMidnight = () => 86400 - clock().hour * 3600;
