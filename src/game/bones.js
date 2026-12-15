import { huesosBoard } from "./scores";

export const BONES = { seconds: 60, lives: 3, field: { width: 16, height: 9 }, speed: 7.5, reach: 0.85, bones: 3, meteors: [2, 7], shield: 1.4 };

const spot = (random, margin) => ({ x: margin + random() * (BONES.field.width - margin * 2), y: margin + random() * (BONES.field.height - margin * 2) });

export function createRound(random = Math.random) {
 return { time: BONES.seconds, score: 0, lives: BONES.lives, shield: 0, over: false, woody: { x: BONES.field.width / 2, y: BONES.field.height / 2, turn: 0 }, bones: Array.from({ length: BONES.bones }, () => ({ ...spot(random, 1), spin: random() * 6 })), meteors: [], next: 1.5, random };
}

function launch(round) {
 const { random } = round, { width, height } = BONES.field;
 const fromLeft = random() < 0.5, y = 0.5 + random() * (height - 1);
 const speed = 3 + random() * 2.5 + (BONES.seconds - round.time) * 0.05;
 const aim = Math.atan2(round.woody.y - y + (random() - 0.5) * 4, fromLeft ? width : -width);
 round.meteors.push({ x: fromLeft ? -1 : width + 1, y, vx: Math.cos(aim) * speed, vy: Math.sin(aim) * speed, size: 0.45 + random() * 0.35, spin: 0 });
}

// Un paso del juego: mueve a Woody hacia donde se le pide, recoge huesos y comprueba los choques
export function advance(round, dt, move) {
 if (round.over) return [];
 const happened = [];
 const { width, height } = BONES.field;
 round.time = Math.max(0, round.time - dt);
 round.shield = Math.max(0, round.shield - dt);
 const length = Math.hypot(move.x, move.y);
 if (length > 0.05) {
  const scale = Math.min(1, length) / length;
  round.woody.x = Math.min(width - 0.5, Math.max(0.5, round.woody.x + move.x * scale * BONES.speed * dt));
  round.woody.y = Math.min(height - 0.5, Math.max(0.5, round.woody.y + move.y * scale * BONES.speed * dt));
  round.woody.turn = move.x < 0 ? -1 : move.x > 0 ? 1 : round.woody.turn;
 }
 for (const bone of round.bones) {
  bone.spin += dt * 1.5;
  if (Math.hypot(bone.x - round.woody.x, bone.y - round.woody.y) > BONES.reach) continue;
  round.score = huesosBoard.cleanScore(round.score + 1);
  Object.assign(bone, spot(round.random, 1));
  happened.push("hueso");
 }
 round.next -= dt;
 const busy = BONES.meteors[0] + Math.round((BONES.meteors[1] - BONES.meteors[0]) * (1 - round.time / BONES.seconds));
 if (round.next <= 0 && round.meteors.length < busy) {
  launch(round);
  round.next = 0.5 + round.random() * 0.9;
 }
 for (const rock of round.meteors) {
  rock.x += rock.vx * dt;
  rock.y += rock.vy * dt;
  rock.spin += dt * 2;
  if (round.shield > 0 || Math.hypot(rock.x - round.woody.x, rock.y - round.woody.y) > rock.size + 0.4) continue;
  round.lives -= 1;
  round.shield = BONES.shield;
  rock.gone = true;
  happened.push("golpe");
 }
 round.meteors = round.meteors.filter((rock) => !rock.gone && rock.x > -2 && rock.x < width + 2 && rock.y > -2 && rock.y < height + 2);
 if (round.time === 0 || round.lives <= 0) {
  round.over = true;
  happened.push("fin");
 }
 return happened;
}
