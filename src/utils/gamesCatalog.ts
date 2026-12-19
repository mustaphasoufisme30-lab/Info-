import { GAMES_DATA_PART_1 } from './gamesDataPart1';
import { GAMES_DATA_PART_2 } from './gamesDataPart2';
import type { GameActivity } from './gamesLogic';

export const ALL_GAME_ACTIVITIES: GameActivity[] = [
  ...GAMES_DATA_PART_1,
  ...GAMES_DATA_PART_2,
];
