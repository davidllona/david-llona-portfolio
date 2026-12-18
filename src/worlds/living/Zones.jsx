import { useMemo, useRef } from "react";
import { float, min, positionWorld, smoothstep, texture } from "three/tsl";
import { Staged } from "../Staged";
import { useFrame } from "@react-three/fiber";
import { CV, cvCard } from "../../content/cv";
import { LAB_PROJECTS } from "../../content/lab";
import { Label } from "../../experience/Label";
import { useInteractable } from "../../experience/interact";
import { emit } from "../../experience/state";
import { noiseTexture } from "../../experience/environment/noise";
import { lambert } from "../../experience/materials";
import { Observatory } from "./buildings/Observatory";
import { Football } from "./football/Football";
import { Treehouse } from "./zones/Treehouse";
import { ContactPost } from "./zones/ContactPost";
import { Trophies } from "./zones/Trophies";
import { ProjectVillage } from "./zones/ProjectVillage";
import { SignFace, Signposts } from "./props/Signpost";
import { Garden } from "./zones/Garden";
import { Sea } from "./zones/Sea";
import { COLORS, CV_KIOSK, LAB_TOTEMS, PITCH, WIND_CHIME, height } from "./layout";

const WOOD = "#c58a55";
const WOOD_DARK = "#7d5233";
const CREAM = "#f6ead6";

const Flat = ({ color, userData }) => <meshLambertMaterial color={color} flatShading userData={userData} />;

const TOTEM_TINTS = ["#19b6c9", "#ff7ae6", "#ffcf4a"];
const TOTEM_SHAPES = [
 <icosahedronGeometry key="a" args={[0.5, 1]} />,
 <torusKnotGeometry key="b" args={[0.34, 0.12, 48, 6]} />,
 <octahedronGeometry key="c" args={[0.55, 0]} />,
];

function LabTotem({ experiment, index, x, z }) {
 const shape = useRef(null);
 const tint = TOTEM_TINTS[index];
 const click = useInteractable({
  position: { x, z: z + 1.4 },
  radius: 2.6,
  hint: `Ver «${experiment.title}»`,
  anywhere: true,
  action: () => emit("open", { kind: "lab", at: { x, y: 1.6, z, distance: 0.55 }, eyebrow: experiment.type, title: experiment.title, paragraphs: [experiment.description], link: experiment.url, linkLabel: "Abrir experimento" }),
 });
 useFrame(({ clock }) => {
  const time = clock.elapsedTime;
  shape.current.rotation.set(time * 0.5 + index, time * 0.8, 0);
  shape.current.position.y = 2.15 + Math.sin(time * 1.4 + index * 2) * 0.12;
 });
 return (
  <group name={`tótem de «${experiment.title}»`} userData={{ rests: 0 }} position={[x, 0, z]} {...click}>
   <mesh position-y={0.7} castShadow>
    <cylinderGeometry args={[0.36, 0.5, 1.4, 6]} />
    <Flat color={WOOD} />
   </mesh>
   <mesh position-y={1.44}>
    <cylinderGeometry args={[0.46, 0.46, 0.1, 6]} />
    <meshLambertMaterial color={tint} emissive={tint} emissiveIntensity={0.6} flatShading />
   </mesh>
   <mesh ref={shape} position-y={2.15} castShadow>
    {TOTEM_SHAPES[index]}
    <meshLambertMaterial color={tint} emissive={tint} emissiveIntensity={0.45} flatShading />
   </mesh>
   <group position={[0, 0, 1.05]}>
    <mesh position-y={0.28} castShadow>
     <boxGeometry args={[0.1, 0.56, 0.1]} />
     <Flat color={WOOD_DARK} />
    </mesh>
    <group position-y={0.62} rotation-x={-0.95}>
     <mesh>
      <boxGeometry args={[2.3, 0.8, 0.06]} />
      <Flat color={WOOD_DARK} />
     </mesh>
     <SignFace text={experiment.title.toUpperCase()} icon="lab" width={2.24} position={[0, 0, 0.034]} />
    </group>
   </group>
  </group>
 );
}

function CvKiosk() {
 const { x, z } = CV_KIOSK;
 const click = useInteractable({ position: { x, z: z + 1 }, radius: 2.4, hint: "Ver el CV", anywhere: true, action: () => emit("open", { ...cvCard(), at: { x, y: 1.1, z, distance: 0.5 } }) });
 return (
  <group name="atril del CV" userData={{ rests: 0 }} position={[x, 0, z]} {...click}>
   <mesh position-y={0.55} castShadow>
    <boxGeometry args={[0.22, 1.1, 0.22]} />
    <Flat color={WOOD_DARK} />
   </mesh>
   <mesh position={[0, 1.2, 0.05]} rotation-x={-0.6} castShadow>
    <boxGeometry args={[1.2, 0.08, 0.9]} />
    <Flat color={WOOD} />
   </mesh>
   <group position={[0, 0.66, 0.115]}>
    <mesh>
     <boxGeometry args={[0.98, 0.36, 0.03]} />
     <Flat color={WOOD_DARK} />
    </mesh>
    <SignFace text="CV" icon="cv" width={0.94} position-z={0.018} />
   </group>
   <mesh position={[0, 1.27, 0.08]} rotation-x={-0.6}>
    <boxGeometry args={[0.72, 0.03, 0.62]} />
    <Flat color={CREAM} />
   </mesh>
   <mesh position={[0, 1.37, -0.08]} rotation-x={-0.6}>
    <boxGeometry args={[0.72, 0.035, 0.1]} />
    <Flat color={CV.file ? COLORS.cv : "#b9b4c4"} />
   </mesh>
  </group>
 );
}

const SONG = { taps: 3, within: 4 };
const TUBES = [0.25, 0.55, 0.85];

function WindChime() {
 const tubes = useRef([]);
 const glows = useRef([]);
 const strikes = useRef(TUBES.map(() => -10));
 const taps = useRef([]);
 const { x, z } = WIND_CHIME;
 const y = height(x, z);
 const ring = () => {
  const now = performance.now() / 1000;
  taps.current = [...taps.current.filter((at) => now - at < SONG.within), now];
  const tube = (taps.current.length - 1) % TUBES.length;
  strikes.current[tube] = now;
  emit("sound", { id: `chime-${tube}`, x, z });
  if (taps.current.length < SONG.taps) return;
  taps.current = [];
  strikes.current = TUBES.map((_, i) => now + 0.5 + i * 0.22);
  window.setTimeout(() => emit("sound", { id: "chime-song", x, z }), 450);
  emit("gust", { x, z, strength: 1.6, quiet: true });
  emit("toast", { text: "La canción llama al viento", at: { x, y: y + 4, z } });
  emit("secret", { id: "viento-a-favor" });
 };
 const click = useInteractable({ position: { x, z: z + 0.8 }, radius: 2.4, hint: "Tocar el carillón", anywhere: true, action: ring });
 useFrame(({ clock }) => {
  const now = performance.now() / 1000;
  tubes.current.forEach((tube, i) => {
   if (!tube) return;
   const since = Math.max(0, now - strikes.current[i]);
   const hit = now >= strikes.current[i] ? Math.exp(-since * 1.6) : 0;
   tube.rotation.z = Math.sin(clock.elapsedTime * 1.6 + i * 1.3) * 0.06 + Math.sin(since * 11) * 0.45 * hit;
   glows.current[i].emissiveIntensity = 0.35 + hit * 1.6;
  });
 });
 return (
  <group name="carillón" userData={{ rests: 0, foot: 0.3 }} position={[x, y, z]} {...click}>
   <mesh position-y={1.5} castShadow>
    <boxGeometry args={[0.16, 3, 0.16]} />
    <Flat color={WOOD_DARK} />
   </mesh>
   <mesh position={[0.5, 2.9, 0]}>
    <boxGeometry args={[1.2, 0.12, 0.12]} />
    <Flat color={WOOD_DARK} />
   </mesh>
   {TUBES.map((dx, i) => (
    <group key={dx} ref={(node) => (tubes.current[i] = node)} position={[dx, 2.85, 0]}>
     <mesh position-y={-0.45 - i * 0.08}>
      <cylinderGeometry args={[0.05, 0.05, 0.7 + i * 0.16, 6]} />
      <meshLambertMaterial ref={(node) => (glows.current[i] = node)} color="#ffd98a" emissive="#ffb84d" emissiveIntensity={0.35} flatShading />
     </mesh>
    </group>
   ))}
   <mesh position-y={1.6}>
    <cylinderGeometry args={[0.8, 0.8, 3.2, 6]} />
    <meshBasicMaterial transparent opacity={0} depthWrite={false} />
   </mesh>
  </group>
 );
}

// En Navidad la nieve entra por las bandas hasta las líneas, con el borde irregular; dentro se queda el césped barrido para jugar
function edgeSnow() {
 const { x, z } = positionWorld;
 const fromEdge = min(min(x.sub(PITCH.x0), float(PITCH.x1).sub(x)), min(z.sub(PITCH.z0), float(PITCH.z1).sub(z)));
 const ragged = texture(noiseTexture, positionWorld.xz.mul(0.8)).r.sub(0.5).mul(0.9);
 return smoothstep(1.2, 0.25, fromEdge.add(ragged)).mul(0.92);
}

function Pitch() {
 const turf = useMemo(() => ["#4f9f4c", "#5aad55"].map((color) => lambert({ vertexColors: false, color, userData: { snow: edgeSnow() } })), []);
 const width = PITCH.x1 - PITCH.x0;
 const depth = PITCH.z1 - PITCH.z0;
 const cx = (PITCH.x0 + PITCH.x1) / 2;
 const cz = (PITCH.z0 + PITCH.z1) / 2;
 const line = <meshBasicMaterial color="#f4f8ee" />;
 const goalX = PITCH.x0 + 2.3;
 return (
  <group name="campo de fútbol" userData={{ rests: 0 }}>
   <mesh position={[cx, 0.03, cz]} receiveShadow>
    <boxGeometry args={[width, 0.06, depth]} />
    <primitive object={turf[0]} attach="material" />
   </mesh>
   {[
    [cx, PITCH.z0 - 0.14, width + 0.56, 0.28],
    [cx, PITCH.z1 + 0.14, width + 0.56, 0.28],
    [PITCH.x0 - 0.14, cz, 0.28, depth],
    [PITCH.x1 + 0.14, cz, 0.28, depth],
   ].map(([x, z, w, d], i) => (
    <mesh key={i} position={[x, 0.08, z]} castShadow receiveShadow>
     <boxGeometry args={[w, 0.16, d]} />
     <Flat color={i % 2 ? WOOD : "#b37a48"} />
    </mesh>
   ))}
   {Array.from({ length: 5 }, (_, i) => (
    <mesh key={i} position={[PITCH.x0 + (width / 9) * (i * 2 + 0.5), 0.062, cz]} receiveShadow>
     <boxGeometry args={[width / 9, 0.005, depth]} />
     <primitive object={turf[1]} attach="material" />
    </mesh>
   ))}
   <group position-y={0.07}>
    {[PITCH.z0 + 0.15, PITCH.z1 - 0.15].map((z) => (
     <mesh key={z} position={[cx, 0, z]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[width - 0.3, 0.1]} />
      {line}
     </mesh>
    ))}
    {[PITCH.x0 + 0.15, PITCH.x1 - 0.15].map((x) => (
     <mesh key={x} position={[x, 0, cz]} rotation-x={-Math.PI / 2}>
      <planeGeometry args={[0.1, depth - 0.3]} />
      {line}
     </mesh>
    ))}
    <mesh position={[goalX + 2.7, 0, cz - 3.6]} rotation-x={-Math.PI / 2}><planeGeometry args={[5.4, 0.1]} />{line}</mesh>
    <mesh position={[goalX + 2.7, 0, cz + 3.6]} rotation-x={-Math.PI / 2}><planeGeometry args={[5.4, 0.1]} />{line}</mesh>
    <mesh position={[goalX + 5.4, 0, cz]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.1, 7.3]} />{line}</mesh>
    <mesh position={[goalX, 0, cz]} rotation-x={-Math.PI / 2}><planeGeometry args={[0.1, 7.3]} />{line}</mesh>
    <mesh position={[goalX + 7.4, 0, cz]} rotation-x={-Math.PI / 2}><circleGeometry args={[0.16, 12]} />{line}</mesh>
   </group>
  </group>
 );
}

export function Zones() {
 return (
  <Staged>
   <ProjectVillage />
   {LAB_PROJECTS.slice(0, 3).map((experiment, i) => (
    <LabTotem key={experiment.id} experiment={experiment} index={i} {...LAB_TOTEMS[i]} />
   ))}
   <CvKiosk />
   <Treehouse />
   <Observatory />
   <ContactPost />
   <Trophies />
   <WindChime />
   <Pitch />
   <Football />
   <Garden />
   <Sea />
   <Signposts />
  </Staged>
 );
}
