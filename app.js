
let selectedModes = [];
let recognition = null;
let cameraStream = null;
let voiceActive = false;

const modeNames = {
  voice: "Control por voz",
  head: "Control por movimientos de cabeza",
  eye: "Control mediante la mirada",
  combined: "Métodos de interacción combinados"
};

function selectMode(mode) {
  selectedModes = mode === "combined"
    ? ["voice", "head", "eye"]
    : [mode];

  document.querySelector(".welcome").classList.add("hidden");
  document.getElementById("workspace").classList.remove("hidden");

  document.getElementById("active-mode").textContent =
    selectedModes.map(m => modeNames[m]).join(" + ");

  document.getElementById("mode-status").textContent =
    "Método configurado. Puedes cambiarlo cuando lo necesites.";
}

function changeMode() {
  stopVoice();
  stopCamera();

  document.getElementById("workspace").classList.add("hidden");
  document.getElementById("tool-panel").classList.add("hidden");
  document.querySelector(".welcome").classList.remove("hidden");
}

function openTool(tool) {
  stopVoice();

  const panel = document.getElementById("tool-panel");
  panel.classList.remove("hidden");

  const tools = {
    voice: `
      <h2>Asistente de voz</h2>
      <p>Habla para dictar un mensaje o utilizar comandos.</p>

      <textarea id="voice-output"
        placeholder="El texto reconocido aparecerá aquí"></textarea>

      <p>
        <button class="action" onclick="startVoice()">Iniciar dictado</button>
        <button class="secondary" onclick="stopVoice()">Detener</button>
        <button class="secondary" onclick="readMessage()">Leer mensaje</button>
      </p>

      <p id="voice-feedback">Esperando instrucciones.</p>
      <p>Comandos disponibles: "borrar texto" y "leer mensaje".</p>
    `,

    keyboard: `
      <h2>Teclado accesible</h2>
      <p>Escribe mediante selección visual o dictado por voz.</p>
      <textarea id="keyboard-output" placeholder="Tu mensaje..."></textarea>
      <p>El teclado se integrará con el control visual en la siguiente etapa.</p>
    `,

    head: `
      <h2>Control por cabeza</h2>
      <p>Esta función utilizará la cámara para detectar movimientos y seleccionar elementos.</p>

      <button class="action" onclick="requestCamera()">Solicitar acceso a cámara</button>

      <video id="camera-preview" autoplay muted playsinline
        style="display:block;width:100%;max-width:500px;margin-top:15px;border-radius:12px"></video>

      <p id="camera-feedback">Esperando autorización de la cámara.</p>
    `,

    eye: `
      <h2>Control mediante la mirada</h2>
      <p>Se incorporará seguimiento ocular y calibración para seleccionar elementos de la pantalla.</p>
      <p>Esta función requiere tecnología de seguimiento ocular compatible. La cámara convencional no garantiza detectar con precisión dónde mira una persona.</p>
    `,

    communication: `
      <h2>Centro de comunicación</h2>
      <p>Escribe un mensaje y utiliza voz sintetizada para comunicarlo.</p>

      <textarea id="message-output" placeholder="Escribe tu mensaje..."></textarea>

      <p>
        <button class="action" onclick="speakMessage()">Reproducir mensaje</button>
      </p>
    `,

    settings: `
      <h2>Configuración de accesibilidad</h2>
      <p>Personaliza la apariencia de NOVA.</p>

      <button class="secondary" onclick="document.body.style.fontSize='19px'">
        Aumentar texto
      </button>

      <button class="secondary" onclick="document.body.style.filter='contrast(1.4)'">
        Aumentar contraste
      </button>

      <button class="secondary"
        onclick="document.body.style.filter='none';document.body.style.fontSize=''">
        Restablecer
      </button>
    `
  };

  if (tool !== "head") stopCamera();

  panel.innerHTML = tools[tool] || "<p>Herramienta no disponible.</p>";
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
}

function startVoiceSetup() {
  document.getElementById("mode-status").textContent =
    "Control por voz seleccionado. Abre el asistente para iniciar el micrófono.";
}

function startVoice() {
  const SpeechRecognition =
    window.SpeechRecognition || window.webkitSpeechRecognition;

  const feedback = document.getElementById("voice-feedback");

  if (!SpeechRecognition) {
    if (feedback) {
      feedback.textContent =
        "Tu navegador no admite reconocimiento de voz. Prueba Google Chrome o Microsoft Edge.";
    }
    return;
  }

  if (recognition) {
    stopVoice();
  }

  const currentRecognition = new SpeechRecognition();

  recognition = currentRecognition;
  voiceActive = true;

  currentRecognition.lang = "es-PE";
  currentRecognition.continuous = true;
  currentRecognition.interimResults = false;
  currentRecognition.maxAlternatives = 1;

  currentRecognition.onstart = () => {
    if (feedback) {
      feedback.textContent = "Micrófono activo. Puedes comenzar a hablar.";
    }
  };

  currentRecognition.onresult = event => {
    const field = document.getElementById("voice-output");

    if (!field) return;

    for (let i = event.resultIndex; i < event.results.length; i++) {
      if (!event.results[i].isFinal) continue;

      const phrase = event.results[i][0].transcript.trim();
      const command = phrase.toLowerCase();

      if (command === "leer mensaje") {
        speakText(field.value);
      } else if (command === "borrar texto") {
        field.value = "";
      } else {
        field.value += (field.value ? " " : "") + phrase;
      }

      if (feedback) {
        feedback.textContent = "Reconocido: " + phrase;
      }
    }
  };

  currentRecognition.onerror = event => {
    if (!feedback) return;

    const errors = {
      "network": "No se pudo conectar al servicio de reconocimiento. Comprueba Internet e inténtalo nuevamente.",
      "not-allowed": "No tienes permiso para utilizar el micrófono. Autoriza el acceso en Chrome.",
      "service-not-allowed": "El navegador no permite utilizar el servicio de reconocimiento de voz.",
      "no-speech": "No se detectó ninguna voz. Inténtalo nuevamente.",
      "audio-capture": "No se encontró un micrófono disponible.",
      "aborted": "El reconocimiento fue interrumpido."
    };

    feedback.textContent =
      "Error: " + (errors[event.error] || event.error);

    if (event.error !== "aborted") {
      voiceActive = false;
      recognition = null;
    }
  };

  currentRecognition.onend = () => {
    if (recognition === currentRecognition) {
      recognition = null;
      voiceActive = false;

      if (feedback && feedback.textContent.includes("Micrófono activo")) {
        feedback.textContent = "Dictado finalizado. Puedes iniciarlo nuevamente.";
      }
    }
  };

  try {
    currentRecognition.start();
  } catch (error) {
    recognition = null;
    voiceActive = false;

    if (feedback) {
      feedback.textContent = "No se pudo iniciar el reconocimiento. Inténtalo nuevamente.";
    }
  }
}

function stopVoice() {
  voiceActive = false;

  if (recognition) {
    const currentRecognition = recognition;
    recognition = null;

    try {
      currentRecognition.stop();
    } catch (error) {
      console.log("El reconocimiento ya estaba detenido.");
    }
  }

  const feedback = document.getElementById("voice-feedback");

  if (feedback) {
    feedback.textContent = "Dictado detenido.";
  }
}

function speakText(text) {
  if (!text || !text.trim()) return;

  if (!("speechSynthesis" in window)) {
    alert("Tu navegador no admite lectura de voz.");
    return;
  }

  speechSynthesis.cancel();

  const utterance = new SpeechSynthesisUtterance(text);
  utterance.lang = "es-PE";
  utterance.rate = 1;
  utterance.pitch = 1;

  speechSynthesis.speak(utterance);
}

function readMessage() {
  const field = document.getElementById("voice-output");

  if (field) {
    speakText(field.value);
  }
}

function speakMessage() {
  const field = document.getElementById("message-output");

  if (field) {
    speakText(field.value);
  }
}

async function requestCamera() {
  const feedback = document.getElementById("camera-feedback");
  const video = document.getElementById("camera-preview");

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    feedback.textContent = "Tu navegador no permite acceder a la cámara.";
    return;
  }

  try {
    stopCamera();

    cameraStream = await navigator.mediaDevices.getUserMedia({
      video: true,
      audio: false
    });

    video.srcObject = cameraStream;

    feedback.textContent =
      "Cámara activa. El seguimiento de cabeza todavía debe integrarse.";

  } catch (error) {
    feedback.textContent =
      "No se pudo acceder a la cámara: " + error.message;
  }
}

function stopCamera() {
  if (cameraStream) {
    cameraStream.getTracks().forEach(track => track.stop());
    cameraStream = null;
  }
}
