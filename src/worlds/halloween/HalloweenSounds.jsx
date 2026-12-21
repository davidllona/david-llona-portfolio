import { Ambient } from "../../audio/Ambient";
import { Occasional } from "../../audio/Occasional";

const WIND = { file: "audio/navidad/viento.mp3", loop: [0.25, 18.25] };
const THUNDER = ["audio/halloween/trueno-1.mp3", "audio/halloween/trueno-2.mp3"];
// [sonido murciélagos] y [sonido madera crujiendo]: sin archivo todavía; van en public/audio/halloween/
const BATS = [];
const CREAKS = [];

export function HalloweenSounds({ wind = 0.1, thunder = 0.3 }) {
 return (
  <>
   <Ambient name="viento de Halloween" {...WIND} volume={wind} />
   <Occasional name="trueno lejano" files={THUNDER} every={[35, 80]} gain={thunder} />
   <Occasional name="murciélagos" files={BATS} every={[20, 45]} gain={0.2} />
   <Occasional name="madera" files={CREAKS} every={[25, 60]} gain={0.2} />
  </>
 );
}
