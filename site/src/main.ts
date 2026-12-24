import './styles.css';
import { initCopy, initRace, initSearch, initSettle } from './demos';
import { initMotion } from './motion';
import { initPlanner } from './planner';
import { loadPathfinder } from './router';

initSettle();
initSearch();
initCopy();
initMotion();

const solveCpp = await loadPathfinder();
initPlanner();
initRace(solveCpp);
