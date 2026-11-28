(() => {
  const game = 'https://caveduck.io/ko/characters/401f733a-0a92-483c-96b9-c44bfffbd63c';
  const navigation = [
    ['home', 'index.html', '개요'],
    ['prologue', 'prologue.html', '프롤로그'],
    ['map', 'map.html', '월드맵'],
    ['characters', 'characters.html', '인물록'],
    ['codex', 'codex.html', '설정 자료'],
  ];
  const current = document.body.dataset.page;
  const header = document.querySelector('[data-site-header]');
  const footer = document.querySelector('[data-site-footer]');
  const main = document.querySelector('main');

  if (main && !main.id) main.id = 'main';
  if (header) {
    header.classList.add('site-header');
    header.innerHTML = '<a class="skip-link" href="#' + (main?.id || 'main') + '">본문 바로가기</a>' +
      '<div class="wrap nav-shell">' +
      '<a class="wordmark" href="index.html"><span class="brand-glyph" aria-hidden="true"><span>A</span></span>아라한 아카이브</a>' +
      '<button class="nav-toggle" type="button" aria-controls="archive-navigation" aria-expanded="false">메뉴</button>' +
      '<nav class="primary-nav" id="archive-navigation" aria-label="주 메뉴">' +
      navigation.map(([key, href, label]) => '<a href="' + href + '"' +
        (key === current ? ' aria-current="page"' : '') + '>' + label + '</a>').join('') +
      '</nav><a class="return-game" href="' + game + '">케이브덕 작품</a></div>';
    const toggle = header.querySelector('.nav-toggle');
    const menu = header.querySelector('.primary-nav');
    function setMenu(open) {
      menu.dataset.open = String(open);
      toggle.setAttribute('aria-expanded', String(open));
    }
    toggle.addEventListener('click', () => setMenu(toggle.getAttribute('aria-expanded') !== 'true'));
    header.addEventListener('keydown', (event) => {
      if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
        setMenu(false);
        toggle.focus();
      }
    });
  }
  if (footer) {
    footer.classList.add('site-footer');
    footer.innerHTML = '<div class="wrap footer-shell"><div><strong>아라한 아카이브</strong><p>IDEABOX</p></div>' +
      '<nav class="footer-links" aria-label="하단 메뉴">' +
      '<a href="codex.html?section=author">작가의 말</a>' +
      '<a href="' + game + '">케이브덕에서 작품 보기</a></nav>' +
      '<p class="footer-credit">제목 서체 <a href="https://www.gg.go.kr/contents/contents.do?ciIdx=679&amp;menuId=2457">경기도 경기천년바탕</a></p></div>';
  }
})();
