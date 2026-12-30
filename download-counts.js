(() => {
  "use strict";
  const endpoint = "https://api.github.com/repos/hmm1211/github.io/releases";
  const cacheKey = "hmm1211/github.io:release-zip-counts:v2";
  const ttl = 60 * 60 * 1000;
  // Last verified totals if GitHub is unavailable on a first visit.
  const fallback = {
    date: "2026-12-25",
    counts: {
      "zoids-2-heric-vs-guylos": 0,
      "popn-music-portable": 84,
      "gekisou-tomarunner": 177,
      "lunatic-dawn-odyssey": 306,
      "suzuki-bakuhatsu": 16,
      "zoids-teikoku-vs-kyouwakoku": 22,
      "rampage-total-destruction": 12,
      "fear-effect-2-retro-helix": 221,
      "2do-aru-koto-wa-sando-r-trilogy": 119,
      "black-matrix-ii": 314,
      "umi-no-nushi-tsuri-takarajima-ni-mukatte": 228,
      "ring-of-red": 450,
      "antiphona-no-seikahime-tenshi-no-score-op-a": 275,
      "boku-to-maou": 90,
      "kawa-no-nushi-tsuri-hikyou-o-motomete": 23,
      "fear-effect": 25,
      "tenshi-no-present-marl-oukoku-monogatari": 99,
      "little-princess-marl-oukoku-no-ningyou-hime-2": 17,
      "yuusha-no-kuse-ni-namaikida": 11,
      "yuusha-no-kuse-ni-namaikida-3d": 7,
      "vampire-savior-the-lord-of-vampire": 5,
      "vampire-chronicle-for-matching-service": 7,
      "tondemo-crisis": 8,
      "syphon-filter": 4,
      "syphon-filter-2": 4,
      "sol-divide": 5,
      "shiritsu-justice-gakuen-legion-of-heroes": 8,
      "rent-a-hero-no-1": 7,
      "remote-control-dandy": 5,
      "nostalgeo-no-kaze": 5,
      "mugen-kouro": 6,
      "marl-oukoku-no-ningyouhime-the-adventure-of-puppet-princess": 11,
      "london-seirei-tanteidan": 5,
      "lego-marvel-super-heroes": 5,
      "kabu-trader-shun": 6,
      "guardian-heroes": 14,
      "global-force-shin-sentou-kokka": 6,
      "ghostbusters": 7,
      "gekitou-custom-robo": 6,
      "frame-gride": 6,
      "famicom-jump-ii": 7,
      "comic-party": 5,
      "choukou-senki-kikaioh-for-matching-service": 7,
      "chou-soujuu-mecha-mg": 5,
      "black-matrix": 20,
      "azito-2": 7,
      "akb1-149-ren-ai-sousenkyo": 6,
      "46-okunen-monogatari-harukanaru-eden-e": 28
    }
  };
  // All versions of a game share the tag prefix before "-kr-".
  const family = tag => tag.split("-kr-")[0];
  const formatter = new Intl.NumberFormat("ko-KR");
  let snapshot = fallback;
  let stale = false;
  try {
    const saved = JSON.parse(localStorage.getItem(cacheKey));
    if (saved?.counts && Number.isFinite(saved.time) && saved.time <= Date.now()) snapshot = saved;
  } catch { /* Storage may be disabled. */ }

  function update() {
    const note = document.querySelector("[data-count-note]");
    const asOf = stale ? " (" + snapshot.date + " 기준)" : "";
    if (note) note.textContent = "구버전을 포함한 GitHub 릴리스 ZIP 다운로드 횟수입니다. 사이트에서 직접 배포한 파일은 제외됩니다." + asOf;
    for (const el of document.querySelectorAll("[data-count-url]")) {
      const match = el.dataset.countUrl.match(/\/releases\/(?:download|tag)\/([^/]+)/);
      const key = match ? family(match[1]) : el.dataset.game;
      const count = snapshot.counts[key];
      const known = Number.isSafeInteger(count) && count >= 0;
      el.textContent = known ? "다운로드 " + formatter.format(count) + "회" : "다운로드 미집계";
      el.title = known ? "GitHub 릴리스 ZIP 합계 · 구버전 포함" + asOf : "집계할 수 있는 GitHub 릴리스 ZIP이 없습니다.";
      if (el.classList.contains("detail-count")) {
        const info = document.createElement("small");
        info.textContent = known ? "GitHub 릴리스 ZIP 합계 · 구버전 포함" + asOf : "사이트에서 직접 배포한 파일은 횟수를 집계할 수 없습니다.";
        el.appendChild(info);
      }
    }
  }

  async function refresh() {
    const counts = Object.create(null);
    const seen = new Set();
    for (let page = 1; ; page++) {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 12000);
      let releases;
      try {
        const response = await fetch(endpoint + "?per_page=100&page=" + page, {
          signal: controller.signal, credentials: "omit", referrerPolicy: "no-referrer"
        });
        if (!response.ok) throw new Error("GitHub " + response.status);
        releases = await response.json();
      } finally {
        clearTimeout(timer);
      }
      for (const release of releases) {
        if (release.draft || seen.has(release.tag_name)) continue;
        seen.add(release.tag_name);
        const key = family(release.tag_name);
        for (const file of release.assets) {
          if (file.state !== "uploaded" || !/\.zip$/i.test(file.name)) continue;
          if (!Number.isSafeInteger(file.download_count) || file.download_count < 0) throw new Error("Invalid count");
          counts[key] = (counts[key] || 0) + file.download_count;
        }
      }
      if (releases.length < 100) break;
    }
    if (!Object.keys(counts).length) throw new Error("No ZIP files");
    snapshot = { counts, time: Date.now(), date: new Date().toLocaleDateString("sv-SE", {timeZone: "Asia/Seoul"}) };
    try { localStorage.setItem(cacheKey, JSON.stringify(snapshot)); } catch { /* Optional cache. */ }
  }

  // The pre-form report #1 identifies Lunatic Dawn in its screenshot filename.
  function belongsToGame(item, repo, page, game) {
    if (item.pull_request) return false;
    const source = item.body?.match(/^-\s*\*\*게임\*\* .+?\((https?:\/\/[^)\s]+)\)/m);
    if (source) return source[1] === page;
    if (repo === "hmm1211/github.io" && item.number === 1) {
      return page.endsWith("/lunatic-dawn-odyssey.html");
    }
    return item.title.trim().startsWith("[" + game + "]");
  }

  async function loadReports(repo, game, signal) {
    const page = location.origin + location.pathname;
    const matches = new Map();
    for (let n = 1; ; n++) {
      const url = "https://api.github.com/repos/" + repo + "/issues?state=all&per_page=100&page=" + n;
      const res = await fetch(url, { signal, credentials: "omit", referrerPolicy: "no-referrer" });
      if (!res.ok) throw new Error("GitHub " + res.status);
      const items = await res.json();
      for (const item of items) {
        if (belongsToGame(item, repo, page, game)) matches.set(item.number, item);
      }
      if (items.length < 100) return Array.from(matches.values());
    }
  }

  function showReports(repo, game) {
    const dialog = document.createElement("dialog");
    dialog.className = "game-reports";
    dialog.setAttribute("aria-labelledby", "reports-heading");
    dialog.innerHTML = [
      '<header><h2 id="reports-heading">제보 목록</h2><form method="dialog"><button>닫기</button></form></header>',
      '<p class="reports-game"></p>',
      '<p role="status">제보를 불러오는 중입니다.</p>',
      '<ul></ul>'
    ].join("");
    dialog.querySelector(".reports-game").textContent = game;
    const status = dialog.querySelector('[role="status"]');
    const list = dialog.querySelector("ul");
    const controller = new AbortController();
    dialog.addEventListener("close", () => {
      controller.abort();
      dialog.remove();
    }, { once: true });
    document.body.appendChild(dialog);
    dialog.showModal();

    const timer = setTimeout(() => controller.abort(), 15000);
    loadReports(repo, game, controller.signal).then(items => {
      const open = items.filter(item => item.state === "open").length;
      status.textContent = items.length
        ? "전체 " + items.length + "건 · 진행 중 " + open + "건 · 종료 " + (items.length - open) + "건"
        : "아직 이 게임에 등록된 제보가 없습니다.";
      for (const item of items) {
        const row = document.createElement("li");
        const link = document.createElement("a");
        link.href = "https://github.com/" + repo + "/issues/" + item.number;
        link.target = "_blank";
        link.rel = "noopener noreferrer";
        link.title = "GitHub에서 제보 보기 (새 탭)";
        const info = document.createElement("span");
        const active = item.state === "open";
        info.className = active ? "is-open" : "is-closed";
        info.textContent = (active ? "진행 중" : "종료") + " · #" + item.number + " · " + item.created_at.slice(0, 10);
        link.append(info, item.title);
        row.appendChild(link);
        list.appendChild(row);
      }
    }).catch(() => {
      status.textContent = "GitHub에서 제보를 불러오지 못했습니다. 잠시 후 다시 시도해 주세요.";
    }).finally(() => clearTimeout(timer));
  }

  // Build the report from the visible game and its download, even if counts are offline.
  function addIssueLink(download) {
    const heading = document.getElementById("game-title");
    const release = download.href.match(/^https:\/\/github\.com\/([^/]+\/[^/]+)\/releases\/download\/([^/]+)\//);
    if (!heading || !release) return;

    const [, repo, tag] = release;
    const game = Array.from(heading.childNodes, node => node.textContent.trim()).filter(Boolean).join(" · ");
    const metadata = document.querySelector(".metadata")?.textContent.trim() || "";
    const version = metadata.match(/\b(?:v|beta)\d[\w.-]*$/i)?.[0]
      || tag.match(/\d{4}-\d{2}-\d{2}$/)?.[0].replaceAll("-", ".")
      || tag.split("-kr-").pop();

    const issue = new URL("https://github.com/" + repo + "/issues/new");
    issue.searchParams.set("title", "[" + game + "] " + version + " 오류 제보");
    issue.searchParams.set("body", [
      "- **게임** [" + game + "](" + location.origin + location.pathname + ")",
      "- **패치 버전** " + version,
      "- **실행 환경** <!-- 기기 또는 에뮬레이터 이름과 버전을 적어 주세요. -->",
      "",
      "### 어떤 문제가 발생했나요?",
      "",
      "",
      "### 어느 장면에서 어떤 순서로 진행했나요?",
      "",
      "",
      "<!-- 가능하면 스크린샷을 첨부해 주세요. 개인정보나 게임 원본 파일은 올리지 마세요. -->"
    ].join("\n"));

    const report = document.createElement("a");
    report.className = "report-issue";
    report.href = issue.href;
    report.target = "_blank";
    report.rel = "noopener noreferrer";
    report.textContent = "오류 제보";
    report.title = "GitHub에서 오류 제보하기 (새 탭)";
    report.setAttribute("aria-label", game + " 오류 제보 (GitHub, 새 탭)");
    const browse = document.createElement("button");
    browse.type = "button";
    browse.className = "browse-issues";
    browse.textContent = "제보 목록";
    browse.setAttribute("aria-haspopup", "dialog");
    browse.setAttribute("aria-label", game + " 제보 목록");
    browse.addEventListener("click", () => showReports(repo, game));
    download.after(report, browse);
  }

  const link = document.querySelector(".actions .download");
  if (link) {
    addIssueLink(link);
    const counter = document.createElement("div");
    counter.className = "detail-count";
    counter.dataset.countUrl = link.href;
    counter.dataset.game = location.pathname.split("/").pop().replace(/\.html$/, "");
    link.parentElement.appendChild(counter);
  }
  window.updateDownloadCounts = update;
  update();
  if (!snapshot.time || Date.now() - snapshot.time >= ttl) {
    refresh().catch(() => { stale = true; }).then(update);
  }
})();
