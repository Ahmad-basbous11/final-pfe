(function () {
  function readConfig() {
    var el = document.getElementById("report-signature-config");
    if (!el) return null;
    try {
      return JSON.parse(el.textContent);
    } catch (e) {
      return null;
    }
  }

  function getCookie(name) {
    var match = document.cookie.match(new RegExp("(^| )" + name + "=([^;]+)"));
    return match ? decodeURIComponent(match[2]) : "";
  }

  function formatDateInput(value) {
    if (!value) return "";
    var parts = value.split("-");
    if (parts.length !== 3) return value;
    return parts[2] + "/" + parts[1] + "/" + parts[0];
  }

  function syncDates() {
    var picker = document.getElementById("report-date-picker");
    if (!picker) return;
    var text = formatDateInput(picker.value);
    document.querySelectorAll(".date-input").forEach(function (el) {
      el.value = text;
    });
  }

  function syncSignature(dataUrl) {
    var hasImage = Boolean(dataUrl);
    document.querySelectorAll(".signature-slot").forEach(function (slot) {
      var img = slot.querySelector(".signature-img");
      var line = slot.querySelector(".foot-line--sig");
      if (!img) return;
      if (hasImage) {
        img.src = dataUrl;
        img.hidden = false;
        if (line) line.hidden = true;
      } else {
        img.removeAttribute("src");
        img.hidden = true;
        if (line) line.hidden = false;
      }
    });
  }

  function setSaveStatus(message, isError) {
    var el = document.getElementById("signature-save-status");
    if (!el) return;
    el.textContent = message || "";
    el.classList.toggle("is-error", Boolean(isError));
  }

  function initSignaturePad(config, saveFn) {
    var canvas = document.getElementById("signature-pad");
    if (!canvas) return;
    var ctx = canvas.getContext("2d");
    if (!ctx) return;

    var drawing = false;
    var hasInk = false;
    var saveTimer = null;

    function scheduleSave() {
      if (!config || !saveFn) return;
      if (saveTimer) window.clearTimeout(saveTimer);
      saveTimer = window.setTimeout(saveFn, 700);
    }

    function pointFromEvent(evt) {
      var rect = canvas.getBoundingClientRect();
      var clientX = evt.clientX;
      var clientY = evt.clientY;
      if (evt.touches && evt.touches.length) {
        clientX = evt.touches[0].clientX;
        clientY = evt.touches[0].clientY;
      }
      return {
        x: ((clientX - rect.left) * canvas.width) / rect.width,
        y: ((clientY - rect.top) * canvas.height) / rect.height,
      };
    }

    function beginStroke(evt) {
      drawing = true;
      var p = pointFromEvent(evt);
      ctx.beginPath();
      ctx.moveTo(p.x, p.y);
      if (evt.cancelable) evt.preventDefault();
    }

    function moveStroke(evt) {
      if (!drawing) return;
      var p = pointFromEvent(evt);
      ctx.lineWidth = 2;
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.strokeStyle = "#111";
      ctx.lineTo(p.x, p.y);
      ctx.stroke();
      hasInk = true;
      if (evt.cancelable) evt.preventDefault();
    }

    function endStroke() {
      if (!drawing) return;
      drawing = false;
      if (hasInk) {
        var dataUrl = canvas.toDataURL("image/png");
        syncSignature(dataUrl);
        scheduleSave();
      }
    }

    function loadInitialSignature(dataUrl) {
      if (!dataUrl) return;
      var img = new Image();
      img.onload = function () {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        hasInk = true;
        syncSignature(dataUrl);
      };
      img.src = dataUrl;
    }

    canvas.addEventListener("mousedown", beginStroke);
    canvas.addEventListener("mousemove", moveStroke);
    window.addEventListener("mouseup", endStroke);
    canvas.addEventListener("touchstart", beginStroke, { passive: false });
    canvas.addEventListener("touchmove", moveStroke, { passive: false });
    window.addEventListener("touchend", endStroke);

    var clearBtn = document.getElementById("signature-clear");
    if (clearBtn) {
      clearBtn.addEventListener("click", function () {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        hasInk = false;
        syncSignature("");
        scheduleSave();
      });
    }

    if (config && config.signature_data) {
      loadInitialSignature(config.signature_data);
    }

    return {
      currentDataUrl: function () {
        return hasInk ? canvas.toDataURL("image/png") : "";
      },
    };
  }

  function initDatePicker(config, saveFn) {
    var picker = document.getElementById("report-date-picker");
    if (!picker) return;
    if (config && config.signed_date) {
      picker.value = config.signed_date;
    } else {
      var today = new Date();
      var month = String(today.getMonth() + 1).padStart(2, "0");
      var day = String(today.getDate()).padStart(2, "0");
      picker.value = today.getFullYear() + "-" + month + "-" + day;
    }
    picker.addEventListener("change", function () {
      syncDates();
      if (saveFn) saveFn();
    });
    syncDates();
  }

  function buildSaveFn(config, padApi) {
    if (!config || !config.save_url) return null;
    return function saveSignature() {
      var picker = document.getElementById("report-date-picker");
      var signedDate = picker ? picker.value : "";
      var signature = padApi ? padApi.currentDataUrl() : "";
      if (!signedDate && !signature) {
        setSaveStatus("اختر تاريخاً أو ارسم إمضاءً للحفظ.", true);
        return;
      }
      setSaveStatus("جاري الحفظ…", false);
      fetch(config.save_url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": getCookie("csrftoken"),
        },
        body: JSON.stringify({
          ms_id: config.ms_id,
          year_id: config.year_id,
          session_type: config.session_type,
          role: config.role,
          report_kind: config.report_kind,
          signed_date: signedDate,
          signature: signature,
        }),
        credentials: "same-origin",
      })
        .then(function (res) {
          return res.json().then(function (data) {
            return { ok: res.ok, data: data };
          });
        })
        .then(function (result) {
          if (!result.ok || !result.data.ok) {
            throw new Error(
              (result.data && result.data.error) || "تعذّر الحفظ."
            );
          }
          setSaveStatus("تم الحفظ في قاعدة البيانات.", false);
        })
        .catch(function (err) {
          setSaveStatus(err.message || "تعذّر الحفظ.", true);
        });
    };
  }

  function initReadonlyDisplay(config) {
    if (config.signed_date) {
      var text = formatDateInput(config.signed_date);
      document.querySelectorAll(".date-input").forEach(function (el) {
        el.value = text;
      });
    }
    if (config.signature_data) {
      syncSignature(config.signature_data);
    }
  }

  function init() {
    var config = readConfig();
    if (config && config.readonly) {
      initReadonlyDisplay(config);
      return;
    }

    var saveFn = null;
    var padApi = initSignaturePad(config, function () {
      if (saveFn) saveFn();
    });
    saveFn = buildSaveFn(config, padApi);
    initDatePicker(config, saveFn);

    var saveBtn = document.getElementById("signature-save-btn");
    if (saveBtn && saveFn) {
      saveBtn.addEventListener("click", saveFn);
    }

    window.addEventListener("beforeprint", syncDates);

    if (!config) {
      var pickerOnly = document.getElementById("report-date-picker");
      if (pickerOnly) {
        pickerOnly.addEventListener("change", syncDates);
        if (!pickerOnly.value) {
          var today = new Date();
          var iso =
            today.getFullYear() +
            "-" +
            String(today.getMonth() + 1).padStart(2, "0") +
            "-" +
            String(today.getDate()).padStart(2, "0");
          pickerOnly.value = iso;
          syncDates();
        }
      }
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();
