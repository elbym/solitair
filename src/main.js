import './style.css';
import { initBoard } from './ui/board.js';
import { initDrag } from './ui/drag.js';
import { loadRun } from './game/run.js';
import { initModals, show, resume } from './ui/modals.js';
import { initAnim } from './ui/anim.js';

initBoard();
initModals();
initAnim();
initDrag();
if (loadRun()) resume();
else show('mode');
