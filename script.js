const reducedMotionQuery = typeof window.matchMedia === "function"
    ? window.matchMedia("(prefers-reduced-motion: reduce)")
    : { matches: false };

const isReducedMotion = () => Boolean(reducedMotionQuery.matches);

const onMediaChange = (query, handler) => {
    if (!query) return;
    if (typeof query.addEventListener === "function") {
        query.addEventListener("change", handler);
    } else if (typeof query.addListener === "function") {
        query.addListener(handler);
    }
};

// Reveal sections once as they enter view; content stays visible without JS.
const initSectionReveals = () => {
    if (!("IntersectionObserver" in window) || isReducedMotion()) return;

    const targets = [];

    const gridGroups = [
        { selector: ".feature-grid .card", maxColumns: 3 },
        { selector: ".team-grid .team-card", maxColumns: 4 },
        { selector: ".services-grid .service-card", maxColumns: 3 },
        { selector: ".stats-grid .stat-box", maxColumns: 3 },
        { selector: ".contact-info .info-card", maxColumns: 4 }
    ];

    const observed = new Set();

    gridGroups.forEach(({ selector, maxColumns }) => {
        document.querySelectorAll(selector).forEach((card, index) => {
            card.style.setProperty("--reveal-delay", `${(index % maxColumns) * 65}ms`);
            observed.add(card);
            targets.push(card);
        });
    });

    document.querySelectorAll(
        ".section-title, .about-content, .contact-form-wrapper, .cta .container"
    ).forEach(element => {
        if (observed.has(element)) return;
        element.style.setProperty("--reveal-delay", "0ms");
        observed.add(element);
        targets.push(element);
    });

    const revealObserver = new IntersectionObserver(entries => {
        entries.forEach(entry => {
            if (entry.isIntersecting) {
                entry.target.classList.remove("reveal-pending");
                entry.target.classList.add("animate-in");
                revealObserver.unobserve(entry.target);
            }
        });
    }, { threshold: 0.08 });

    targets.forEach(target => revealObserver.observe(target));

    onMediaChange(reducedMotionQuery, () => {
        if (isReducedMotion()) {
            revealObserver.disconnect();
            targets.forEach(target => target.classList.remove("reveal-pending"));
        }
    });
};

// Subtle decorative digital network behind hero/banner without affecting readability.
const initParticleSwarm = () => {
    const swarmHost = document.querySelector(".hero, .page-banner");
    if (!swarmHost || typeof requestAnimationFrame !== "function") return;

    const canvas = document.createElement("canvas");
    canvas.className = "tech-swarm";
    canvas.setAttribute("aria-hidden", "true");
    swarmHost.prepend(canvas);

    let ctx;
    try { ctx = canvas.getContext("2d"); } catch { canvas.remove(); return; }
    if (!ctx) return;

    let width = 0;
    let height = 0;
    let frame = 0;
    let last = 0;
    let visible = true;

    const pointer = { x: -1000, y: -1000 };
    const particles = Array.from({ length: 48 }, () => ({
        x: Math.random(),
        y: Math.random(),
        vx: (Math.random() - 0.5) * 0.025,
        vy: (Math.random() - 0.5) * 0.025
    }));

    let activeParticles = particles;

    const light = swarmHost.classList.contains("page-banner");
    const color = light ? "190,225,255" : "37,99,235";

    const resize = () => {
        width = swarmHost.clientWidth;
        height = swarmHost.clientHeight;
        activeParticles = particles.slice(0, Math.max(18, Math.min(48, Math.round(width / 22))));
        const scale = Math.min(window.devicePixelRatio || 1, 2);
        canvas.width = width * scale;
        canvas.height = height * scale;
        ctx.setTransform(scale, 0, 0, scale, 0, 0);
    };

    const draw = time => {
        frame = 0;
        if (!visible || document.hidden || isReducedMotion() || width === 0 || height === 0) return;

        const dt = Math.max(0, Math.min((time - last) / 1000 || 0, 0.04));
        last = time;
        ctx.clearRect(0, 0, width, height);

        activeParticles.forEach(p => {
            p.x = (p.x + p.vx * dt + 1) % 1;
            p.y = (p.y + p.vy * dt + 1) % 1;
        });

        activeParticles.forEach((p, i) => {
            const x = p.x * width;
            const y = p.y * height;
            const near = Math.hypot(x - pointer.x, y - pointer.y) < 150;

            ctx.beginPath();
            ctx.arc(x, y, near ? 2.8 : 1.6, 0, Math.PI * 2);
            ctx.fillStyle = `rgba(${color},${near ? 0.65 : 0.3})`;
            ctx.fill();

            for (let j = i + 1; j < activeParticles.length; j += 1) {
                const q = activeParticles[j];
                const qx = q.x * width;
                const qy = q.y * height;
                const distance = Math.hypot(x - qx, y - qy);
                if (distance < 135) {
                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    ctx.lineTo(qx, qy);
                    ctx.strokeStyle = `rgba(${color},${(1 - distance / 135) * (near ? 0.38 : 0.16)})`;
                    ctx.stroke();
                }
            }
        });

        frame = requestAnimationFrame(draw);
    };

    const resume = () => {
        if (frame) cancelAnimationFrame(frame);
        frame = 0;
        last = performance.now();
        if (!isReducedMotion() && visible && !document.hidden) {
            frame = requestAnimationFrame(draw);
        } else {
            ctx.clearRect(0, 0, width, height);
        }
    };

    swarmHost.addEventListener("pointermove", event => {
        const rect = swarmHost.getBoundingClientRect();
        pointer.x = event.clientX - rect.left;
        pointer.y = event.clientY - rect.top;
    }, { passive: true });
    swarmHost.addEventListener("pointerleave", () => {
        pointer.x = -1000;
        pointer.y = -1000;
    });
    window.addEventListener("resize", resize);
    document.addEventListener("visibilitychange", resume);
    onMediaChange(reducedMotionQuery, resume);

    if ("IntersectionObserver" in window) {
        new IntersectionObserver(entries => {
            visible = entries[0].isIntersecting;
            resume();
        }).observe(swarmHost);
    }

    resize();
    resume();
};

// Synchronized mobile navigation menu and accessible hamburger-to-X toggle.
const initNavigation = () => {
    const hamburger = document.querySelector(".hamburger");
    const navLinks = document.querySelector(".nav-links");
    document.documentElement.classList.add("nav-ready");

    const setMenuOpen = isOpen => {
        if (!hamburger || !navLinks) return;
        navLinks.classList.toggle("active", isOpen);
        hamburger.classList.toggle("active", isOpen);
        hamburger.setAttribute("aria-expanded", String(isOpen));
        hamburger.setAttribute("aria-label", isOpen ? "Close navigation menu" : "Open navigation menu");
    };

    if (hamburger && navLinks) {
        hamburger.addEventListener("click", () => {
            setMenuOpen(!navLinks.classList.contains("active"));
        });

        document.addEventListener("keydown", event => {
            if (event.key === "Escape" && navLinks.classList.contains("active")) {
                setMenuOpen(false);
                hamburger.focus();
            }
        });

        document.addEventListener("click", event => {
            if (navLinks.classList.contains("active") && !event.target.closest("header")) {
                setMenuOpen(false);
            }
        });

        window.addEventListener("resize", () => {
            if (window.innerWidth > 768 && navLinks.classList.contains("active")) {
                setMenuOpen(false);
            }
        });
    }

    document.querySelectorAll(".nav-links a").forEach(link => {
        link.addEventListener("click", () => {
            setMenuOpen(false);
        });
    });

    const currentPage = window.location.pathname.split("/").pop() || "index.html";
    document.querySelectorAll(".nav-links a").forEach(link => {
        const linkPage = link.getAttribute("href");
        if (linkPage === currentPage) {
            link.classList.add("active");
            link.setAttribute("aria-current", "page");
        }
    });
};

// Smooth in-page anchor navigation.
const initAnchorScroll = () => {
    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener("click", function (e) {
            e.preventDefault();
            const target = document.querySelector(this.getAttribute("href"));
            if (target) {
                target.scrollIntoView({
                    behavior: isReducedMotion() ? "auto" : "smooth"
                });
            }
        });
    });
};

// Contact form validation with accessible field-level feedback and honest non-backend notice.
const initContactForm = () => {
    const contactForm = document.getElementById("contactForm");
    if (!contactForm) return;
    document.getElementById("validateButton").disabled = false;

    const nameInput = document.getElementById("name");
    const emailInput = document.getElementById("email");
    const messageInput = document.getElementById("message");
    const formMessage = document.getElementById("formMessage");
    const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    const fields = [
        {
            input: nameInput,
            errorEl: document.getElementById("nameError"),
            validate: val => (val.length >= 3 ? "" : "Please enter your full name (at least 3 characters).")
        },
        {
            input: emailInput,
            errorEl: document.getElementById("emailError"),
            validate: val => (emailPattern.test(val) ? "" : "Please enter a valid email address.")
        },
        {
            input: messageInput,
            errorEl: document.getElementById("messageError"),
            validate: val => (val.length >= 10 ? "" : "Please enter a message of at least 10 characters.")
        }
    ];

    const setFieldState = (field, errorText) => {
        const { input, errorEl } = field;
        if (!input) return;
        const hasError = Boolean(errorText);
        input.classList.toggle("is-invalid", hasError);
        input.classList.toggle("is-valid", !hasError && input.value.trim().length > 0);
        input.setAttribute("aria-invalid", String(hasError));
        if (errorEl) {
            errorEl.textContent = errorText;
            errorEl.classList.toggle("visible", hasError);
        }
    };

    const showFeedback = (variantClass, message) => {
        formMessage.className = variantClass;
        formMessage.textContent = message;
        if (!isReducedMotion()) {
            void formMessage.offsetWidth;
            formMessage.classList.add("form-message-animate");
        }
    };

    fields.forEach(field => {
        if (!field.input) return;
        field.input.addEventListener("input", () => {
            formMessage.textContent = "";
            formMessage.className = "";
            if (field.input.classList.contains("is-invalid") || field.input.classList.contains("is-valid")) {
                setFieldState(field, field.validate(field.input.value.trim()));
            }
        });
    });

    contactForm.addEventListener("submit", function (e) {
        e.preventDefault();

        let firstInvalid = null;
        fields.forEach(field => {
            const errorText = field.validate(field.input.value.trim());
            setFieldState(field, errorText);
            if (errorText && !firstInvalid) {
                firstInvalid = field.input;
            }
        });

        if (firstInvalid) {
            showFeedback("form-feedback--error", "Please fix the highlighted fields above.");
            firstInvalid.focus();
            return;
        }

        // Keep the draft: validation does not deliver or save the message.
        fields.forEach(field => {
            field.input.classList.remove("is-invalid", "is-valid");
            field.input.removeAttribute("aria-invalid");
            if (field.errorEl) {
                field.errorEl.textContent = "";
                field.errorEl.classList.remove("visible");
            }
        });

        showFeedback(
            "form-feedback--info",
            "Form validated! This static demo does not send messages — please reach us directly at info@nextgendigital.com."
        );
    });
};

initNavigation();
initAnchorScroll();
initContactForm();
// Decorative APIs must never prevent navigation or validation from initializing.
try { initSectionReveals(); } catch { /* Content is visible by default. */ }
try { initParticleSwarm(); } catch { /* Static background remains available. */ }


// Interactive lighting and click energy; decorative and independent of app state.
(() => {
  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const fine = matchMedia('(hover: hover) and (pointer: fine)');
  const cards = document.querySelectorAll('.input-card, .stats-panel, .profile-card, .service-card, .team-card, .card');
  const wire = card => {
    if (card.dataset.lightWired) return;
    card.dataset.lightWired = 'true';
    card.classList.add('interactive-light');
    card.addEventListener('pointermove', e => {
      if (motion.matches || !fine.matches) return;
      const r = card.getBoundingClientRect();
      card.style.setProperty('--light-x', `${e.clientX-r.left}px`);
      card.style.setProperty('--light-y', `${e.clientY-r.top}px`);
    }, {passive:true});
  };
  cards.forEach(wire);
  const result = document.getElementById('resultContainer');
  if (result) new MutationObserver(() => result.querySelectorAll('.profile-card').forEach(wire)).observe(result,{childList:true});
  document.addEventListener('click', e => {
    if (motion.matches || !e.target.closest('button, .btn')) return;
    const rect=e.target.closest('button, .btn').getBoundingClientRect();
    const ring=document.createElement('span');
    ring.className='energy-ring'; ring.setAttribute('aria-hidden','true');
    ring.style.left=`${e.detail ? e.clientX : rect.left+rect.width/2}px`;
    ring.style.top=`${e.detail ? e.clientY : rect.top+rect.height/2}px`;
    document.body.append(ring);
    setTimeout(()=>ring.remove(),650);
  });
  const sync = () => document.documentElement.classList.toggle('effects-paused',document.hidden);
  document.addEventListener('visibilitychange',sync); sync();
})();
