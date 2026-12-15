/** V2 karar 33: general player contracts with escrow. Real days. */
export const contractRules={
  maxOpen:10,                 // open contracts one character may be part of
  minDueHours:1,
  maxDueDays:30,
  autoReleaseHours:72,        // the payer says nothing after delivery: the system releases the money to the worker
  maxMinor:100_000_000,
};
