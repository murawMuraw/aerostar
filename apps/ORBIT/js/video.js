
/* =========================================
   ORBIT — NASA REAL CAMERA
   Official ISS external HD camera
   YouTube IFrame Player API
   ========================================= */

const NASA_STREAM = {
  videoId: "1NnJYU17ulc",
  url: "https://www.youtube.com/watch?v=1NnJYU17ulc"
};

let player = null;
let apiPromise = null;
let initialized = false;

/* =========================================
   DOM ELEMENTS
   ========================================= */

let container = null;
let playButton = null;
let statusElement = null;
let fallbackLink = null;

function setStatus(message, state = "info") {
  if (!statusElement) return;

  statusElement.textContent = message;
  statusElement.dataset.state = state;
}

/* =========================================
   LOAD YOUTUBE API
   ========================================= */

function loadYouTubeAPI() {
  if (window.YT?.Player) {
    return Promise.resolve(window.YT);
  }

  if (apiPromise) {
    return apiPromise;
  }

  apiPromise = new Promise((resolve, reject) => {
    const previousCallback =
      window.onYouTubeIframeAPIReady;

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

      script.src =
        "https://www.youtube.com/iframe_api";

      script.async = true;

      script.onerror = () => {
        apiPromise = null;
        reject(new Error("YouTube API loading failed"));
      };

      document.head.appendChild(script);
    }
  });

  return apiPromise;
}

/* =========================================
   PLAYER EVENTS
   ========================================= */

function handlePlayerReady(event) {
  setStatus("NASA CAMERA READY", "success");

  if (playButton) {
    playButton.textContent = "PLAY";
    playButton.disabled = false;
  }
}

function handlePlayerStateChange(event) {
  const YT = window.YT;

  switch (event.data) {
    case YT.PlayerState.PLAYING:
      setStatus("NASA LIVE CAMERA", "success");
      break;

    case YT.PlayerState.PAUSED:
      setStatus("VIDEO PAUSED", "info");
      break;

    case YT.PlayerState.BUFFERING:
      setStatus("BUFFERING VIDEO...", "loading");
      break;

    case YT.PlayerState.ENDED:
      setStatus("TRANSMISSION ENDED", "warning");
      break;

    case YT.PlayerState.UNSTARTED:
      setStatus("WAITING FOR NASA VIDEO", "loading");
      break;
  }
}

function handlePlayerError(event) {
  console.error("[ORBIT] NASA video error:", event.data);

  const messages = {
    2: "INVALID VIDEO ID",
    5: "HTML5 PLAYER ERROR",
    100: "VIDEO NOT AVAILABLE",
    101: "EMBEDDING NOT ALLOWED",
    150: "EMBEDDING NOT ALLOWED",
    153: "PLAYER CONFIGURATION ERROR"
  };

  const message =
    messages[event.data] || "VIDEO CONNECTION ERROR";

  setStatus(message, "error");

  if (fallbackLink) {
    fallbackLink.hidden = false;
  }

  if (playButton) {
    playButton.disabled = false;
    playButton.textContent = "RETRY";
  }
}

/* =========================================
   CREATE PLAYER
   ========================================= */

async function startPlayer() {
  if (player) {
    player.playVideo();
    return;
  }

  if (!container) return;

  playButton.disabled = true;
  setStatus("CONNECTING TO NASA...", "loading");

  try {
    const YT = await loadYouTubeAPI();

    // YouTube replaces this element with its iframe.
    container.innerHTML = "";

    const playerElement = document.createElement("div");
    playerElement.id = "nasa-youtube-player";

    container.appendChild(playerElement);

    player = new YT.Player("nasa-youtube-player", {
      width: "100%",
      height: "100%",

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
        onReady: handlePlayerReady,
        onStateChange: handlePlayerStateChange,
        onError: handlePlayerError
      }
    });

    if (fallbackLink) {
      fallbackLink.hidden = true;
    }

  } catch (error) {
    console.error("[ORBIT] Video startup failed:", error);

    setStatus("UNABLE TO LOAD YOUTUBE PLAYER", "error");

    playButton.disabled = false;
    playButton.textContent = "RETRY";

    if (fallbackLink) {
      fallbackLink.hidden = false;
    }
  }
}

/* =========================================
   INITIALIZATION
   ========================================= */

export function initializeVideo(options = {}) {
  if (initialized) return;

  container = document.getElementById(
    options.containerId || "nasa-video-container"
  );

  playButton = document.getElementById(
    options.playButtonId || "nasa-play-button"
  );

  statusElement = document.getElementById(
    options.statusId || "video-status"
  );

  fallbackLink = document.getElementById(
    options.fallbackLinkId || "nasa-video-link"
  );

  if (!container) {
    throw new Error(
      "[ORBIT] NASA video container not found"
    );
  }

  if (!playButton) {
    throw new Error(
      "[ORBIT] NASA play button not found"
    );
  }

  if (fallbackLink) {
    fallbackLink.href = NASA_STREAM.url;
    fallbackLink.hidden = true;
  }

  playButton.addEventListener("click", startPlayer);

  setStatus("NASA CAMERA STANDBY", "info");

  initialized = true;

  console.info("[ORBIT] NASA camera module initialized");
}

/* =========================================
   DESTROY PLAYER
   ========================================= */

export function destroyVideo() {
  if (player) {
    player.destroy();
    player = null;
  }

  if (container) {
    container.innerHTML = "";
  }

  if (playButton) {
    playButton.disabled = false;
    playButton.textContent = "PLAY";
  }

  setStatus("NASA CAMERA STANDBY", "info");

  initialized = false;

  console.info("[ORBIT] NASA camera stopped");
}
