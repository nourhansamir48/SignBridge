const themeBtn = document.getElementById("themeBtn");
const startBtn = document.getElementById("startBtn");
const stopBtn = document.getElementById("stopBtn");
const clearBtn = document.getElementById("clearBtn");
const copyBtn = document.getElementById("copyBtn");
const transcript = document.getElementById("transcript");
const language = document.getElementById("language");
const status = document.getElementById("status");
const message = document.getElementById("message");

let recognition = null;
let isListening = false;
let recognitionError = false;
let finalTranscript = "";
let ignoredResults = 0;

const SpeechRecognition =
  window.SpeechRecognition || window.webkitSpeechRecognition;

function applyTheme(isDarkMode) {
  document.body.classList.toggle("dark-mode", isDarkMode);

  themeBtn.textContent = isDarkMode ? "Light Mode" : "Dark Mode";

  themeBtn.setAttribute("aria-pressed", isDarkMode);
}

function toggleTheme() {
  const isDarkMode = !document.body.classList.contains("dark-mode");

  applyTheme(isDarkMode);

  try {
    localStorage.setItem("theme", isDarkMode ? "dark" : "light");
  } catch (error) {
    console.warn("Theme preference could not be saved.");
  }
}

try {
  applyTheme(localStorage.getItem("theme") === "dark");
} catch (error) {
  applyTheme(false);
}

function updateStatus(text, type) {
  status.textContent = text;
  status.className = type;
}

function showMessage(text, type) {
  message.textContent = text;
  message.className = type;
}

function updateButtons() {
  startBtn.disabled = isListening || !recognition;
  stopBtn.disabled = !isListening;
  language.disabled = isListening;

  const isEmpty = transcript.value.trim() === "";

  clearBtn.disabled = isEmpty;
  copyBtn.disabled = isEmpty;
}

if (SpeechRecognition) {
  recognition = new SpeechRecognition();

  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.maxAlternatives = 1;

  recognition.onstart = function () {
    isListening = true;

    updateStatus("Listening...", "success");
    showMessage("", "");
    updateButtons();
  };

  recognition.onresult = function (event) {
    let interimTranscript = "";

    for (
      let i = Math.max(event.resultIndex, ignoredResults);
      i < event.results.length;
      i++
    ) {
      const text = event.results[i][0].transcript;

      if (event.results[i].isFinal) {
        finalTranscript += text.trim() + " ";
      }
    }

    for (let i = ignoredResults; i < event.results.length; i++) {
      if (!event.results[i].isFinal) {
        interimTranscript += event.results[i][0].transcript;
      }
    }

    transcript.value = finalTranscript + interimTranscript;

    transcript.scrollTop = transcript.scrollHeight;

    updateButtons();
  };

  recognition.onerror = function (event) {
    recognitionError = true;

    const errors = {
      "not-allowed": "Microphone permission was denied.",
      "service-not-allowed": "Speech recognition service is unavailable.",
      "no-speech": "No speech was detected. Please try again.",
      "audio-capture": "No working microphone was found.",
      network: "Network error. Check your internet connection.",
      "language-not-supported": "The selected language is not supported.",
      aborted: "Speech recognition was interrupted.",
    };

    const errorMessage =
      errors[event.error] || "Speech recognition error: " + event.error;

    updateStatus("Recognition error", "error");
    showMessage(errorMessage, "error");
  };

  recognition.onend = function () {
    isListening = false;

    transcript.value = finalTranscript.trim();

    if (!recognitionError) {
      updateStatus("Not listening", "warning");
    }

    updateButtons();
  };
} else {
  updateStatus("Unsupported browser", "error");

  showMessage(
    "Speech recognition is not supported. Please try Google Chrome.",
    "error",
  );
}

function startListening() {
  if (!recognition || isListening) {
    return;
  }

  recognition.lang = language.value;
  recognitionError = false;
  ignoredResults = 0;

  showMessage("", "");

  try {
    recognition.start();

    isListening = true;

    updateStatus("Starting microphone...", "warning");
    updateButtons();
  } catch (error) {
    isListening = false;

    updateStatus("Unable to start", "error");
    showMessage(error.message, "error");
    updateButtons();
  }
}

function stopListening() {
  if (!recognition || !isListening) {
    return;
  }

  try {
    recognition.stop();

    updateStatus("Stopping...", "warning");
    stopBtn.disabled = true;
  } catch (error) {
    showMessage(error.message, "error");
  }
}

function clearTranscript() {
  if (isListening) {
    showMessage("Stop listening before clearing the transcript.", "warning");

    return;
  }

  finalTranscript = "";
  transcript.value = "";

  showMessage("Transcript cleared successfully.", "success");

  updateButtons();
}

async function copyTranscript() {
  const text = transcript.value.trim();

  if (!text) {
    showMessage("There is no transcript to copy.", "warning");

    return;
  }

  try {
    await navigator.clipboard.writeText(text);

    showMessage("Transcript copied successfully!", "success");
  } catch (error) {
    showMessage(
      "Unable to copy automatically. Select the transcript and press Ctrl+C.",
      "error",
    );
  }
}

themeBtn.addEventListener("click", toggleTheme);
startBtn.addEventListener("click", startListening);
stopBtn.addEventListener("click", stopListening);
clearBtn.addEventListener("click", clearTranscript);
copyBtn.addEventListener("click", copyTranscript);

updateButtons();
