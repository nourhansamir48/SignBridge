const themeBtn = document.getElementById("themeBtn");
const themeIcon = document.getElementById("themeIcon");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const clearBtn = document.getElementById("clearBtn");
const copyBtn = document.getElementById("copyBtn");
const editBtn = document.getElementById("editBtn");
const editText = document.getElementById("editText");
const downloadBtn = document.getElementById("downloadBtn");
const fullscreenBtn = document.getElementById("fullscreenBtn");
const increaseFont = document.getElementById("increaseFont");
const decreaseFont = document.getElementById("decreaseFont");
const fontSize = document.getElementById("fontSize");
const wordCount = document.getElementById("wordCount");
const transcript = document.getElementById("transcript");
const language = document.getElementById("language");
const statusElement = document.getElementById("status");
const statusText = document.getElementById("statusText");
const message = document.getElementById("message");
const transcriptionCard = document.getElementById("transcriptionCard");
const waveform = document.getElementById("waveform");
const recordingTime = document.getElementById("recordingTime");
const menuBtn = document.getElementById("menuBtn");
const sidebar = document.getElementById("sidebar");
const pageName = document.getElementById("pageName");
const navLinks = document.querySelectorAll(".nav-link");

let recognition = null;
let isListening = false;
let shouldListen = false;
let recognitionError = false;
let isEditing = false;
let isStopping = false;
let finalTranscript = "";
let currentFontSize = 20;
let restartTimer = null;
let restartAttempts = 0;
let recordingStartedAt = null;
let timerInterval = null;

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

function savePreference(key, value) {
  try {
    localStorage.setItem(key, value);
  } catch (error) {
    console.warn("Preference could not be saved.");
  }
}

function getPreference(key) {
  try {
    return localStorage.getItem(key);
  } catch (error) {
    return null;
  }
}

function applyTheme(isDarkMode) {
  document.body.classList.toggle("dark-mode", isDarkMode);

  themeIcon.setAttribute("href", isDarkMode ? "#i-sun" : "#i-moon");

  themeBtn.setAttribute("aria-pressed", String(isDarkMode));

  themeBtn.title = isDarkMode ? "Switch to light mode" : "Switch to dark mode";
}

function toggleTheme() {
  const isDarkMode = !document.body.classList.contains("dark-mode");

  applyTheme(isDarkMode);

  savePreference("theme", isDarkMode ? "dark" : "light");
}

function updateFontSize() {
  transcript.style.fontSize = currentFontSize + "px";

  fontSize.textContent = currentFontSize + "px";

  increaseFont.disabled = currentFontSize >= 40;
  decreaseFont.disabled = currentFontSize <= 16;

  savePreference("fontSize", currentFontSize);
}

function updateStatus(text, type, listening = false) {
  statusText.textContent = text;

  statusElement.className =
    "status-pill " + type + (listening ? " listening" : "");

  waveform.classList.toggle("active", listening);
}

function showMessage(text, type = "") {
  message.textContent = text;
  message.className = type;
}

function updateWordCount() {
  const text = transcript.value.trim();

  const count = text ? text.split(/\s+/).length : 0;

  wordCount.textContent = count + (count === 1 ? " word" : " words");
}

function updateButtons() {
  const busy = isListening || shouldListen || isStopping;
  const isEmpty = transcript.value.trim() === "";

  startBtn.disabled = busy || !recognition || isEditing;

  stopBtn.disabled = !busy || isStopping;

  language.disabled = busy;

  clearBtn.disabled = isEmpty || busy || isEditing;

  copyBtn.disabled = isEmpty;
  downloadBtn.disabled = isEmpty;

  editBtn.disabled = busy || (isEmpty && !isEditing);

  updateWordCount();
}

function renderTranscript(text) {
  transcript.value = text;

  transcript.scrollTop = transcript.scrollHeight;

  updateButtons();
}

function updateRecordingTime() {
  if (recordingStartedAt === null) {
    return;
  }

  const elapsed = Math.floor((Date.now() - recordingStartedAt) / 1000);

  const minutes = Math.floor(elapsed / 60);
  const seconds = elapsed % 60;

  recordingTime.textContent =
    String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
}

function startTimer() {
  if (timerInterval !== null) {
    return;
  }

  recordingStartedAt = Date.now();

  recordingTime.textContent = "00:00";

  timerInterval = setInterval(updateRecordingTime, 250);
}

function stopTimer() {
  updateRecordingTime();

  clearInterval(timerInterval);

  timerInterval = null;
  recordingStartedAt = null;
}

if (SpeechRecognition) {
  recognition = new SpeechRecognition();

  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = function () {
    isListening = true;

    if (!shouldListen) {
      isStopping = true;

      try {
        recognition.stop();
      } catch (error) {
        showMessage(error.message, "error");
      }

      updateButtons();
      return;
    }

    startTimer();

    updateStatus("Listening...", "success", true);

    updateButtons();
  };

  recognition.onresult = function (event) {
    let interimTranscript = "";

    restartAttempts = 0;

    for (let i = event.resultIndex; i < event.results.length; i++) {
      const text = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalTranscript += text.trim() + " ";
      }
    }

    for (let i = 0; i < event.results.length; i++) {
      if (!event.results[i].isFinal) {
        interimTranscript += event.results[i][0].transcript;
      }
    }

    renderTranscript(finalTranscript + interimTranscript);
  };

  recognition.onerror = function (event) {
    if (event.error === "aborted" && !shouldListen) {
      return;
    }

    recognitionError = true;
    shouldListen = false;

    clearTimeout(restartTimer);

    stopTimer();

    const errors = {
      "not-allowed":
        "Microphone permission was denied. Allow microphone access and try again.",

      "service-not-allowed": "Speech recognition service is unavailable.",

      "no-speech":
        "No speech was detected. Press Start Listening to try again.",

      "audio-capture": "No working microphone was found.",

      network: "Network error. Check your internet connection.",

      "language-not-supported": "The selected language is not supported.",

      aborted: "Speech recognition was interrupted.",
    };

    updateStatus("Recognition error", "error");

    showMessage(
      errors[event.error] || "Speech recognition error: " + event.error,
      "error",
    );

    updateButtons();
  };

  recognition.onend = function () {
    isListening = false;
    isStopping = false;

    renderTranscript(finalTranscript.trim());

    if (shouldListen && !recognitionError) {
      if (restartAttempts >= 3) {
        shouldListen = false;

        stopTimer();

        updateStatus("Not listening", "warning");

        showMessage(
          "Recognition ended repeatedly. Press Start Listening to try again.",
          "warning",
        );

        updateButtons();
        return;
      }

      restartAttempts++;

      updateStatus("Reconnecting...", "warning");

      restartTimer = setTimeout(function () {
        if (shouldListen) {
          beginRecognition();
        }
      }, 500);
    } else {
      stopTimer();

      if (!recognitionError) {
        updateStatus("Not listening", "warning");
      }
    }

    updateButtons();
  };
} else {
  updateStatus("Unsupported browser", "error");

  showMessage(
    "Speech recognition is not supported by this browser. Please try Google Chrome.",
    "error",
  );
}

function beginRecognition() {
  if (!recognition || !shouldListen) {
    return;
  }

  recognition.lang = language.value;

  try {
    recognition.start();

    isListening = true;

    updateStatus("Starting microphone...", "warning");
  } catch (error) {
    isListening = false;
    shouldListen = false;
    recognitionError = true;

    stopTimer();

    updateStatus("Unable to start", "error");

    showMessage(error.message, "error");
  }

  updateButtons();
}

function startListening() {
  if (!recognition || isListening || shouldListen || isEditing || isStopping) {
    return;
  }

  finalTranscript = transcript.value.trim();

  if (finalTranscript) {
    finalTranscript += " ";
  }

  shouldListen = true;
  recognitionError = false;
  restartAttempts = 0;

  recordingTime.textContent = "00:00";

  showMessage("");

  beginRecognition();
}

function stopListening() {
  shouldListen = false;

  clearTimeout(restartTimer);

  stopTimer();

  if (recognition && isListening) {
    try {
      isStopping = true;

      recognition.stop();

      updateStatus("Stopping...", "warning");
    } catch (error) {
      isStopping = false;

      showMessage(error.message, "error");

      try {
        recognition.abort();
      } catch (abortError) {
        showMessage(abortError.message, "error");
      }
    }
  } else {
    isStopping = false;

    updateStatus("Not listening", "warning");
  }

  updateButtons();
}

function clearTranscript() {
  if (isListening || shouldListen || isEditing || isStopping) {
    return;
  }

  finalTranscript = "";

  renderTranscript("");

  recordingTime.textContent = "00:00";

  showMessage("Transcript cleared successfully.", "success");
}

async function copyTranscript() {
  const text = transcript.value.trim();

  if (!text) {
    return;
  }

  try {
    await navigator.clipboard.writeText(text);

    showMessage("Transcript copied to clipboard.", "success");
  } catch (error) {
    showMessage(
      "Unable to copy automatically. Select the text and press Ctrl+C.",
      "error",
    );
  }
}

function toggleEditing() {
  if (isListening || shouldListen || isStopping) {
    return;
  }

  isEditing = !isEditing;

  transcript.readOnly = !isEditing;

  editText.textContent = isEditing ? "Save changes" : "Edit transcript";

  if (isEditing) {
    transcript.focus();

    showMessage(
      "Editing mode is active. Save your changes before starting a new transcription.",
      "warning",
    );
  } else {
    finalTranscript = transcript.value.trim();

    transcript.value = finalTranscript;

    showMessage("Transcript changes saved.", "success");
  }

  updateButtons();
}

function downloadTranscript() {
  const text = transcript.value.trim();

  if (!text) {
    return;
  }

  const blob = new Blob([text], { type: "text/plain;charset=utf-8" });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  const date = new Date().toISOString().slice(0, 10);

  link.href = url;
  link.download = "SignBridge-" + date + ".txt";

  document.body.appendChild(link);

  link.click();

  link.remove();

  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 1000);

  showMessage("Transcript download requested.", "success");
}

async function toggleFullscreen() {
  try {
    if (document.fullscreenElement) {
      await document.exitFullscreen();
    } else if (transcriptionCard.requestFullscreen) {
      await transcriptionCard.requestFullscreen();
    } else {
      showMessage("Full screen is not supported by this browser.", "warning");
    }
  } catch (error) {
    showMessage("Unable to change full screen mode.", "error");
  }
}

function setSidebar(open) {
  sidebar.classList.toggle("open", open);

  menuBtn.setAttribute("aria-expanded", String(open));
}

function toggleSidebar() {
  setSidebar(!sidebar.classList.contains("open"));
}

navLinks.forEach(function (link) {
  link.addEventListener("click", function () {
    navLinks.forEach(function (item) {
      item.classList.remove("active");
      item.removeAttribute("aria-current");
    });

    link.classList.add("active");

    link.setAttribute("aria-current", "location");

    pageName.textContent =
      link.childNodes[2]?.textContent?.trim() ||
      link.textContent.replace("Soon", "").trim();

    setSidebar(false);
  });
});

document.addEventListener("click", function (event) {
  if (
    sidebar.classList.contains("open") &&
    !sidebar.contains(event.target) &&
    !menuBtn.contains(event.target)
  ) {
    setSidebar(false);
  }
});

document.addEventListener("keydown", function (event) {
  if (event.key === "Escape" && sidebar.classList.contains("open")) {
    setSidebar(false);
    menuBtn.focus();
  }
});

document.addEventListener("fullscreenchange", function () {
  const isFullscreen = Boolean(document.fullscreenElement);

  fullscreenBtn.setAttribute(
    "aria-label",
    isFullscreen ? "Exit full screen" : "Enter full screen",
  );

  fullscreenBtn.title = isFullscreen ? "Exit full screen" : "Full screen";
});

increaseFont.addEventListener("click", function () {
  currentFontSize = Math.min(currentFontSize + 2, 40);

  updateFontSize();
});

decreaseFont.addEventListener("click", function () {
  currentFontSize = Math.max(currentFontSize - 2, 16);

  updateFontSize();
});

language.addEventListener("change", function () {
  savePreference("language", language.value);
});

transcript.addEventListener("input", updateButtons);

themeBtn.addEventListener("click", toggleTheme);
startBtn.addEventListener("click", startListening);
stopBtn.addEventListener("click", stopListening);
clearBtn.addEventListener("click", clearTranscript);
copyBtn.addEventListener("click", copyTranscript);
editBtn.addEventListener("click", toggleEditing);
downloadBtn.addEventListener("click", downloadTranscript);
fullscreenBtn.addEventListener("click", toggleFullscreen);
menuBtn.addEventListener("click", toggleSidebar);

applyTheme(getPreference("theme") === "dark");

const savedFontSize = Number(getPreference("fontSize"));

if (savedFontSize >= 16 && savedFontSize <= 40) {
  currentFontSize = savedFontSize;
}

const savedLanguage = getPreference("language");

if (
  savedLanguage &&
  Array.from(language.options).some(function (option) {
    return option.value === savedLanguage;
  })
) {
  language.value = savedLanguage;
}

navLinks[0].setAttribute("aria-current", "location");

updateFontSize();
updateButtons();
