/* ===== Rhenante Travel & Tours: site logic. Content comes from site-config.json ===== */

const $ = (s, root = document) => root.querySelector(s);
const $$ = (s, root = document) => [...root.querySelectorAll(s)];
const peso = n => "PHP " + n.toLocaleString("en-PH");
const todayISO = () => new Date().toLocaleDateString("en-CA");
const getPath = (obj, path) => path.split(".").reduce((o, k) => o?.[k], obj);

function toast(msg) {
  const t = $("#toast");
  if (!t) return;
  t.textContent = msg;
  t.classList.add("show");
  setTimeout(() => t.classList.remove("show"), 2500);
}

async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    window.prompt("Copy this text:", text);
    return false;
  }
}

async function init() {
  const CFG = await fetch("site-config.json", { cache: "no-store" }).then(r => r.json());
  const TOURS = Object.fromEntries(CFG.tours.map(t => [t.id, t]));

  // Text, links, and the hero photo come from the config
  
  $$("[data-bind]").forEach(n => {
    const v = getPath(CFG, n.dataset.bind);
    if (v != null) n.textContent = v;
  });
  $$("[data-href]").forEach(n => {
    const v = getPath(CFG, n.dataset.href);
    if (v) n.href = v;
  });
  document.documentElement.style.setProperty("--hero-img", `url("${CFG.hero.image}")`);

    // Logo as the fixed background behind the hero
  if (CFG.brand?.logo) {
    document.documentElement.style.setProperty("--logo-bg", `url("${CFG.brand.logo}")`);
  }

  // Logo in the header and the browser tab
  
  if (CFG.brand?.logo) {
    const logo = $("#brand-logo");
    const icon = $("#brand-icon");
    if (logo) logo.src = CFG.brand.logo;
    if (icon) icon.href = CFG.brand.logo;
  }

  // Payment and contact lists
  
  const payList = $("#payment-list");
  if (payList && CFG.payment?.methods) {
    payList.innerHTML = CFG.payment.methods
      .map(m => `<li><strong>${m.label}:</strong> ${m.details}</li>`).join("");
  }
  const contactList = $("#contact-list");
  if (contactList && CFG.contact?.lines) {
    contactList.innerHTML = CFG.contact.lines
      .map(l => `<p>${l.label}: ${l.value}</p>`).join("");
  }

  // Tour cards with inclusions, exclusions, and food
  
  $("#tour-grid").innerHTML = CFG.tours.map(t => {
    const inc = (t.inclusions || []).map(i => `<li>${i.text}</li>`).join("");
    const exc = (t.exclusions || []).map(e => `<li>${e.text}</li>`).join("");
    const food = t.food?.included
      ? `<li>With food: ${t.food.details}</li>`
      : `<li>Without food</li>`;
    return `
    <article class="card">
      <img src="${t.img}" alt="${t.name} photo" loading="lazy">
      <div class="card-body">
        <h3>${t.name}</h3>
        <p>${t.desc}</p>
        <ul class="meta"><li>Duration: ${t.duration}</li>${food}</ul>
        <div class="incl">
          ${inc ? `<h4>Inclusions</h4><ul>${inc}</ul>` : ""}
          ${exc ? `<h4>Exclusions</h4><ul class="no">${exc}</ul>` : ""}
        </div>
        <p class="price">Starts at ${peso(t.adult)} per adult</p>
        <button class="btn btn-primary" data-tour="${t.id}">Book this tour</button>
        <div class="share">
          <button data-share="facebook">Facebook</button>
          <button data-share="messenger">Messenger</button>
          <button data-share="copy">Copy link</button>
        </div>
      </div>
    </article>`;
  }).join("");

  // Choose food button on tours that include food
  
  $$("#tour-grid [data-tour]").forEach(b => {
    if (TOURS[b.dataset.tour]?.food?.included) {
      b.insertAdjacentHTML("afterend", ` <button class="btn btn-ghost food-go">Choose food</button>`);
    }
  });

  // Gallery
  
  $("#gallery-grid").innerHTML = CFG.gallery
    .map(g => `<img src="${g.src}" alt="${g.alt}" loading="lazy">`).join("");

  // Booking form setup
  
  const form = $("#booking-form");
  const el = form.elements;
  el.tour.innerHTML = `<option value="">Choose a tour</option>` +
    CFG.tours.map(t => `<option value="${t.id}">${t.name}</option>`).join("");
  el.date.min = todayISO();
  $("#year").textContent = new Date().getFullYear();

  // Price estimate
  
  function estimate() {
    const t = TOURS[el.tour.value];
    const adults = +el.adults.value || 0;
    const children = +el.children.value || 0;
    $("#estimate").textContent = !t || adults < 1
      ? "Choose a tour and number of adults to see an estimate."
      : `Estimated total: ${peso(t.adult * adults + t.child * children)} (pending confirmation)`;
  }

  // Validation
  
  function validate() {
    const errs = {};
    const phone = el.phone.value.replace(/[\s-]/g, "");
    if (!el.fullname.value.trim()) errs.fullname = "Please enter your full name.";
    if (!/^(\+?63|0)9\d{9}$/.test(phone)) errs.phone = "Enter a valid PH mobile number, e.g. 0917 123 4567.";
    if (!/^\S+@\S+\.\S+$/.test(el.email.value.trim())) errs.email = "Enter a valid email address.";
    if (!el.tour.value) errs.tour = "Please choose a tour.";
    if (!el.date.value || el.date.value < todayISO()) errs.date = "Choose today or a future date.";
    if (!(+el.adults.value >= 1)) errs.adults = "At least 1 adult is required.";
    if (!el.pickup.value.trim()) errs.pickup = "Please enter a pick-up location.";
    $$("[data-error]").forEach(e => (e.textContent = errs[e.dataset.error] || ""));
    return Object.keys(errs).length === 0;
  }

  // Message used by the Messenger, Text, and Call buttons
  
  function bookingMessage() {
    const t = TOURS[el.tour.value];
    return `Hi! I'd like to book a tour.
Tour: ${t ? t.name : "(not chosen yet)"}
Date: ${el.date.value || "(not chosen)"}
Adults: ${el.adults.value || 0}, Children: ${el.children.value || 0}
Pick-up: ${el.pickup.value || "(not given)"}
Name: ${el.fullname.value || "(not given)"}`;
  }

  // Food menu: shared for all food tours, with trays and quantities
  
  const menu = CFG.menu || [];
  const foodPicks = {};

  function updateFood() {
    const parts = [];
    menu.forEach((m, i) => {
      const q = foodPicks[i] || 0;
      if (q > 0) parts.push(`${m.name} x${q} (${m.serves})`);
    });
    if (el.food) el.food.value = parts.join("; ");
    $("#food-summary").textContent = parts.length
      ? "Your selection: " + parts.join(", ")
      : "No food selected yet.";
  }

  $("#menu-grid").innerHTML = menu.map((m, i) => `
    <article class="card">
      <img src="${m.img || "https://placehold.co/600x400?text=Food"}" alt="${m.name} photo" loading="lazy">
      <div class="card-body">
        <h3>${m.name}</h3>
        <p class="serves">${m.serves}</p>
        <p>${m.desc}</p>
        <label class="qty">Trays
          <input type="number" min="0" max="10" value="0" data-qty="${i}">
        </label>
      </div>
    </article>`).join("");

  $$("[data-qty]").forEach(inp => inp.addEventListener("input", () => {
    foodPicks[inp.dataset.qty] = Math.max(0, parseInt(inp.value, 10) || 0);
    updateFood();
  }));

    // Food tick box: trays stay visible, but can only be picked when ticked
  const foodTick = $("#food-tick");
  function toggleMenu() {
    const on = !!(foodTick && foodTick.checked);
    const menuBox = $("#menu");
    if (menuBox) {
      menuBox.hidden = false;
      menuBox.classList.toggle("food-off", !on);
    }
    $$("[data-qty]").forEach(inp => (inp.disabled = !on));
    if (!on && Object.keys(foodPicks).length) {
      Object.keys(foodPicks).forEach(k => delete foodPicks[k]);
      $$("[data-qty]").forEach(inp => (inp.value = 0));
      updateFood();
    }
  }
  foodTick?.addEventListener("change", toggleMenu);

  // Clear food choices after the form resets
  
  form.addEventListener("reset", () => setTimeout(() => {
    Object.keys(foodPicks).forEach(k => delete foodPicks[k]);
        if (foodTick) foodTick.checked = false;
    $$("[data-qty]").forEach(inp => (inp.value = 0));
    updateFood();
    toggleMenu();
  }));

  form.addEventListener("input", () => { estimate(); toggleMenu(); });
  form.addEventListener("change", () => { estimate(); toggleMenu(); });
  estimate();
  toggleMenu();

  // Booking form submission
  
  form.addEventListener("submit", async e => {
    e.preventDefault();
    const status = $("#form-status");
    if ($(".g-recaptcha") && window.grecaptcha && grecaptcha.getResponse() === "") {
      status.className = "form-status error";
      status.textContent = "Please tick the \"I'm not a robot\" box before sending.";
      return;
    }
    if (!validate()) {
      status.className = "form-status";
      status.textContent = "";
      return;
    }
    if (CFG.form.endpoint.includes("YOUR_FORM_ID_HERE")) {
      status.className = "form-status error";
      status.textContent = "The booking form is not connected yet. Add your Formspree link in site-config.json.";
      return;
    }
    const btn = form.querySelector("button[type=submit]");
    btn.disabled = true;
    btn.textContent = "Sending...";
    try {
      const res = await fetch(CFG.form.endpoint, {
        method: "POST",
        body: new FormData(form),
        headers: { Accept: "application/json" }
      });
      if (!res.ok) throw new Error("Request failed");
      form.reset();
      el.date.min = todayISO();
      estimate();
      if (window.grecaptcha && $(".g-recaptcha")) grecaptcha.reset();
      status.className = "form-status success";
      status.textContent = "Thank you! We received your request. We will message you to confirm availability and send payment instructions.";
    } catch {
      status.className = "form-status error";
      status.textContent = "Sorry, something went wrong. Please try again, or message us on Messenger.";
    } finally {
      btn.disabled = false;
      btn.textContent = "Send Booking Request";
    }
  });

  // Messenger, Text, and Call buttons in the booking area
  
  $$("[data-book]").forEach(btn => btn.addEventListener("click", async () => {
    const msg = bookingMessage();
    const kind = btn.dataset.book;
    if (kind === "messenger") {
      await copyText(msg);
      toast("Message copied. Paste it into Messenger.");
      window.open(CFG.contact.messengerLink, "_blank", "noopener");
    }
    if (kind === "text") {
      window.location.href = `sms:${CFG.contact.textNumber}?body=${encodeURIComponent(msg)}`;
    }
    if (kind === "call") {
      window.location.href = `tel:${CFG.contact.callNumber}`;
    }
  }));

  // Share buttons on the tour cards
  
  function shareTo(kind) {
    const page = location.href.split("#")[0];
    const url = encodeURIComponent(page);
    if (kind === "facebook") window.open(`https://www.facebook.com/sharer/sharer.php?u=${url}`, "_blank", "noopener");
    if (kind === "messenger") window.open(`https://www.facebook.com/dialog/send?link=${url}&app_id=${CFG.contact.fbAppId}&redirect_uri=${url}`, "_blank", "noopener");
    if (kind === "copy") copyText(page).then(() => toast("Link copied!"));
  }

  // One click handler for the tour cards: book, choose food, and share
  
  $("#tour-grid").addEventListener("click", e => {
    const food = e.target.closest(".food-go");
    const book = e.target.closest("[data-tour]");
    const share = e.target.closest("[data-share]");
    if (food || book) {
      const card = (food || book).closest("article");
      el.tour.value = card.querySelector("[data-tour]").dataset.tour;
      estimate();
      toggleMenu();
      location.hash = "booking";
      return;
    }
    if (share) shareTo(share.dataset.share);
  });

  // Mobile menu and header shadow
  
  const header = $(".site-header");
  const menuBtn = $(".menu-btn");
  menuBtn.addEventListener("click", () => {
    const open = header.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open);
  });
  $$(".site-header nav a").forEach(a => a.addEventListener("click", () => header.classList.remove("open")));
  const onScroll = () => header.classList.toggle("scrolled", window.scrollY > 10);
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  // Missing photos show a gradient, and sections fade in (unless reduced motion is on)
  
  document.addEventListener("error", e => {
    if (e.target.tagName === "IMG") e.target.classList.add("img-fallback");
  }, true);
  if (!matchMedia("(prefers-reduced-motion: reduce)").matches && "IntersectionObserver" in window) {
    const items = $$("#tours .card, #why .card-body, .gallery img, blockquote, details, #booking form, .privacy");
    items.forEach(i => i.classList.add("reveal"));
    const io = new IntersectionObserver((entries, obs) => entries.forEach(en => {
      if (en.isIntersecting) {
        en.target.classList.add("in");
        obs.unobserve(en.target);
      }
    }), { threshold: 0.12 });
    items.forEach(i => io.observe(i));
  }
}

/* ===== Loader and privacy notice ===== */

const PRIVACY_KEY = "rhenante_privacy_ack_1"; // change "1" to "2" when the notice changes

function startLoader() {
  const loader = document.getElementById("loader");
  if (!loader) return;
  const minTime = matchMedia("(prefers-reduced-motion: reduce)").matches ? 400 : 2000;
  setTimeout(() => loader.classList.add("done"), minTime);
}

(function setupIntro() {
  const box = document.getElementById("consent");
  let accepted = false;
  try { accepted = localStorage.getItem(PRIVACY_KEY) === "yes"; } catch {}

  // Already accepted, or no notice on the page: run the loader right away
  
  if (!box || accepted) {
    if (document.readyState === "complete") startLoader();
    else window.addEventListener("load", startLoader);
    return;
  }

  // Show the notice first; the loader starts after "I understand"
  
  box.hidden = false;
  document.body.style.overflow = "hidden";
  document.getElementById("consent-ok").addEventListener("click", () => {
    try { localStorage.setItem(PRIVACY_KEY, "yes"); } catch {}
    box.classList.add("leaving");
    setTimeout(() => {
      box.hidden = true;
      document.body.style.overflow = "";
      startLoader();
    }, 400);
  }, { once: true });
})();

init().catch(() => toast("Could not load site content. Please refresh the page."));

/* ===== Header hides when scrolling down, returns when scrolling up ===== */
(() => {
  const header = document.querySelector(".site-header");
  if (!header) return;

  const style = document.createElement("style");
  style.textContent = `
    .site-header { transition: transform .3s ease; }
    .site-header.header-hidden { transform: translateY(-100%); }
  `;
  document.head.appendChild(style);

  let lastY = window.scrollY;
  window.addEventListener("scroll", () => {
    const y = window.scrollY;
    if (header.classList.contains("open") || y < 120) {
      header.classList.remove("header-hidden");
    } else if (y > lastY + 4) {
      header.classList.add("header-hidden");
    } else if (y < lastY - 4) {
      header.classList.remove("header-hidden");
    }
    lastY = y;
  }, { passive: true });
})();

/* ===== Background logo fades as the guest scrolls (smooth on phones) ===== */
(() => {
  if (!document.querySelector(".hero-bg")) return;
  const root = document.documentElement;
  let queued = false;
  const update = () => {
    queued = false;
    const p = Math.min(1, window.scrollY / (window.innerHeight * 0.8));
    root.style.setProperty("--p", p.toFixed(3));
  };
  const request = () => {
    if (!queued) {
      queued = true;
      requestAnimationFrame(update);
    }
  };
  window.addEventListener("scroll", request, { passive: true });
  window.addEventListener("resize", request);
  update();
})();

/* ===== Side menu close button (✕) ===== */
(() => {
  const header = document.querySelector(".site-header");
  if (!header) return;
  document.querySelectorAll(".menu-close").forEach(b =>
    b.addEventListener("click", () => {
      header.classList.remove("open");
      document.querySelector(".menu-btn")?.setAttribute("aria-expanded", "false");
    }));
})();

/* ===== Massively-style tabs: one section shows at a time ===== */
(() => {
  // The editor's preview shows every section so they can all be edited
  if (new URLSearchParams(location.search).has("preview")) return;

  const VIEWS = ["about", "tours", "menu", "gallery", "faq", "contact", "booking"];
  const VIEW_OF = {
    about: "about", why: "about",
    tours: "tours",
    menu: "menu",
    gallery: "gallery",
    faq: "faq",
    contact: "contact", social: "contact",
    booking: "booking"
  };
  const DEFAULT = "about";

  // Tag each section with the view it belongs to
  Object.entries(VIEW_OF).forEach(([id, view]) => {
    const el = document.getElementById(id);
    if (el) el.dataset.view = view;
  });

  const tabbar = document.querySelector(".tabbar");
  const tabLinks = [...document.querySelectorAll(".tabbar .tabs a")];

  function showView(view, scroll) {
    if (!VIEWS.includes(view)) view = DEFAULT;
    document.querySelectorAll("[data-view]").forEach(el => {
      el.classList.toggle("view-off", el.dataset.view !== view);
    });
    tabLinks.forEach(a => a.classList.toggle("active", a.getAttribute("href") === "#" + view));
    if (scroll) {
      const isDesktop = tabbar && getComputedStyle(tabbar).display !== "none";
      (isDesktop ? tabbar : document.querySelector(".panel"))?.scrollIntoView({ behavior: "smooth", block: "start" });
    }
  }

  function fromHash(scroll) {
    const h = location.hash.replace("#", "");
    if (h === "top") {
      showView(DEFAULT, false);
      if (scroll) window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    const view = VIEW_OF[h] || (VIEWS.includes(h) ? h : null);
    showView(view || DEFAULT, scroll && !!view);
  }

  window.addEventListener("hashchange", () => fromHash(true));
  fromHash(false);
})();
