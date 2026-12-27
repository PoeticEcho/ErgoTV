const test = require('node:test');
const assert = require('node:assert/strict');
const { calculate, screen, sizeFor } = require('../measure');
const base = {
  tvInch: 75,
  tvHeight: 934,
  ceilingH: 2300,
  mode: 'sofa',
  userH: 168,
  sofaH: 380,
  distance: 3440,
  roomWidth: 3800,
  fromRoom: false,
};
const run = (opts) => calculate({ ...base, ...opts });
test('16:9 dimensions, eye height and vertical position', () => {
  assert.deepEqual(screen(75), { width: 1660, height: 934 });
  const r = run();
  assert.equal(r.center, 1102);
  assert.equal(r.top, 1569);
  assert.equal(r.bottom, 635);
  assert.equal(r.vertical, 0);
  assert.equal(r.horizontal.toFixed(1), '27.1');
});
test('measured eye and occupied seat are independent with no hidden compression', () => {
  assert.equal(run({ mode: 'floor' }).eye, 722);
  assert.equal(run({ mode: 'measured', eyeH: 845, userH: NaN, sofaH: NaN }).center, 845);
  assert.equal(run({ sofaH: 0 }).center, 722);
  assert.equal(run({ tvHeight: 961 }).top, 1582.5);
  assert.equal(run({ tvHeight: 961 }).bottom, 621.5);
});
test('adjustments and wall edges keep the whole TV inside the wall', () => {
  const low = run({ mode: 'measured', eyeH: 310 });
  const high = run({ mode: 'measured', eyeH: 2240 });
  assert.equal(low.bottom, 0);
  assert(low.vertical > 0);
  assert.equal(high.top, 2300);
  assert(high.vertical < 0);
  const custom = run({ custom: 1200 });
  assert.equal(custom.center, 1200);
  assert.equal(custom.recommended, 1102);
  assert.equal(custom.vertical.toFixed(2), '1.63');
  assert(run({ custom: 2200 }).error);
});
test('unusable measurements stop the calculation', () => {
  for (const options of [
    { tvHeight: 2300 },
    { tvInch: -5 },
    { sofaH: -1 },
    { userH: NaN },
    { tvHeight: 300 },
    { distance: 0 },
    { tvInch: 201 },
    { mode: 'measured', eyeH: 2300 },
    { ceilingH: 1300, sofaH: 700 },
  ]) {
    assert(run(options).error, JSON.stringify(options));
  }
});
test('estimated distance and angle comparisons', () => {
  assert.equal(run({ fromRoom: true, roomWidth: 3800, distance: NaN }).dist, 3440);
  assert.equal(sizeFor(3440, 30), 83);
  assert.equal(sizeFor(3440, 40), 113);
});
