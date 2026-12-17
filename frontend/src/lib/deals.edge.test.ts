import { applyMove, columns, usualProbabilities } from './deals';
import { deal, meta } from '../test/fixtures';

test('cards at the same position keep the order they were created in', () => {
  const later = deal({ id: 7, name: 'Later', stage: 'new', position: 0 });
  const earlier = deal({ id: 3, name: 'Earlier', stage: 'new', position: 0 });

  expect(columns([later, earlier]).new.map((d) => d.name)).toEqual(['Earlier', 'Later']);
});

test('moving a deal that is no longer on the board leaves the board as it is', () => {
  const board = [deal({ id: 1 })];

  expect(applyMove(board, 99, 'won', 0, '2026-12-15', usualProbabilities(meta))).toBe(board);
});
