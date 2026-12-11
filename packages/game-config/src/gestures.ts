/** Short jobs the character is seen doing; the pay and the total time of a job stay with the server. */
export const gestures=['talk','eat','drink','stock','cut','type','pick','hand','phone','read','sweep','hammer','stir','steer'] as const;
export type Gesture=typeof gestures[number];
export const props=['water','apple','sandwich','box','paper','comb','scissors','clipper','phone',
  'tray','cup','broom','radio','keys','shovel','wrench','hammer','brush','torch','pan','bread','stethoscope','medicine','book','net','bucket','hose',
  'laptop','gavel','blueprint','scanner','cashbag'] as const;
export type Prop=typeof props[number];
