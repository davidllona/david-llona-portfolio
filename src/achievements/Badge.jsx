const GROUP_COLORS = {
 Exploración: "#2bb673",
 Baloncesto: "#ff6b2c",
 Fútbol: "#3d8bff",
 Woody: "#b98a5e",
 Espacio: "#8b6bff",
 Secretos: "#e0a526",
 Eventos: "#e0568f",
 Navidad: "#c8323c",
 "Noche de estreno": "#c8323c",
 Halloween: "#d9611c",
 Guiños: "#7a5cff",
 Recreativos: "#ff4fc8",
 Circuito: "#3ff2dc",
};

const GLYPHS = {
 astronomo: (
  <>
   <path d="M4 15l12-7 2 3.5-12 7z" />
   <path d="M10 15.5L7 21M11 15l3 6" fill="none" />
   <circle cx="19.5" cy="4.5" r="1.4" />
   <circle cx="22" cy="9" r="0.9" />
  </>
 ),
 "tres-engranajes": (
  <>
   <circle cx="12" cy="12" r="5.2" fill="none" />
   <circle cx="12" cy="12" r="1.6" />
   <path d="M12 3v3.2M12 17.8V21M3 12h3.2M17.8 12H21M5.6 5.6l2.3 2.3M16.1 16.1l2.3 2.3M18.4 5.6l-2.3 2.3M7.9 16.1l-2.3 2.3" fill="none" />
  </>
 ),
 relojero: (
  <>
   <circle cx="12" cy="12" r="8.5" fill="none" />
   <path d="M12 6.5V12l3.8 2.4" fill="none" />
   <circle cx="12" cy="12" r="1.2" />
  </>
 ),
 "primeros-pasos": (
  <>
   <rect x="5" y="9.5" width="5" height="9" rx="2.5" />
   <rect x="5" y="19.5" width="5" height="2.5" rx="1.2" />
   <rect x="14" y="2" width="5" height="9" rx="2.5" />
   <rect x="14" y="12" width="5" height="2.5" rx="1.2" />
  </>
 ),
 explorador: (
  <>
   <circle cx="12" cy="12" r="9" fill="none" />
   <path d="M15.5 8.5l-2 5-5 2 2-5z" />
   <path d="M12 3v2M12 19v2M3 12h2M19 12h2" fill="none" />
  </>
 ),
 "primer-contacto": (
  <>
   <rect x="3" y="4" width="18" height="13" rx="2" fill="none" />
   <path d="M3 8h18" fill="none" />
   <path d="M12 11l6.5 6.5-3 .5 1.6 3.4-1.8.8-1.6-3.4-2 2.2z" />
  </>
 ),
 "primer-enceste": (
  <>
   <ellipse cx="12" cy="7" rx="8" ry="2.6" fill="none" />
   <path d="M4.5 8l3 12M19.5 8l-3 12M9 9.5l1.5 10.5M15 9.5l-1.5 10.5M7.5 20h9M6 13.5h12" fill="none" />
  </>
 ),
 francotirador: (
  <>
   <circle cx="12" cy="12" r="6.5" fill="none" />
   <circle cx="12" cy="12" r="1.8" />
   <path d="M12 2v5M12 17v5M2 12h5M17 12h5" fill="none" />
  </>
 ),
 "mano-caliente": (
  <>
   <path d="M12 2c1 3.5 5.5 5 5.5 10.5a5.5 5.5 0 01-11 0c0-2 1-3.2 2-4.2.2 1.7 1 2.5 1.8 2.7C10 8 10.5 4.5 12 2z" />
   <circle cx="12" cy="14.5" r="2.2" fill="var(--badge)" stroke="none" />
  </>
 ),
 "contra-todo-pronostico": (
  <>
   <circle cx="16.5" cy="5.5" r="3.2" />
   <path d="M6 22V12M6 12V8M9 22v-9.5M9 12.5V7M12 22v-8.5M12 13.5V9M3.5 22v-6" fill="none" strokeWidth="2.4" />
  </>
 ),
 "primer-gol": (
  <>
   <path d="M3 20V6h18v14" fill="none" strokeWidth="2.2" />
   <path d="M3 10.5h18M3 15h18M8 6v14M12.5 6v14M17 6v14" fill="none" strokeWidth="0.8" />
   <circle cx="12.5" cy="15.5" r="3" />
  </>
 ),
 "al-palo": (
  <>
   <path d="M7 22V3h13" fill="none" strokeWidth="2.6" />
   <circle cx="13.5" cy="11" r="3.2" />
   <path d="M18 15.5l2.5 2M17.5 18.5l1.5 3M20 12.5l2.5.5" fill="none" />
  </>
 ),
 dianas: (
  <>
   <path d="M2.5 21V5h19v16" fill="none" strokeWidth="2" />
   <circle cx="7" cy="9.5" r="2.6" fill="none" />
   <circle cx="7" cy="9.5" r="0.9" />
   <circle cx="17" cy="9.5" r="2.6" fill="none" />
   <circle cx="17" cy="9.5" r="0.9" />
   <circle cx="12" cy="17" r="2.2" fill="none" />
   <circle cx="12" cy="17" r="0.8" />
  </>
 ),
 especialista: (
  <>
   <circle cx="12" cy="12" r="9" fill="none" />
   <circle cx="12" cy="12" r="5" fill="none" />
   <circle cx="12" cy="12" r="1.6" />
   <circle cx="8" cy="7.5" r="1.3" />
   <circle cx="16.5" cy="15" r="1.3" />
  </>
 ),
 "primera-caricia": (
  <>
   <path d="M9 12.5V6a1.5 1.5 0 0 1 3 0v5.5V5a1.5 1.5 0 0 1 3 0v6.5V6.5a1.5 1.5 0 0 1 3 0V15a6 6 0 0 1-6 6h-.6a6 6 0 0 1-4.6-2.2L4 15.4a1.6 1.6 0 0 1 2.4-2.1z" strokeWidth="0.8" />
   <path d="M12 11.5V6.5M15 11.5V7" fill="none" stroke="var(--badge)" strokeWidth="1" />
  </>
 ),
 "punto-de-apoyo": (
  <>
   <path d="M18.5 3v18M3 21h18" fill="none" />
   <path d="M6 20.5L13.8 8" strokeWidth="5" fill="none" />
   <circle cx="15" cy="5" r="2" />
  </>
 ),
 "panza-arriba": (
  <>
   <path d="M2.5 19c.5-4.5 4.5-6.5 9.5-6.5s9 2 9.5 6.5z" />
   <path d="M6.5 12.5L5.5 6M10 11.5L9.7 5M14 11.5l.3-6.5M17.5 12.5l1-6.5" fill="none" strokeWidth="2.4" />
  </>
 ),
 centrifugado: (
  <>
   <path d="M12 12a1.6 1.6 0 1 1 1.6 1.6A3.8 3.8 0 1 1 17 9.5 6.5 6.5 0 1 0 12 18.5" fill="none" />
   <path d="M4 4l1.3 1.7M20.5 4.5L19 6M3 19.5L4.7 18M20.5 19.5L18.5 17.5" fill="none" />
  </>
 ),
 rebozado: (
  <>
   <path d="M3 21h18" fill="none" />
   <circle cx="12" cy="13.5" r="4" />
   <path d="M4.5 13.5a7.5 7.5 0 0 1 13-5" fill="none" />
   <path d="M19 4.5v5h-5z" />
  </>
 ),
 "trago-largo": (
  <>
   <path d="M12 2.5c3 4 4.5 6 4.5 8.2a4.5 4.5 0 0 1-9 0C7.5 8.5 9 6.5 12 2.5z" />
   <path d="M3 18.5c1.5-1.3 3-1.3 4.5 0s3 1.3 4.5 0 3-1.3 4.5 0 3 1.3 4.5 0M6 22c1-.8 2-.8 3 0s2 .8 3 0 2-.8 3 0 2 .8 3 0" fill="none" />
  </>
 ),
 "saque-de-honor": (
  <>
   <circle cx="15.5" cy="8.5" r="5" />
   <path d="M12 6c1.8 1 2 3.8.3 5.3M19 6c-1.8 1-2 3.8-.3 5.3" fill="none" stroke="var(--badge)" strokeWidth="1.2" />
   <path d="M8.5 14L3 19.5M11.5 16l-3.5 3.5M7.5 9.5L4 13" fill="none" />
  </>
 ),
 "servicio-a-domicilio": (
  <>
   <path d="M3 11.5L12 4l9 7.5" fill="none" />
   <path d="M5.5 12v8.5h13V12" fill="none" />
   <circle cx="12" cy="16" r="3" />
  </>
 ),
 "al-vuelo": (
  <>
   <circle cx="12" cy="6" r="3.5" />
   <path d="M4 11.5c1.5 6 4 9.5 8 9.5s6.5-3.5 8-9.5l-3.8 2.5-1.7-1.5-2.5 2-2.5-2L7.8 14z" />
  </>
 ),
 "beso-de-perro": (
  <>
   <path d="M3 8.5c2 4 5 5.5 9 5.5s7-1.5 9-5.5" fill="none" />
   <path d="M8.5 13.5V17a3.5 3.5 0 0 0 7 0v-3.5z" />
   <path d="M12 15v2.5" fill="none" stroke="var(--badge)" strokeWidth="1.2" />
   <circle cx="8" cy="4.5" r="1" />
   <circle cx="16" cy="4.5" r="1" />
  </>
 ),
 "una-y-carne": (
  <>
   <path d="M12 21S3 15.5 3 9.2A4.9 4.9 0 0 1 12 6.5a4.9 4.9 0 0 1 9 2.7C21 15.5 12 21 12 21z" />
   <ellipse cx="12" cy="14" rx="2.7" ry="2.2" fill="var(--badge)" stroke="none" />
   <path d="M8.3 11.3h.01M10.7 9.3h.01M13.3 9.3h.01M15.7 11.3h.01" fill="none" stroke="var(--badge)" strokeWidth="2.4" />
  </>
 ),
 "mejor-amigo": (
  <>
   <ellipse cx="12" cy="15.5" rx="4.6" ry="3.8" />
   <ellipse cx="5.6" cy="10.6" rx="1.9" ry="2.5" />
   <ellipse cx="9.6" cy="6.6" rx="1.9" ry="2.6" />
   <ellipse cx="14.4" cy="6.6" rx="1.9" ry="2.6" />
   <ellipse cx="18.4" cy="10.6" rx="1.9" ry="2.5" />
  </>
 ),
 "companeros-de-aventura": (
  <>
   <circle cx="8.5" cy="10" r="5.5" fill="none" />
   <rect x="5.5" y="8" width="6" height="4" rx="2" />
   <path d="M15 12.5l1.5-4 2 2.5h2.5l1 3-2 4h-4z" />
   <path d="M4 21c1-3 8-3 9 0" fill="none" />
  </>
 ),
 "viajero-espacial": (
  <>
   <path d="M12 2c3.5 3 4.5 7 4 12H8c-.5-5 .5-9 4-12z" />
   <path d="M8 13l-3.5 4H8zM16 13l3.5 4H16z" />
   <path d="M10.5 17.5L12 22l1.5-4.5" fill="none" />
   <circle cx="12" cy="8.5" r="1.7" fill="var(--badge)" stroke="none" />
  </>
 ),
 "explorador-galactico": (
  <>
   <ellipse cx="12" cy="12" rx="10" ry="4.5" fill="none" transform="rotate(-20 12 12)" />
   <circle cx="5" cy="14.5" r="2.6" />
   <circle cx="12.5" cy="12" r="3.4" />
   <circle cx="19.5" cy="8.5" r="2" />
  </>
 ),
 "entre-libros": (
  <>
   <rect x="3" y="6" width="4" height="15" rx="1" />
   <rect x="8.5" y="3" width="4" height="18" rx="1" />
   <rect x="14" y="8" width="4" height="13" rx="1" transform="rotate(14 16 14.5)" />
   <path d="M2 21.5h20" fill="none" />
  </>
 ),
 melomano: (
  <>
   <circle cx="11" cy="13" r="8.5" fill="none" />
   <circle cx="11" cy="13" r="5" fill="none" strokeWidth="0.8" />
   <circle cx="11" cy="13" r="2" />
   <path d="M21 3v7l-5.5 4" fill="none" strokeWidth="2" />
  </>
 ),
 "amante-del-arte": (
  <>
   <rect x="3" y="5" width="18" height="15" rx="1.5" fill="none" strokeWidth="2.2" />
   <path d="M6 17l4-5 3 3.5 2-2.5 3 4z" />
   <circle cx="16.5" cy="9.5" r="1.5" />
   <path d="M12 5V2.5" fill="none" />
  </>
 ),
 "mente-inquieta": (
  <>
   <path d="M9.5 3h5M10.5 3v6L5 19.5A1.5 1.5 0 006.3 22h11.4a1.5 1.5 0 001.3-2.5L13.5 9V3" fill="none" />
   <path d="M7.8 16h8.4l2 4H5.8z" />
   <circle cx="17.5" cy="5.5" r="1.2" />
   <circle cx="20" cy="9" r="0.9" />
  </>
 ),
 "medianoche-magica": (
  <>
   <circle cx="11" cy="13" r="8.5" fill="none" />
   <path d="M11 13V7.5" fill="none" strokeWidth="2.2" />
   <path d="M11 13V9" fill="none" strokeWidth="2.2" />
   <path d="M21.5 2.5a3.5 3.5 0 01-4 4.5 3.5 3.5 0 004-4.5z" />
  </>
 ),
 "energia-cosmica": (
  <>
   <circle cx="12" cy="12" r="2.6" />
   <ellipse cx="12" cy="12" rx="10" ry="4" fill="none" />
   <ellipse cx="12" cy="12" rx="10" ry="4" fill="none" transform="rotate(60 12 12)" />
   <ellipse cx="12" cy="12" rx="10" ry="4" fill="none" transform="rotate(120 12 12)" />
  </>
 ),
 "noche-de-tanabata": (
  <>
   <path d="M2 18q10-9 20 0" fill="none" />
   <path d="M2 21h20" fill="none" strokeWidth="1" />
   <path d="M6 5l.8 1.7 1.7.8-1.7.8L6 10l-.8-1.7-1.7-.8 1.7-.8zM18 5l.8 1.7 1.7.8-1.7.8L18 10l-.8-1.7-1.7-.8 1.7-.8z" />
  </>
 ),
 "paseo-por-la-orilla": (
  <path d="M12 2.5l2.4 6.3 6.6.3-5.2 4.2 1.8 6.5L12 16l-5.6 3.8 1.8-6.5L3 9.1l6.6-.3z" />
 ),
 "paciencia-de-estanque": (
  <>
   <path d="M3 12c4-6 11-6 15 0-4 6-11 6-15 0z" />
   <path d="M18 12l4-4v8z" />
   <circle cx="8" cy="11" r="1" fill="#3a3648" stroke="none" />
  </>
 ),
 "viento-a-favor": (
  <>
   <path d="M4 3h16" fill="none" />
   <path d="M7 3v9M12 3v13M17 3v7" fill="none" strokeWidth="2.4" />
   <path d="M3 20c3-2 6 2 9 0s6 2 9 0" fill="none" />
  </>
 ),
 "siesta-en-la-meseta": (
  <>
   <path d="M15 4a8 8 0 1 0 5 13A7 7 0 0 1 15 4z" />
   <path d="M5 4h4l-4 4h4" fill="none" strokeWidth="1.2" />
  </>
 ),
 "truco-o-trato": (
  <>
   <ellipse cx="12" cy="14" rx="9" ry="7" />
   <path d="M12 7V3l3 1" fill="none" />
   <path d="M7 12l2 2 2-2M13 12l2 2 2-2M8 17q4 3 8 0" fill="none" stroke="#3a3648" strokeWidth="1.3" />
  </>
 ),
 "trece-calabazas": (
  <>
   <path d="M6 9h12l-1.6 11.5H7.6z" />
   <path d="M7 9a5 5 0 0 1 10 0" fill="none" />
   <path d="M9 12.5l1.2 1.4 1.2-1.4M12.8 12.5l1.2 1.4 1.2-1.4M9.4 16.6q2.6 2 5.2 0" fill="none" stroke="var(--badge)" strokeWidth="1.2" />
  </>
 ),
 "cuesta-abajo": (
  <>
   <path d="M3 6l18 11" fill="none" strokeWidth="1" />
   <path d="M6 11.5l9 5.4M7.4 9.3l-1.8 3.1M13.3 12.9l-1.8 3.1" fill="none" strokeWidth="2" />
   <path d="M4 15.5c2 2.5 6 4.6 13 5.5" fill="none" />
   <circle cx="18" cy="5" r="1.2" />
   <circle cx="21" cy="9" r="0.8" />
  </>
 ),
 cruzapuentes: (
  <>
   <path d="M2 15c4-6 16-6 20 0M2 15h20" fill="none" />
   <path d="M7 11.3V15M12 10v5M17 11.3V15" fill="none" strokeWidth="1.2" />
   <path d="M3 19.5c2-1.2 4 1.2 6 0s4 1.2 6 0 4 1.2 6 0" fill="none" strokeWidth="1.2" />
  </>
 ),
 "viaje-en-el-tiempo": (
  <>
   <path d="M6 3h12M6 21h12M7.5 3c0 5 9 7 9 9s-9 4-9 9M16.5 3c0 5-9 7-9 9s9 4 9 9" fill="none" />
   <path d="M9.5 19.5h5L12 17z" />
  </>
 ),
 "ducha-de-luna": (
  <>
   <path d="M8 3.5a4 4 0 1 0 4.5 5A3.2 3.2 0 0 1 8 3.5z" />
   <path d="M14.5 4v11M18 6v9M11 12.5V15" fill="none" strokeWidth="1.3" />
   <path d="M4 19.5c2.5-1.5 5 1.5 8 0s5.5 1.5 8 0" fill="none" />
  </>
 ),
 mitologo: (
  <>
   <path d="M3.5 17l5-9 5.5 4 6.5-8M14 12l2.5 8.5" fill="none" strokeWidth="1" />
   <circle cx="3.5" cy="17" r="1.8" />
   <circle cx="8.5" cy="8" r="2.2" />
   <circle cx="14" cy="12" r="1.8" />
   <circle cx="20.5" cy="4" r="2" />
   <circle cx="16.5" cy="20.5" r="1.6" />
  </>
 ),
 "mas-alla-del-tiempo": (
  <>
   <path d="M4 4h16v16H4z" fill="none" />
   <path d="M8 8h8v8H8zM4 4l4 4M20 4l-4 4M4 20l4-4M20 20l-4-4" fill="none" strokeWidth="1.1" />
  </>
 ),
 "campo-de-trigo": (
  <>
   <path d="M6 22V9M12 22V6M18 22V9" fill="none" strokeWidth="1.2" />
   <ellipse cx="6" cy="7" rx="1.4" ry="3" />
   <ellipse cx="12" cy="4" rx="1.4" ry="3" />
   <ellipse cx="18" cy="7" rx="1.4" ry="3" />
  </>
 ),
 "algo-se-acerca": (
  <>
   <path d="M7 4h10l-1.5 16h-7z" fill="none" />
   <path d="M7.6 10h8.8" fill="none" />
   <ellipse cx="12" cy="10" rx="2" ry="0.6" fill="none" strokeWidth="0.9" />
   <ellipse cx="12" cy="10" rx="3.6" ry="1" fill="none" strokeWidth="0.7" />
  </>
 ),
 "gag-de-sofa": (
  <>
   <path d="M3 11h18v6H3z" />
   <path d="M5 11V7h14v4M4 17v3M20 17v3" fill="none" />
  </>
 ),
 "sesion-completa": (
  <>
   <circle cx="12" cy="12" r="8.5" fill="none" />
   <circle cx="12" cy="12" r="1.4" />
   <circle cx="12" cy="7" r="1.8" />
   <circle cx="12" cy="17" r="1.8" />
   <circle cx="7" cy="12" r="1.8" />
   <circle cx="17" cy="12" r="1.8" />
  </>
 ),
 fotografo: (
  <>
   <path d="M3 8h4l1.5-2.5h7L17 8h4v11H3z" fill="none" />
   <circle cx="12" cy="13.5" r="3.4" fill="none" />
   <circle cx="18.2" cy="10.4" r="0.8" />
  </>
 ),
 fin: (
  <>
   <path d="M4 10h16v10H4z" fill="none" />
   <path d="M4 10l-.6-4.4 15.5-2.2.6 4.4z" fill="none" />
   <path d="M8.4 5l2.4 4.2M13.6 4.3l2.4 4.2" fill="none" />
  </>
 ),
 "record-en-orbita": (
  <>
   <path d="M8 4h8v5a4 4 0 0 1-8 0z" />
   <path d="M8 6H5a3 3 0 0 0 3 4M16 6h3a3 3 0 0 1-3 4M12 13v4M8 20h8" fill="none" />
  </>
 ),
 "palo-a-palo": (
  <>
   <circle cx="7" cy="5" r="1.8" />
   <path d="M7 7v6M7 9l4 2M7 9l-3 2M7 13l-2 6M7 13l2 6" fill="none" />
   <circle cx="17" cy="5" r="1.8" />
   <path d="M17 7v6M17 9l-3-2M17 9l3 2M17 13l-3 3M17 13l2 6" fill="none" />
  </>
 ),
 invasores: (
  <>
   <path d="M6 8h12v6H6z" />
   <path d="M8 5l2 3M16 5l-2 3M6 14l-2 4M18 14l2 4M10 14v3M14 14v3" fill="none" />
   <circle cx="10" cy="11" r="1" fill="var(--badge)" stroke="none" />
   <circle cx="14" cy="11" r="1" fill="var(--badge)" stroke="none" />
  </>
 ),
 comehuesos: (
  <>
   <path d="M12 12L20 7.5A9 9 0 1 0 20 16.5z" />
   <path d="M5 21h3M10 21h3M15 21h3" fill="none" />
  </>
 ),
 "huesos-en-orbita": (
  <>
   <ellipse cx="12" cy="12" rx="10" ry="4" fill="none" strokeWidth="1" transform="rotate(-20 12 12)" />
   <path d="M8.5 12h7" fill="none" strokeWidth="2.4" />
   <circle cx="8" cy="10.8" r="1.3" />
   <circle cx="8" cy="13.2" r="1.3" />
   <circle cx="16" cy="10.8" r="1.3" />
   <circle cx="16" cy="13.2" r="1.3" />
  </>
 ),
 "primera-vuelta": (
  <>
   <path d="M6 21V4" fill="none" />
   <path d="M6 4h13v9H6z" fill="none" />
   <path d="M6 4h4.3v3H6zM14.6 4H19v3h-4.4zM10.3 7h4.3v3h-4.3zM6 10h4.3v3H6zM14.6 10H19v3h-4.4z" stroke="none" />
  </>
 ),
 "derrape-de-cinco": (
  <>
   <path d="M3 19c4-1 7-4 9-8s5-6 9-6" fill="none" strokeDasharray="2 2" />
   <rect x="13" y="12" width="8" height="5" rx="1.5" transform="rotate(-30 17 14.5)" />
   <circle cx="5" cy="9" r="1.6" fill="none" />
   <circle cx="8.5" cy="6" r="1.1" fill="none" />
  </>
 ),
 "por-debajo-de-40": (
  <>
   <circle cx="12" cy="13.5" r="7.5" fill="none" />
   <path d="M12 13.5V9M12 13.5l3 2M10 3h4M12 3v3" fill="none" />
  </>
 ),
 "marcha-atras": (
  <>
   <path d="M20 14a8 8 0 1 1-2.5-5.8" fill="none" />
   <path d="M20.5 4.5v5h-5z" />
   <path d="M12 17v-3.6M9.5 17V9.5h3a2 2 0 0 1 0 3.9h-3M12.4 13.4l2.2 3.6" fill="none" />
  </>
 ),
 "mmm-donut": (
  <>
   <circle cx="12" cy="12" r="8.5" />
   <circle cx="12" cy="12" r="3" fill="var(--badge)" stroke="none" />
   <path d="M7 8l1 1M15 6.5l1.2.4M17 13l.6 1.2M9 16.5l-1 .8" fill="none" stroke="var(--badge)" strokeWidth="1.2" />
  </>
 ),
};

export function Badge({ achievement, locked = false, hidden = false, size = 72 }) {
 const color = locked ? "#3a3648" : (GROUP_COLORS[achievement.group] ?? "#ff6b2c");
 return (
  <svg className={`badge${locked ? " badge--locked" : ""}`} width={size} height={size} viewBox="0 0 64 64" style={{ "--badge": color }} aria-hidden="true">
   <path d="M32 2.5l25.5 14.75v29.5L32 61.5 6.5 46.75v-29.5z" fill="#f6ead6" opacity={locked ? 0.25 : 1} />
   <path d="M32 7l21.6 12.5v25L32 57 10.4 44.5v-25z" fill={color} />
   <g
    transform="translate(17 17) scale(1.25)"
    fill="#f6ead6"
    stroke="#f6ead6"
    strokeWidth="1.5"
    strokeLinecap="round"
    strokeLinejoin="round"
    opacity={locked ? 0.4 : 1}
   >
    {hidden ? (
     <text x="12" y="17" textAnchor="middle" fontSize="15" fontWeight="800" stroke="none">
      ?
     </text>
    ) : (
     GLYPHS[achievement.id]
    )}
   </g>
  </svg>
 );
}
