(() => {
    'use strict';

    const atlas = window.ARCHIVE_DATA;
    const byId = id => document.getElementById(id);
    if (!atlas?.places || !atlas?.regions) {
        byId('atlas-record-description').textContent = '지도 자료를 불러올 수 없습니다.';
        return;
    }

    const mapWidth = 1440;
    const mapHeight = 1080;
    const mapPoints = {
        '아리온': [712, 478], '아리마루': [598, 443], '해마루': [829, 444], '새나루': [684, 529],
        '나래온': [1003, 308], '나래마루': [890, 166], '솔마루': [1026, 136], '나래나루': [1114, 454],
        '벼리온': [340, 546], '벼리마루': [458, 548], '벼리나루': [384, 663], '바위골': [217, 440],
        '누리온': [633, 830], '누리마루': [828, 874], '들마루': [808, 765], '누리나루': [850, 1036],
        '서리온': [425, 315], '서리마루': [491, 238], '돌마루': [711, 265], '모루골': [554, 157],
        '에르츠하임': [577, 29], '이스첼로': [1244, 39], '도즈카르': [87, 63],
        '용기의 요새': [185, 371], '단결의 요새': [476, 404], '인내의 요새': [386, 178],
        '결의의 요새': [552, 215], '신념의 요새': [242, 323], '긍지의 요새': [447, 79], '절망의 요새': [17, 254],
        '아리재': [572, 388], '누리재': [813, 675], '벼리재': [558, 730], '노을재': [533, 536],
        '해들재': [939, 445], '그늘재': [805, 199], '단풍재': [1084, 110], '서리재': [567, 101],
    };
    const kindLabel = {city: '도시', fortress: '요새', pass: '길목'};
    const stage = byId('atlas-map-stage');
    const sheet = byId('atlas-map-sheet');
    const pinLayer = byId('atlas-map-pins');
    const list = byId('atlas-list');
    const regionFilter = byId('atlas-region');
    const search = byId('atlas-search');
    const kindFilter = byId('atlas-kind');
    const zoomIn = byId('atlas-zoom-in');
    const zoomOut = byId('atlas-zoom-out');
    const resetView = byId('atlas-reset-view');
    const record = byId('atlas-record');
    const mapArt = byId('atlas-map-art');
    const mapOriginal = byId('atlas-map-original');
    const recordJump = byId('atlas-map-record-jump');
    const regions = new Map(atlas.regions.map(item => [item.id, item]));
    const places = new Map(atlas.places.map(item => [item.id, item]));
    const pinById = new Map();
    const rowById = new Map();
    const viewport = {w: 0, h: 0, baseW: 0, baseH: 0, zoom: 1, left: 0, top: 0};
    const filters = {region: '', kind: '', query: ''};
    const maxZoom = 4;
    const point = place => mapPoints[place.name] || [25 + place.x * 28.7, 22 + place.y * 28.9];
    const placeRegions = place => place.regions?.length ? place.regions : [place.region];
    const regionText = place => placeRegions(place).map(id => regions.get(id)?.name).filter(Boolean).join(' ↔ ');
    const normalize = text => text.normalize('NFKC').replace(/\s+/g, '').toLowerCase();
    const bound = (value, min, max) => Math.min(max, Math.max(min, value));
    let selection = null;
    let visiblePlaces = [];

    function element(tag, className, label) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (label) node.textContent = label;
        return node;
    }

    function symbol(kind) {
        const mark = element('i', `atlas-symbol atlas-symbol--${kind}`);
        mark.setAttribute('aria-hidden', 'true');
        return mark;
    }

    function paintViewport() {
        const {w, h, baseW, baseH, zoom} = viewport;
        const transformedW = baseW * zoom;
        const transformedH = baseH * zoom;
        viewport.left = transformedW > w ? bound(viewport.left, w - transformedW, 0) : (w - transformedW) / 2;
        viewport.top = transformedH > h ? bound(viewport.top, h - transformedH, 0) : (h - transformedH) / 2;
        sheet.style.transform = `translate3d(${viewport.left}px, ${viewport.top}px, 0) scale(${zoom})`;
        sheet.style.setProperty('--marker-scale', String(1 / zoom));
        stage.dataset.zoomed = String(zoom > 1.01);
        zoomIn.disabled = zoom >= maxZoom - 0.01;
        zoomOut.disabled = zoom <= 1.01;
        byId('atlas-zoom-level').textContent = `${Math.round(zoom * 100)}%`;
    }

    function remeasure() {
        const w = stage.clientWidth;
        const h = stage.clientHeight;
        if (!w || !h) return;
        const centerX = viewport.baseW ? (viewport.w / 2 - viewport.left) / (viewport.baseW * viewport.zoom) : 0.5;
        const centerY = viewport.baseH ? (viewport.h / 2 - viewport.top) / (viewport.baseH * viewport.zoom) : 0.5;
        const factor = Math.min(w / mapWidth, h / mapHeight);
        Object.assign(viewport, {w, h, baseW: factor * mapWidth, baseH: factor * mapHeight});
        sheet.style.width = `${viewport.baseW}px`;
        sheet.style.height = `${viewport.baseH}px`;
        viewport.left = w / 2 - centerX * viewport.baseW * viewport.zoom;
        viewport.top = h / 2 - centerY * viewport.baseH * viewport.zoom;
        paintViewport();
    }

    function zoomTo(next, focusX = viewport.w / 2, focusY = viewport.h / 2) {
        const zoom = bound(next, 1, maxZoom);
        const by = zoom / viewport.zoom;
        viewport.left = focusX - (focusX - viewport.left) * by;
        viewport.top = focusY - (focusY - viewport.top) * by;
        viewport.zoom = zoom;
        paintViewport();
    }

    function frameMap(items, maximum = maxZoom) {
        if (!items.length || !viewport.w || !viewport.h) return;
        const points = items.map(point);
        const x = points.map(p => p[0] / mapWidth * viewport.baseW);
        const y = points.map(p => p[1] / mapHeight * viewport.baseH);
        const left = Math.min(...x);
        const right = Math.max(...x);
        const top = Math.min(...y);
        const bottom = Math.max(...y);
        const minimumPad = Math.max(60, Math.min(viewport.w, viewport.h) * 0.2);
        viewport.zoom = bound(Math.min((viewport.w - minimumPad) / (right - left || 1),
            (viewport.h - minimumPad) / (bottom - top || 1)), 1, maximum);
        viewport.left = viewport.w / 2 - (left + right) / 2 * viewport.zoom;
        viewport.top = viewport.h / 2 - (top + bottom) / 2 * viewport.zoom;
        paintViewport();
    }

    function bringPinIntoView(place) {
        const [x, y] = point(place);
        const localX = x / mapWidth * viewport.baseW * viewport.zoom;
        const localY = y / mapHeight * viewport.baseH * viewport.zoom;
        viewport.left = viewport.w / 2 - localX;
        viewport.top = viewport.h / 2 - localY;
        paintViewport();
    }

    function pin(place) {
        const [x, y] = point(place);
        const node = element('button', 'atlas-map-pin');
        node.type = 'button';
        node.dataset.place = place.id;
        node.dataset.kind = place.kind;
        if (place.status) node.dataset.restricted = 'true';
        if (y < 85) node.dataset.top = 'true';
        if (x < 87) node.dataset.edge = 'left';
        if (x > mapWidth - 87) node.dataset.edge = 'right';
        node.style.left = `${x / mapWidth * 100}%`;
        node.style.top = `${y / mapHeight * 100}%`;
        node.setAttribute('aria-label', [place.name, kindLabel[place.kind], place.status].filter(Boolean).join(', '));
        node.append(symbol(place.kind), element('span', 'atlas-map-pin-name', place.name));
        pinById.set(place.id, node);
        return node;
    }

    function renderList() {
        const prevScroll = list.scrollTop;
        rowById.clear();
        const fragment = document.createDocumentFragment();
        if (!visiblePlaces.length) {
            fragment.append(element('li', 'atlas-result-empty', '조건에 맞는 거점이 없습니다.'));
        }
        visiblePlaces.forEach(place => {
            const row = element('li');
            const button = element('button', 'atlas-result-button');
            button.type = 'button';
            button.dataset.place = place.id;
            const copy = element('span');
            copy.append(element('strong', '', place.name), element('small', '', regionText(place)));
            button.append(symbol(place.kind), copy);
            if (place.status) button.append(element('span', 'atlas-result-status', place.status));
            row.append(button);
            fragment.append(row);
            rowById.set(place.id, button);
        });
        list.replaceChildren(fragment);
        list.scrollTop = prevScroll;
        byId('atlas-result-count').textContent = `거점 ${visiblePlaces.length}곳`;
    }

    function renderSection() {
        const place = places.get(selection);
        for (const [id, button] of rowById) {
            button.setAttribute('aria-pressed', String(id === selection));
        }
        for (const [id, button] of pinById) {
            button.setAttribute('aria-pressed', String(id === selection));
            button.tabIndex = id === selection ? 0 : -1;
        }
        const figure = byId('atlas-record-figure');
        const image = byId('atlas-record-art');
        const status = byId('atlas-record-status');
        const more = byId('atlas-record-more');
        recordJump.hidden = !place;
        byId('atlas-map-hint').hidden = Boolean(place);
        byId('atlas-record-title').textContent = place?.name || '거점 기록';
        byId('atlas-record-region').textContent = place ? regionText(place) : '';
        byId('atlas-record-description').textContent = place?.description || '지도 또는 목록에서 거점을 선택하세요.';
        status.textContent = place?.status || '';
        status.hidden = !place?.status;
        figure.hidden = !place?.image;
        more.hidden = !place?.region;
        if (!place) return;

        recordJump.textContent = `${place.name} 기록 보기`;
        if (place.image) {
            image.src = place.image;
            image.alt = `${place.name} 전경`;
            byId('atlas-record-art-link').href = place.original || place.image;
        }
        if (place.region) {
            more.href = `codex.html?section=regions&entry=${encodeURIComponent(place.region)}`;
            more.textContent = `${regions.get(place.region)?.name || '지역'} 안내`;
        }
    }

    function replaceRoute() {
        const url = new URL(window.location.href);
        for (const [key, value] of Object.entries({place: selection, ...filters})) {
            if (value) url.searchParams.set(key, value);
            else url.searchParams.delete(key);
        }
        if (url.href === window.location.href) return;
        try {
            history.replaceState(null, '', url);
        } catch (error) {
            if (location.protocol !== 'file:') throw error;
        }
    }

    function refresh({frame = false, write = true} = {}) {
        const query = normalize(filters.query);
        visiblePlaces = atlas.places.filter(place => {
            return (!filters.region || placeRegions(place).includes(filters.region)) &&
                (!filters.kind || place.kind === filters.kind) &&
                (!query || normalize(`${place.name} ${regionText(place)} ${place.status || ''}`).includes(query));
        });
        const visibleIds = new Set(visiblePlaces.map(place => place.id));
        if (!visibleIds.has(selection)) selection = visiblePlaces[0]?.id || null;
        for (const [id, node] of pinById) node.hidden = !visibleIds.has(id);
        for (const button of kindFilter.querySelectorAll('button')) {
            button.setAttribute('aria-pressed', String(button.dataset.kind === filters.kind));
        }
        renderList();
        renderSection();
        if (frame && filters.region) {
            const regionalCenters = visiblePlaces.filter(place => place.region === filters.region);
            frameMap(regionalCenters.length ? regionalCenters : visiblePlaces, 2.6);
        } else if (selection && viewport.zoom > 1.01) {
            bringPinIntoView(places.get(selection));
        }
        if (write) replaceRoute();
    }

    function readRoute() {
        const query = new URLSearchParams(location.search);
        const region = query.get('region');
        const kind = query.get('kind');
        const place = query.get('place');
        filters.region = regions.has(region) ? region : '';
        filters.kind = Object.hasOwn(kindLabel, kind) ? kind : '';
        filters.query = (query.get('query') || '').slice(0, 90);
        selection = places.has(place) ? place : null;
        regionFilter.value = filters.region;
        search.value = filters.query;
        refresh({frame: !place, write: false});
        if (place && selection === place) {
            if (filters.region) frameMap(visiblePlaces, 2.6);
            else frameMap([places.get(place)], 2);
            bringPinIntoView(places.get(place));
        }
    }

    function activate(id, source) {
        if (!places.has(id)) return;
        selection = id;
        renderSection();
        replaceRoute();
        if (source === 'list') bringPinIntoView(places.get(id));
    }

    const pointerPosition = event => {
        const {left, top} = stage.getBoundingClientRect();
        return {x: event.clientX - left, y: event.clientY - top};
    };
    const activePointers = new Map();
    const fingers = () => {
        const [a, b] = activePointers.values();
        return {x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, space: Math.hypot(a.x - b.x, a.y - b.y)};
    };

    stage.addEventListener('pointerdown', event => {
        if (viewport.zoom <= 1.01 || event.button !== 0 || event.target.closest('button, a')) return;
        activePointers.set(event.pointerId, pointerPosition(event));
        stage.dataset.dragging = 'true';
        stage.setPointerCapture(event.pointerId);
    });

    stage.addEventListener('pointermove', event => {
        const old = activePointers.get(event.pointerId);
        if (!old) return;
        const previousPinch = activePointers.size === 2 ? fingers() : null;
        const next = pointerPosition(event);
        activePointers.set(event.pointerId, next);
        if (previousPinch?.space > 0) {
            const currentPinch = fingers();
            zoomTo(viewport.zoom * currentPinch.space / previousPinch.space, previousPinch.x, previousPinch.y);
            viewport.left += currentPinch.x - previousPinch.x;
            viewport.top += currentPinch.y - previousPinch.y;
        } else {
            viewport.left += next.x - old.x;
            viewport.top += next.y - old.y;
        }
        paintViewport();
    });

    for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
        stage.addEventListener(name, event => {
            activePointers.delete(event.pointerId);
            if (!activePointers.size) stage.dataset.dragging = 'false';
        });
    }

    stage.addEventListener('wheel', event => {
        if (!event.ctrlKey && !event.metaKey) return;
        event.preventDefault();
        const {x, y} = pointerPosition(event);
        zoomTo(viewport.zoom * (event.deltaY < 0 ? 1.14 : 0.88), x, y);
    }, {passive: false});

    function keyControls(event) {
        if (event.target.closest('button, a') || event.ctrlKey || event.metaKey || event.altKey) return;
        const distance = Math.max(30, Math.min(viewport.w, viewport.h) * 0.15);
        const directions = {ArrowLeft: [distance, 0], ArrowRight: [-distance, 0],
            ArrowUp: [0, distance], ArrowDown: [0, -distance]};
        const direction = directions[event.key];
        if (direction && viewport.zoom > 1.01) {
            viewport.left += direction[0];
            viewport.top += direction[1];
            paintViewport();
        } else if (['+', '='].includes(event.key)) {
            zoomTo(viewport.zoom * 1.34);
        } else if (['-', '−'].includes(event.key)) {
            zoomTo(viewport.zoom / 1.34);
        } else if (event.key === 'Home') {
            zoomTo(1);
        } else {
            return;
        }
        event.preventDefault();
    }

    for (const region of atlas.regions) {
        const option = element('option', '', region.name);
        option.value = region.id;
        regionFilter.append(option);
    }
    pinLayer.append(...atlas.places.map(pin));
    mapArt.src = atlas.mapImage;
    mapArt.width = mapWidth;
    mapArt.height = mapHeight;
    mapOriginal.href = atlas.mapOriginal || atlas.mapImage;
    mapArt.addEventListener('error', () => {
        byId('atlas-map-hint').hidden = false;
        byId('atlas-map-hint').textContent = '지도 이미지를 불러올 수 없습니다.';
    });

    stage.addEventListener('keydown', keyControls);
    zoomIn.addEventListener('click', () => zoomTo(viewport.zoom * 1.34));
    zoomOut.addEventListener('click', () => zoomTo(viewport.zoom / 1.34));
    resetView.addEventListener('click', () => zoomTo(1));
    list.addEventListener('click', event => {
        const button = event.target.closest('button[data-place]');
        if (button) {
            activate(button.dataset.place, 'list');
            record.focus();
        }
    });
    pinLayer.addEventListener('click', event => {
        const button = event.target.closest('button[data-place]');
        if (button) activate(button.dataset.place, 'pin');
    });
    regionFilter.addEventListener('change', () => {
        filters.region = regionFilter.value;
        if (!filters.region) zoomTo(1);
        refresh({frame: true});
        list.scrollTop = 0;
    });
    search.addEventListener('input', () => {
        filters.query = search.value;
        refresh();
        list.scrollTop = 0;
    });
    kindFilter.addEventListener('click', event => {
        const button = event.target.closest('button[data-kind]');
        if (!button) return;
        filters.kind = button.dataset.kind;
        refresh({frame: true});
        list.scrollTop = 0;
    });
    window.addEventListener('popstate', readRoute);
    new ResizeObserver(remeasure).observe(stage);
    remeasure();
    readRoute();
})();
