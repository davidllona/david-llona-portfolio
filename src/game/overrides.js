const query = () => new URLSearchParams(typeof window === "undefined" ? "" : window.location.search);

// El panel de eventos (?debug=eventos) también funciona en la web publicada; con él puesto no cuenta nada de lo que se consiga
export const isPreview = () => query().get("debug") === "eventos";

// Lo que la dirección cambia de la fecha, la hora o el mundo: en desarrollo y con el panel; para los visitantes, nada
export const override = (key) => (import.meta.env?.DEV || isPreview() ? query().get(key) : null);
