import './style.css';
import { initBoard } from './ui/board.js';
import { initModals, show } from './ui/modals.js';
import { initAnim } from './ui/anim.js';

initBoard();
initModals();
initAnim();
show('mode');
