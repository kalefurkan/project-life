import {gameYearSeconds} from '@life/game-config';

/** SQL for a character's current age: the stored starting age plus the years that passed in the game calendar. */
export const ageSql=`age + floor(greatest(0, extract(epoch FROM now() - created_at)) / ${gameYearSeconds})::int`;
