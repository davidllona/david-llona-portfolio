// La radio del deportivo: cuatro emisoras inventadas. La primera suena con una canción hecha para el circuito y las demás, con la música con licencia del porfolio.
// Para añadir canciones a una emisora basta con dejar el MP3 en public/audio/radio/<id>/: el título sale del nombre del archivo
export const RADIO = {
 label: "Radio",
 off: "Radio apagada",
 change: "Cambiar de emisora",
 dj: "Habla el locutor",
 stations: [
  {
   id: "bahia",
   name: "Bahía Rosa 99.1",
   tracks: [{ file: "musica/bahia-rosa.mp3", title: "Bahía Rosa" }],
  },
  {
   id: "neon",
   name: "Neón 88.4",
   tracks: [
    { file: "musica/conduccion-nocturna.mp3", title: "Night Drive Synthwave" },
    { file: "musica/noche-galactica.mp3", title: "Galactic Night Drive" },
   ],
  },
  {
   id: "pixel",
   name: "Píxel Solar 101.2",
   tracks: [{ file: "musica/energia-solar.mp3", title: "Solar Energy Pixels" }],
  },
  {
   id: "orbita",
   name: "Órbita Lenta FM",
   tracks: [
    { file: "musica/espacio-tranquilo.mp3", title: "Chill Ambient Space" },
    { file: "musica/ambiente-espacial.mp3", title: "Space Ambient" },
   ],
  },
 ],
};
