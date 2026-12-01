/* KAVREN static site script (vanilla).
   The site is pre-rendered HTML. This file only wires up the interactions
   the old React bundle used to own: mobile menu, back-to-top, header state,
   scroll reveals, and the contact form. It never rewrites page content, so
   the HTML on the server is always what the visitor sees. */
(function () {
  "use strict";
  var reduceMotion =
    window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Mobile menu ---------- */
  var toggle = document.querySelector(".nav-toggle");
  var menu = document.getElementById("menu");
  function setMenu(open) {
    if (!toggle || !menu) return;
    if (open) {
      menu.setAttribute("data-open", "");
      toggle.setAttribute("aria-expanded", "true");
      document.body.classList.add("menu-open");
    } else {
      menu.removeAttribute("data-open");
      toggle.setAttribute("aria-expanded", "false");
      document.body.classList.remove("menu-open");
    }
  }
  if (toggle && menu) {
    toggle.addEventListener("click", function () {
      setMenu(!menu.hasAttribute("data-open"));
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) setMenu(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape") setMenu(false);
    });
  }

  /* ---------- Back to top ---------- */
  var toTop = document.querySelector(".to-top");
  if (toTop) {
    toTop.addEventListener("click", function () {
      window.scrollTo({ top: 0, behavior: reduceMotion ? "auto" : "smooth" });
    });
  }

  /* ---------- Header scrolled state ---------- */
  var header = document.querySelector(".site-header");
  function onScroll() {
    if (header) header.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  /* ---------- Scroll reveals ---------- */
  var revealEls = document.querySelectorAll(".reveal");
  if (revealEls.length && "IntersectionObserver" in window) {
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            io.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.1 }
    );
    revealEls.forEach(function (el) {
      io.observe(el);
    });
  } else {
    revealEls.forEach(function (el) {
      el.classList.add("is-in");
    });
  }

  /* ---------- Contact form ---------- */
  var form = document.querySelector("form.form");
  if (!form) return;

  var API_BASE = "https://kavren-contact.leme4668.workers.dev";
  var SERVICE_KEYS = ["custom-build", "growth-partner", "not-sure"];
  var SERVICE_TITLES = {
    "custom-build": "A custom build",
    "growth-partner": "Growth Partner (monthly)",
    "not-sure": "Not sure yet",
  };
  var pillInputs = Array.prototype.slice.call(
    document.querySelectorAll(".pills .pill input[type='checkbox']")
  );
  var statusBox = form.querySelector(".form-status");
  var submitBtn = form.querySelector('button[type="submit"]');
  var submitLabel = submitBtn ? submitBtn.innerHTML : "";
  var errors = {};

  function selectedServices() {
    var out = [];
    pillInputs.forEach(function (input, i) {
      if (input.checked && SERVICE_KEYS[i]) out.push(SERVICE_KEYS[i]);
    });
    return out;
  }

  /* Preselect from ?service= like the old app did. */
  (function preselect() {
    var service = null;
    try {
      service = new URLSearchParams(window.location.search).get("service");
    } catch (e) {
      service = null;
    }
    if (!service) return;
    var idx = SERVICE_KEYS.indexOf(service);
    if (idx === -1) idx = 0; /* unknown service key -> custom build */
    if (pillInputs[idx]) pillInputs[idx].checked = true;
  })();

  function fieldControl(name) {
    return form.querySelector('[name="' + name + '"]');
  }
  function fieldWrap(name) {
    var control = fieldControl(name);
    return control ? control.closest(".field") : null;
  }
  function showError(name, message) {
    var control = fieldControl(name);
    var wrap = fieldWrap(name);
    if (!control || !wrap) return;
    clearError(name);
    errors[name] = message;
    control.setAttribute("aria-invalid", "true");
    control.setAttribute("aria-describedby", "e-" + name);
    var p = document.createElement("p");
    p.className = "err";
    p.id = "e-" + name;
    p.textContent = message;
    wrap.appendChild(p);
  }
  function clearError(name) {
    var control = fieldControl(name);
    var wrap = fieldWrap(name);
    delete errors[name];
    if (control) {
      control.removeAttribute("aria-invalid");
      control.removeAttribute("aria-describedby");
    }
    if (wrap) {
      var old = wrap.querySelector("#e-" + name);
      if (old) old.remove();
    }
  }
  function validateField(name, value) {
    var message = "";
    if (name === "name" && !value.trim()) message = "Enter your name.";
    if (
      name === "email" &&
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)
    )
      message = "Enter an email address we can reply to.";
    if (name === "brief" && !value.trim())
      message = "Tell us a little about the idea.";
    if (message) showError(name, message);
    else clearError(name);
    return !message;
  }
  ["name", "email", "brief"].forEach(function (name) {
    var control = fieldControl(name);
    if (!control) return;
    control.addEventListener("blur", function () {
      if (control.value || errors[name]) validateField(name, control.value);
    });
    control.addEventListener("input", function () {
      if (errors[name]) validateField(name, control.value);
    });
  });

  function setStatus(html) {
    if (statusBox) statusBox.innerHTML = html;
  }
  function setSending(sending) {
    if (!submitBtn) return;
    submitBtn.disabled = sending;
    submitBtn.innerHTML = sending ? "Sending…" : submitLabel;
  }
  function esc(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");
  }
  function buildSummary(data) {
    return (
      "Name: " + data.name + "\n" +
      "Email: " + data.email + "\n" +
      "Company: " + (data.company || "-") + "\n" +
      "Current site: " + (data.current_site || "-") + "\n" +
      "Needs: " + (data.services.map(function (k) { return SERVICE_TITLES[k] || k; }).join(", ") || "-") + "\n" +
      "Start: " + (data.when || "-") + "\n\n" +
      data.brief
    );
  }
  function showFailure(unavailable, summary) {
    var strong = unavailable
      ? "We could not send this right now."
      : "Something went wrong on our side, so this was not sent.";
    var waHref =
      "https://wa.me/201036896092?text=" +
      encodeURIComponent("Hi KAVREN — my brief did not send from the website:\n\n" + summary);
    setStatus(
      "<p><strong>" + esc(strong) + "</strong> Your brief is below so nothing is lost. You can copy it, or send it straight to us on WhatsApp:</p>" +
        '<textarea readonly rows="7" aria-label="Your brief">' +
        esc(summary) +
        "</textarea>" +
        '<p><a class="btn btn--lime" href="' + waHref + '" target="_blank" rel="noopener">Send this brief on WhatsApp</a></p>'
    );
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    var data = new FormData(form);
    var payload = {
      name: String(data.get("name") || ""),
      email: String(data.get("email") || ""),
      company: String(data.get("company") || ""),
      current_site: String(data.get("current_site") || ""),
      services: selectedServices(),
      brief: String(data.get("brief") || ""),
      when: String(data.get("when") || ""),
      website: String(data.get("website") || ""),
    };
    var valid = ["name", "email", "brief"]
      .map(function (name) {
        return validateField(name, payload[name]);
      })
      .every(Boolean);
    if (!valid) {
      var firstInvalid = form.querySelector('[aria-invalid="true"]');
      if (firstInvalid) firstInvalid.focus();
      return;
    }
    var summary = buildSummary(payload);
    setStatus("");
    setSending(true);
    var controller = null;
    var timeoutId = null;
    var signal;
    try {
      controller = new AbortController();
      signal = controller.signal;
      timeoutId = setTimeout(function () {
        controller.abort();
      }, 45000);
    } catch (err) {
      signal = undefined;
    }
    fetch(API_BASE + "/api/contact", {
      method: "POST",
      headers: { "Content-Type": "application/json", Accept: "application/json" },
      body: JSON.stringify(payload),
      signal: signal,
    })
      .then(function (res) {
        if (timeoutId) clearTimeout(timeoutId);
        if (res.ok) {
          setSending(false);
          setStatus(
            "<p><strong>Thanks. Your brief was sent.</strong> We will reply to the email you gave.</p>"
          );
          form.reset();
          return null;
        }
        if (res.status === 422) {
          return res
            .json()
            .catch(function () {
              return {};
            })
            .then(function (body) {
              var fields = (body && body.fields) || {};
              Object.keys(fields).forEach(function (name) {
                if (fields[name]) showError(name, fields[name]);
              });
              setSending(false);
              var firstInvalid = form.querySelector('[aria-invalid="true"]');
              if (firstInvalid) firstInvalid.focus();
            });
        }
        setSending(false);
        showFailure(res.status === 503 || res.status === 404 || res.status === 405, summary);
        return null;
      })
      .catch(function () {
        if (timeoutId) clearTimeout(timeoutId);
        setSending(false);
        showFailure(true, summary);
      });
  });
})();
