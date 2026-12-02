/** SQL for a character's current age. It follows the game calendar stored in the database. */
export const ageSql=ageOf('');
export function ageOf(alias:string) {return `character_age(${alias}age,${alias}born_year)`;}
