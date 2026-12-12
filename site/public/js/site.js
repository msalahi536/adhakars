// husn.app: mobile menu, gentle reveal on scroll, and the forms (sent to /api/submit).
(() => {
  const btn = document.querySelector(".nav-menu"), menu = document.getElementById("mobile-menu");
  if (btn && menu) {
    const set = (open) => { btn.setAttribute("aria-expanded", String(open)); menu.hidden = !open; btn.setAttribute("aria-label", open ? "Close menu" : "Open menu"); };
    btn.addEventListener("click", () => set(menu.hidden));
    menu.addEventListener("click", (e) => { if (e.target.closest("a")) set(false); });
    document.addEventListener("keydown", (e) => { if (e.key === "Escape") set(false); });
  }

  // "Download" opens the right store straight away on a phone; on a computer it scrolls to the badges.
  const ua = navigator.userAgent, ios = /iPhone|iPad|iPod/.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1), android = /Android/.test(ua);
  const storeUrl = ios ? document.querySelector('meta[name="app-store"]')?.content : android ? document.querySelector('meta[name="google-play"]')?.content : null;
  if (storeUrl) for (const a of document.querySelectorAll(".nav-cta")) { a.href = storeUrl; a.target = "_blank"; a.rel = "noopener"; }

  // Reveal sections as they scroll in (skipped when the user prefers less motion).
  if ("IntersectionObserver" in window && !matchMedia("(prefers-reduced-motion: reduce)").matches) {
    const items = document.querySelectorAll(".feature, .endorse, .review, .access-card, .faq-home, .soft-card, .statement");
    const io = new IntersectionObserver((entries) => {
      for (const e of entries) if (e.isIntersecting) { e.target.classList.add("is-in"); io.unobserve(e.target); }
    }, { rootMargin: "0px 0px -8% 0px" });
    items.forEach((el, i) => { el.classList.add("reveal"); el.style.transitionDelay = `${(i % 4) * 60}ms`; io.observe(el); });
  }

  const email = document.querySelector('meta[name="contact-email"]')?.content;
  const done = {
    contact: ["Message sent.", "Thank you. We usually reply within 24 to 48 hours."],
    creator: ["Application received.", "Jazakum Allahu khayran. We review every application personally and will be in touch."],
    sponsor: ["Thank you for sponsoring.", "We will email you a secure payment link to start your sponsorship, in sha Allah."],
    talib: ["Application received.", "We read every application with care and confidentiality, and will email you soon, in sha Allah."],
  };
  for (const form of document.querySelectorAll("form[data-kind]")) {
    const note = form.querySelector("[data-note]"), submit = form.querySelector('button[type="submit"]');
    const original = note?.textContent ?? "";
    form.addEventListener("input", (e) => e.target.classList?.remove("is-invalid"));
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      let bad = null;
      for (const el of form.querySelectorAll("[required]")) {
        const ok = el.type === "email" ? /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.value.trim()) : !!el.value.trim();
        el.classList.toggle("is-invalid", !ok);
        if (!ok && !bad) bad = el;
      }
      if (bad) { bad.focus(); if (note) { note.textContent = "Please fill in the highlighted fields."; note.classList.add("is-error"); } return; }
      const data = Object.fromEntries(new FormData(form));
      submit.disabled = true; submit.dataset.label = submit.textContent; submit.textContent = "Sending…";
      try {
        const res = await fetch("/api/submit", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ kind: form.dataset.kind, ...data }) });
        if (!res.ok) throw new Error(String(res.status));
        const [title, text] = done[form.dataset.kind] ?? ["Sent.", "Thank you."];
        form.innerHTML = `<div class="form-done" role="status"><div class="check"><svg viewBox="0 0 24 24"><path fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round" d="m5 12.5 4.5 4.5L19 7.5"/></svg></div><h2>${title}</h2><p>${text}</p></div>`;
      } catch {
        submit.disabled = false; submit.textContent = submit.dataset.label;
        if (note) { note.classList.add("is-error"); note.innerHTML = `Something went wrong sending this. Please try again${email ? `, or email us at <a href="mailto:${email}">${email}</a>` : ""}.`; }
      }
    });
    if (note) note.dataset.original = original;
  }
})();
