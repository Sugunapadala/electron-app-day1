const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("electronAPI", {
  savePhoto: (data) => ipcRenderer.send("save-photo", data),
  onPhotoSaved: (callback) => ipcRenderer.on("photo-saved", (_, data) => callback(data)),
  onPhotoError: (callback) => ipcRenderer.on("photo-error", (_, data) => callback(data))
});

window.addEventListener("DOMContentLoaded", () => {
  const video = document.getElementById("video");
  const messages = document.getElementById("messages");

  // Access webcam
  navigator.mediaDevices.getUserMedia({ video: true })
    .then((stream) => {
      video.srcObject = stream;

      // Start automatic capture after 2 seconds
      setTimeout(() => {
        addMessage("📸 Starting automatic photo capture...", "info");
        for (let i = 1; i <= 5; i++) {
          setTimeout(() => captureAndSave(i), i * 2000);
        }
      }, 2000);
    })
    .catch((err) => {
      addMessage(`❌ Webcam error: ${err.message}`, "error");
    });

  function captureAndSave(index) {
    const canvas = document.createElement("canvas");
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    const ctx = canvas.getContext("2d");
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

    const dataUrl = canvas.toDataURL("image/jpeg");
    window.electronAPI.savePhoto({ index, dataUrl });
    addMessage(`⌛ Capturing photo ${index}...`, "info");
  }

  function addMessage(msg, type) {
    const p = document.createElement("p");
    p.className = type;
    p.textContent = msg;
    messages.appendChild(p);
  }

  // When photo is saved
  window.electronAPI.onPhotoSaved(({ index, filePath }) => {
    addMessage(`✅ Photo ${index} saved at: ${filePath}`, "success");
    if (index === 5) {
      addMessage(`🎉 All 5 photos successfully saved in: ${filePath.replace(/photo_5\.jpg$/, "")}`, "success");
    }
  });

  // If error occurs
  window.electronAPI.onPhotoError(({ index, error }) => {
    addMessage(`❌ Error saving photo ${index}: ${error}`, "error");
  });
});
