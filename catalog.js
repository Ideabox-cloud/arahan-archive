(() => {
  const data = window.ARCHIVE_DATA;
  const params = new URLSearchParams(location.search);
  const sectionLabels = {
    monsters: '몬스터 도감',
    classes: '전투 직업',
    orders: '기사단',
    regions: '국가·지방',
    guide: '플레이 가이드',
    author: '작가의 말',
  };

  const query = (selector) => document.querySelector(selector);
  if (!data) {
    const main = query('main');
    if (main) main.append(node('p', {class: 'wrap empty'}, '자료를 불러오지 못했습니다.'));
    return;
  }

  function node(tag, attrs = {}, ...children) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(attrs)) {
      if (value != null) element.setAttribute(key, value);
    }
    element.append(...children.flat().filter((child) => child != null));
    return element;
  }

  function paragraphs(text) {
    return node('div', {class: 'paragraphs'},
      (Array.isArray(text) ? text : String(text || '').split(/\n\s*\n/))
        .filter(Boolean).map((part) => node('p', {}, part)));
  }

  function href(file, parameters) {
    return file + '?' + new URLSearchParams(parameters).toString();
  }

  const personLink = (id) => href('characters.html', {person: id});
  const codexLink = (section, id) => href('codex.html', id ? {section, entry: id} : {section});
  const regionLink = (id) => href('map.html', {region: id});
  const placeLink = (id) => href('map.html', {place: id});

  function image(src, alt, lazy = true) {
    return node('img', {src, alt, loading: lazy ? 'lazy' : 'eager', decoding: 'async'});
  }

  function addOptions(select, options) {
    select.append(...options.map(([value, label]) => node('option', {value}, label)));
  }

  function empty() {
    return node('p', {class: 'empty'}, '조건에 맞는 항목이 없습니다.');
  }

  function includesQuery(text, rawQuery) {
    const haystack = text.filter(Boolean).join(' ').normalize('NFKC').toLowerCase();
    return rawQuery.normalize('NFKC').toLowerCase().trim().split(/\s+/).every((word) => haystack.includes(word));
  }

  function home() {
    query('[data-map-count]').textContent = data.places.length + '곳의 거점에서 도시, 요새, 길목의 삽화와 기록을 살펴보세요.';
    query('[data-region-links]').replaceChildren(...data.regions.map((region) =>
      node('a', {href: regionLink(region.id)}, region.name)));
    query('[data-home-portraits]').replaceChildren(...data.companions.map((person) =>
      node('a', {class: 'portrait-tile', href: personLink(person.id)},
        image(person.image, person.name + ' 초상'),
        node('div', {}, node('strong', {}, person.name), node('span', {}, person.role)))));
    for (const label of document.querySelectorAll('[data-place-count]')) {
      const kind = label.dataset.placeCount;
      const count = kind === 'regions' ? data.regions.length : data.places.filter((entry) => entry.kind === kind).length;
      label.textContent = count + '곳';
    }
    query('[data-home-guide]').replaceChildren(...data.guide.map((entry) => node('a', {
      href: codexLink('guide') + '#' + encodeURIComponent(entry.id),
    }, entry.name)));
    const featured = ['slime', 'stone-golem', 'gargoyle', 'oni', 'succubus'];
    query('[data-home-monsters]').replaceChildren(...featured.map((id) =>
      data.monsters.find((entry) => entry.id === id)).filter(Boolean).map((entry) =>
      record(entry, codexLink('monsters', entry.id), entry.regionName, 'h3', false)));
  }

  function record(entry, target, detail, heading, wide) {
    const art = entry.image
      ? node('div', {class: wide ? 'record-image record-image--wide' : 'record-image'}, image(entry.image, ''))
      : null;
    return node('a', {class: 'record', href: target}, art, node('div', {class: 'record-copy'},
      node(heading, {}, entry.name),
      entry.role ? node('p', {class: 'record-role'}, entry.role) : null,
      detail ? node('p', {}, detail) : null));
  }

  function relatedLinks(links) {
    return links.length ? node('div', {class: 'chips'},
      links.map(([label, url]) => node('a', {class: 'chip', href: url}, label))) : null;
  }

  function personPage(person) {
    const pane = query('[data-person-detail]');
    const show = node('div', {class: 'detail-lead'});
    const links = [];
    if (person.roleId) links.push(['직업 설명', codexLink('classes', person.roleId)]);
    if (person.orderId) links.push(['기사단 기록', codexLink('orders', person.orderId)]);
    if (person.place) links.push(['지도에서 보기', placeLink(person.place)]);
    const facts = [person.role, person.affiliation, person.age ? person.age + '세' : null].filter(Boolean);
    show.append(
      node('div', {class: 'detail-image'}, image(person.original || person.image, person.name + ' 초상', false)),
      node('div', {class: 'detail-copy'},
        node('p', {class: 'eyebrow'}, '동료 인물록'),
        node('h1', {}, person.name),
        node('ul', {class: 'detail-facts'}, facts.map((fact) => node('li', {class: 'chip'}, fact))),
        paragraphs(person.description),
        relatedLinks(links)),
    );
    const index = data.companions.indexOf(person);
    const previous = data.companions[index - 1];
    const next = data.companions[index + 1];
    pane.append(node('a', {class: 'text-link backlink', href: 'characters.html'}, '인물 목록'),
      show,
      node('nav', {class: 'record-nav', 'aria-label': '다른 동료'},
        previous ? node('a', {class: 'text-link', href: personLink(previous.id)}, '이전 인물 · ' + previous.name) : node('span'),
        next ? node('a', {class: 'text-link', href: personLink(next.id)}, '다음 인물 · ' + next.name) : null));
    query('[data-people-list]').hidden = true;
    pane.hidden = false;
    document.title = person.name + ' · 아라한 아카이브';
  }

  function people() {
    const person = data.companions.find((entry) => entry.id === params.get('person'));
    if (person) {
      personPage(person);
      return;
    }
    const search = query('#people-search');
    const role = query('#people-role');
    addOptions(role, [...new Set(data.companions.map((entry) => entry.role))].map((name) => [name, name]));
    function render() {
      const matches = data.companions.filter((entry) =>
        (!role.value || role.value === entry.role) &&
        includesQuery([entry.name, entry.role, entry.affiliation], search.value));
      query('[data-people-count]').textContent = matches.length + '명';
      query('[data-people-cards]').replaceChildren(...(matches.length
        ? matches.map((entry) => record(entry, personLink(entry.id), entry.affiliation, 'h2', false))
        : [empty()]));
    }
    search.addEventListener('input', render);
    role.addEventListener('change', render);
    render();
  }

  function grouped(records, key, label, render) {
    const groups = new Map();
    for (const entry of records) {
      const groupKey = key(entry);
      if (!groups.has(groupKey)) groups.set(groupKey, []);
      groups.get(groupKey).push(entry);
    }
    return [...groups].map(([group, entries]) => node('section', {class: 'catalog-group'},
      node('h3', {}, label(group)), render(entries)));
  }

  function encyclopediaDetail(section, entry) {
    const view = query('[data-codex-detail]');
    const main = node('div', {class: 'detail-copy'}, node('h2', {}, entry.name));
    if (entry.regionName) main.append(node('p', {class: 'eyebrow'}, entry.regionName));
    if (entry.symbol) main.append(node('p', {class: 'eyebrow'}, '상징 동물 · ' + entry.symbol));
    const headquarters = entry.baseName ? (entry.baseLabel || '본부') + ' · ' + entry.baseName : '';
    if (headquarters && !entry.base) main.append(node('p', {class: 'eyebrow'}, headquarters));
    main.append(paragraphs(entry.description));
    const links = [];
    if (entry.base) links.push([headquarters, placeLink(entry.base)]);
    if (section === 'regions') links.push(['지도에서 보기', regionLink(entry.id)]);
    if (section === 'monsters' && data.regions.some((region) => region.id === entry.region)) {
      links.push(['출현 지역', regionLink(entry.region)]);
    }
    if (section === 'orders' && entry.region) {
      links.push(['소속 지역', codexLink('regions', entry.region)]);
    }
    for (const person of data.companions) {
      if ((section === 'orders' && person.orderId === entry.id) ||
          (section === 'classes' && person.roleId === entry.id)) links.push([person.name, personLink(person.id)]);
    }
    const related = relatedLinks(links);
    if (related) main.append(related);
    if (section === 'regions') {
      const types = {city: '도시', fortress: '요새', pass: '길목'};
      const places = data.places.filter((place) => place.region === entry.id || place.regions.includes(entry.id));
      if (places.length) main.append(node('div', {class: 'place-list'},
        places.map((place) => node('a', {href: placeLink(place.id)},
          place.name, node('small', {}, [types[place.kind], place.status].filter(Boolean).join(' · '))))));
    }
    const content = entry.image
      ? node('div', {class: 'detail-lead'},
        node('a', {class: 'detail-image', href: entry.original || entry.image,
          'aria-label': entry.name + ' 이미지 원본 열기'}, image(entry.image, entry.name, false)), main)
      : node('div', {class: 'prose-card'}, main);
    view.append(node('a', {class: 'text-link backlink', href: codexLink(section)}, '목록으로 돌아가기'), content);
    query('[data-codex-list]').hidden = true;
    view.hidden = false;
    document.title = entry.name + ' · 아라한 아카이브';
  }

  function specialCodex(section) {
    query('[data-codex-controls]').hidden = true;
    const container = query('[data-codex-cards]');
    if (section === 'author') {
      container.append(node('div', {class: 'prose-card'}, paragraphs(data.author)));
      return;
    }
    container.append(
      node('nav', {class: 'section-nav', 'aria-label': '가이드 목차'},
        data.guide.map((entry) => node('a', {href: '#' + entry.id}, entry.name))),
      ...data.guide.map((entry) => {
        const copy = entry.blocks?.length
          ? node('div', {class: 'paragraphs'}, entry.blocks.map(({kind, text}) => kind === 'heading'
            ? node('h4', {style: 'margin:0;color:var(--navy);line-height:1.55'}, text)
            : node('p', {style: 'white-space:pre-line'}, text)))
          : paragraphs(entry.description);
        return node('section', {class: 'prose-card', id: entry.id}, node('h3', {}, entry.name), copy);
      }),
    );
    if (location.hash) {
      const sectionId = location.hash.slice(1);
      requestAnimationFrame(() => document.getElementById(sectionId)?.scrollIntoView({behavior: 'instant'}));
    }
  }

  function codex() {
    const requested = params.get('section');
    const section = Object.hasOwn(sectionLabels, requested) ? requested : 'monsters';
    query('[data-codex-nav]').append(...Object.entries(sectionLabels).map(([key, label]) =>
      node('a', {href: codexLink(key), 'aria-current': key === section ? 'page' : null}, label)));
    query('[data-codex-title]').textContent = sectionLabels[section];
    if (section === 'guide' || section === 'author') {
      specialCodex(section);
      return;
    }
    const records = data[section];
    const detail = records.find((entry) => entry.id === params.get('entry'));
    if (detail) {
      encyclopediaDetail(section, detail);
      return;
    }
    const search = query('#codex-search');
    const region = query('#codex-region');
    const count = query('[data-codex-count]');
    const container = query('[data-codex-cards]');
    query('[data-codex-region-control]').hidden = section !== 'monsters';
    const monsterRegions = new Map(data.monsters.map((entry) => [entry.region, entry.regionName]));
    if (section === 'monsters') addOptions(region, [...monsterRegions]);
    function render() {
      const matches = records.filter((entry) => (!region.value || region.value === entry.region) &&
        includesQuery([entry.name, entry.description, entry.symbol, entry.regionName], search.value));
      count.textContent = matches.length + '개 항목';
      if (!matches.length) {
        container.replaceChildren(empty());
        return;
      }
      const cards = (entries) => node('div', {class: section === 'classes' ? 'record-list' : 'card-grid'},
        entries.map((entry) => record(entry, codexLink(section, entry.id),
          section === 'classes' ? entry.description
            : entry.baseName ? (entry.baseLabel || '본부') + ' · ' + entry.baseName
            : entry.symbol ? '상징 · ' + entry.symbol : null,
          'h3', section === 'regions' || section === 'orders')));
      if (section === 'monsters' && !region.value) {
        container.replaceChildren(...grouped(matches, (entry) => entry.region, (id) => monsterRegions.get(id), cards));
      } else if (section === 'regions') {
        container.replaceChildren(...grouped(matches, (entry) => entry.kind,
          (kind) => kind === 'province' ? '아라한 제국의 지방' : '외부 국가', cards));
      } else {
        container.replaceChildren(cards(matches));
      }
    }
    search.addEventListener('input', render);
    region.addEventListener('change', render);
    render();
  }

  const page = document.body.dataset.page;
  if (page === 'home') home();
  if (page === 'characters') people();
  if (page === 'codex') codex();
})();
