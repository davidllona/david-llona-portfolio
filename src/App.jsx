import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import { Analytics } from "@vercel/analytics/react";
import { SpeedInsights } from "@vercel/speed-insights/react";
import { Tracker } from "./achievements/Tracker";
import { Sounds } from "./audio/Sounds";
import { unlock } from "./audio/engine";
import { Experience } from "./experience/Experience";
import { useDesktopControls } from "./experience/useDesktopControls";
import { events, player, rig, ui } from "./experience/state";
import { AchievementsPanel } from "./ui/Achievements";
import { AchievementNotice } from "./ui/AchievementNotice";
import { ErrorBoundary, Fallback } from "./ui/Fallback";
import { stage } from "./ui/loaderControl";
import { Modal } from "./ui/Modal";
import { FootballHud } from "./ui/FootballHud";
import { TriplesHud } from "./ui/TriplesHud";
import { GrapesHud } from "./ui/GrapesHud";
import { WinkHud } from "./ui/WinkHud";
import { startClock } from "./game/clock";
import { isPreview } from "./game/overrides";
import { newYearsEve } from "./game/season";
import { QuickMenu } from "./ui/QuickMenu";
import { SoundToggle } from "./ui/SoundToggle";
import { StartOverlay } from "./ui/StartOverlay";
import { HelpStrip } from "./ui/HelpStrip";
import { OrbitMenu } from "./ui/OrbitMenu";
import { CreditsReel } from "./ui/CreditsReel";
import { PhotoMode } from "./ui/PhotoMode";
import { SkyGuide } from "./ui/SkyGuide";
import { Telescope } from "./ui/Telescope";
import { ThemeToggle } from "./ui/ThemeToggle";
import { TouchControls } from "./ui/TouchControls";
import { TravelOverlay } from "./ui/TravelOverlay";
import { WoodyMenu } from "./ui/WoodyMenu";
import { WoodyPointer } from "./ui/WoodyPointer";
import { hasWebGL } from "./ui/webgl";
import { world } from "./worlds";

// El autocine y los recreativos solo existen en el mundo 3: su interfaz se descarga al llegar allí
const CinemaHud = lazy(() => import("./ui/CinemaHud").then((module) => ({ default: module.CinemaHud })));
const ArcadeGame = lazy(() => import("./ui/ArcadeGame").then((module) => ({ default: module.ArcadeGame })));
const CircuitHud = lazy(() => import("./ui/CircuitHud").then((module) => ({ default: module.CircuitHud })));
// El panel para revisar eventos y estaciones no se descarga si no se pide en la dirección
const EventsPanel = isPreview() ? lazy(() => import("./ui/EventsPanel")) : null;

const prefersTouch = () => window.matchMedia("(pointer: coarse)").matches;

function App() {
 const [webgl] = useState(hasWebGL);
 const [lowPower] = useState(prefersTouch);
 const [touch, setTouch] = useState(prefersTouch);
 useEffect(() => {
  ui.touch = touch;
 }, [touch]);
 const [active, setActive] = useState(false);
 const [entered, setEntered] = useState(false);
 const [ready, setReady] = useState(false);
 const [achievements, setAchievements] = useState(false);
 const closeAchievements = useCallback(() => setAchievements(false), []);
 useEffect(() => {
  const onAsk = () => setAchievements(true);
  events.addEventListener("achievements", onAsk);
  return () => events.removeEventListener("achievements", onAsk);
 }, []);
 const [arrived, setArrived] = useState(false);
 useEffect(() => {
  const onArrived = () => {
   startClock();
   setArrived(true);
  };
  events.addEventListener("arrived", onArrived);
  return () => events.removeEventListener("arrived", onArrived);
 }, []);
 const playing = active && arrived;
 const [posing, setPosing] = useState(false);
 useEffect(() => {
  const onPhoto = (event) => event.detail?.type !== "shot" && setPosing(event.detail?.type === "enter");
  events.addEventListener("photo", onPhoto);
  return () => events.removeEventListener("photo", onPhoto);
 }, []);
 // En el modo foto no queda nada de la interfaz encima del mundo
 const hud = playing && !posing;
 const [place, setPlace] = useState(world.id);
 useEffect(() => {
  const onWorld = () => setPlace(world.id);
  events.addEventListener("world", onWorld);
  return () => events.removeEventListener("world", onWorld);
 }, []);
 // El fútbol y el circuito traen sus propios mandos táctiles
 const [ownControls, setOwnControls] = useState(false);
 useEffect(() => {
  const onGame = (event) => {
   if (event.detail?.type === "enter") setOwnControls(true);
   else if (event.detail?.type === "exit") setOwnControls(false);
  };
  events.addEventListener("football", onGame);
  events.addEventListener("circuit", onGame);
  return () => {
   events.removeEventListener("football", onGame);
   events.removeEventListener("circuit", onGame);
  };
 }, []);
 // Con los mandos táctiles del circuito en pantalla no cabe nada más: lo del porfolio se esconde hasta bajar del coche
 const [racing, setRacing] = useState(false);
 useEffect(() => {
  const onCircuit = (event) => {
   if (event.detail?.type === "enter") setRacing(true);
   else if (event.detail?.type === "exit") setRacing(false);
  };
  events.addEventListener("circuit", onCircuit);
  return () => events.removeEventListener("circuit", onCircuit);
 }, []);
 const roomy = !(touch && racing);
 const lastPointerType = useRef("mouse");
 const onReady = useCallback(() => setReady(true), []);
 useEffect(() => stage("code"), []);

 useDesktopControls();

 useEffect(() => {
  const onKey = (event) => {
   if (event.key !== "Escape" || event.repeat || event.defaultPrevented || ui.open || document.querySelector(".woody-menu__list")) return;
   setActive((now) => !now && entered);
  };
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
 }, [entered]);

 useEffect(() => {
  if (!hud) return undefined;
  const onKey = (event) => event.code === "KeyL" && !event.repeat && !event.metaKey && !event.ctrlKey && !ui.open && !player.hidden && setAchievements(true);
  window.addEventListener("keydown", onKey);
  return () => window.removeEventListener("keydown", onKey);
 }, [hud]);

 const enter = () => {
  if (!ready) return;
  setTouch(lastPointerType.current === "touch");
  rig.introTarget = 0;
  setEntered(true);
  setActive(true);
 };

 if (!webgl) {
  return (
   <>
    <Fallback />
    <SpeedInsights />
    <Analytics />
   </>
  );
 }

 return (
  <>
   <ErrorBoundary>
    <Experience active={active} lowPower={lowPower} onReady={onReady} />
    <TravelOverlay />
    <StartOverlay
     visible={!active}
     intro={!entered}
     ready={ready}
     touch={touch}
     onPointerDown={(event) => {
      lastPointerType.current = event.pointerType;
      if (ready) unlock();
     }}
     onEnter={enter}
    />
    {hud && touch && !ownControls && <TouchControls onPause={() => setActive(false)} />}
    {hud && <FootballHud touch={touch} />}
    {hud && <TriplesHud touch={touch} />}
    {hud && <HelpStrip touch={touch} />}
    {hud && place === "cosmic" && (
     <Suspense fallback={null}>
      <CinemaHud touch={touch} />
      <ArcadeGame touch={touch} />
      <CircuitHud touch={touch} />
     </Suspense>
    )}
    {hud && <WinkHud />}
    {hud && newYearsEve && <GrapesHud />}
    <Sounds active={active} />
    {hud && roomy && <ThemeToggle />}
    {hud && roomy && <SoundToggle />}
    {hud && roomy && <WoodyMenu touch={touch} />}
    {playing && <PhotoMode touch={touch} />}
    {playing && <CreditsReel />}
    {hud && <WoodyPointer />}
    {hud && <OrbitMenu touch={touch} />}
    {active && <Modal />}
    {active && <AchievementNotice />}
    {active && <SkyGuide />}
    {active && <Telescope />}
    {hud && roomy && !achievements && <QuickMenu touch={touch} onAchievements={() => setAchievements(true)} />}
    {achievements && <AchievementsPanel onClose={closeAchievements} />}
    <Tracker active={active} />
    {EventsPanel && !posing && (
     <Suspense fallback={null}>
      <EventsPanel playing={playing} />
     </Suspense>
    )}
   </ErrorBoundary>
   <SpeedInsights />
   <Analytics />
  </>
 );
}

export default App;
