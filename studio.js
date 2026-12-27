const $ = (id) => document.getElementById(id);
const format = (n) => n.toLocaleString('ko-KR', { maximumFractionDigits: 1 });
const mm = (n) => format(n) + ' mm';
const deg = (n) => n.toFixed(1) + '°';
const percent = (n) => 100 * n + '%';
const number = (id) => $(id).valueAsNumber;
const text = (id, value) => {
  $(id).textContent = value;
};
const display = (id, on) => ($(id).hidden = !on);
const attr = (id, key, value) => $(id).setAttribute(key, value);
const press = (el, value) => el.setAttribute('aria-pressed', String(value));
let mode = 'sofa',
  view = 'front',
  fromRoom = false,
  custom = null,
  auto = true,
  dimensions = true;
let current,
  lastSeat = 380;
for (const [id, [min, max]] of Object.entries(Ergo.limits)) {
  if (!$(id)) continue;
  $(id).min = min;
  $(id).max = max;
}
for (const b of document.querySelectorAll('button')) b.type = 'button';
$('controls').onsubmit = (e) => e.preventDefault();

function read() {
  const data = { mode, fromRoom, custom };
  for (const id of Object.keys(Ergo.limits)) if ($(id) && id !== 'custom') data[id] = number(id);
  return data;
}

function render() {
  const data = read();
  const m = Ergo.calculate(data);
  current = m;
  for (const field of document.querySelectorAll('input')) field.removeAttribute('aria-invalid');
  for (const b of $('quick').children) press(b, Number(b.dataset.inch) === data.tvInch);
  $('scale').value = data.tvInch;
  $('scale').style.setProperty('--progress', percent(($('scale').value - 10) / 190));
  text('auto', auto ? '자동' : '자동으로');
  $('auto').disabled = auto;
  display('error', !!m.error);
  $('stage').classList.toggle('invalid', !!m.error);
  for (const id of ['save', 'adjust', 'sizes']) $(id).disabled = !!m.error;
  if (m.error) {
    if ($(m.key)) attr(m.key, 'aria-invalid', 'true');
    text('error', m.error);
    for (const id of ['center', 'top', 'bottom', 'eyeResult', 'angle']) text(id, '—');
    text('explain', '입력값을 확인하면 배치와 높이가 다시 표시됩니다.');
    text('tvTag', '입력 확인');
    return;
  }
  text('error', '');
  const adjusted = custom != null;
  text('resultTitle', adjusted ? '직접 조절한 중심 높이' : '권장 TV 중심 높이');
  for (const id of ['center', 'top', 'bottom']) text(id, format(m[id]));
  text('eyeLabel', mode === 'measured' ? '실측 눈높이' : '예상 눈높이');
  text('eyeResult', mm(m.eye));
  text('angle', '수평 ' + deg(m.horizontal));
  text('tvTag', view === 'front' ? m.tvInch + '″ TV  ·  16:9' : '측면 예시');
  text('adjustLabel', adjusted ? '다시 조절' : '높이 조절');
  const diff = m.center - m.eye;
  const relation =
    diff === 0
      ? '앉은 눈높이와 TV 중심이 일치합니다.'
      : 'TV 중심이 눈높이보다 ' + mm(Math.abs(diff)) + (diff > 0 ? ' 높습니다.' : ' 낮습니다.');
  const edge = m.bottom < 1 || m.top > m.ceilingH - 1;
  text(
    'explain',
    edge
      ? '바닥 또는 천장에 여유가 없습니다. 제품 크기와 설치 여백을 확인하세요.'
      : relation + (mode === 'measured' ? '' : ' 눈높이를 직접 재면 더 정확해요.'),
  );
  $('explain').classList.toggle('caution', edge);
  if (view === 'front') drawFront(m);
  else drawSide(m);
}

function drawFront(m) {
  // The photo's wall spans y=112..862 of 1024 pixels. Use an empty wall for low placements.
  const wall = 750 / 1024;
  const floor = 862 / 1024;
  const height = (wall * m.tvHeight) / m.ceilingH;
  const width = (height * m.width) / m.tvHeight / 1.5;
  const center = floor - (wall * m.center) / m.ceilingH;
  const schematic = width > 0.59;
  const room = m.bottom / m.ceilingH < 0.2 ? 'assets/open.webp' : 'assets/lounge.webp';
  if ($('room').getAttribute('src') !== room) $('room').src = room;
  $('front').classList.toggle('schematic', schematic);
  const w = Math.min(0.78, width);
  const h = height * (w / width);
  Object.assign($('screen').style, { width: percent(w), height: percent(h), top: percent(center) });
  const labelX = Math.min(0.89, 0.5 + w / 2 + 0.095);
  Object.assign($('dimension').style, {
    width: percent(labelX - 0.5),
    top: percent(center),
    height: percent(floor - center),
  });
  text('dimensionText', mm(m.center));
  if (schematic) text('tvTag', m.tvInch + '″ · 축소 예시');
}
function drawSide(m) {
  // Preserve a common scale for ordinary rooms, cap the aspect ratio for extreme inputs.
  const scale = Math.min(497 / m.dist, 296 / m.ceilingH);
  const wall = Math.max(166, scale * m.ceilingH),
    run = Math.max(270, scale * m.dist);
  const tx = (497 - run) / 2;
  const y = (val) => 397 - (wall * val) / m.ceilingH;
  attr(
    'architecture',
    'd',
    'M' +
      (102 + tx) +
      ' ' +
      (397 - wall) +
      'H' +
      (662 - tx) +
      ' M' +
      (102 + tx) +
      ' ' +
      (397 - wall) +
      ' V397H' +
      (662 - tx),
  );
  attr('sideCeiling', 'y', 386 - wall);
  attr('distLine', 'd', 'M' + (121 + tx) + ' 420H' + (618 - tx) + 'm0 -5v10 M' + (121 + tx) + ' 415v10');
  for (const name of ['tvEdge', 'leftLabel']) attr(name, 'transform', 'translate(' + tx + ' 0)');
  for (const name of ['pupil', 'viewer', 'rightLabel']) attr(name, 'transform', 'translate(' + -tx + ' 0)');
  const cy = y(m.center),
    ey = y(m.eye);
  const dy = y(m.top);
  attr('tvEdge', 'y', dy);
  attr('tvEdge', 'height', y(m.bottom) - dy);
  attr('cone', 'd', 'M' + (618 - tx) + ' ' + ey + ' L' + (120 + tx) + ' ' + dy + ' V' + y(m.bottom) + 'Z');
  attr('ray', 'd', 'M' + (120 + tx) + ' ' + cy + ' L' + (618 - tx) + ' ' + ey);
  attr('pupil', 'cy', ey);
  attr('leftLabel', 'y', cy + 4);
  attr('rightLabel', 'y', ey + 4);
  text('leftLabel', mm(m.center));
  text('rightLabel', mm(m.eye));
  text('sideCeiling', '천장 ' + mm(m.ceilingH));
  text('sideDistance', '시청 거리 ' + mm(m.dist));
  text('sideAngle', '시선각 ' + deg(m.vertical) + (run === 270 || wall === 166 ? ' · 축척 조정' : ''));
  if (m.mode === 'measured') {
    $('viewer').innerHTML = '<path d="M618 ' + ey + 'V397" stroke="#7e8f88" stroke-dasharray="3 4"/>';
    return;
  }
  const seatY = y(m.seat);
  const unit = (seatY - ey) / 100;
  const seat =
    seatY < 397
      ? '<rect x="548" y="' +
        seatY +
        '" width="110" height="' +
        (397 - seatY) +
        '" rx="6" fill="#bdab95"/><rect x="640" y="' +
        (seatY - 55) +
        '" width="18" height="67" rx="6" fill="#af9a82"/>'
      : '';
  const legs = seatY < 397 ? 'M625 ' + (seatY - 6) + ' H564 L555 391 H540' : 'M625 391 Q585 361 554 391 H625';
  $('viewer').innerHTML =
    seat +
    '<path d="' +
    legs +
    '" fill="none" stroke="#48625b" stroke-width="12" stroke-linejoin="round" stroke-linecap="round"/><g transform="translate(618 ' +
    ey +
    ') scale(' +
    unit +
    ')"><circle cx="10" cy="1" r="13" fill="#b68866"/><path d="M10 24 L13 88" stroke="#41675e" stroke-width="25" stroke-linecap="round"/><path d="M9 26 L-1 62 L-37 77" stroke="#7f9c90" fill="none" stroke-width="10" stroke-linecap="round" stroke-linejoin="round"/></g>';
}

function tab(panel) {
  for (const button of $('tabs').children) {
    const id = button.getAttribute('aria-controls');
    press(button, id === panel);
    $(id).classList.toggle('selected', id === panel);
  }
}
for (const b of $('tabs').children) b.onclick = () => tab(b.getAttribute('aria-controls'));
function setMode(next) {
  if (mode === 'sofa' && number('sofaH') > 0) lastSeat = number('sofaH');
  mode = next;
  for (const b of $('modes').children) press(b, b.dataset.mode === mode);
  display('estimated', mode !== 'measured');
  display('measured', mode === 'measured');
  $('sofaH').disabled = mode === 'floor';
  if (mode === 'floor') $('sofaH').value = 0;
  if (mode === 'sofa') $('sofaH').value = lastSeat;
  custom = null;
  render();
}
function setView(next) {
  view = next;
  display('side', view === 'side');
  display('front', view === 'front');
  $('stage').classList.toggle('elevation', view === 'side');
  for (const b of $('views').children) press(b, b.dataset.view === view);
  render();
}
$('dims').onclick = () => {
  dimensions = !dimensions;
  press($('dims'), dimensions);
  display('dimension', dimensions);
  for (const id of ['sight', 'sideCeiling', 'sideDistance', 'sideAngle', 'distLine'])
    $(id).style.display = dimensions ? '' : 'none';
};
function resize(value) {
  auto = true;
  $('tvInch').value = value;
  $('tvHeight').value = Ergo.screen(Number(value)).height;
  custom = null;
  render();
}
for (const b of $('quick').children) b.onclick = () => resize(b.dataset.inch);
for (const b of $('views').children) b.onclick = () => setView(b.dataset.view);
for (const b of $('modes').children) b.onclick = () => setMode(b.dataset.mode);
$('auto').onclick = () => resize($('tvInch').value);
$('controls').oninput = (e) => {
  const id = e.target.id;
  if (id === 'scale') return resize(e.target.value);
  if (id === 'tvInch') {
    auto = true;
    $('tvHeight').value = e.target.value ? Ergo.screen(number('tvInch')).height : '';
  }
  if (id === 'tvHeight') auto = false;
  if (!['distance', 'roomWidth'].includes(id)) custom = null;
  render();
};
$('sofaH').onchange = () => {
  if (number('sofaH') === 0) setMode('floor');
};
function setDistanceMode(state) {
  fromRoom = state;
  display('distanceField', !state);
  display('widthField', state);
  $('swap').firstChild.nodeValue = state ? '시청 거리 직접 입력' : '거실 폭으로 추정';
  render();
}
$('swap').onclick = () => setDistanceMode(!fromRoom);
$('reset').onclick = () => {
  tab('tvPanel');
  $('controls').reset();
  lastSeat = 380;
  auto = true;
  custom = null;
  if (!dimensions) $('dims').click();
  setMode('sofa');
  setDistanceMode(false);
  setView('front');
};

function sheet(title, body) {
  text('heading', title);
  $('content').innerHTML = body;
  $('dialog').showModal();
  $('dialog').scrollTop = 0;
}
$('close').onclick = () => $('dialog').close();
$('guide').onclick = () => sheet('계산 기준과 참고 자료', $('method').innerHTML);
$('measureGuide').onclick = () => sheet('눈높이와 거리 재는 법', $('how').innerHTML);
$('adjust').onclick = () => {
  const { center, min, max, recommended } = current;
  sheet(
    'TV 중심 높이 조절',
    '<p>바닥에서 TV 중앙까지의 높이입니다. 눈높이를 기준으로 계산한 값은 ' +
      mm(recommended) +
      '입니다.</p><div class="field"><input type="number" id="desired" aria-label="중심 높이" inputmode="numeric" value="' +
      center +
      '"><span>mm</span></div><p id="rangeHelp" role="status">조절 범위 ' +
      mm(min) +
      ' ~ ' +
      mm(max) +
      '</p><div class="options"><button id="defaultHeight">권장값 사용</button><button id="accept" class="primary">적용</button></div>',
  );
  const finish = (value) => {
    custom = value;
    $('dialog').close();
    render();
  };
  $('defaultHeight').onclick = () => finish(null);
  $('accept').onclick = () => {
    const v = number('desired');
    if (!Number.isInteger(v) || v < min || v > max) {
      text('rangeHelp', min + '~' + max + ' 사이의 정수를 입력하세요.');
      $('rangeHelp').className = 'caution';
      return;
    }
    finish(v);
  };
  $('desired').onkeydown = (e) => {
    if (e.key === 'Enter') $('accept').click();
  };
};
$('sizes').onclick = () => {
  const m = current;
  const choices = [30, 40].map((angle) => {
    const inch = Ergo.sizeFor(m.dist, angle);
    const ok = inch >= 10 && inch <= 200 && Ergo.screen(inch).height < m.ceilingH;
    return (
      '<button data-pick="' +
      inch +
      '" ' +
      (ok ? '' : 'disabled') +
      '><span>' +
      angle +
      '° 기준</span><b>약 ' +
      inch +
      '인치</b><small>' +
      (ok ? '적용 →' : '범위 초과') +
      '</small></button>'
    );
  });
  sheet(
    '시청 거리별 크기 비교',
    '<p>현재 ' +
      mm(m.dist) +
      ' 거리에서 ' +
      m.tvInch +
      '인치 화면의 수평 시야각은 ' +
      deg(m.horizontal) +
      '입니다. 각도가 클수록 화면이 시야를 더 넓게 채웁니다.</p><div class="suggestions">' +
      choices.join('') +
      '</div><p>16:9 화면과 두 가지 비교 각도로 계산한 예시입니다. 실제 판매 규격과 다를 수 있습니다. 적용하면 TV 세로와 중심 높이는 자동으로 돌아갑니다.</p><p>가로 폭 = 거리 × 2 × tan(수평 시야각 ÷ 2)</p>',
  );
  for (const b of document.querySelectorAll('[data-pick]'))
    b.onclick = () => {
      resize(b.dataset.pick);
      tab('tvPanel');
      $('dialog').close();
    };
};
render();

// A measurement card, with the same inputs and precision as the live view.
$('save').onclick = async () => {
  const m = current;
  if (m.error) return;
  const button = $('save');
  button.disabled = true;
  try {
    await document.fonts.ready;
    const card = document.createElement('canvas');
    card.width = 1200;
    card.height = 1240;
    const ctx = card.getContext('2d');
    ctx.fillStyle = '#f7f6f1';
    ctx.fillRect(0, 0, 1200, 1240);
    function label(s, x, y, size, weight = 550, color = '#253830') {
      ctx.fillStyle = color;
      ctx.font = weight + ' ' + size + 'px Studio,sans-serif';
      ctx.fillText(s, x, y);
    }
    label('ErgoTV', 72, 103, 55, 780);
    label('TV 설치 높이 계산기', 838, 99, 32);
    ctx.fillStyle = '#143f37';
    ctx.beginPath();
    ctx.roundRect(70, 162, 1060, 268, 32);
    ctx.fill();
    label('바닥에서 TV 중심까지', 120, 250, 34, 500, '#cce4d7');
    label(mm(m.center), 117, 362, 88, 680, 'white');
    label(m.tvInch + '″ TV', 855, 264, 42, 650, 'white');
    label(m.custom == null ? '권장 높이' : '직접 조절', 855, 337, 33, 530, '#cce4d7');
    const details = [
      ['TV 상단', mm(m.top), 'TV 하단', mm(m.bottom)],
      ['TV 세로', mm(m.tvHeight), '천장 높이', mm(m.ceilingH)],
      [
        m.mode === 'measured' ? '실측 눈높이' : '예상 눈높이',
        mm(m.eye),
        '시청 거리' + (m.fromRoom ? ' (추정)' : ''),
        mm(m.dist),
      ],
      ['수평 시야각', deg(m.horizontal), '수직 시선각', deg(m.vertical)],
    ];
    details.forEach(([a, b, c, d], i) => {
      const y = 526 + i * 125;
      label(a, 78, y, 31);
      label(b, 328, y, 37, 690);
      label(c, 632, y, 31);
      label(d, 887, y, 37, 690);
      ctx.fillStyle = '#d5dad3';
      ctx.fillRect(75, y + 46, 1050, 2);
    });
    label('설치 전 확인', 75, 1040, 34, 720);
    label('모든 높이는 바닥 기준입니다. 타공 위치는 제품과 브래킷 도면을 확인하세요.', 75, 1100, 30);
    label('가구와의 간격, 환기 여백, 벽체 강도는 별도로 확인하세요.', 75, 1150, 30);
    const a = document.createElement('a');
    a.href = card.toDataURL('image/png');
    a.download = 'ErgoTV-' + m.tvInch + 'inch-' + m.center + 'mm.png';
    a.click();
  } catch {
    sheet('결과 저장', '<p>이 브라우저에서 파일을 저장하지 못했어요. 기기의 화면 캡처를 사용해 주세요.</p>');
  } finally {
    button.disabled = !!current.error;
  }
};
