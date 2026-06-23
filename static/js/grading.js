(function () {
  const root = document.getElementById("grading-root");
  if (!root) return;

  const msId = root.dataset.msId;
  const yearId = root.dataset.yearId;
  const role = root.dataset.role;
  const sessionType = root.dataset.sessionType;
  const finalUrl = root.dataset.finalUrl;
  const reportUrl = root.dataset.reportUrl;
  const staffMode = root.dataset.staffMode === "1";

  function getCookie(name) {
    const v = document.cookie.match("(^|;)\\s*" + name + "\\s*=\\s*([^;]+)");
    return v ? v.pop() : "";
  }
  const csrftoken = getCookie("csrftoken");

  async function readJsonSafe(res) {
    try {
      return await res.json();
    } catch (_) {
      return null;
    }
  }

  function openExternalWithFallback(url, purpose) {
    const win = window.open(url, "_blank");
    if (win) {
      try {
        win.opener = null;
      } catch (_) {}
      return true;
    }
    alert(
      `Popup blocked while opening ${purpose}. A link will be shown now; open it manually.`
    );
    window.prompt(`Copy/open this ${purpose} link:`, url);
    return false;
  }

  function escapeHtml(text) {
    return String(text || "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function showWhatsappLinksPanel(wlist) {
    const panel = document.getElementById("whatsapp-links-panel");
    if (!panel) return false;
    const all = wlist || [];
    const items = all.filter((w) => w && w.wa_url && !w.auto_sent && !w.missing_phone);
    if (!items.length) {
      return false;
    }
    panel.classList.remove("hidden");
    panel.style.display = "block";
    let html =
      "<p class=\"small\" style=\"margin:0 0 0.5rem;\"><strong style=\"color:#128C7E;\">WhatsApp</strong> — click the button, then press <strong>Send</strong> in the chat:</p>" +
      items
        .map(
          (w) =>
            '<p style="margin:0.35rem 0;"><a class="btn small primary" href="' +
            escapeHtml(w.wa_url) +
            '" target="_blank" rel="noopener noreferrer">WhatsApp → ' +
            escapeHtml(w.username || w.corrector || "user") +
            "</a></p>"
        )
        .join("");
    panel.innerHTML = html;
    panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
    return true;
  }

  function presentWhatsappPayload(entry) {
    const panel = document.getElementById("whatsapp-links-panel");
    if (!panel) return "";
    if (!entry) {
      panel.classList.add("hidden");
      panel.innerHTML = "";
      return "";
    }
    if (entry.wa_url && entry.ok !== false) {
      showWhatsappLinksPanel([
        {
          username: entry.corrector || entry.username || "Second corrector",
          wa_url: entry.wa_url,
        },
      ]);
      return "";
    }
    if (entry.error) {
      panel.classList.remove("hidden");
      panel.style.display = "block";
      panel.innerHTML =
        '<p class="small" style="margin:0;"><strong style="color:#128C7E;">WhatsApp</strong> — ' +
        escapeHtml(entry.error) +
        "</p>";
      panel.scrollIntoView({ behavior: "smooth", block: "nearest" });
      return entry.error;
    }
    panel.classList.add("hidden");
    panel.innerHTML = "";
    return "";
  }

  function showWhatsappHandoff(entry) {
    return presentWhatsappPayload(entry);
  }

  let questions = [];
  let exams = [];
  let marks = {};
  let firstFinalizeDone = false;
  let firstHandoffSent = false;

  const rubricBody = document.getElementById("rubric-body");
  const marksHead = document.getElementById("marks-head");
  const marksBody = document.getElementById("marks-body");
  const totalsBody = document.getElementById("totals-body");
  const waitBanner = document.getElementById("wait-banner");
  const rubricSection = document.getElementById("rubric-section");
  const linkFinal = document.getElementById("link-final");
  const btnOpenReport = document.getElementById("btn-open-report");
  const saveMsg = document.getElementById("save-msg");
  const firstSendPanel = document.getElementById("first-send-panel");
  const firstSendText = document.getElementById("first-send-text");
  const btnSendHandoff = document.getElementById("btn-send-handoff");

  function updateFirstSendPanel(data) {
    if (role !== "first" || !firstSendPanel || !firstSendText || !btnSendHandoff) return;
    if (!data.first_marks_complete) {
      firstSendPanel.classList.add("hidden");
      firstSendText.innerHTML = "";
      btnSendHandoff.classList.add("hidden");
      return;
    }
    firstSendPanel.classList.remove("hidden");
    if (data.first_handoff_sent) {
      firstSendText.innerHTML =
        "<strong>EN:</strong> You have submitted your marks to the administration and notified the " +
        "second corrector. They can now enter their marks.<br><em>If you change any mark later, click " +
        "<strong>Save marks</strong> — the second corrector gets an in-app notification and " +
        "a <strong>WhatsApp button</strong> stays below (after the first handoff) if their phone number is on file.</em><br><br>" +
        '<strong>عربي:</strong> تم تسليم العلامات للإدارة وإشعار المصحّح الثاني؛ يمكنه الآن إدخال علاماته.<br>' +
        "<em>إذا عدّلت أي علامة لاحقاً، اضغط <strong>حفظ العلامات</strong> — يصل للمصحّح الثاني إشعار داخل النظام " +
        "ويبقى زر واتساب أدناه (بعد أول تسليم) إذا كان رقمه مسجّلاً.</em>";
      btnSendHandoff.classList.add("hidden");
    } else {
      firstSendText.textContent =
        "You have entered marks for all students. Click Send to notify the second corrector via WhatsApp and inform the administration that the examination papers are submitted.";
      btnSendHandoff.classList.remove("hidden");
    }
  }

  function extractWhatsappListFromSaveData(data) {
    if (!data) return [];
    if (data.second_finalize && data.second_finalize.recorrection_whatsapp) {
      return data.second_finalize.recorrection_whatsapp;
    }
    if (data.mark_discrepancy && data.mark_discrepancy.recorrection_whatsapp) {
      return data.mark_discrepancy.recorrection_whatsapp;
    }
    if (data.discrepancy_whatsapp && data.discrepancy_whatsapp.recorrection_whatsapp) {
      return data.discrepancy_whatsapp.recorrection_whatsapp;
    }
    return [];
  }

  function applyWhatsappFromSaveData(data) {
    if (role === "second") return false;
    const wlist = extractWhatsappListFromSaveData(data);
    if (!wlist.length) return false;
    let shown = showWhatsappLinksPanel(wlist);
    const nums =
      (data.discrepancy_whatsapp && data.discrepancy_whatsapp.disputed_exam_numbers) ||
      (data.mark_discrepancy && data.mark_discrepancy.disputed_exam_numbers) ||
      (data.second_finalize && data.second_finalize.disputed_exam_numbers) ||
      [];
    if (nums.length && shown) {
      alert(
        "Correction error: exam number(s) " +
          nums.join(", ") +
          " — click the green WhatsApp button below and press Send in each chat."
      );
    }
    return shown;
  }

  function handleSecondFinalizeFromPayload(data) {
    if (!data || !data.second_finalize || !data.second_finalize.ok) return false;
    const sf = data.second_finalize;
    const msg = document.getElementById("export-msg");
    if (msg && sf.files) {
      msg.textContent =
        "Second round closed. Exported: " +
        sf.files.final +
        (sf.final_printable_url
          ? " | Printable: " + sf.final_printable_url
          : " | Final average printable is on your dashboard.");
    }
    if (linkFinal) {
      linkFinal.href = finalUrl;
      linkFinal.classList.remove("hidden");
    }
    if ((sf.disputed_exam_numbers || []).length && !(sf.recorrection_whatsapp || []).length) {
      alert(
        "Second round saved. Some exams have difference >= 10/100. Check dashboard notifications."
      );
    } else if (!(sf.disputed_exam_numbers || []).length) {
      alert(
        "Second round saved. Final average printable is on your dashboard. Open final results for details."
      );
    }
    return true;
  }

  function revealPrintableReport(url) {
    if (!url || !btnOpenReport) return;
    btnOpenReport.href = url;
    btnOpenReport.classList.remove("hidden");
  }

  function showSaveMessage(text) {
    if (!saveMsg) return;
    if (!text) {
      saveMsg.textContent = "";
      saveMsg.classList.add("hidden");
      return;
    }
    saveMsg.textContent = text;
    saveMsg.classList.remove("hidden");
  }

  function handleMarkDiscrepancyFromPayload(data) {
    /* WhatsApp handled by applyWhatsappFromSaveData */
  }

  function key(examId, qid) {
    return examId + ":" + qid;
  }

  function maxSum() {
    return questions.reduce((s, q) => s + Number(q.part_mark || 0), 0);
  }

  function totalForExam(examId) {
    const denom = maxSum();
    if (denom <= 0) return 0;
    let earned = 0;
    questions.forEach((q) => {
      const k = key(examId, q.id);
      earned += Number(marks[k] != null ? marks[k] : 0);
    });
    return Math.round((earned / denom) * 10000) / 100;
  }

  function renderRubricEditor() {
    rubricBody.innerHTML = "";
    const rows = questions.length
      ? questions
      : [{ question_title: "", part_title: "", part_mark: "" }];
    rows.forEach((q, i) => {
      const tr = document.createElement("tr");
      tr.innerHTML = `
        <td><input type="text" data-f="question_title" value="${escapeAttr(q.question_title || "")}"></td>
        <td><input type="text" data-f="part_title" value="${escapeAttr(q.part_title || "")}"></td>
        <td><input type="number" step="0.5" data-f="part_mark" value="${q.part_mark != null ? q.part_mark : ""}"></td>
        <td><button type="button" class="btn small ghost btn-rm">✕</button></td>`;
      rubricBody.appendChild(tr);
    });
    rubricBody.querySelectorAll(".btn-rm").forEach((btn) => {
      btn.addEventListener("click", () => {
        btn.closest("tr").remove();
      });
    });
  }

  function readRubricFromDom() {
    const parts = [];
    rubricBody.querySelectorAll("tr").forEach((tr) => {
      const ins = tr.querySelectorAll("input");
      if (ins.length < 3) return;
      parts.push({
        question_title: ins[0].value.trim(),
        part_title: ins[1].value.trim(),
        part_mark: parseFloat(ins[2].value) || 0,
      });
    });
    return parts;
  }

  function escapeAttr(s) {
    return s.replace(/&/g, "&amp;").replace(/"/g, "&quot;").replace(/</g, "&lt;");
  }

  function renderMarksGrid() {
    marksHead.innerHTML = "";
    marksBody.innerHTML = "";
    if (!questions.length) {
      marksBody.innerHTML =
        '<tr><td colspan="99" class="muted">Save a rubric first.</td></tr>';
      return;
    }
    const grouped = [];
    const byQuestion = {};
    questions.forEach((q) => {
      const keyQ = (q.question_title || "?").trim();
      if (!byQuestion[keyQ]) {
        byQuestion[keyQ] = [];
        grouped.push({ question: keyQ, items: byQuestion[keyQ] });
      }
      byQuestion[keyQ].push(q);
    });

    const hr1 = document.createElement("tr");
    const thNo = document.createElement("th");
    thNo.rowSpan = 2;
    thNo.textContent = "No";
    hr1.appendChild(thNo);
    grouped.forEach((g) => {
      const total = g.items.reduce((s, x) => s + Number(x.part_mark || 0), 0);
      const th = document.createElement("th");
      th.colSpan = g.items.length;
      th.textContent = `${g.question} (${total} points)`;
      hr1.appendChild(th);
    });
    const thNote = document.createElement("th");
    thNote.rowSpan = 2;
    thNote.textContent = "Note/100";
    hr1.appendChild(thNote);

    const hr2 = document.createElement("tr");
    questions.forEach((q) => {
      const th = document.createElement("th");
      const pm = Number(q.part_mark || 0);
      th.textContent = `${q.part_title || "part"} (${pm})`;
      hr2.appendChild(th);
    });
    marksHead.appendChild(hr1);
    marksHead.appendChild(hr2);

    exams.forEach((ex) => {
      const tr = document.createElement("tr");
      const td0 = document.createElement("td");
      td0.textContent = ex.exam_number;
      tr.appendChild(td0);
      questions.forEach((q) => {
        const td = document.createElement("td");
        const inp = document.createElement("input");
        inp.type = "number";
        inp.step = "0.5";
        inp.dataset.examId = ex.id;
        inp.dataset.qid = q.id;
        const k = key(ex.id, q.id);
        if (marks[k] != null) inp.value = marks[k];
        inp.addEventListener("input", () => {
          marks[k] = inp.value === "" ? null : parseFloat(inp.value);
          const totalCell = tr.querySelector(".total-cell");
          if (totalCell) totalCell.textContent = totalForExam(ex.id).toFixed(2);
        });
        td.appendChild(inp);
        tr.appendChild(td);
      });
      const tdTotal = document.createElement("td");
      tdTotal.className = "total-cell";
      tdTotal.textContent = totalForExam(ex.id).toFixed(2);
      tr.appendChild(tdTotal);
      marksBody.appendChild(tr);
    });
  }

  function renderTotals() {
    totalsBody.innerHTML = "";
    exams.forEach((ex) => {
      const tr = document.createElement("tr");
      const t = totalForExam(ex.id);
      tr.innerHTML = `<td>${ex.exam_number}</td><td>${t}</td>`;
      totalsBody.appendChild(tr);
    });
  }

  async function fetchHandoffWhatsapp() {
    const res = await fetch("/api/prepare-whatsapp-second/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": csrftoken,
      },
      body: JSON.stringify({
        material_section_id: parseInt(msId, 10),
        academic_year_id: parseInt(yearId, 10),
        session_type: sessionType,
      }),
    });
    const data = await readJsonSafe(res);
    if (!res.ok) return null;
    return data;
  }

  async function loadSession() {
    const res = await fetch(
      `/api/session/${msId}/${yearId}/${encodeURIComponent(sessionType)}/?role=${encodeURIComponent(role)}`
    );
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Could not load session");
      return null;
    }
    questions = data.questions || [];
    exams = data.exams || [];
    marks = {};
    Object.keys(data.marks || {}).forEach((k) => {
      marks[k] = data.marks[k];
    });
    firstFinalizeDone = !!data.first_finalize_done;
    if (data.staff_editor && role === "second") {
      firstFinalizeDone = true;
    }

    if (role === "second" && !firstFinalizeDone && !staffMode) {
      waitBanner.classList.remove("hidden");
      rubricSection.classList.add("hidden");
      document.getElementById("marks-section").classList.add("hidden");
      document.getElementById("totals-section").classList.add("hidden");
      return data;
    }
    waitBanner.classList.add("hidden");

    if (role === "second") {
      rubricSection.classList.add("hidden");
      if (linkFinal) {
        if (data.second_round_complete) {
          linkFinal.href = finalUrl;
          linkFinal.classList.remove("hidden");
        } else {
          linkFinal.classList.add("hidden");
        }
      }
    }

    renderRubricEditor();
    renderMarksGrid();

    if (role === "first") {
      firstHandoffSent = !!data.first_handoff_sent;
      updateFirstSendPanel(data);
      if (data.first_handoff_sent && data.whatsapp_to_second) {
        presentWhatsappPayload(data.whatsapp_to_second);
      } else if (data.first_handoff_sent) {
        const wa = await fetchHandoffWhatsapp();
        if (wa) presentWhatsappPayload(wa);
      }
    }
    return data;
  }

  document.getElementById("btn-add-part").addEventListener("click", () => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td><input type="text" data-f="question_title" value=""></td>
      <td><input type="text" data-f="part_title" value=""></td>
      <td><input type="number" step="0.5" data-f="part_mark" value=""></td>
      <td><button type="button" class="btn small ghost btn-rm">✕</button></td>`;
    rubricBody.appendChild(tr);
    tr.querySelector(".btn-rm").addEventListener("click", () => tr.remove());
  });

  document.getElementById("btn-save-rubric").addEventListener("click", async () => {
    const parts = readRubricFromDom().filter(
      (p) => p.question_title || p.part_title || p.part_mark
    );
    const res = await fetch("/api/save-rubric/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": csrftoken,
      },
      body: JSON.stringify({
        material_section_id: parseInt(msId, 10),
        academic_year_id: parseInt(yearId, 10),
        session_type: sessionType,
        parts,
      }),
    });
    const data = await res.json();
    if (!res.ok) {
      alert(data.error || "Could not save rubric");
      return;
    }
    questions = data.questions || [];
    await loadSession();
  });

  async function saveMarks() {
    const expectedCells =
      questions.length && exams.length ? questions.length * exams.length : 0;
    const payload = [];
    marksBody.querySelectorAll("input[type='number']").forEach((inp) => {
      const examId = parseInt(inp.dataset.examId, 10);
      const qid = parseInt(inp.dataset.qid, 10);
      if (!Number.isFinite(examId) || !Number.isFinite(qid)) return;
      const ex = exams.find((e) => e.id === examId);
      if (!ex) return;
      let v = inp.value === "" ? 0 : parseFloat(inp.value);
      if (!Number.isFinite(v)) v = 0;
      payload.push({
        exam_number: ex.exam_number,
        question_id: qid,
        mark: v,
      });
    });
    if (expectedCells && payload.length !== expectedCells) {
      alert(
        "Could not read every mark cell (" +
          payload.length +
          " of " +
          expectedCells +
          "). Refresh the page, then save or send again."
      );
      return { ok: false, data: null };
    }
    const res = await fetch("/api/save-marks/", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": csrftoken,
      },
      body: JSON.stringify({
        material_section_id: parseInt(msId, 10),
        academic_year_id: parseInt(yearId, 10),
        session_type: sessionType,
        role,
        marks: payload,
      }),
    });
    const data = await readJsonSafe(res);
    if (!res.ok) {
      if (res.status === 403) {
        alert("Session expired (CSRF). Refresh the page and sign in again, then retry.");
      } else {
        alert((data && data.error) || "Could not save marks");
      }
      return { ok: false, data: null };
    }
    return { ok: true, data };
  }

  document.getElementById("btn-save-marks").addEventListener("click", async () => {
    const sm = await saveMarks();
    if (!sm.ok) return;
    await loadSession();
    if (sm.data && sm.data.second_finalize && sm.data.second_finalize.ok === false) {
      alert(
        sm.data.second_finalize.error ||
          "Marks were saved, but the second round could not be closed automatically."
      );
      return;
    }
    const finalized = handleSecondFinalizeFromPayload(sm.data);
    const waShown = applyWhatsappFromSaveData(sm.data);

    const wts = sm.data && sm.data.whatsapp_to_second;
    if (!finalized && role === "first" && wts) {
      const waErr = presentWhatsappPayload(wts);
      if (waErr) {
        showSaveMessage("Marks saved. " + waErr);
      } else if (wts.ok && wts.wa_url) {
        showSaveMessage("Marks saved. Click the green WhatsApp button below and press Send.");
      }
    }

    const reportHref = sm.data && sm.data.saved_report_url;
    if (reportHref) {
      revealPrintableReport(reportHref);
      if (!waShown && !(wts && wts.ok && wts.wa_url)) {
        showSaveMessage("Marks saved. Click Open printable report to view or print.");
      }
    } else if (!waShown && !(wts && wts.ok && wts.wa_url)) {
      showSaveMessage("Marks saved.");
    }

    if (sm.data && sm.data.final_printable_url && !sm.data.second_finalize) {
      alert(
        "Final average sheet is available on your dashboard under My saved printable marks sheets."
      );
    }
  });

  document.getElementById("btn-show-totals").addEventListener("click", async () => {
    const sm = await saveMarks();
    if (!sm.ok) return;
    await loadSession();
    if (sm.data && sm.data.second_finalize && sm.data.second_finalize.ok === false) {
      alert(
        sm.data.second_finalize.error ||
          "Marks were saved, but the second round could not be closed automatically."
      );
    } else {
      handleSecondFinalizeFromPayload(sm.data);
    }
    renderTotals();
    document.getElementById("totals-section").classList.remove("hidden");
    const reportHref = (sm.data && sm.data.saved_report_url) || reportUrl;
    revealPrintableReport(reportHref);
    showSaveMessage("Totals updated. Click Open printable report to print.");
    document.getElementById("totals-section").scrollIntoView({ behavior: "smooth", block: "start" });
  });

  if (btnSendHandoff) {
    btnSendHandoff.addEventListener("click", async () => {
      const sm = await saveMarks();
      if (!sm.ok) return;
      if (role === "first" && sm.data && sm.data.first_marks_complete === false) {
        alert(
          "Marks were not fully stored on the server. Refresh the page, use Save marks once, then try Send again."
        );
        await loadSession();
        return;
      }
      const res = await fetch("/api/first-corrector-send/", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "X-CSRFToken": csrftoken,
        },
        body: JSON.stringify({
          material_section_id: parseInt(msId, 10),
          academic_year_id: parseInt(yearId, 10),
          session_type: sessionType,
        }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok) {
        if (res.status === 403) {
          alert("Session expired (CSRF). Refresh the page and sign in again, then retry.");
        } else {
          alert((data && data.error) || "Send failed");
        }
        return;
      }
      const msg = document.getElementById("export-msg");
      if (msg && data.files) {
        msg.textContent =
          "Exported: rubric & marks → " +
          data.files.rubric_marks +
          " | totals → " +
          data.files.totals;
      }
      let handoffMsg = data.already_sent_before
        ? "Handoff was already recorded before; exports were refreshed."
        : "Handoff sent. Second corrector was notified in the app.";
      if (data.whatsapp) {
        const waErr = presentWhatsappPayload(data.whatsapp);
        if (data.whatsapp.ok && data.whatsapp.wa_url) {
          handoffMsg += " Click the green WhatsApp button below and press Send in the chat.";
        } else if (waErr) {
          handoffMsg += " " + waErr;
        }
      } else {
        const wa = await fetchHandoffWhatsapp();
        if (wa) {
          const waErr = presentWhatsappPayload(wa);
          if (wa.ok && wa.wa_url) {
            handoffMsg += " Click the green WhatsApp button below and press Send in the chat.";
          } else if (waErr) {
            handoffMsg += " " + waErr;
          }
        }
      }
      alert(handoffMsg);
      await loadSession();
    });
  }

  loadSession();
})();
