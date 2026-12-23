import { useEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { BY_ID } from "../../achievements/list";
import { skipSpeech, speechPaused, updateSpeech } from "../speech";
import { ZOOM, events, photo, player, rig, ui, ui3d, woody } from "../state";
import { createCard, drawAchievement, drawPill, drawSpeech } from "./cards";
import { fontReady } from "../../ui/fonts";

const TOASTS = 3;
const TOAST_LIFE = 2.8;
const ACHIEVEMENT_LIFE = 4.2;

const SIZE = { hint: 0.058, toast: 0.066, achievement: 0.1, speech: 0.25 };
const HINT_EDGE = 0.96;
const hintSize = () => SIZE.hint * Math.pow(Math.min(ZOOM.max, Math.max(ZOOM.min, rig.zoom)), -0.35);
let boost = 1, slope = Math.tan((40 * Math.PI) / 360);
const sized = (base, slot, aspect) => Math.min(base * boost, (0.94 * aspect) / (slot.aspect * Math.max(0.2, slot.card.box.w)));
const ASTRONAUT = { tall: 2.17, half: 0.24 };

const elastic = (t) => (t <= 0 ? 0 : t >= 1 ? 1 : 1 + Math.pow(2, -9 * t) * Math.sin((t * 10 - 0.75) * ((2 * Math.PI) / 3)));

function useCard(width, height) {
 const card = useMemo(() => createCard(width, height), [width, height]);
 const material = useMemo(() => new THREE.MeshBasicMaterial({ map: card.texture, transparent: true, depthTest: false, depthWrite: false, toneMapped: false, fog: false }), [card]);
 material.userData.flat = true;
 useEffect(
  () => () => {
   card.texture.dispose();
   material.dispose();
  },
  [card, material],
 );
 return useMemo(() => ({ card, material, mesh: null, k: 0, aspect: width / height }), [card, material, width, height]);
}

const point = new THREE.Vector3();
const other = new THREE.Vector3();
const upward = new THREE.Vector3();

export function WorldUi() {
 const hint = useCard(1024, 192);
 const toastA = useCard(1024, 192), toastB = useCard(1024, 192), toastC = useCard(1024, 192);
 const toasts = useMemo(() => [toastA, toastB, toastC], [toastA, toastB, toastC]);
 const achievement = useCard(1024, 256);
 const speech = useCard(1024, 640);
 const pending = useRef([]);
 const layer = useRef(null);
 const geometry = useMemo(() => new THREE.PlaneGeometry(1, 1), []);
 const footed = useMemo(() => new THREE.PlaneGeometry(1, 1).translate(0, 0.5, 0), []);
 useEffect(
  () => () => {
   geometry.dispose();
   footed.dispose();
  },
  [geometry, footed],
 );

 useEffect(() => {
  const redraw = () => [hint, ...toasts, achievement, speech].forEach((one) => (one.card.text = null));
  fontReady('700 64px "Bricolage Grotesque"').then(redraw);
  const onToast = (event) => {
   const { text, at = null } = event.detail ?? {};
   if (!text) return;
   const same = ui3d.toasts.find((toast) => toast.text === text);
   if (same) same.age = Math.min(same.age, 0.4);
   else ui3d.toasts.push({ id: performance.now(), text, at, age: 0 });
   if (ui3d.toasts.length > TOASTS) ui3d.toasts.shift();
  };
  const onAchievement = (event) => pending.current.push(event.detail.id);
  events.addEventListener("toast", onToast);
  events.addEventListener("achievement", onAchievement);
  return () => {
   events.removeEventListener("toast", onToast);
   events.removeEventListener("achievement", onAchievement);
   ui3d.toasts.length = 0;
   ui3d.achievement = null;
  };
 }, [hint, toasts, achievement, speech]);

 const place = (slot, camera, delta, text, draw, at, fraction, screen = 0) => {
  const { card, mesh } = slot;
  if (text && card.text !== text) {
   card.text = text;
   draw(card, text);
   if (slot.k > 0.6) slot.k = 0.6;
  }
  slot.k = text ? Math.min(1, slot.k + delta / 0.5) : Math.max(0, slot.k - delta / 0.16);
  mesh.visible = slot.k > 0;
  if (!mesh.visible) return 0;
  if (at) mesh.position.copy(at);
  const distance = camera.position.distanceTo(mesh.position);
  const high = fraction * 2 * distance * slope;
  const scale = text ? elastic(slot.k) : slot.k * slot.k;
  mesh.scale.set(high * slot.aspect * scale, high * scale, 1);
  mesh.quaternion.copy(camera.quaternion);
  if (screen) {
   const centre = other.copy(mesh.position).project(camera);
   const halfW = (card.box.w * fraction * slot.aspect) / screen, halfH = card.box.h * fraction;
   const dx = Math.max(0, -0.97 + halfW - centre.x) - Math.max(0, centre.x + halfW - 0.97);
   const dy = Math.max(0, -0.9 + halfH - centre.y) - Math.max(0, centre.y + halfH - 0.8);
   mesh.position.x += dx * distance * slope * screen;
   mesh.position.addScaledVector(upward.set(0, 1, 0).applyQuaternion(camera.quaternion), dy * distance * slope);
  }
  return high;
 };

 useFrame(({ camera, size }, rawDelta) => {
  layer.current.visible = !photo.active && !(import.meta.env.DEV && window.__world.film);
  const delta = Math.min(rawDelta, 0.05);
  const aspect = size.width / size.height;
  slope = Math.tan((camera.fov * Math.PI) / 360);
  boost = Math.min(2.1, Math.max(1, 820 / size.height));

  const h = ui3d.hint;
  const hintFraction = sized(hintSize(), hint, aspect);
  const hintKey = ui.touch ? null : "E";
  const hintHigh = place(hint, camera, delta, h?.text ? `${hintKey ?? ""}${h.text}` : null, (card) => drawPill(card, ui.touch ? (ui3d.hint?.text ?? "").split(":")[0].trim() : (ui3d.hint?.text ?? ""), { key: hintKey }), h ? point.set(h.x, h.y, h.z) : null, hintFraction, aspect);
  if (h && hintHigh > 0 && !player.hidden) {
   const centre = other.copy(hint.mesh.position).project(camera);
   const cx = centre.x, cy = centre.y;
   const anchorX = point.set(h.x, h.y, h.z).project(camera).x;
   const halfW = (hint.card.box.w * hintFraction * hint.aspect) / aspect, halfH = hint.card.box.h * hintFraction;
   const feet = point.set(player.position.x, player.position.y, player.position.z).project(camera);
   const feetY = feet.y, bodyX = feet.x;
   const headY = point.set(player.position.x, player.position.y + ASTRONAUT.tall, player.position.z).project(camera).y;
   const bodyHalf = ((headY - feetY) * ASTRONAUT.half) / aspect;
   const reach = halfW + bodyHalf + 0.012;
   let shift = 0;
   const fits = (by) => cx + by - halfW > -HINT_EDGE && cx + by + halfW < HINT_EDGE;
   if (Math.abs(cx - bodyX) < reach && cy - halfH < headY + 0.02 && cy + halfH > feetY - 0.02) {
    const side = anchorX >= bodyX ? 1 : -1;
    shift = side * reach - (cx - bodyX);
    // En una pantalla estrecha apartarlo del astronauta puede sacarlo por el borde: entonces va al otro lado
    if (!fits(shift) && fits(-side * reach - (cx - bodyX))) shift = -side * reach - (cx - bodyX);
   }
   if (!fits(shift) && halfW < HINT_EDGE) shift += cx + shift < 0 ? -HINT_EDGE - (cx + shift - halfW) : HINT_EDGE - (cx + shift + halfW);
   const distance = camera.position.distanceTo(hint.mesh.position);
   if (shift !== 0) hint.mesh.position.x += shift * distance * slope * aspect;
   // Si no cabe a ningún lado, por encima de la cabeza
   const over = Math.abs(cx + shift - bodyX) < reach - 0.02 && cy - halfH < headY + 0.02 && cy + halfH > feetY - 0.02;
   if (over) hint.mesh.position.addScaledVector(other.set(0, 1, 0).applyQuaternion(camera.quaternion), (headY + 0.04 - (cy - halfH)) * distance * slope);
   if (import.meta.env.DEV) h.screen = { left: cx + shift - halfW, right: cx + shift + halfW, bottom: cy - halfH, top: cy + halfH, body: { left: bodyX - bodyHalf, right: bodyX + bodyHalf, bottom: feetY, top: headY } };
  }

  for (const toast of ui3d.toasts) toast.age += delta;
  while (ui3d.toasts.length && ui3d.toasts[0].age > TOAST_LIFE) ui3d.toasts.shift();
  const follow = rig.focus ?? player.position;
  toasts.forEach((slot, i) => {
   const toast = ui3d.toasts[i];
   if (toast) {
    const at = toast.at ?? rig.cards?.above ?? follow;
    point.set(at.x, (toast.at || rig.cards ? at.y : at.y + 3.1) + i * 0.62, at.z);
   }
   place(slot, camera, delta, toast?.text ?? null, drawPill, toast ? point : null, sized(SIZE.toast, slot, aspect), aspect);
  });

  if (ui3d.achievement) {
   ui3d.achievement.age += delta;
   if (ui3d.achievement.age > ACHIEVEMENT_LIFE) ui3d.achievement = null;
  }
  if (!ui3d.achievement && achievement.k === 0 && pending.current.length) ui3d.achievement = { name: BY_ID[pending.current.shift()]?.name ?? "", age: 0 };
  const medal = ui3d.achievement;
  place(achievement, camera, delta, medal?.name || null, drawAchievement, medal ? (rig.cards ? point.copy(rig.cards.above) : point.set(follow.x, follow.y + (rig.focus ? ((rig.lift ?? 1) < 1 ? 3.6 : 7.6) : 3.9), follow.z)) : null, sized(SIZE.achievement, achievement, aspect), aspect);

  updateSpeech(delta);
  const line = speechPaused() ? null : ui3d.speech;
  if (import.meta.env.DEV) ui3d.speechShown = Boolean(line);
  const speaker = line?.at?.() ?? woody.position;
  point.set(speaker.x, speaker.y + (line?.at ? 0 : 1.45), speaker.z);
  const speechSize = sized(SIZE.speech, speech, aspect);
  const high = place(speech, camera, delta, line?.text ?? null, drawSpeech, point, speechSize);
  if (high > 0) {
   const anchor = other.copy(point).project(camera);
   const boxW = (speech.card.box.w * speechSize * 2 * speech.aspect) / aspect;
   const boxH = speech.card.box.h * speechSize * 2;
   const astronaut = point.set(player.position.x, player.position.y + 1.1, player.position.z).project(camera);
   let shiftX = 0, shiftY = 0;
   const overlapsX = Math.abs(anchor.x - astronaut.x) < boxW / 2 + 0.07;
   const overlapsY = anchor.y < astronaut.y + 0.24 && anchor.y + boxH > astronaut.y - 0.2;
   if (overlapsX && overlapsY && !player.hidden) {
    const side = anchor.x >= astronaut.x ? 1 : -1;
    shiftX = side * (boxW / 2 + 0.09 - Math.abs(anchor.x - astronaut.x));
   }
   shiftX += Math.max(0, -0.96 + boxW / 2 - (anchor.x + shiftX)) - Math.max(0, anchor.x + shiftX + boxW / 2 - 0.96);
   shiftY -= Math.max(0, anchor.y + boxH - 0.84);
   const distance = camera.position.distanceTo(speech.mesh.position);
   speech.mesh.position.x += shiftX * distance * slope * aspect;
   speech.mesh.position.addScaledVector(upward.set(0, 1, 0).applyQuaternion(camera.quaternion), shiftY * distance * slope);
   if (import.meta.env.DEV && line) line.screen = { left: anchor.x + shiftX - boxW / 2, right: anchor.x + shiftX + boxW / 2, bottom: anchor.y + shiftY, top: anchor.y + shiftY + boxH, astronaut: [astronaut.x, astronaut.y] };
  }
 }, 0.5);

 const card = (slot, shape = geometry, props) => (
  <mesh ref={(node) => (slot.mesh = node)} geometry={shape} material={slot.material} renderOrder={1000} visible={false} frustumCulled={false} {...props} />
 );
 return (
  <group ref={layer}>
   {card(hint)}
   {toasts.map((slot, i) => (
    <group key={i}>{card(slot)}</group>
   ))}
   {card(achievement)}
   {card(speech, footed, {
    onClick: (event) => {
     event.stopPropagation();
     skipSpeech();
    },
   })}
  </group>
 );
}
