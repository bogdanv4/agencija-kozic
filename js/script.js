/* Računovodstvena agencija Kozić — interactions
   Vanilla JS, no dependencies. Every effect is progressive:
   content is fully usable without it, and reduced-motion is respected. */
(function () {
  "use strict";

  var root = document.documentElement;
  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
  var finePointer = window.matchMedia("(hover: hover) and (pointer: fine)");
  var hasIO = "IntersectionObserver" in window;

  /* ---------- Load choreography ----------
     Wait for webfonts (briefly) so lines don't reflow mid-animation. */
  function markReady() {
    if (root.classList.contains("is-ready")) return;
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        root.classList.add("is-ready");
      });
    });
  }
  if (reduceMotion.matches) root.classList.add("no-anim");
  if (document.fonts && document.fonts.ready) {
    Promise.race([
      document.fonts.ready,
      new Promise(function (r) {
        setTimeout(r, 900);
      }),
    ]).then(markReady);
  } else {
    markReady();
  }

  /* ---------- Year ---------- */
  var yearEl = document.getElementById("year");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  /* ---------- Header: solid on scroll, hide on scroll down ---------- */
  var header = document.getElementById("siteHeader");
  var toTop = document.getElementById("toTop");
  var lastY = window.scrollY;
  var ticking = false;

  function onScroll() {
    var y = window.scrollY;
    var max = document.documentElement.scrollHeight - window.innerHeight;

    header.classList.toggle("is-scrolled", y > 24);
    if (!root.classList.contains("menu-open")) {
      var goingDown = y > lastY;
      header.classList.toggle("is-hidden", goingDown && y > 480 && !header.contains(document.activeElement));
    }
    lastY = y;

    if (toTop) {
      toTop.classList.toggle("is-visible", y > 600);
      toTop.style.setProperty("--progress", max > 0 ? Math.min(y / max, 1).toFixed(3) : 0);
    }
    ticking = false;
  }
  window.addEventListener(
    "scroll",
    function () {
      if (!ticking) {
        ticking = true;
        requestAnimationFrame(onScroll);
      }
    },
    { passive: true }
  );
  onScroll();

  // Keep header visible while it has keyboard focus
  header.addEventListener("focusin", function () {
    header.classList.remove("is-hidden");
  });

  /* ---------- Mobile menu ---------- */
  var toggle = document.getElementById("menuToggle");
  var menu = document.getElementById("mobileMenu");
  var toggleLabel = toggle.querySelector(".visually-hidden");

  function openMenu() {
    menu.hidden = false;
    // force reflow so the clip-path transition runs
    void menu.offsetWidth;
    menu.classList.add("is-open");
    root.classList.add("menu-open");
    document.body.style.overflow = "hidden";
    toggle.setAttribute("aria-expanded", "true");
    toggleLabel.textContent = "Zatvori meni";
    var first = menu.querySelector("a");
    if (first) first.focus({ preventScroll: true });
  }
  function closeMenu(returnFocus) {
    if (!menu.classList.contains("is-open")) return;
    menu.classList.remove("is-open");
    root.classList.remove("menu-open");
    document.body.style.overflow = "";
    toggle.setAttribute("aria-expanded", "false");
    toggleLabel.textContent = "Otvori meni";
    var done = function () {
      if (!menu.classList.contains("is-open")) menu.hidden = true;
    };
    if (reduceMotion.matches) done();
    else setTimeout(done, 700);
    if (returnFocus) toggle.focus();
  }
  toggle.addEventListener("click", function () {
    if (menu.classList.contains("is-open")) closeMenu(false);
    else openMenu();
  });
  menu.addEventListener("click", function (e) {
    if (e.target.closest("a")) closeMenu(false);
  });
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape") closeMenu(true);
    // simple focus trap inside open menu (toggle + menu links)
    if (e.key === "Tab" && menu.classList.contains("is-open")) {
      var items = [toggle].concat(Array.prototype.slice.call(menu.querySelectorAll("a")));
      var i = items.indexOf(document.activeElement);
      if (e.shiftKey && i <= 0) {
        e.preventDefault();
        items[items.length - 1].focus();
      } else if (!e.shiftKey && i === items.length - 1) {
        e.preventDefault();
        items[0].focus();
      }
    }
  });
  window.matchMedia("(min-width: 901px)").addEventListener("change", function (mq) {
    if (mq.matches) closeMenu(false);
  });

  /* ---------- Scroll reveals ---------- */
  var reveals = document.querySelectorAll("[data-reveal]");
  if (!hasIO || reduceMotion.matches) {
    reveals.forEach(function (el) {
      el.classList.add("is-in");
    });
  } else {
    var revealIO = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            revealIO.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.12 }
    );
    reveals.forEach(function (el) {
      revealIO.observe(el);
    });
  }

  /* ---------- Statement: split into words for scroll-linked highlight ---------- */
  var statement = document.querySelector("[data-words]");
  if (statement && window.CSS && CSS.supports && CSS.supports("animation-timeline: view()")) {
    var words = statement.textContent.trim().split(/\s+/);
    var label = statement.textContent.trim().replace(/\s+/g, " ");
    statement.innerHTML =
      '<span class="visually-hidden">' + label + "</span>" +
      '<span aria-hidden="true">' +
      words
        .map(function (w, i) {
          return '<span class="w" style="--p:' + (i / words.length).toFixed(3) + '">' + w + "</span>";
        })
        .join(" ") +
      "</span>";
  } else if (statement) {
    statement.setAttribute("data-reveal", "");
    if (hasIO && !reduceMotion.matches) revealIO.observe(statement);
    else statement.classList.add("is-in");
  }

  /* ---------- Counters ---------- */
  var counters = document.querySelectorAll("[data-count]");
  var foundingYear = 2005;
  counters.forEach(function (el) {
    var raw = el.getAttribute("data-count");
    var target = raw === "years" ? new Date().getFullYear() - foundingYear : parseInt(raw, 10);
    el.setAttribute("data-target", target);
    el.textContent = target; // correct final value even without animation
  });

  function animateCount(el) {
    var target = parseInt(el.getAttribute("data-target"), 10);
    var duration = 1800;
    var start = null;
    function easeOutExpo(t) {
      return t === 1 ? 1 : 1 - Math.pow(2, -10 * t);
    }
    function frame(ts) {
      if (start === null) start = ts;
      var t = Math.min((ts - start) / duration, 1);
      el.textContent = Math.round(easeOutExpo(t) * target);
      if (t < 1) requestAnimationFrame(frame);
    }
    el.textContent = "0";
    requestAnimationFrame(frame);
  }

  if (hasIO && !reduceMotion.matches && counters.length) {
    var countIO = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            animateCount(entry.target);
            countIO.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.6 }
    );
    counters.forEach(function (el) {
      countIO.observe(el);
    });
  }

  /* ---------- Services: sticky image follows hover / scroll ---------- */
  var services = document.querySelectorAll(".service");
  var stageImgs = document.querySelectorAll(".services__frame img");
  var stageNum = document.getElementById("stageNum");
  var activeIndex = -1;

  function setActive(i) {
    if (i === activeIndex) return;
    activeIndex = i;
    services.forEach(function (s, k) {
      s.classList.toggle("is-active", k === i);
    });
    stageImgs.forEach(function (img, k) {
      img.classList.toggle("is-active", k === i);
    });
    if (stageNum) stageNum.textContent = String(i + 1).padStart(2, "0");
  }

  if (services.length && stageImgs.length) {
    // Warm the stage images once the section approaches, so crossfades are instant
    if (hasIO) {
      var warmIO = new IntersectionObserver(
        function (entries) {
          if (entries[0].isIntersecting) {
            stageImgs.forEach(function (img) {
              img.loading = "eager";
            });
            warmIO.disconnect();
          }
        },
        { rootMargin: "600px 0px" }
      );
      warmIO.observe(document.getElementById("usluge"));
    }

    services.forEach(function (s, i) {
      s.addEventListener("mouseenter", function () {
        if (finePointer.matches) setActive(i);
      });
    });

    // On scroll, the item crossing the viewport's middle band becomes active
    if (hasIO) {
      var serviceIO = new IntersectionObserver(
        function (entries) {
          entries.forEach(function (entry) {
            if (entry.isIntersecting) {
              setActive(Array.prototype.indexOf.call(services, entry.target));
            }
          });
        },
        { rootMargin: "-45% 0px -45% 0px" }
      );
      services.forEach(function (s) {
        serviceIO.observe(s);
      });
    }
    setActive(0);
  }

  /* ---------- FAQ accordion with smooth height (WAAPI) ---------- */
  var accs = document.querySelectorAll(".acc");
  accs.forEach(function (details) {
    var summary = details.querySelector("summary");
    var content = details.querySelector(".acc__a");
    var anim = null;

    summary.addEventListener("click", function (e) {
      if (reduceMotion.matches || !content.animate) return; // native toggle
      e.preventDefault();
      if (anim) anim.cancel();

      if (!details.open) {
        // close any other open item for a calm, single-focus list
        accs.forEach(function (other) {
          if (other !== details && other.open) other.querySelector("summary").click();
        });
        details.open = true;
        var h = content.offsetHeight;
        anim = content.animate(
          [
            { height: "0px", opacity: 0 },
            { height: h + "px", opacity: 1 },
          ],
          { duration: 480, easing: "cubic-bezier(0.16, 1, 0.3, 1)" }
        );
      } else {
        var from = content.offsetHeight;
        anim = content.animate(
          [
            { height: from + "px", opacity: 1 },
            { height: "0px", opacity: 0 },
          ],
          { duration: 320, easing: "cubic-bezier(0.65, 0, 0.35, 1)" }
        );
        anim.onfinish = function () {
          details.open = false;
        };
      }
      anim.addEventListener("finish", function () {
        anim = null;
      });
    });
  });

  /* ---------- Active nav link ---------- */
  var navLinks = document.querySelectorAll(".nav__link");
  if (hasIO && navLinks.length) {
    var linkFor = {};
    navLinks.forEach(function (a) {
      linkFor[a.getAttribute("href").slice(1)] = a;
    });
    var navIO = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          var link = linkFor[entry.target.id];
          if (!link) return;
          if (entry.isIntersecting) {
            navLinks.forEach(function (a) {
              a.classList.remove("is-active");
              a.removeAttribute("aria-current");
            });
            link.classList.add("is-active");
            link.setAttribute("aria-current", "true");
          } else if (link.classList.contains("is-active")) {
            link.classList.remove("is-active");
            link.removeAttribute("aria-current");
          }
        });
      },
      { rootMargin: "-40% 0px -55% 0px" }
    );
    Object.keys(linkFor).forEach(function (id) {
      var sec = document.getElementById(id);
      if (sec) navIO.observe(sec);
    });
  }

  /* ---------- Map: load Leaflet only when the contact section is near ---------- */
  var mapEl = document.getElementById("map");
  var LAT = 44.7643025348378;
  var LNG = 20.4987253680443;

  function loadScript(src, integrity) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement("script");
      s.src = src;
      s.integrity = integrity;
      s.crossOrigin = "";
      s.onload = resolve;
      s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  function loadCSS(href, integrity) {
    var l = document.createElement("link");
    l.rel = "stylesheet";
    l.href = href;
    l.integrity = integrity;
    l.crossOrigin = "";
    document.head.appendChild(l);
  }

  function initMap() {
    loadCSS(
      "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css",
      "sha256-p4NxAoJBhIIN+hmNHrzRCf9tD/miZyoHS5obTRR9BMY="
    );
    loadScript(
      "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js",
      "sha256-20nQCchB9co0qIjJZRGuk2/Z9VM+kNiyxNV1lvTlZBo="
    )
      .then(function () {
        if (typeof L === "undefined") return;
        var placeholder = mapEl.querySelector(".map__placeholder");
        var map = L.map(mapEl, {
          center: [LAT, LNG],
          zoom: 16,
          scrollWheelZoom: false,
          dragging: !L.Browser.mobile,
          tap: false,
          attributionControl: false,
        });
        L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
          maxZoom: 19,
        }).addTo(map);
        var icon = L.divIcon({
          className: "",
          html: '<div class="map-pin"></div>',
          iconSize: [22, 22],
          iconAnchor: [11, 11],
          popupAnchor: [0, -14],
        });
        L.marker([LAT, LNG], { icon: icon, keyboard: true, title: "Agencija Kozić" })
          .addTo(map)
          .bindPopup("<strong>Računovodstvena agencija Kozić</strong><br>Braće Jerković 185a<br>11000 Beograd");
        if (placeholder) placeholder.remove();
      })
      .catch(function () {
        /* placeholder with address stays visible */
      });
  }

  if (mapEl) {
    if (hasIO) {
      var mapIO = new IntersectionObserver(
        function (entries) {
          if (entries[0].isIntersecting) {
            mapIO.disconnect();
            initMap();
          }
        },
        { rootMargin: "500px 0px" }
      );
      mapIO.observe(mapEl);
    } else {
      initMap();
    }
  }
})();
