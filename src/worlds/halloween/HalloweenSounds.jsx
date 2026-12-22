import { useEffect } from "react";
import { Ambient } from "../../audio/Ambient";
import { Occasional } from "../../audio/Occasional";
import { loadHauntSounds } from "./sounds";

const WIND = { file: "audio/navidad/viento.mp3", loop: [0.25, 18.25] };
const THUNDER = ["audio/halloween/trueno-1.mp3", "audio/halloween/trueno-2.mp3"];
const BATS = ["sounds/twisted/murcielagos.mp3"];
const CREAKS = ["sounds/twisted/puerta-cruje.mp3", "audio/halloween/mecedora.mp3"];

export function HauntSounds() {
 useEffect(() => {
  if (loadHauntSounds()) return undefined;
  const timer = window.setInterval(() => loadHauntSounds() && window.clearInterval(timer), 500);
  return () => window.clearInterval(timer);
 }, []);
 return null;
}

// Donde los murciélagos se ven cruzar la luna, su sonido lo lleva la bandada («bats» a false)
export function HalloweenSounds({ wind = 0.1, thunder = 0.3, bats = true }) {
 return (
  <>
   <HauntSounds />
   <Ambient name="viento de Halloween" {...WIND} volume={wind} />
   <Occasional name="trueno lejano" files={THUNDER} every={[35, 80]} gain={thunder} />
   {bats && <Occasional name="murciélagos" files={BATS} every={[20, 45]} gain={0.14} />}
   <Occasional name="madera" files={CREAKS} every={[25, 60]} gain={0.1} />
  </>
 );
}
