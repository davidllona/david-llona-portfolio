import { arcadeBoard } from "../scores";
import * as comehuesos from "./comehuesos";
import * as huesos from "./huesos";
import * as invasores from "./invasores";
import * as palo from "./palo";

// Las cuatro máquinas de los recreativos, cada una con su tablón
export const GAMES = Object.fromEntries([palo, invasores, comehuesos, huesos].map((game) => [game.GAME.id, { ...game, board: arcadeBoard(game.GAME.id, game.GAME.max) }]));
