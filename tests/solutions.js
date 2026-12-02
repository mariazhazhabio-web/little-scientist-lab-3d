// Winning action sequences for each experiment, shared by unit and browser tests.
import { MAGNET_ITEMS, GROW_DAYS } from '../src/logic/experiments.js';

const drop = (item, target) => ({ type: 'drop', item, target });
const ctl = (id) => ({ type: 'control', id });

export const SOLUTIONS = {
  'colour-change': [drop('juice', 'cup1'), drop('juice', 'cup2'), drop('juice', 'cup3'), drop('vinegar', 'cup1'), drop('water', 'cup2'), drop('soda', 'cup3')],
  'density-tower': [drop('oil', 'jar'), drop('water', 'jar'), drop('honey', 'jar'), drop('soap', 'jar'), drop('cork', 'jar'), drop('bead', 'jar'), drop('nut', 'jar')],
  ramps: [ctl('angle-10'), ctl('roll'), ctl('angle-30'), ctl('roll'), ctl('answer-steep')],
  magnets: Object.keys(MAGNET_ITEMS).map((k) => drop(k, 'magnet')),
  'plant-growth': [drop('can', 'potA'), drop('can', 'potB'), drop('box', 'potB'), ...Array(GROW_DAYS).fill(ctl('next-day')), ctl('pick-potA')],
  'water-cycle': [ctl('sun'), ctl('sky'), ctl('cloud'), ctl('river')],
};
