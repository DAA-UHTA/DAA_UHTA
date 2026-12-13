(() => {
  "use strict";

  const UKHTA_OFFSET_HOURS = 3;
  const ZOOM_URL = "https://us02web.zoom.us/j/5810417132?pwd=YUd3dExpTjlDbWpnYy9WT0FSNWtmZz09";
  const DAY_NAMES = ["воскресенье", "понедельник", "вторник", "среда", "четверг", "пятница", "суббота"];

  const timerDate = document.getElementById("timer-date");
  const timerValue = document.getElementById("timer-value");
  const timerNote = document.getElementById("timer-note");
  const meetingStatus = document.getElementById("meeting-status");
  const meetingStatusText = document.getElementById("meeting-status-text");
  const meetingFormat = document.getElementById("meeting-format");
  const meetingJoin = document.getElementById("meeting-join");

  if (!timerDate || !timerValue || !timerNote) return;

  const rows = Array.from(document.querySelectorAll(".meeting-row[data-day]"));
  const meetings = rows
    .map((row) => ({
      day: Number(row.dataset.day),
      time: row.dataset.time || "",
      mode: row.dataset.mode === "online" ? "online" : "offline",
      duration: Number(row.dataset.duration) || 60,
      row
    }))
    .filter((meeting) => Number.isInteger(meeting.day) && /^\d{2}:\d{2}$/.test(meeting.time));

  if (!meetings.length) return;

  function pad(value) {
    return String(value).padStart(2, "0");
  }

  function capitalize(value) {
    return value.charAt(0).toUpperCase() + value.slice(1);
  }

  function getUkhtaParts(date) {
    const local = new Date(date.getTime() + UKHTA_OFFSET_HOURS * 60 * 60 * 1000);
    return {
      year: local.getUTCFullYear(),
      month: local.getUTCMonth(),
      date: local.getUTCDate(),
      weekday: local.getUTCDay()
    };
  }

  function meetingStartUtc(year, month, date, hours, minutes) {
    return new Date(Date.UTC(year, month, date, hours - UKHTA_OFFSET_HOURS, minutes));
  }

  function getNextMeeting(now = new Date()) {
    const base = getUkhtaParts(now);
    let best = null;

    for (let offset = 0; offset < 14; offset += 1) {
      const candidateDate = new Date(Date.UTC(base.year, base.month, base.date + offset));
      const weekday = candidateDate.getUTCDay();

      for (const meeting of meetings) {
        if (meeting.day !== weekday) continue;

        const [hours, minutes] = meeting.time.split(":").map(Number);
        const start = meetingStartUtc(
          candidateDate.getUTCFullYear(),
          candidateDate.getUTCMonth(),
          candidateDate.getUTCDate(),
          hours,
          minutes
        );
        const end = new Date(start.getTime() + meeting.duration * 60 * 1000);

        if (end > now && (!best || start < best.start)) {
          best = {
            ...meeting,
            start,
            end,
            ongoing: start <= now && now < end
          };
        }
      }
    }

    return best;
  }

  function formatCountdown(milliseconds) {
    const total = Math.max(0, Math.floor(milliseconds / 1000));
    const days = Math.floor(total / 86400);
    const hours = Math.floor((total % 86400) / 3600);
    const minutes = Math.floor((total % 3600) / 60);
    const seconds = total % 60;

    if (days > 0) {
      return `${days} д ${pad(hours)}:${pad(minutes)}`;
    }
    if (hours > 0) {
      return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
    }
    return `${pad(minutes)}:${pad(seconds)}`;
  }

  function formatMeetingDate(meeting, now) {
    const start = getUkhtaParts(meeting.start);
    const today = getUkhtaParts(now);
    const startDay = Date.UTC(start.year, start.month, start.date);
    const todayDay = Date.UTC(today.year, today.month, today.date);
    const dayDifference = Math.round((startDay - todayDay) / 86400000);

    let dayLabel;
    if (dayDifference === 0) {
      dayLabel = "Сегодня";
    } else if (dayDifference === 1) {
      dayLabel = "Завтра";
    } else {
      dayLabel = capitalize(DAY_NAMES[start.weekday]);
    }

    const modeLabel = meeting.mode === "online" ? "онлайн" : "очно";
    return `${dayLabel}, ${meeting.time} · ${modeLabel}`;
  }

  let lastMode = null;
  let lastFormat = null;

  function updateJoinLink(mode) {
    if (!meetingJoin) return;

    if (mode === "online") {
      meetingJoin.href = ZOOM_URL;
      meetingJoin.target = "_blank";
      meetingJoin.rel = "noopener noreferrer";
      meetingJoin.innerHTML = 'Подключиться в Zoom <svg class="icon" aria-hidden="true"><use href="#i-external"></use></svg>';
    } else {
      meetingJoin.href = "#location";
      meetingJoin.removeAttribute("target");
      meetingJoin.removeAttribute("rel");
      meetingJoin.innerHTML = 'Как найти <svg class="icon" aria-hidden="true"><use href="#i-arrow-right"></use></svg>';
    }
  }

  function update() {
    const now = new Date();
    const next = getNextMeeting(now);

    if (!next) {
      timerDate.textContent = "Расписание уточняется";
      timerValue.textContent = "—";
      timerNote.textContent = "позвоните или напишите в MAX";
      return;
    }

    const isLive = Boolean(next.ongoing);

    timerDate.textContent = formatMeetingDate(next, now);
    timerValue.textContent = isLive ? "Сейчас" : formatCountdown(next.start.getTime() - now.getTime());
    timerValue.classList.toggle("is-live", isLive);
    timerNote.textContent = isLive
      ? `идёт собрание · до окончания ${formatCountdown(next.end.getTime() - now.getTime())}`
      : next.mode === "online"
        ? "до онлайн-собрания"
        : "до начала собрания";

    if (meetingStatusText) {
      meetingStatusText.textContent = isLive
        ? "идёт сейчас"
        : next.mode === "online"
          ? "онлайн"
          : "по времени Ухты";
    }
    if (meetingStatus) {
      meetingStatus.classList.toggle("is-live", isLive);
    }

    if (lastFormat !== next.mode) {
      if (meetingFormat) {
        meetingFormat.textContent = next.mode === "online"
          ? "онлайн · 1 час"
          : "очно · 1 час";
      }
      lastFormat = next.mode;
    }

    if (lastMode !== next.mode) {
      updateJoinLink(next.mode);
      lastMode = next.mode;
    }

    for (const row of rows) {
      row.classList.toggle("is-next", Number(row.dataset.day) === next.day);
    }
  }

  update();
  window.setInterval(update, 1000);

  document.addEventListener("visibilitychange", () => {
    if (!document.hidden) update();
  });

  /* Lazily load the Yandex map only after an explicit click. */
  const mapButton = document.getElementById("show-map");
  const mapFrame = document.getElementById("map-frame");

  if (mapButton && mapFrame) {
    mapButton.addEventListener("click", () => {
      const isOpen = mapButton.getAttribute("aria-expanded") === "true";

      if (isOpen) {
        mapFrame.replaceChildren();
        mapFrame.hidden = true;
        mapButton.setAttribute("aria-expanded", "false");
        mapButton.textContent = "Показать карту";
        return;
      }

      const src = mapButton.dataset.mapSrc;
      if (!src) return;

      const iframe = document.createElement("iframe");
      iframe.title = "Карта: Ухта, улица Ленина, 8";
      iframe.src = src;
      iframe.loading = "lazy";
      iframe.referrerPolicy = "no-referrer-when-downgrade";
      iframe.allowFullscreen = true;

      mapFrame.replaceChildren(iframe);
      mapFrame.hidden = false;
      mapButton.setAttribute("aria-expanded", "true");
      mapButton.textContent = "Скрыть карту";

      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      mapFrame.scrollIntoView({
        behavior: reduceMotion ? "auto" : "smooth",
        block: "center"
      });
    });
  }

  /* Mobile menu: close after navigation, click outside, or Escape. */
  const mobileMenu = document.querySelector(".mobile-menu");

  if (mobileMenu) {
    mobileMenu.querySelectorAll("a").forEach((link) => {
      link.addEventListener("click", () => {
        mobileMenu.removeAttribute("open");
      });
    });

    document.addEventListener("click", (event) => {
      if (mobileMenu.open && event.target instanceof Node && !mobileMenu.contains(event.target)) {
        mobileMenu.removeAttribute("open");
      }
    });

    document.addEventListener("keydown", (event) => {
      if (event.key === "Escape" && mobileMenu.open) {
        mobileMenu.removeAttribute("open");
        const summary = mobileMenu.querySelector("summary");
        if (summary) summary.focus();
      }
    });
  }

  /* Phone links: keep tel: on mobile, but give desktop users a visible fallback. */
  const phoneToast = document.getElementById("phone-toast");
  let phoneToastTimer = 0;
  const phoneText = "8 (904) 270-48-17";

  document.querySelectorAll('a[href^="tel:"]').forEach((link) => {
    link.addEventListener("click", () => {
      if (phoneToast) {
        phoneToast.textContent = `Номер: ${phoneText}. Если звонок не начался, наберите его вручную.`;
        phoneToast.classList.add("is-visible");
        window.clearTimeout(phoneToastTimer);
        phoneToastTimer = window.setTimeout(() => {
          phoneToast.classList.remove("is-visible");
        }, 5000);
      }

      if (navigator.clipboard && window.isSecureContext) {
        navigator.clipboard.writeText(phoneText).catch(() => {});
      }
    });
  });

  /* Tiny test hook, enabled only with ?debug=1. */
  if (new URLSearchParams(window.location.search).has("debug")) {
    window.__meetingDebug = {
      meetings,
      getUkhtaParts,
      getNextMeeting,
      formatCountdown,
      formatMeetingDate
    };
  }
})();
