(function () {
  function getCookie(name) {
    const v = document.cookie.match("(^|;)\\s*" + name + "\\s*=\\s*([^;]+)");
    return v ? v.pop() : "";
  }

  function ensureEmptyState(list) {
    if (list.querySelector("li.notif-item")) return;
    if (list.querySelector("li.muted")) return;
    const li = document.createElement("li");
    li.className = "muted";
    li.textContent = "No notifications.";
    list.appendChild(li);
  }

  function syncNotifChrome(list) {
    const panel = list.closest(".panel");
    const remaining = list.querySelectorAll("li.notif-item").length;
    const badge = panel ? panel.querySelector("h2 .badge") : null;
    const clearBtn = panel ? panel.querySelector("#btn-clear-notifs") : null;
    if (remaining) {
      if (badge) badge.textContent = String(remaining);
    } else {
      if (badge) badge.remove();
      if (clearBtn) clearBtn.remove();
      ensureEmptyState(list);
    }
  }

  async function dismissNotification(url, notificationId) {
    const body = notificationId ? { notification_id: notificationId } : {};
    const res = await fetch(url, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "X-CSRFToken": getCookie("csrftoken"),
      },
      credentials: "same-origin",
      body: JSON.stringify(body),
    });
    return res.ok;
  }

  document.querySelectorAll(".notif-list[data-dismiss-url]").forEach(function (list) {
    const url = list.getAttribute("data-dismiss-url");
    if (!url) return;

    list.addEventListener("click", async function (e) {
      const li = e.target.closest("li.notif-item");
      if (!li) return;
      const id = parseInt(li.getAttribute("data-notification-id"), 10);
      if (!id) return;
      if (await dismissNotification(url, id)) {
        li.remove();
        syncNotifChrome(list);
      }
    });

    list.addEventListener("keydown", async function (e) {
      if (e.key !== "Enter" && e.key !== " ") return;
      const li = e.target.closest("li.notif-item");
      if (!li) return;
      e.preventDefault();
      li.click();
    });
  });

  document.querySelectorAll("#btn-clear-notifs").forEach(function (btn) {
    btn.addEventListener("click", async function () {
      const panel = btn.closest(".panel");
      const list = panel ? panel.querySelector(".notif-list[data-dismiss-url]") : null;
      if (!list) return;
      const url = list.getAttribute("data-dismiss-url");
      if (!url) return;
      if (await dismissNotification(url, null)) {
        list.querySelectorAll("li.notif-item").forEach(function (li) {
          li.remove();
        });
        syncNotifChrome(list);
      }
    });
  });
})();
