const assert=require('node:assert/strict'),{Timer,format,wedge}=require('./timer');let t=new Timer(1800000);assert.equal(format(t.remaining(0)),'30:00');t.start(1000);assert.equal(format(t.remaining(1611000)),'03:10');t.pause(1611000);assert.equal(t.remaining(9999999),190000);t.start(2000000);assert.equal(t.tick(2190000),true);assert.equal(t.remaining(9999999),0);assert.equal(t.tick(9999999),false);t.start(3000000);assert.equal(t.remaining(3000000),1800000);t.reset();assert.equal(t.end,null);assert.equal(wedge(0),'');assert.ok(wedge(1).includes('150 289'));assert.equal(format(1),'00:01');console.log('All timer assertions passed');

const { minuteAt, point } = require('./timer');
for (let minute = 1; minute <= 60; minute++) {
  const [x, y] = point(minute / 60);
  assert.equal(minuteAt(x - 150, y - 150), minute);
}
assert.equal(minuteAt(0, -1), 60);
assert.equal(minuteAt(1, 0), 15);

t.set(15 * 60_000);
t.start(0);
assert.equal(wedge(t.remaining(0) / t.total), wedge(1));
assert.equal(wedge(t.remaining(450_000) / t.total), wedge(0.5));
assert.equal(wedge(t.remaining(900_000) / t.total), '');
console.log('Clock selection and proportional countdown assertions passed');
