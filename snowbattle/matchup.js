(function (global) {
  'use strict';

  const departments = {
    cafe: {
      name: '카페경영과',
      tag: '바리스타 · 앞치마와 테이크아웃 컵',
      line: '“따뜻한 코코아는 경기 끝나고 드릴게요!”',
      gear: `<path fill="#fbefe0" d="M38 67h52v42H38z"/><path fill="#823d53" d="M42 77h44l4 34H38z"/><path fill="none" stroke="#f2bb8b" stroke-width="4" d="M48 70v18m32-18v18"/><path fill="#eead82" d="M51 91h26v13H51z"/><path fill="#fff2ce" d="M95 68h22l-4 26H99z"/><path fill="#d89861" d="M96 75h20l-2 10H98z"/><path fill="#713e4a" d="M93 65h26v6H93z"/><path fill="none" stroke="#fff6dc" stroke-width="2" stroke-linecap="round" d="M102 61c-5-4 4-6 0-10m8 9c-5-4 4-6 0-10"/>`
    },
    tourism: {
      name: '관광서비스과',
      tag: '관광 서비스 · 스카프와 여권',
      line: '“우승 여행은 저희가 안내할게요!”',
      gear: `<path fill="#18304e" d="M38 68h52v43H38z"/><path fill="#f3fbff" d="M53 68h22l-11 23z"/><path fill="#6dbbe8" d="m52 68 11 7 14-8-5 15-11-4-8 6z"/><path fill="#fac676" d="m74 88 5 2 6-2-5 5h-3z"/><path fill="#1c5465" stroke="#94e5e0" stroke-width="2" d="m93 69 23 4-3 27-23-4z"/><ellipse fill="none" stroke="#f4dc9b" cx="103" cy="84" rx="5" ry="6"/><path stroke="#f4dc9b" d="m99 84 9 2m-4-7-2 10"/>`
    },
    culinary: {
      name: '외식조리과',
      tag: '셰프 · 조리복과 거품기',
      line: '“눈덩이도 정성껏 빚어야 제맛이죠!”',
      gear: `<path fill="#fff4dc" d="M38 68h52v43H38z"/><path fill="none" stroke="#d8bc97" stroke-width="2" d="M64 72v39m-5-33v27"/><path fill="#ca665d" d="M55 70h18l-9 11z"/><g fill="#b77e67"><circle cx="70" cy="88" r="2"/><circle cx="70" cy="98" r="2"/><circle cx="56" cy="88" r="2"/><circle cx="56" cy="98" r="2"/></g><path fill="#fff4dc" d="M44 34a12 12 0 0 1-1-23 15 15 0 0 1 21-4 15 15 0 0 1 21 4 12 12 0 0 1-1 23v7H44z"/><path fill="#efd7af" d="M44 33h40v7H44z"/><path stroke="#c39360" stroke-width="5" stroke-linecap="round" d="m98 97 7-15"/><path fill="none" stroke="#eef5fa" stroke-width="2" d="M105 82c-11-15 5-25 12-20s-4 16-12 20zm0 0c-4-11 4-20 12-20"/>`
    }
  };

  let active = null;
  const clear = state => {
    clearTimeout(state.fightTimer);
    clearTimeout(state.doneTimer);
    document.removeEventListener('keydown', state.key);
    state.el.remove();
    if (active === state) active = null;
  };
  function cancel() {
    if (active) clear(active);
  }

  function teamCard(team, role, grade) {
    const key = team && Object.prototype.hasOwnProperty.call(departments, team.id) ? team.id : 'cafe';
    const identity = departments[key];
    const div = document.createElement('div');
    div.className = 'sb-faceoff-team sb-faceoff-' + role + ' sb-faceoff-dept-' + key;
    const portrait = document.createElement('div');
    portrait.className = 'sb-faceoff-portrait';
    portrait.setAttribute('aria-hidden', 'true');
    // The artwork is static. Department text is always assigned separately.
    portrait.innerHTML = `<svg viewBox="0 0 128 116" xmlns="http://www.w3.org/2000/svg" role="presentation"><path fill="currentColor" opacity=".35" d="M14 36 87 5l30 62-36 47H17L1 78z"/><path fill="#131f37" d="M29 112h70l-7-15H37z"/><path fill="#263146" d="M42 37q0-18 22-18t22 18v23H42z"/><path fill="#ffc99d" d="M47 36h34v19q0 12-17 12T47 55z"/><path fill="#ebb18e" d="M57 62h14v13H57z"/><path fill="#293149" d="M44 37q2-11 20-13l16 9v10l-14-8-19 7v7h-3z"/><path fill="#3a2e39" d="M52 48h4v4h-4zm20 0h4v4h-4z"/><path stroke="#8d594e" stroke-width="2" stroke-linecap="round" d="M60 57q4 3 8 0"/>${identity.gear}</svg>`;
    const copy = document.createElement('div');
    copy.className = 'sb-faceoff-copy';
    const label = document.createElement('span');
    label.className = 'sb-faceoff-role';
    label.textContent = role === 'enemy' ? '상대 팀' : '우리 팀';
    const name = document.createElement('strong');
    const year = document.createElement('small');
    year.textContent = grade + '학년';
    name.append(year, document.createTextNode(' ' + (team?.name || identity.name)));
    const tag = document.createElement('span');
    tag.className = 'sb-faceoff-gear';
    tag.textContent = identity.tag;
    copy.append(label, name, tag);
    if (role === 'enemy' && identity.line) {
      const line = document.createElement('span');
      line.className = 'sb-faceoff-gear';
      line.textContent = identity.line;
      copy.append(line);
    }
    div.append(portrait, copy);
    return div;
  }

  function play({round, maxRounds, teamSize, ally, enemy, series, onFight, onDone}) {
    cancel();
    const el = document.createElement('div');
    el.className = 'sb-faceoff';
    el.id = 'sb-round-intro';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-modal', 'true');
    el.setAttribute('aria-label', '눈싸움 학과 대진 안내');
    const stage = document.createElement('div');
    stage.className = 'sb-faceoff-stage';
    const heading = document.createElement('div');
    heading.className = 'sb-faceoff-heading';
    const chip = document.createElement('span');
    chip.textContent = '❄ 서광고 눈싸움 대전';
    const title = document.createElement('h2');
    title.className = 'sb-faceoff-round';
    title.textContent = 'ROUND ' + (series?.gameNumber ?? round);
    const details = document.createElement('span');
    details.textContent = series ? series.name + ' · ' + teamSize + ' 대 ' + teamSize + ' · 3판 2선승' : round === maxRounds ? '파이널 · ' + teamSize + ' 대 ' + teamSize : maxRounds + '단계 중 ' + round + '단계 · ' + teamSize + ' 대 ' + teamSize;
    heading.append(chip, title, details);
    const bracket = document.createElement('div');
    bracket.className = 'sb-faceoff-bracket';
    const versus = document.createElement('div');
    versus.className = 'sb-faceoff-versus';
    versus.textContent = 'VS';
    bracket.append(teamCard(enemy, 'enemy', enemy?.grade ?? 1), versus, teamCard(ally, 'ally', ally?.grade ?? 2));
    const impact = document.createElement('div');
    impact.className = 'sb-faceoff-impact';
    impact.setAttribute('aria-hidden', 'true');
    impact.innerHTML = '<strong>FIGHT!</strong><span>눈싸움 시작!</span>';
    const skip = document.createElement('button');
    skip.type = 'button';
    skip.className = 'sb-faceoff-skip';
    skip.textContent = '연출 건너뛰기 ›';
    stage.append(heading, bracket);
    el.append(stage, impact, skip);

    const state = {el, fightTimer: null, doneTimer: null, key: null, fought: false};
    function fight() {
      if (active !== state || state.fought) return;
      state.fought = true;
      el.classList.add('sb-faceoff-fight');
      onFight?.();
    }
    function finish() {
      if (active !== state) return;
      fight();
      if (active !== state) return;
      clear(state);
      onDone?.();
    }
    skip.addEventListener('click', finish);
    state.key = event => {
      if (event.key === 'Escape') {
        event.preventDefault();
        finish();
      } else if (event.key === 'Tab') {
        event.preventDefault();
        skip.focus({preventScroll: true});
      }
    };
    active = state;
    document.body.appendChild(el);
    document.addEventListener('keydown', state.key);
    skip.focus({preventScroll: true});

    state.fightTimer = setTimeout(fight, 2500);
    state.doneTimer = setTimeout(finish, 3380);
  }

  global.SnowbattleMatchup = {play, cancel, isActive: () => active !== null};
})(window);
