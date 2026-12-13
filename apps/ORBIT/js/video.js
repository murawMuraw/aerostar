/* =========================================
   ORBIT — NASA REAL CAMERA
   Official NASA ISS YouTube stream
   ========================================= */

const NASA_STREAM = {
  // Актуальный ID прямой трансляции NASA ISS (если перестанет работать — обновите на актуальный с канала NASA)
  videoId: "zY-ep8L9KGQ",
  url: "https://www.youtube.com/watch?v=zY-ep8L9KGQ"
};

let player = null;
let apiPromise = null;
let initialized = false;

let container = null;
let statusElement = null;
let statusTextElement = null;
let indicator = null;
let fullscreenButton = null;

function setStatus(message, state = "info") {
  if (statusElement) {
    statusElement.dataset.state = state;
  }
  if (statusTextElement) {
    statusTextElement.textContent = message;
  }
  if (indicator) {
    indicator.dataset.state = state;
  }
}

/* =========================================
   LOAD YOUTUBE IFRAME API
   ========================================= */

function loadYouTubeAPI() {
  if (window.YT && window.YT.Player) {
    return Promise.resolve(window.YT);
  }

  if (apiPromise) return apiPromise;

  apiPromise = new Promise((resolve, reject) => {
    const previousCallback = window.onYouTubeIframeAPIReady;

    window.onYouTubeIframeAPIReady = () => {
      if (typeof previousCallback === "function") {
        previousCallback();
      }
      resolve(window.YT);
    };

    let script = document.querySelector(
      'script[src="https://www.youtube.com/iframe_api"]'
    );

    if (!script) {
      script = document.createElement("script");
      script.src = "https://www.youtube.com/iframe_api";
      script.async = true;

      script.onerror = () => {
        apiPromise = null;
        reject(new Error("YouTube IFrame API failed to load"));
      };

      document.head.appendChild(script);
    }
  });

  return apiPromise;
}

/* =========================================
   PLAYER EVENTS
   ========================================= */

function onPlayerReady(event) {
  setStatus("NASA CAMERA CONNECTED", "success");

  event.target.mute();
  event.target.playVideo();

  const iframe = event.target.getIframe();
  if (iframe) {
    iframe.classList.add("nasa-video-frame");
    iframe.style.width = "100%";
    iframe.style.height = "100%";
    iframe.style.border = "0";
  }

  // Скрываем заглушку
  const placeholder = document.getElementById("nasa-video-placeholder");
  if (placeholder) {
    placeholder.style.display = "none";
  }
}

function onPlayerStateChange(event) {
  const states = window.YT.PlayerState;

  switch (event.data) {
    case states.PLAYING:
      setStatus("NASA VIDEO PLAYING", "success");
      break;
    case states.PAUSED:
      setStatus("VIDEO PAUSED", "info");
      break;
    case states.BUFFERING:
      setStatus("BUFFERING VIDEO...", "loading");
      break;
    case states.ENDED:
      setStatus("TRANSMISSION ENDED", "warning");
      break;
    case states.UNSTARTED:
      setStatus("WAITING FOR NASA VIDEO", "loading");
      break;
  }
}

function onPlayerError(event) {
  console.error("[ORBIT] YouTube player error:", event.data);

  const messages = {
    2: "INVALID VIDEO ID",
    5: "HTML5 PLAYER ERROR",
    100: "VIDEO NOT AVAILABLE",
    101: "EMBEDDING NOT ALLOWED",
    150: "EMBEDDING NOT ALLOWED",
    153: "PLAYER CONFIGURATION ERROR"
  };

  setStatus(messages[event.data] || "VIDEO CONNECTION ERROR", "error");
}

/* =========================================
   START PLAYER
   ========================================= */

async function startPlayer() {
  if (player) {
    player.playVideo();
    return;
  }

  setStatus("CONNECTING TO NASA...", "loading");

  try {
    const YT = await loadYouTubeAPI();

    const oldFrame = document.getElementById("nasa-video-frame");
    if (!oldFrame) {
      throw new Error("nasa-video-frame element not found");
    }

    const playerElement = document.createElement("div");
    playerElement.id = "nasa-youtube-player";

    oldFrame.replaceWith(playerElement);

    player = new YT.Player(playerElement, {
      videoId: NASA_STREAM.videoId,
      playerVars: {
        autoplay: 1,
        controls: 1,
        playsinline: 1,
        rel: 0,
        enablejsapi: 1,
        origin: window.location.origin
      },
      events: {
        onReady: onPlayerReady,
        onStateChange: onPlayerStateChange,
        onError: onPlayerError
      }
    });

  } catch (error) {
    console.error("[ORBIT] Video startup failed:", error);
    setStatus("UNABLE TO LOAD NASA VIDEO", "error");
  }
}

/* =========================================
   FULLSCREEN
   ========================================= */

async function toggleFullscreen() {
  try {
    if (!document.fullscreenElement) {
      await container.requestFullscreen();
    } else {
      await document.exitFullscreen();
    }
  } catch (error) {
    console.error("[ORBIT] Fullscreen error:", error);
  }
}

/* =========================================
   INITIALIZATION
   ========================================= */

function initializeVideo() {
  if (initialized) return;

  container = document.getElementById("nasa-video-container");
  statusElement = document.getElementById("video-status");
  statusTextElement = document.getElementById("video-status-text");
  indicator = document.getElementById("video-indicator");
  fullscreenButton = document.getElementById("btn-fullscreen");

  if (!container) {
    console.error("[ORBIT] NASA video container not found");
    return;
  }

  if (fullscreenButton) {
    fullscreenButton.addEventListener("click", toggleFullscreen);
  }

  setStatus("CONNECTING TO NASA CAMERA", "loading");

  initialized = true;

  startPlayer();

  console.info("[ORBIT] NASA camera initialized");
}

/* =========================================
   DESTROY
   ========================================= */

function destroyVideo() {
  if (player) {
    player.destroy();
    player = null;
  }

  if (fullscreenButton) {
    fullscreenButton.removeEventListener("click", toggleFullscreen);
  }

  setStatus("NASA CAMERA STOPPED", "info");

  initialized = false;

  console.info("[ORBIT] NASA camera stopped");
}
