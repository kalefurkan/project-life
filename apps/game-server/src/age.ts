/** SQL for a character's current age. It follows the game calendar stored in the database. */
export const ageSql=ageOf('');
export function ageOf(alias:string) {return `character_age(${alias}age,${alias}born_year,${alias}activity_at)`;}

/**
 * The player really plays (a session of a few minutes, not just a connection): the years of a long absence are given
 * back and the clock of the absence starts again (migration 092). Short sham logins do nothing, so ageing cannot be
 * kept going by connecting for a moment.
 */
export function touchActivity(db:{query:(text:string,values:unknown[])=>Promise<unknown>},id:string) {
  return db.query('SELECT touch_activity($1)',[id]);
}
