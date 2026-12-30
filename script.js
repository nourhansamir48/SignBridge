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
const fullscreenStopBtn = document.getElementById("fullscreenStopBtn");
const fullscreenStatus = document.getElementById("fullscreenStatus");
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

const generateBtn = document.getElementById("generateBtn");
const cancelInsightsBtn = document.getElementById("cancelInsightsBtn");
const generateText = document.getElementById("generateText");
const aiSpinner = document.getElementById("aiSpinner");
const aiSummary = document.getElementById("aiSummary");
const aiKeyPoints = document.getElementById("aiKeyPoints");
const aiEmptyState = document.getElementById("aiEmptyState");
const keyPointsEmpty = document.getElementById("keyPointsEmpty");
const aiResultActions = document.getElementById("aiResultActions");
const copyInsightsBtn = document.getElementById("copyInsightsBtn");
const downloadInsightsBtn = document.getElementById("downloadInsightsBtn");
const aiConsent = document.getElementById("aiConsent");
const aiMessage = document.getElementById("aiMessage");
const aiSection = document.getElementById("aiSection");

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
let isGenerating = false;
let analyzedTranscript = null;
let analyzedLanguage = null;
let consentTranscript = null;
let consentLanguage = null;
let finalizedResultCount = 0;
let activeAIController = null;
let aiCancelRequested = false;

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
  for (let n = 16; n <= 40; n += 2) {
    transcript.classList.remove("font-" + n);
  }

  transcript.classList.add("font-" + currentFontSize);

  fontSize.textContent = currentFontSize + "px";

  increaseFont.disabled = currentFontSize >= 40;

  decreaseFont.disabled = currentFontSize <= 16;

  savePreference("fontSize", currentFontSize);
}

function updateStatus(text, type, listening = false) {
  statusText.textContent = text;
  fullscreenStatus.textContent = text;

  statusElement.className =
    "status-pill " + type + (listening ? " listening" : "");

  waveform.classList.toggle("active", listening);
}

function showMessage(text, type = "") {
  message.textContent = text;
  message.className = type;
}

function showAIMessage(text, type = "") {
  aiMessage.textContent = text;
  aiMessage.className = type;
}

function updateWordCount() {
  const text = transcript.value.trim();

  const count = text ? text.split(/\s+/).length : 0;

  wordCount.textContent = count + (count === 1 ? " word" : " words");
}

function resetAIConsent() {
  aiConsent.checked = false;
  consentTranscript = null;
  consentLanguage = null;
}

function hasAIResults() {
  return (
    !aiSummary.hidden &&
    Boolean(aiSummary.value.trim() || aiKeyPoints.value.trim())
  );
}

function areAIResultsCurrent() {
  return (
    analyzedTranscript !== null &&
    transcript.value.trim() === analyzedTranscript &&
    language.value === analyzedLanguage
  );
}

function updateAIButtons() {
  const text = transcript.value.trim();

  const busy = isListening || shouldListen || isStopping || isEditing;

  if (
    aiConsent.checked &&
    (text !== consentTranscript || language.value !== consentLanguage)
  ) {
    resetAIConsent();
  }

  aiConsent.disabled =
    busy || isGenerating || text.length < 20 || text.length > 20000;

  generateBtn.disabled =
    text.length < 20 ||
    text.length > 20000 ||
    busy ||
    isGenerating ||
    !aiConsent.checked;

  if (analyzedTranscript !== null && !areAIResultsCurrent() && !isGenerating) {
    clearAIResultFields();
    resetAIConsent();

    generateBtn.disabled = true;

    showAIMessage(
      "The transcript or language changed. Previous insights were cleared. Generate new insights when ready.",
      "warning",
    );
  }

  const validResults = hasAIResults() && areAIResultsCurrent();

  copyInsightsBtn.disabled = !validResults || isGenerating;

  downloadInsightsBtn.disabled = !validResults || isGenerating;

  aiSummary.readOnly = isGenerating || !areAIResultsCurrent();

  aiKeyPoints.readOnly = isGenerating || !areAIResultsCurrent();

  if (text.length > 20000 && !isGenerating) {
    showAIMessage(
      "The transcript exceeds the maximum length of 20,000 characters.",
      "warning",
    );
  }
}

function updateButtons() {
  const busy = isListening || shouldListen || isStopping;

  const isEmpty = transcript.value.trim() === "";

  startBtn.disabled = busy || !recognition || isEditing || isGenerating;

  stopBtn.disabled = !busy || isStopping;
  fullscreenStopBtn.disabled = stopBtn.disabled;

  language.disabled = busy || isGenerating;

  clearBtn.disabled = isEmpty || busy || isEditing || isGenerating;

  copyBtn.disabled = isEmpty;

  downloadBtn.disabled = isEmpty;

  editBtn.disabled = busy || isGenerating;

  if (!isEditing) {
    editText.textContent = isEmpty ? "Type transcript" : "Edit transcript";
  }

  updateWordCount();
  updateAIButtons();
}

function renderTranscript(text) {
  if (transcript.value !== text) {
    resetAIConsent();
  }

  transcript.value = text;

  transcript.scrollTop = transcript.scrollHeight;

  updateButtons();
}

function updateRecordingTime() {
  if (recordingStartedAt === null) {
    return;
  }

  const elapsed = Math.floor((Date.now() - recordingStartedAt) / 1000);

  const hours = Math.floor(elapsed / 3600);

  const minutes = Math.floor((elapsed % 3600) / 60);

  const seconds = elapsed % 60;

  const formattedMinutes = String(minutes).padStart(2, "0");

  const formattedSeconds = String(seconds).padStart(2, "0");

  recordingTime.textContent =
    hours > 0
      ? String(hours).padStart(2, "0") +
        ":" +
        formattedMinutes +
        ":" +
        formattedSeconds
      : formattedMinutes + ":" + formattedSeconds;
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

function initializeRecognition() {
  if (!SpeechRecognition) {
    updateStatus("Unsupported browser", "error");

    showMessage(
      "Speech recognition is not supported by this browser. Try Google Chrome or type your transcript manually.",
      "error",
    );

    return;
  }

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
        try {
          recognition.abort();
        } catch (abortError) {
          isListening = false;
          isStopping = false;

          showMessage(abortError.message, "error");
        }
      }

      updateButtons();
      return;
    }

    startTimer();

    updateStatus("Listening...", "success", true);

    updateButtons();
  };

  recognition.onresult = function (event) {
    if (!isListening && !isStopping) {
      return;
    }

    let interimTranscript = "";

    restartAttempts = 0;

    for (let i = finalizedResultCount; i < event.results.length; i++) {
      const result = event.results[i];

      if (!result.isFinal) {
        break;
      }

      const text = result[0].transcript.trim();

      if (text) {
        finalTranscript += text + " ";
      }

      finalizedResultCount = i + 1;
    }

    for (let i = finalizedResultCount; i < event.results.length; i++) {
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
}

function beginRecognition() {
  if (!recognition || !shouldListen) {
    return;
  }

  recognition.lang = language.value;

  finalizedResultCount = 0;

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
  if (
    !recognition ||
    isListening ||
    shouldListen ||
    isEditing ||
    isStopping ||
    isGenerating
  ) {
    return;
  }

  finalTranscript = transcript.value.trim();

  if (finalTranscript) {
    finalTranscript += " ";
  }

  shouldListen = true;
  recognitionError = false;
  restartAttempts = 0;
  finalizedResultCount = 0;

  resetAIConsent();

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
      try {
        recognition.abort();
      } catch (abortError) {
        isListening = false;
        isStopping = false;

        updateStatus("Recognition error", "error");

        showMessage(abortError.message, "error");
      }
    }
  } else {
    isStopping = false;

    updateStatus("Not listening", "warning");
  }

  updateButtons();
}

function clearAIResultFields() {
  analyzedTranscript = null;
  analyzedLanguage = null;

  aiSummary.value = "";
  aiKeyPoints.value = "";

  aiSummary.hidden = true;
  aiKeyPoints.hidden = true;

  aiEmptyState.hidden = false;
  keyPointsEmpty.hidden = false;

  aiResultActions.hidden = true;
}

function resetAIResults() {
  clearAIResultFields();
  resetAIConsent();

  showAIMessage("");

  updateAIButtons();
}

function clearTranscript() {
  if (isListening || shouldListen || isEditing || isStopping || isGenerating) {
    return;
  }

  finalTranscript = "";

  resetAIResults();

  renderTranscript("");

  recordingTime.textContent = "00:00";

  showMessage("Transcript cleared successfully.", "success");
}

async function copyText(text) {
  if (!text.trim()) {
    throw new Error("There is no text to copy.");
  }

  if (navigator.clipboard && window.isSecureContext) {
    try {
      await navigator.clipboard.writeText(text);
      return;
    } catch (error) {
      console.warn("Clipboard API unavailable.");
    }
  }

  const temporaryText = document.createElement("textarea");

  const previousFocus = document.activeElement;

  temporaryText.value = text;

  temporaryText.className = "clipboard-helper";

  (document.fullscreenElement || document.body).appendChild(temporaryText);

  temporaryText.focus();
  temporaryText.select();

  let copied = false;

  try {
    copied = document.execCommand("copy");
  } finally {
    temporaryText.remove();

    if (previousFocus) {
      previousFocus.focus();
    }
  }

  if (!copied) {
    throw new Error("Unable to copy text.");
  }
}

async function copyTranscript() {
  const text = transcript.value.trim();

  if (!text) {
    return;
  }

  try {
    await copyText(text);

    showMessage("Transcript copied to clipboard.", "success");
  } catch (error) {
    showMessage(
      "Unable to copy automatically. Select the text and press Ctrl+C.",
      "error",
    );
  }
}

function toggleEditing() {
  if (isListening || shouldListen || isStopping || isGenerating) {
    return;
  }

  isEditing = !isEditing;

  transcript.readOnly = !isEditing;

  editText.textContent = isEditing ? "Save changes" : "Edit transcript";

  editBtn.setAttribute("aria-pressed", String(isEditing));

  resetAIConsent();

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

function downloadText(text, filename) {
  const blob = new Blob(["\uFEFF", text], {
    type: "text/plain;charset=utf-8",
  });

  const url = URL.createObjectURL(blob);

  const link = document.createElement("a");

  link.href = url;
  link.download = filename;

  (document.fullscreenElement || document.body).appendChild(link);

  link.click();
  link.remove();

  setTimeout(function () {
    URL.revokeObjectURL(url);
  }, 1000);
}

function getCurrentDate() {
  const now = new Date();

  const year = now.getFullYear();

  const month = String(now.getMonth() + 1).padStart(2, "0");

  const day = String(now.getDate()).padStart(2, "0");

  return year + "-" + month + "-" + day;
}

function downloadTranscript() {
  const text = transcript.value.trim();

  if (!text) {
    return;
  }

  try {
    downloadText(text, "SignBridge-" + getCurrentDate() + ".txt");

    showMessage("Transcript download requested.", "success");
  } catch (error) {
    showMessage("Unable to download the transcript.", "error");
  }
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

function initializeNavigation() {
  navLinks.forEach(function (link) {
    link.addEventListener("click", function () {
      navLinks.forEach(function (item) {
        item.classList.remove("active");

        item.removeAttribute("aria-current");
      });

      link.classList.add("active");

      link.setAttribute("aria-current", "location");

      const label = Array.from(link.childNodes)
        .filter(function (node) {
          return node.nodeType === Node.TEXT_NODE;
        })
        .map(function (node) {
          return node.textContent.trim();
        })
        .filter(Boolean)
        .join(" ");

      pageName.textContent = label || "Workspace";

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

  window.addEventListener("resize", function () {
    if (window.innerWidth > 760) {
      setSidebar(false);
    }
  });

  if (navLinks.length > 0) {
    navLinks[0].setAttribute("aria-current", "location");
  }
}

function setAILoading(loading) {
  isGenerating = loading;

  aiSpinner.hidden = !loading;
  cancelInsightsBtn.hidden = !loading;
  cancelInsightsBtn.disabled = false;

  generateText.textContent = loading
    ? "Generating insights..."
    : "Generate Insights";

  aiSection.setAttribute("aria-busy", String(loading));

  updateButtons();
}

function displayAIResults(data) {
  aiEmptyState.hidden = true;
  keyPointsEmpty.hidden = true;

  aiSummary.hidden = false;
  aiKeyPoints.hidden = false;

  aiResultActions.hidden = false;

  aiSummary.value = data.summary.trim();

  aiKeyPoints.value = data.keyPoints
    .map(function (point) {
      return "• " + point.trim();
    })
    .join("\n\n");

  updateAIButtons();
}

async function generateInsights() {
  const text = transcript.value.trim();

  const selectedLanguage = language.value;

  if (
    generateBtn.disabled ||
    isGenerating ||
    !aiConsent.checked ||
    consentTranscript !== text ||
    consentLanguage !== selectedLanguage
  ) {
    return;
  }

  if (text.length < 20) {
    showAIMessage("Please provide a longer transcript.", "warning");

    return;
  }

  if (text.length > 20000) {
    showAIMessage(
      "The transcript exceeds the maximum length of 20,000 characters.",
      "warning",
    );

    return;
  }

  setAILoading(true);

  showAIMessage("Analyzing your conversation...", "warning");

  const controller = new AbortController();

  activeAIController = controller;
  aiCancelRequested = false;

  const timeout = setTimeout(function () {
    controller.abort();
  }, 75000);

  try {
    const response = await fetch("/api/insights", {
      method: "POST",

      headers: {
        "Content-Type": "application/json",
      },

      body: JSON.stringify({
        transcript: text,
        language: selectedLanguage,
        consent: true,
      }),

      cache: "no-store",
      credentials: "same-origin",
      signal: controller.signal,
    });

    const contentType = response.headers.get("content-type") || "";

    if (!contentType.includes("application/json")) {
      throw new Error(
        "The AI server is unavailable. Open SignBridge using http://localhost:3000.",
      );
    }

    const data = await response.json();

    if (!response.ok) {
      throw new Error(data.error || "Unable to generate insights.");
    }

    if (
      typeof data.summary !== "string" ||
      !data.summary.trim() ||
      data.summary.length > 6000 ||
      !Array.isArray(data.keyPoints) ||
      data.keyPoints.length > 7 ||
      !data.keyPoints.every(function (point) {
        return typeof point === "string" && Boolean(point.trim()) && point.length <= 1000;
      })
    ) {
      throw new Error("Invalid AI response. Please try again.");
    }

    if (controller.signal.aborted) {
      throw new DOMException("Request interrupted", "AbortError");
    }

    if (
      transcript.value.trim() !== text ||
      language.value !== selectedLanguage
    ) {
      throw new Error(
        "The transcript changed during processing. Please generate new insights.",
      );
    }

    analyzedTranscript = text;

    analyzedLanguage = selectedLanguage;

    displayAIResults(data);

    showAIMessage(
      "Insights generated successfully. You can review and edit them.",
      "success",
    );
  } catch (error) {
    if (aiCancelRequested) {
      showAIMessage("Request cancelled. You can generate insights again.", "warning");
    } else if (error.name === "AbortError" || error.name === "TimeoutError") {
      showAIMessage("The request timed out. Please try again.", "error");
    } else if (error instanceof TypeError) {
      showAIMessage(
        "Unable to connect to the AI server. Make sure the backend is running.",
        "error",
      );
    } else {
      showAIMessage(error.message || "Unable to generate insights.", "error");
    }
  } finally {
    clearTimeout(timeout);
    activeAIController = null;
    aiCancelRequested = false;

    resetAIConsent();

    setAILoading(false);
  }
}

function cancelInsights() {
  if (!activeAIController || !isGenerating) {
    return;
  }

  aiCancelRequested = true;
  cancelInsightsBtn.disabled = true;
  activeAIController.abort();
}

function getInsightsText() {
  const arabic = analyzedLanguage && analyzedLanguage.startsWith("ar");

  return [
    "SignBridge AI Insights",

    "",

    arabic ? "ملخص المحادثة" : "Conversation Summary",

    aiSummary.value.trim(),

    "",

    arabic ? "أهم النقاط" : "Key Points",

    aiKeyPoints.value.trim(),

    "",

    arabic
      ? "محتوى تم إنشاؤه باستخدام الذكاء الاصطناعي، وقد يحتوي على أخطاء."
      : "AI-generated content may contain errors.",
  ].join("\n");
}

async function copyInsights() {
  if (!hasAIResults() || !areAIResultsCurrent() || isGenerating) {
    return;
  }

  try {
    await copyText(getInsightsText());

    showAIMessage("AI insights copied successfully.", "success");
  } catch (error) {
    showAIMessage("Unable to copy AI insights automatically.", "error");
  }
}

function downloadInsights() {
  if (!hasAIResults() || !areAIResultsCurrent() || isGenerating) {
    return;
  }

  try {
    downloadText(
      getInsightsText(),

      "SignBridge-Insights-" + getCurrentDate() + ".txt",
    );

    showAIMessage("AI insights download requested.", "success");
  } catch (error) {
    showAIMessage("Unable to download AI insights.", "error");
  }
}

function initializePreferences() {
  applyTheme(getPreference("theme") === "dark");

  const savedFontSize = Number(getPreference("fontSize"));

  if (Number.isInteger(savedFontSize) && savedFontSize % 2 === 0 && savedFontSize >= 16 && savedFontSize <= 40) {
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

  updateFontSize();
}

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

  resetAIConsent();

  updateButtons();
});

transcript.addEventListener("input", function () {
  resetAIConsent();

  updateButtons();
});

aiConsent.addEventListener("change", function () {
  if (aiConsent.checked) {
    consentTranscript = transcript.value.trim();

    consentLanguage = language.value;
  } else {
    resetAIConsent();
  }

  updateAIButtons();
});

aiSummary.addEventListener("input", function () {
  updateAIButtons();

  if (areAIResultsCurrent()) {
    showAIMessage("Summary updated.", "success");
  }
});

aiKeyPoints.addEventListener("input", function () {
  updateAIButtons();

  if (areAIResultsCurrent()) {
    showAIMessage("Key points updated.", "success");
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

themeBtn.addEventListener("click", toggleTheme);

startBtn.addEventListener("click", startListening);

stopBtn.addEventListener("click", stopListening);
fullscreenStopBtn.addEventListener("click", stopListening);

clearBtn.addEventListener("click", clearTranscript);

copyBtn.addEventListener("click", copyTranscript);

editBtn.addEventListener("click", toggleEditing);

downloadBtn.addEventListener("click", downloadTranscript);

fullscreenBtn.addEventListener("click", toggleFullscreen);

menuBtn.addEventListener("click", toggleSidebar);

generateBtn.addEventListener("click", generateInsights);
cancelInsightsBtn.addEventListener("click", cancelInsights);

copyInsightsBtn.addEventListener("click", copyInsights);

downloadInsightsBtn.addEventListener("click", downloadInsights);

window.addEventListener("pagehide", function () {
  shouldListen = false;
  isListening = false;
  isStopping = false;
  isEditing = false;

  clearTimeout(restartTimer);
  stopTimer();

  if (recognition) {
    try {
      recognition.abort();
    } catch (error) {
      console.warn("Recognition could not be interrupted.");
    }
  }

  if (activeAIController) {
    aiCancelRequested = true;
    activeAIController.abort();
  }

  finalTranscript = "";
  transcript.value = "";
  transcript.readOnly = true;
  recordingTime.textContent = "00:00";
  clearAIResultFields();
  resetAIConsent();
});

window.addEventListener("pageshow", function (event) {
  if (event.persisted) {
    window.location.reload();
  }
});

initializePreferences();

initializeNavigation();

initializeRecognition();

resetAIConsent();

updateButtons();
