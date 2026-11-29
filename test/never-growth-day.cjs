// never-growth-day.cjs — required first by a harness that mounts the Calculator or the
// app on the real clock. Not a harness itself (CI runs test/verify-*.cjs only).
//
// On the growth day in Bangkok (data.js GROWTH_WEEKDAY: Sunday until 2026-11-29,
// Monday since) the TPN order is held for the weekly length and head circumference
// (data.js growthDayHolds, Pp 2026-11-22), and Submit asks for a reason first. A
// harness that types an order for "today" and answers the critical-value prompt
// would then answer the growth prompt instead and fail, on that day only
// (verify-calc-clicks.cjs, 2026-11-22; then named never-sunday.cjs). So on the real
// growth day this process runs on the day after, at the same time of day, as
// review-0917-boot.cjs does for the app. Forward, not back: a run started late
// cannot cross midnight into another growth day. A harness that wants that day
// moves there on purpose (verify-growth-gate-1122.cjs).
const RealDate = Date;
const growthWeekday = Number(require('fs').readFileSync(require('path').join(__dirname, '..', 'data.js'), 'utf8')
  .match(/const GROWTH_WEEKDAY = (\d);/)[1]);
const bkkDay = new RealDate(RealDate.now() + 7 * 3600e3).getUTCDay();
if (bkkDay === growthWeekday && !RealDate.__neverGrowthDay) {
  const shift = 24 * 3600e3;
  class NextDayDate extends RealDate {
    constructor(...args) { if (args.length === 0) super(RealDate.now() + shift); else super(...args); }
    static now() { return RealDate.now() + shift; }
  }
  NextDayDate.__neverGrowthDay = true;
  global.Date = NextDayDate;
}
module.exports = { shifted: bkkDay === growthWeekday };
