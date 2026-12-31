document.addEventListener("DOMContentLoaded", () => {
  const initialDocumentTitle = document.title;
  const language = localStorage.getItem("lang");
  const isKorean = language === "ko";
  /*
  const globalVolume = document.querySelector(".archive-audio-volume");
  if (!(globalVolume instanceof HTMLInputElement)) {
    throw new Error("Global audio volume control is missing.");
  }
  globalVolume.setAttribute("aria-label", isKorean ? "음량" : "Volume");
  audios.forEach((audio) => {
    audio.volume = Number(globalVolume.value) / 100;
  });
  globalVolume.addEventListener("input", () => {
    const volume = Number(globalVolume.value) / 100;
    audios.forEach((audio) => {
      audio.volume = volume;
    });
  });
  */

  const formatTime = (seconds) => {
    if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
    const wholeSeconds = Math.floor(seconds);
    const hours = Math.floor(wholeSeconds / 3600);
    const minutes = Math.floor((wholeSeconds % 3600) / 60);
    const remainingSeconds = String(wholeSeconds % 60).padStart(2, "0");
    return hours > 0
      ? `${hours}:${String(minutes).padStart(2, "0")}:${remainingSeconds}`
      : `${minutes}:${remainingSeconds}`;
  };

  const audios = new Set();
  const usedIds = new Set();
  const initializeAudio = (audio, index) => {
    if (audio.dataset.archiveAudioInitialized === "true") return;
    audio.dataset.archiveAudioInitialized = "true";
    audios.add(audio);

    if (usedIds.has(audio.id)) {
      let suffix = index + 1;
      while (usedIds.has(`archive-audio-${suffix}`)) suffix++;
      audio.id = `archive-audio-${suffix}`;
    }
    if (!audio.id) audio.id = `archive-audio-${index + 1}`;
    usedIds.add(audio.id);
    audio.removeAttribute("controls");

    const player = document.createElement("div");
    player.className = "archive-audio-player";
    player.setAttribute("role", "group");
    player.setAttribute("aria-label", isKorean ? "오디오 플레이어" : "Audio player");

    const title = document.createElement("span");
    title.className = "archive-audio-title";
    title.textContent = isKorean
      ? audio.dataset.audioTitleKo || audio.dataset.audioTitle || ""
      : audio.dataset.audioTitle || "";

    const playButton = document.createElement("button");
    playButton.className = "archive-audio-play";
    playButton.type = "button";
    playButton.setAttribute("aria-label", isKorean ? "재생" : "Play");
    playButton.setAttribute("aria-controls", audio.id);

    const icon = document.createElement("span");
    icon.className = "archive-audio-icon";
    icon.setAttribute("aria-hidden", "true");
    playButton.append(icon);

    const repeatButton = document.createElement("button");
    repeatButton.className = "archive-audio-repeat";
    repeatButton.type = "button";
    repeatButton.setAttribute("aria-label", isKorean ? "반복 재생 켜기" : "Enable repeat");
    repeatButton.setAttribute("aria-pressed", String(audio.loop));
    repeatButton.setAttribute("aria-controls", audio.id);

    const repeatIcon = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    repeatIcon.setAttribute("viewBox", "0 0 24 24");
    repeatIcon.setAttribute("aria-hidden", "true");
    const repeatPath = document.createElementNS("http://www.w3.org/2000/svg", "path");
    repeatPath.setAttribute(
      "d",
      "M17 2l4 4-4 4M3 11V9a4 4 0 0 1 4-4h14M7 22l-4-4 4-4m14-1v2a4 4 0 0 1-4 4H3"
    );
    repeatPath.setAttribute("fill", "none");
    repeatPath.setAttribute("stroke", "currentColor");
    repeatPath.setAttribute("stroke-linecap", "round");
    repeatPath.setAttribute("stroke-linejoin", "round");
    repeatPath.setAttribute("stroke-width", "1.8");
    repeatIcon.append(repeatPath);
    repeatButton.append(repeatIcon);
    repeatButton.classList.toggle("is-active", audio.loop);

    const progress = document.createElement("input");
    progress.className = "archive-audio-progress";
    progress.type = "range";
    progress.min = "0";
    progress.max = "1000";
    progress.value = "0";
    progress.step = "1";
    progress.setAttribute("aria-label", isKorean ? "재생 위치" : "Playback position");
    progress.setAttribute("aria-valuetext", "0:00");

    const audioTime = document.createElement("span");
    audioTime.className = "archive-audio-time";
    audioTime.setAttribute("aria-hidden", "true");
    const currentTime = document.createElement("span");
    currentTime.className = "archive-audio-current";
    currentTime.textContent = "0:00";
    const separator = document.createElement("span");
    separator.className = "archive-audio-separator";
    separator.textContent = "/";
    const duration = document.createElement("span");
    duration.className = "archive-audio-duration";
    duration.textContent = "0:00";
    audioTime.append(currentTime, separator, duration);

    const status = document.createElement("span");
    status.className = "archive-audio-status";
    status.setAttribute("role", "status");
    status.setAttribute("aria-live", "polite");

    const controls = document.createElement("div");
    controls.className = "archive-audio-controls";
    controls.append(playButton, repeatButton, progress, audioTime);
    player.append(title, controls, status);
    audio.before(player);

    const updatePlaybackState = () => {
      const isPlaying = !audio.paused && !audio.ended;
      icon.classList.toggle("is-playing", isPlaying);
      playButton.setAttribute(
        "aria-label",
        isPlaying
          ? (isKorean ? "일시 정지" : "Pause")
          : (isKorean ? "재생" : "Play")
      );
    };

    const updateProgress = () => {
      const hasDuration = Number.isFinite(audio.duration) && audio.duration > 0;
      const percentage = hasDuration ? (audio.currentTime / audio.duration) * 100 : 0;
      progress.value = String(Math.round(percentage * 10));
      progress.disabled = !hasDuration;
      progress.setAttribute("aria-valuetext", formatTime(audio.currentTime));
      currentTime.textContent = formatTime(audio.currentTime);
      duration.textContent = formatTime(audio.duration);
    };

    const updateMediaMetadata = () => {
      const trackTitle = audio.dataset.audioTitle || title.textContent.trim();
      const mediaTitle = `${trackTitle} | HANSANHHA`;
      document.title = mediaTitle;

      if (!("mediaSession" in navigator) || !navigator.mediaSession) return;
      if (typeof MediaMetadata !== "undefined") {
        navigator.mediaSession.metadata = new MediaMetadata({ title: mediaTitle });
      }
      navigator.mediaSession.playbackState = "playing";
    };

    const restoreDocumentTitle = () => {
      if (Array.from(audios).some((otherAudio) => !otherAudio.paused && !otherAudio.ended)) return;
      document.title = initialDocumentTitle;
      if ("mediaSession" in navigator && navigator.mediaSession) {
        navigator.mediaSession.playbackState = "paused";
      }
    };

    playButton.addEventListener("click", () => {
      status.textContent = "";
      if (audio.paused) {
        audios.forEach((otherAudio) => {
          if (otherAudio !== audio) otherAudio.pause();
        });
        audio.play().catch(() => {
          updatePlaybackState();
          status.textContent = isKorean
            ? "재생을 시작하지 못했습니다."
            : "Cannot play the music.";
        });
      } else {
        audio.pause();
      }
    });

    repeatButton.addEventListener("click", () => {
      audio.loop = !audio.loop;
      repeatButton.classList.toggle("is-active", audio.loop);
      repeatButton.setAttribute("aria-pressed", String(audio.loop));
      repeatButton.setAttribute(
        "aria-label",
        audio.loop
          ? (isKorean ? "반복 재생 끄기" : "Disable repeat")
          : (isKorean ? "반복 재생 켜기" : "Enable repeat")
      );
    });

    progress.addEventListener("input", () => {
      if (Number.isFinite(audio.duration) && audio.duration > 0) {
        audio.currentTime = (Number(progress.value) / 1000) * audio.duration;
      }
    });

    /*
    audio.addEventListener("volumechange", () => {
      globalVolume.value = String(Math.round(audio.volume * 100));
    });
    */

    audio.addEventListener("play", () => {
      audios.forEach((otherAudio) => {
        if (otherAudio !== audio) otherAudio.pause();
      });
      updateMediaMetadata();
      updatePlaybackState();
    });
    audio.addEventListener("timeupdate", updateProgress);
    audio.addEventListener("durationchange", updateProgress);
    audio.addEventListener("pause", () => {
      updatePlaybackState();
      restoreDocumentTitle();
    });
    audio.addEventListener("ended", () => {
      updatePlaybackState();
      restoreDocumentTitle();
    });
    audio.addEventListener("error", () => {
      status.textContent = isKorean
        ? "오디오를 불러오지 못했습니다."
        : "Failed to load the music.";
    });

    const fontSize = Number.parseInt(localStorage.getItem("fontSize"), 10);
    if (Number.isFinite(fontSize)) audioTime.style.fontSize = `${fontSize - 1}px`;

    updateProgress();
    updatePlaybackState();
    audio.classList.add("is-enhanced");
    player.classList.add("is-ready");
  };

  const initializeAddedAudios = (node) => {
    if (node instanceof HTMLAudioElement && node.matches("audio.archive-audio")) {
      initializeAudio(node, usedIds.size);
    }
    node.querySelectorAll?.("audio.archive-audio").forEach((audio) => {
      initializeAudio(audio, usedIds.size);
    });
  };

  initializeAddedAudios(document);
  new MutationObserver((mutations) => {
    mutations.forEach((mutation) => {
      mutation.addedNodes.forEach(initializeAddedAudios);
    });
  }).observe(document.body, { childList: true, subtree: true });
});
