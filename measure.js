// All dimensions are in millimetres, except diagonal (inches) and stature (cm).
const Ergo = (() => {
  const ratio = 25.4 / Math.hypot(16, 9);
  const screen = (inch) => ({ height: Math.round(inch * 9 * ratio), width: Math.round(inch * 16 * ratio) });
  const degrees = (radians) => (radians * 180) / Math.PI;
  const sizeFor = (distance, angle) =>
    Math.round((2 * distance * Math.tan((angle * Math.PI) / 360)) / (16 * ratio));
  const estimate = (height, seat) => Math.round(height * 10 * 0.43 + seat);
  const limits = {
    tvInch: [10, 200, 'TV 크기'],
    tvHeight: [100, 3000, 'TV 세로'],
    ceilingH: [1200, 6000, '천장 높이'],
    userH: [50, 250, '시청자 키'],
    sofaH: [0, 1400, '앉은 좌면 높이'],
    eyeH: [200, 3500, '앉은 눈높이'],
    roomWidth: [1000, 40000, '거실 폭'],
    distance: [300, 40000, '시청 거리'],
    custom: [0, 6000, 'TV 중심 높이'],
  };
  function calculate(input) {
    const { tvInch, tvHeight, ceilingH, mode, userH, sofaH, eyeH, roomWidth, distance, fromRoom, custom } =
      input;
    const required = ['tvInch', 'tvHeight', 'ceilingH', fromRoom ? 'roomWidth' : 'distance'];
    if (mode === 'measured') required.push('eyeH');
    else {
      required.push('userH');
      if (mode === 'sofa') required.push('sofaH');
    }
    if (custom != null) required.push('custom');
    for (const key of required) {
      const [lo, hi, label] = limits[key],
        n = input[key];
      if (
        !Number.isFinite(n) ||
        n < lo ||
        n > hi ||
        (!Number.isInteger(n) && key !== 'tvInch' && key !== 'userH')
      )
        return {
          key,
          error:
            label +
            ' 값을 ' +
            lo +
            '~' +
            hi +
            ' 사이' +
            (key === 'tvInch' || key === 'userH' ? '' : '의 정수') +
            '로 입력해 주세요.',
        };
    }
    const seat = mode === 'sofa' ? sofaH : 0;
    const eye = mode === 'measured' ? eyeH : estimate(userH, seat);
    const dist = fromRoom ? roomWidth - 360 : distance;
    if (tvHeight >= ceilingH) return { error: 'TV 세로 길이가 천장 높이보다 작아야 해요.', key: 'tvHeight' };
    if (tvHeight < screen(tvInch).height - 1)
      return { error: 'TV 세로가 16:9 화면보다 짧아요. 인치와 제품 치수를 확인해 주세요.', key: 'tvHeight' };
    if (eye >= ceilingH || (mode !== 'measured' && seat + userH * 5 >= ceilingH))
      return { error: '앉을 공간이 부족해요. 천장 높이와 시청자 정보를 확인해 주세요.', key: 'ceilingH' };
    const min = Math.ceil(tvHeight / 2),
      max = ceilingH - min;
    const recommended = Math.min(max, Math.max(min, eye));
    const center = custom ?? recommended;
    if (center < min || center > max)
      return { error: '이 TV의 중심 높이는 ' + min + '~' + max + ' mm 범위에 들어야 해요.', key: 'custom' };
    return {
      ...input,
      eye,
      dist,
      seat,
      center,
      recommended,
      min,
      max,
      top: center + tvHeight / 2,
      bottom: center - tvHeight / 2,
      width: screen(tvInch).width,
      horizontal: degrees(2 * Math.atan((tvInch * 16 * ratio) / (2 * dist))),
      vertical: degrees(Math.atan((center - eye) / dist)),
    };
  }
  return { calculate, screen, estimate, limits, sizeFor };
})();
if (typeof module !== 'undefined') module.exports = Ergo;
