document.addEventListener("DOMContentLoaded", () => {
  const audios = Array.from(document.querySelectorAll("audio.archive-audio"));
  if (audios.length === 0) return;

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

  const usedIds = new Set();
  audios.forEach((audio, index) => {
    if (usedIds.has(audio.id)) {
      let suffix = index + 1;
      while (usedIds.has(`archive-audio-${suffix}`)) suffix++;
      audio.id = `archive-audio-${suffix}`;
    }
    if (!audio.id) audio.id = `archive-audio-${index + 1}`;
    usedIds.add(audio.id);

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
    controls.append(playButton, progress, audioTime);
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
      updatePlaybackState();
    });
    audio.addEventListener("timeupdate", updateProgress);
    audio.addEventListener("durationchange", updateProgress);
    audio.addEventListener("pause", updatePlaybackState);
    audio.addEventListener("ended", updatePlaybackState);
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
  });
});
