(() => {
  "use strict";

  const form = document.querySelector("#configuration");
  const project = document.querySelector("#project-name");
  const note = document.querySelector("#project-note");
  const error = document.querySelector("#project-error");
  const status = document.querySelector("#status");
  const panel = document.querySelector("#prepared-panel");
  const content = document.querySelector("#prepared-content");
  const download = document.querySelector("#download");
  const preview = document.querySelector("[data-preview]");
  const appearanceNames = { steel: "Çelik", aluminium: "Alüminyum" };
  const finishNames = { graphite: "Grafit", natural: "Doğal" };
  let objectUrl = null;
  let prepared = false;

  // State is intentionally limited to this open page. No storage or network.
  form.reset();
  form.noValidate = true;
  document.querySelector("#prepare").disabled = false;

  function selections() {
    return {
      appearance: form.querySelector('input[name="appearance"]:checked').value,
      finish: form.querySelector('input[name="finish"]:checked').value
    };
  }

  function updateSummary() {
    const selected = selections();
    document.querySelector("[data-summary-appearance]").textContent = appearanceNames[selected.appearance];
    document.querySelector("[data-summary-finish]").textContent = finishNames[selected.finish];
    preview.dataset.appearance = selected.appearance;
    preview.dataset.finish = selected.finish;
  }

  function releaseFile() {
    if (objectUrl) URL.revokeObjectURL(objectUrl);
    objectUrl = null;
    download.removeAttribute("href");
  }

  function clearError() {
    error.hidden = true;
    error.textContent = "";
    project.removeAttribute("aria-invalid");
  }

  function onEdit() {
    updateSummary();
    if (project.value.trim() && project.value.length <= 80) clearError();
    if (prepared) {
      prepared = false;
      releaseFile();
      panel.hidden = true;
      content.textContent = "";
      status.textContent = "Seçimler veya proje bilgileri değişti. Notu yeniden hazırlayın.";
    }
  }

  form.addEventListener("input", onEdit);
  form.addEventListener("change", onEdit);

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const projectName = project.value.trim();
    if (!projectName || project.value.length > 80) {
      error.textContent = !projectName ? "Proje adını yazın; yalnız boşluk kullanmayın." : "Proje adı en fazla 80 karakter olabilir.";
      error.hidden = false;
      project.setAttribute("aria-invalid", "true");
      status.textContent = "Not hazırlanmadı. Proje adını düzeltin.";
      project.focus();
      return;
    }
    if (note.value.length > 500) {
      status.textContent = "Not hazırlanmadı. Kısa not en fazla 500 karakter olabilir.";
      note.focus();
      return;
    }
    clearError();
    const selected = selections();
    const text = [
      "DÖNGÜ — Atölye R12",
      "Görsel yapılandırma notu",
      "",
      `Proje: ${projectName}`,
      `Malzeme görünümü: ${appearanceNames[selected.appearance]}`,
      `Yüzey görünümü: ${finishNames[selected.finish]}`,
      `Not: ${note.value.trim() || "Belirtilmedi"}`,
      "",
      "Çizim: 6 bağlantı noktası / 1 merkez açıklığı.",
      "Seçenekler yalnız görsel sunum içindir; gerçek malzeme, üretim veya performans taahhüdü içermez.",
      "Sentetik tasarım gösterimi. Yerel olarak hazırlanmıştır; hiçbir yere gönderilmemiştir.",
      ""
    ].join("\n");
    releaseFile();
    content.textContent = text;
    download.hidden = true;
    try {
      objectUrl = URL.createObjectURL(new Blob([text], { type: "text/plain;charset=utf-8" }));
      download.href = objectUrl;
      download.hidden = false;
      status.textContent = `${appearanceNames[selected.appearance]} / ${finishNames[selected.finish]} seçimiyle not hazır. İçeriği kontrol edip dosyayı indirebilirsiniz.`;
    } catch {
      status.textContent = "Metin hazır; bu tarayıcıda dosya bağlantısı oluşturulamadı. Aşağıdaki metni seçip kopyalayabilirsiniz.";
    }
    prepared = true;
    panel.hidden = false;
    document.querySelector("#prepared-title").focus();
  });

  download.addEventListener("click", () => {
    status.textContent = "İndirme tarayıcınıza bırakıldı. Dosya kaydedilmezse aşağıdaki metni kopyalayın.";
  });
  window.addEventListener("pagehide", releaseFile);
  updateSummary();
})();
