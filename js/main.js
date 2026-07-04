(function () {
  "use strict";

  // ===================================================================
  // CONFIG — fill these in before launching Meta Ads traffic
  // ===================================================================
  var CONFIG = {
    // Meta Pixel ID. Leave empty to skip loading the pixel entirely.
    PIXEL_ID: "",
    // Where the order form should POST leads (Google Apps Script web app,
    // Telegram bot proxy, CRM webhook, etc). Leave empty to run in demo
    // mode: the form validates and shows a success message, and the lead
    // is logged to localStorage under "ordakcha_leads" for local testing.
    FORM_ENDPOINT: ""
  };

  // ===================================================================
  // Meta Pixel (loaded only if PIXEL_ID is configured)
  // ===================================================================
  function initPixel() {
    if (!CONFIG.PIXEL_ID) return;
    /* eslint-disable */
    !function(f,b,e,v,n,t,s){if(f.fbq)return;n=f.fbq=function(){n.callMethod?
    n.callMethod.apply(n,arguments):n.queue.push(arguments)};if(!f._fbq)f._fbq=n;
    n.push=n;n.loaded=!0;n.version='2.0';n.queue=[];t=b.createElement(e);t.async=!0;
    t.src=v;s=b.getElementsByTagName(e)[0];s.parentNode.insertBefore(t,s)}(window,
    document,'script','https://connect.facebook.net/en_US/fbevents.js');
    /* eslint-enable */
    window.fbq("init", CONFIG.PIXEL_ID);
    window.fbq("track", "PageView");
    window.fbq("track", "ViewContent");
  }

  function track(event, params) {
    if (typeof window.fbq === "function") {
      window.fbq("track", event, params || {});
    }
  }

  // ===================================================================
  // Lazy media loader — shared by video-slot and photo-slot placeholders.
  // Falls back gracefully (placeholder stays visible) if the asset
  // referenced in data-video-src / data-img-src doesn't exist yet.
  // ===================================================================
  function initLazyMedia() {
    var videoSlots = document.querySelectorAll(".video-slot[data-video-src]");
    var photoSlots = document.querySelectorAll(".photo-slot[data-img-src]");

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          loadSlot(entry.target);
          observer.unobserve(entry.target);
        });
      },
      { rootMargin: "200px 0px" }
    );

    function loadSlot(slot) {
      var videoSrc = slot.getAttribute("data-video-src");
      var imgSrc = slot.getAttribute("data-img-src");

      if (videoSrc) {
        var video = slot.querySelector(".video-slot__el");
        if (!video) return;
        video.addEventListener("loadeddata", function () {
          slot.classList.add("is-ready");
          video.autoplay = true;
          video.play().catch(function () {});
        });
        video.addEventListener("error", function () {
          // Asset missing — keep the gradient placeholder visible.
        });
        video.src = videoSrc;
        video.load();
      }

      if (imgSrc) {
        var img = slot.querySelector(".photo-slot__el");
        if (!img) return;
        img.addEventListener("load", function () {
          slot.classList.add("is-ready");
        });
        img.addEventListener("error", function () {});
        img.src = imgSrc;
      }
    }

    // Hero video loads immediately (above the fold), everything else lazily.
    var hero = document.querySelector(".hero__media");
    if (hero) loadSlot(hero);

    videoSlots.forEach(function (slot) {
      if (slot !== hero) observer.observe(slot);
    });
    photoSlots.forEach(function (slot) {
      observer.observe(slot);
    });
  }

  // ===================================================================
  // Sticky bottom CTA — hides while the order form itself is in view.
  // ===================================================================
  function initStickyCta() {
    var sticky = document.getElementById("stickyCta");
    var orderForm = document.getElementById("order-form");
    if (!sticky || !orderForm) return;

    var observer = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          sticky.classList.toggle("is-hidden", entry.isIntersecting);
        });
      },
      { threshold: 0.15 }
    );
    observer.observe(orderForm);
  }

  // ===================================================================
  // Smooth scroll to the order form + Uzbek phone mask + validation
  // ===================================================================
  function initScrollLinks() {
    document.querySelectorAll(".js-scroll-to-order").forEach(function (link) {
      link.addEventListener("click", function (e) {
        e.preventDefault();
        var target = document.getElementById("order-form");
        if (!target) return;
        target.scrollIntoView({ behavior: "smooth", block: "start" });
        track("InitiateCheckout");
        var nameInput = document.getElementById("orderName");
        window.setTimeout(function () {
          if (nameInput) nameInput.focus({ preventScroll: true });
        }, 400);
      });
    });
  }

  function formatUzPhone(value) {
    var digits = value.replace(/\D/g, "");
    if (digits.startsWith("998")) digits = digits.slice(3);
    digits = digits.slice(0, 9);

    var parts = [];
    if (digits.length > 0) parts.push(digits.slice(0, 2));
    if (digits.length > 2) parts.push(digits.slice(2, 5));
    if (digits.length > 5) parts.push(digits.slice(5, 7));
    if (digits.length > 7) parts.push(digits.slice(7, 9));

    var formatted = "+998";
    if (parts.length) formatted += " " + parts.join(" ");
    return formatted;
  }

  function initPhoneMask() {
    var phone = document.getElementById("orderPhone");
    if (!phone) return;
    phone.addEventListener("focus", function () {
      if (!phone.value) phone.value = "+998 ";
    });
    phone.addEventListener("input", function () {
      phone.value = formatUzPhone(phone.value);
    });
  }

  function isValidUzPhone(value) {
    var digits = value.replace(/\D/g, "");
    if (digits.startsWith("998")) digits = digits.slice(3);
    return digits.length === 9;
  }

  function initOrderForm() {
    var form = document.getElementById("orderForm");
    if (!form) return;

    var nameInput = document.getElementById("orderName");
    var phoneInput = document.getElementById("orderPhone");
    var nameError = document.getElementById("nameError");
    var phoneError = document.getElementById("phoneError");
    var submitBtn = document.getElementById("orderSubmit");
    var successMsg = document.getElementById("orderSuccess");

    form.addEventListener("submit", function (e) {
      e.preventDefault();
      nameError.textContent = "";
      phoneError.textContent = "";

      var valid = true;
      var name = nameInput.value.trim();
      var phone = phoneInput.value.trim();

      if (name.length < 2) {
        nameError.textContent = "Введите имя";
        valid = false;
      }
      if (!isValidUzPhone(phone)) {
        phoneError.textContent = "Введите корректный номер телефона";
        valid = false;
      }
      if (!valid) return;

      submitBtn.disabled = true;
      submitBtn.textContent = "Отправляем...";

      submitLead({ name: name, phone: phone })
        .then(function () {
          track("Lead", { content_name: "Дождевая установка-разбрызгиватель", value: 245000, currency: "UZS" });
          form.hidden = true;
          successMsg.hidden = false;
          successMsg.scrollIntoView({ behavior: "smooth", block: "center" });
        })
        .catch(function () {
          phoneError.textContent = "Не удалось отправить заявку. Попробуйте ещё раз.";
          submitBtn.disabled = false;
          submitBtn.textContent = "Оформить заказ — 245 000 so'm";
        });
    });
  }

  function submitLead(lead) {
    if (!CONFIG.FORM_ENDPOINT) {
      // Demo mode: no backend configured yet — store locally so the flow
      // is fully testable before FORM_ENDPOINT is wired up.
      try {
        var key = "ordakcha_leads";
        var leads = JSON.parse(window.localStorage.getItem(key) || "[]");
        leads.push({ ts: new Date().toISOString(), lead: lead });
        window.localStorage.setItem(key, JSON.stringify(leads));
      } catch (err) {}
      console.info("[ordakcha] Demo mode — lead captured locally:", lead);
      return Promise.resolve();
    }

    return fetch(CONFIG.FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(lead)
    }).then(function (res) {
      if (!res.ok) throw new Error("Request failed");
    });
  }

  document.addEventListener("DOMContentLoaded", function () {
    initPixel();
    initLazyMedia();
    initStickyCta();
    initScrollLinks();
    initPhoneMask();
    initOrderForm();
  });
})();
