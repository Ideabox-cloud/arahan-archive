(() => {
  const page = document.querySelector(".reader-page");
  if (!page) return;

  const book = page.querySelector(".reader-book");
  const chapters = [...book.querySelectorAll(".reader-chapter")];
  const links = [...page.querySelectorAll(".reader-contents ol a")];
  const indicator = page.querySelector(".reader-progress");
  const progress = page.querySelector("#reader-progress");
  const percentage = page.querySelector("#reader-percentage");
  const siteHeader = document.querySelector("[data-site-header]");

  let active = -1;
  let previousPercentage = -1;
  let animationFrame;
  let headerHeight = 0;

  function updateReadingState() {
    animationFrame = undefined;
    const viewportHeight = window.innerHeight;
    const { top, bottom, height } = book.getBoundingClientRect();
    const readableHeight = Math.max(1, viewportHeight - headerHeight);
    const distanceRead = Math.max(0, headerHeight - top);
    const scrollableHeight = Math.max(1, height - readableHeight);
    const ratio = bottom <= viewportHeight ? 1 : Math.min(1, distanceRead / scrollableHeight);
    const currentPercentage = Math.round(ratio * 100);
    const markerLine = headerHeight + Math.min(155, readableHeight * .21);
    let current = -1;

    for (let index = 0; index < chapters.length; index += 1) {
      if (chapters[index].getBoundingClientRect().top > markerLine) break;
      current = index;
    }

    if (current !== active) {
      links[active]?.removeAttribute("aria-current");
      links[current]?.setAttribute("aria-current", "location");
      active = current;
    }

    if (currentPercentage !== previousPercentage) {
      progress.value = currentPercentage;
      percentage.textContent = `${currentPercentage}%`;
      previousPercentage = currentPercentage;
    }
  }

  function scheduleUpdate() {
    if (animationFrame === undefined) animationFrame = requestAnimationFrame(updateReadingState);
  }

  function measureHeader() {
    if (siteHeader) {
      const measuredHeight = siteHeader.getBoundingClientRect().height;
      headerHeight = Math.ceil(measuredHeight);
      page.style.setProperty("--site-header-height", `${headerHeight}px`);
    }
    scheduleUpdate();
  }

  indicator.hidden = false;
  window.addEventListener("scroll", scheduleUpdate, { passive: true });
  window.addEventListener("hashchange", scheduleUpdate);
  window.addEventListener("resize", measureHeader, { passive: true });
  if (window.ResizeObserver) {
    const observer = new ResizeObserver(measureHeader);
    observer.observe(book);
    if (siteHeader) observer.observe(siteHeader);
  }
  measureHeader();
})();
