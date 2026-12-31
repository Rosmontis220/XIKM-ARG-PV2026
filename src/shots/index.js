import { loadModels } from '../assets.js';
import { shotIntro, shotChips, shotFleet, shotPortal } from './a_intro.js';
import { shotTablets, shotConveyor, shotOrrery } from './b_ui.js';
import { shotSilo } from './silo.js';
import { shotBurst, shotTitle, shotHall } from './c_mono.js';
import { shotRingplat, shotTiles, shotSlabs, shotShards, shotMega, shotBlue } from './c_mid.js';
import { shotTower, shotUiv, shotGlyphFlux, shotFinal } from './e_final.js';
import { shotWire } from './wire.js';
import { shotElevator } from './g_elevator.js';
import { shotArchive } from './f_archive.js';

export async function createShots(app) {
  const p = loadModels(app);
  app.assetsReady = p;
  await p;
  const shots = [];
  shots.push(shotIntro(app), shotChips(app), shotFleet(app), shotPortal(app));
  shots.push(shotTablets(app), shotConveyor(app), shotOrrery(app));
  shots.push(shotSilo(app), shotBurst(app), shotTitle(app), shotHall(app));
  shots.push(shotRingplat(app), shotTiles(app), shotSlabs(app), shotShards(app), shotMega(app), shotBlue(app));
  shots.push(shotTower(app), shotWire(app), shotUiv(app), shotGlyphFlux(app), shotArchive(app), shotElevator(app), shotFinal(app));
  return shots;
}
