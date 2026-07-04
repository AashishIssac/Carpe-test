import "./index.css";
import { gsap } from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

gsap.registerPlugin(ScrollTrigger);

// Global FOUC Prevention
document.addEventListener("DOMContentLoaded", () => {
  gsap.to("body", { autoAlpha: 1, duration: 0.8, ease: "power2.out" });

  // Scoped Image Reveal Logic to prevent CLS and reveal as they resolve
  const images = document.querySelectorAll("img");
  images.forEach((img) => {
    img.style.opacity = "0";
    img.style.transition = "opacity 0.8s ease-out";
    if (img.complete) {
      img.style.opacity = "1";
    } else {
      img.addEventListener("load", () => {
        img.style.opacity = "1";
      });
    }
  });

  // GPU-Accelerated Accordion Logic
  const accordionToggles = document.querySelectorAll(".accordion-toggle");
  accordionToggles.forEach((toggle) => {
    toggle.addEventListener("click", () => {
      const isExpanded = toggle.getAttribute("aria-expanded") === "true";
      const content = toggle.nextElementSibling;
      const iconV = toggle.querySelector(".accordion-icon-v");

      // Close all others
      accordionToggles.forEach((t) => {
        if (t !== toggle) {
          t.setAttribute("aria-expanded", "false");
          const c = t.nextElementSibling;
          const iV = t.querySelector(".accordion-icon-v");
          if (c) c.classList.replace("grid-rows-[1fr]", "grid-rows-[0fr]");
          if (iV) iV.classList.remove("scale-y-0");
        }
      });

      // Toggle current
      if (isExpanded) {
        toggle.setAttribute("aria-expanded", "false");
        if (content)
          content.classList.replace("grid-rows-[1fr]", "grid-rows-[0fr]");
        if (iconV) iconV.classList.remove("scale-y-0");
      } else {
        toggle.setAttribute("aria-expanded", "true");
        if (content)
          content.classList.replace("grid-rows-[0fr]", "grid-rows-[1fr]");
        if (iconV) iconV.classList.add("scale-y-0");
      }
    });
  });
});

// --- Shared Utilities ---
// Debounce wraps a function so it only runs once things settle, instead of on every fired event —
// used below for resize handlers, which otherwise fire dozens of times per second while dragging a window edge.
function debounce(fn: () => void, delay: number): () => void {
  let timeoutId: number;
  return () => {
    window.clearTimeout(timeoutId);
    timeoutId = window.setTimeout(fn, delay);
  };
}

// Theme Toggle Logic
const themeToggles = [
  document.getElementById("theme-toggle"),
  document.getElementById("theme-toggle-mobile"),
];
const htmlEl = document.documentElement;

// Initialize theme
const currentTheme = localStorage.getItem("theme") || "dark";
if (currentTheme === "light") {
  htmlEl.classList.remove("dark");
  htmlEl.classList.add("light");
}

// Cache the particle color instead of reading it via getComputedStyle inside every particle's draw() call
// (that was up to ~300 forced style recalculations per animation frame). Only re-read when theme actually changes.
let particleColorRGB = "";
function readParticleColor() {
  particleColorRGB = getComputedStyle(document.body)
    .getPropertyValue("--particle-color")
    .trim();
}
readParticleColor();

function updateMobileThemeBtn() {
  const mobileBtn = document.getElementById("theme-toggle-mobile");
  const desktopBtn = document.getElementById("theme-toggle");

  const isDark = htmlEl.classList.contains("dark");

  if (mobileBtn) {
    if (isDark) {
      mobileBtn.innerHTML =
        '<i class="ri-sun-fill text-lg"></i><span>Light Mode</span>';
    } else {
      mobileBtn.innerHTML =
        '<i class="ri-moon-fill text-lg"></i><span>Dark Mode</span>';
    }
  }

  if (desktopBtn) {
    if (isDark) {
      desktopBtn.innerHTML = '<i class="ri-sun-fill text-xl"></i>';
    } else {
      desktopBtn.innerHTML = '<i class="ri-moon-fill text-xl"></i>';
    }
  }
}

updateMobileThemeBtn();

themeToggles.forEach((toggle) => {
  toggle?.addEventListener("click", () => {
    const isDark = htmlEl.classList.contains("dark");
    if (isDark) {
      htmlEl.classList.remove("dark");
      htmlEl.classList.add("light");
      localStorage.setItem("theme", "light");
    } else {
      htmlEl.classList.remove("light");
      htmlEl.classList.add("dark");
      localStorage.setItem("theme", "dark");
    }
    updateMobileThemeBtn();
    readParticleColor(); // re-cache now that --particle-color has changed with the theme class
  });
});

// Mobile Menu Logic
const mobileMenuBtn = document.getElementById("mobile-menu-btn");
const mobileMenuIcon = document.getElementById("mobile-menu-icon");
const mobileMenu = document.getElementById("mobile-menu");
const mobileLinks = document.querySelectorAll(".mobile-link");
let isMenuOpen = false;

function toggleMenu() {
  isMenuOpen = !isMenuOpen;
  if (isMenuOpen) {
    mobileMenu?.classList.remove(
      "opacity-0",
      "pointer-events-none",
      "translate-y-[-10px]"
    );
    mobileMenu?.classList.add(
      "opacity-100",
      "pointer-events-auto",
      "translate-y-0"
    );
    mobileMenuIcon?.classList.replace("ri-menu-line", "ri-close-line");
    mobileMenuIcon?.classList.add("rotate-90");
  } else {
    mobileMenu?.classList.add(
      "opacity-0",
      "pointer-events-none",
      "translate-y-[-10px]"
    );
    mobileMenu?.classList.remove(
      "opacity-100",
      "pointer-events-auto",
      "translate-y-0"
    );
    mobileMenuIcon?.classList.replace("ri-close-line", "ri-menu-line");
    mobileMenuIcon?.classList.remove("rotate-90");
  }
}

mobileMenuBtn?.addEventListener("click", toggleMenu);
mobileLinks.forEach((link) => {
  link.addEventListener("click", () => {
    if (isMenuOpen) toggleMenu();
  });
});

// Close on outside click and Escape — new, wasn't there before
document.addEventListener("click", (e) => {
  if (!isMenuOpen) return;
  const target = e.target as Node;
  const clickedInsideMenu = mobileMenu?.contains(target);
  const clickedToggleBtn = mobileMenuBtn?.contains(target);
  if (!clickedInsideMenu && !clickedToggleBtn) {
    toggleMenu();
  }
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && isMenuOpen) {
    toggleMenu();
  }
});

// --- Hero Canvas Particles ---
const canvas = document.getElementById(
  "hero-canvas"
) as HTMLCanvasElement | null;
const ctx = canvas ? canvas.getContext("2d") : null;
let particles: Particle[] = [];
let animationFrameId: number;
let isCanvasVisible = true;
let canvasLoopRunning = false; // guards against a second requestAnimationFrame chain starting while one is already running

const mouse = { x: -1000, y: -1000, radius: 150 };

window.addEventListener("mousemove", (e) => {
  mouse.x = e.x;
  mouse.y = e.y;
});
window.addEventListener("mouseleave", () => {
  mouse.x = -1000;
  mouse.y = -1000;
});

class Particle {
  x: number;
  y: number;
  size: number;
  baseX: number;
  baseY: number;
  density: number;
  vx: number;
  vy: number;
  alpha: number;

  isGlowing: boolean;

  constructor(isSmall = false) {
    if (canvas) {
      this.x = Math.random() * canvas.width;
      this.y = Math.random() * canvas.height;
    } else {
      this.x = 0;
      this.y = 0;
    }
    this.baseX = this.x;
    this.baseY = this.y;
    this.size = isSmall ? Math.random() * 1 + 0.2 : Math.random() * 2 + 0.5;
    this.density = Math.random() * 30 + 1;
    this.vx = (Math.random() - 0.5) * 0.5;
    this.vy = (Math.random() - 0.5) * 0.5;
    this.alpha = Math.random() * 0.5 + 0.1;
    this.isGlowing = Math.random() < 0.2; // 20% chance to glow
    if (this.isGlowing) {
      this.alpha = Math.random() * 0.5 + 0.5;
    }
  }

  draw() {
    if (!ctx) return;

    ctx.fillStyle = `rgba(${particleColorRGB}, ${this.alpha})`;

    if (this.isGlowing) {
      ctx.shadowBlur = 20;
      ctx.shadowColor = `rgba(${particleColorRGB}, 0.8)`;
    } else {
      ctx.shadowBlur = 5;
      ctx.shadowColor = `rgba(${particleColorRGB}, ${this.alpha})`;
    }

    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.closePath();
    ctx.fill();
  }

  update() {
    if (!canvas) return;
    // Ambient drift
    this.x += this.vx;
    this.y += this.vy;

    // Wrap around
    if (this.x < 0) this.x = canvas.width;
    if (this.x > canvas.width) this.x = 0;
    if (this.y < 0) this.y = canvas.height;
    if (this.y > canvas.height) this.y = 0;

    // Mouse repulsion
    const dx = mouse.x - this.x;
    const dy = mouse.y - this.y;
    const distance = Math.sqrt(dx * dx + dy * dy);

    // distance > 0 guard prevents a 0/0 NaN when the mouse sits exactly on a particle's position —
    // once a particle's x/y becomes NaN it stays NaN forever and silently vanishes from the canvas.
    // Moving the force math inside this block also skips the division work for particles outside
    // the mouse radius, which is most particles most of the time.
    if (distance < mouse.radius && distance > 0) {
      const forceDirectionX = dx / distance;
      const forceDirectionY = dy / distance;
      const force = (mouse.radius - distance) / mouse.radius;
      const directionX = forceDirectionX * force * this.density;
      const directionY = forceDirectionY * force * this.density;
      this.x -= directionX;
      this.y -= directionY;
    }

    this.draw();
  }
}

function initCanvas() {
  if (!canvas) return;
  canvas.width = window.innerWidth;
  canvas.height = window.innerHeight;
  particles = [];
  const numParticles = Math.min(window.innerWidth / 10, 100); // Responsive amount
  for (let i = 0; i < numParticles; i++) {
    particles.push(new Particle());
  }
  for (let i = 0; i < 200; i++) {
    particles.push(new Particle(true)); // Add 200 small particles
  }
}

function animateCanvas() {
  if (!isCanvasVisible || !ctx || !canvas) {
    canvasLoopRunning = false;
    return;
  }
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  for (let i = 0; i < particles.length; i++) {
    particles[i].update();
  }
  animationFrameId = requestAnimationFrame(animateCanvas);
}

// startCanvasLoop/stopCanvasLoop are now the ONLY way the rAF chain starts or stops. Previously
// animateCanvas() was called directly once on load AND again from the IntersectionObserver's initial
// fire (which happens immediately on observe() if the hero is already visible), spinning up two
// concurrent rAF chains — the older one's id got overwritten and became uncancellable, so it ran
// forever, updating particles at roughly double speed.
function startCanvasLoop() {
  if (canvasLoopRunning) return;
  canvasLoopRunning = true;
  animateCanvas();
}

function stopCanvasLoop() {
  cancelAnimationFrame(animationFrameId);
  canvasLoopRunning = false;
}

if (canvas) {
  initCanvas();

  const heroSection = document.querySelector("section");
  if (heroSection) {
    const observer = new IntersectionObserver((entries) => {
      entries.forEach((entry) => {
        isCanvasVisible = entry.isIntersecting;
        if (isCanvasVisible) {
          startCanvasLoop();
        } else {
          stopCanvasLoop();
        }
      });
    });
    observer.observe(heroSection);
  } else {
    // No section to observe visibility against — just run continuously as a fallback
    startCanvasLoop();
  }

  window.addEventListener(
    "resize",
    debounce(() => {
      initCanvas();
    }, 200)
  );
}

// --- GSAP Animations ---

// 1. Hero Sequence
const heroTl = gsap.timeline();

// Wait for initial render
setTimeout(() => {
  heroTl.to("#hero-logo", {
    opacity: 1,
    scale: 1,
    duration: 1.5,
    ease: "power2.out",
  });

  // Typewriter effect
  const tagline = "We Portray Your Dreams..."; // Confirm this is final approved copy, not draft text
  const tagEl = document.getElementById("hero-tagline");
  if (tagEl) {
    let i = 0;
    const typeWriter = setInterval(() => {
      if (i < tagline.length) {
        tagEl.appendChild(document.createTextNode(tagline.charAt(i))); // text node append instead of innerHTML += , which re-parses the whole accumulated string on every keystroke
        i++;
      } else {
        clearInterval(typeWriter);
        // Fade in buttons
        gsap.to(".hero-buttons", {
          opacity: 1,
          y: -10,
          duration: 1,
          ease: "power2.out",
        });
      }
    }, 70); // Approx 2s for the string
  }
}, 500);

// 2. Reveals
const revealHeaders = document.querySelectorAll(".reveal-header");
revealHeaders.forEach((header) => {
  // Check for our specific wrapper class, not a generic 'span' substring match — the old check
  // broke (skipped wrapping, killing the animation) if the heading's own text happened to contain "span"
  if (!header.querySelector(":scope > span.reveal-span-wrapper")) {
    const text = header.innerHTML;
    header.innerHTML = `<span class="reveal-span-wrapper inline-block translate-y-full opacity-0">${text}</span>`;
  }

  const span = header.querySelector(":scope > span.reveal-span-wrapper");
  if (!span) return;

  gsap.to(span, {
    scrollTrigger: {
      trigger: header,
      start: "top 85%",
      once: true,
    },
    y: 0,
    opacity: 1,
    duration: 1.2,
    ease: "power2.out",
  });
});

// Stagger delay is scoped to siblings sharing the same parent, not a global index across the whole
// page — previously a lone .reveal-text deep in an unrelated section could inherit a multi-second
// delay purely from its position in the full document, since each element's ScrollTrigger fires
// independently regardless of what "i" it was assigned.
const revealTextGroups = new Map<Element, Element[]>();
document.querySelectorAll(".reveal-text").forEach((text) => {
  const parent = text.parentElement;
  if (!parent) return;
  if (!revealTextGroups.has(parent)) {
    revealTextGroups.set(parent, []);
  }
  revealTextGroups.get(parent)!.push(text);
});

revealTextGroups.forEach((siblings) => {
  siblings.forEach((text, i) => {
    gsap.fromTo(
      text,
      { y: 12, opacity: 0 },
      {
        scrollTrigger: {
          trigger: text,
          start: "top 90%",
          once: true,
        },
        y: 0,
        opacity: 0.8,
        duration: 1,
        ease: "power2.out",
        delay: i * 0.1,
      }
    );
  });
});

const revealImages = document.querySelectorAll(".reveal-image");
revealImages.forEach((img) => {
  gsap.fromTo(
    img,
    { scale: 0.95, opacity: 0 },
    {
      scrollTrigger: {
        trigger: img,
        start: "top 85%",
        once: true,
      },
      scale: 1,
      opacity: 1,
      duration: 1.5,
      ease: "power2.out",
    }
  );
});

// 3. Service Cards Sticky Stacking
const serviceCards = gsap.utils.toArray(".service-card") as HTMLElement[];
serviceCards.forEach((card, i) => {
  if (i < serviceCards.length - 1) {
    // Scrub underneath card to 0.95 scale and opacity dim
    gsap.to(card, {
      scale: 0.95,
      opacity: 0.5,
      scrollTrigger: {
        trigger: serviceCards[i + 1],
        start: "top 80%",
        end: "top 20%",
        scrub: true,
      },
    });
  }
});

// --- Portfolio Carousel ---
const track = document.getElementById("carousel-track");
const dotsContainer = document.getElementById("carousel-dots");
const realItems = track ? (Array.from(track.children) as HTMLElement[]) : [];

if (track && dotsContainer && realItems.length > 0) {
  const realCount = realItems.length;
  const AUTOPLAY_INTERVAL_MS = 3000;
  const RESUME_DELAY_MS = 1000; // time to wait after user interaction before autoplay resumes

  // Clone the first slide and append it to the end of the track. Autoplay animates PAST the last
  // real slide onto this clone (continuing in the same visual direction), then instantly snaps back
  // to the real first slide the moment it lands. Because the clone is pixel-identical to slide 0,
  // that snap is invisible — this replaces the old reverse-scroll-back-to-slide-1 behavior with a
  // true circular loop.
  const cloneOfFirst = realItems[0].cloneNode(true) as HTMLElement;
  cloneOfFirst.removeAttribute("id"); // avoid a duplicate DOM id if the slide itself has one
  cloneOfFirst
    .querySelectorAll("[id]")
    .forEach((el) => el.removeAttribute("id")); // catch nested ids too
  cloneOfFirst.setAttribute("aria-hidden", "true"); // decorative duplicate, hide from screen readers
  cloneOfFirst.setAttribute("tabindex", "-1");
  cloneOfFirst
    .querySelectorAll("a, button, input, textarea, select")
    .forEach((el) => el.setAttribute("tabindex", "-1"));
  track.appendChild(cloneOfFirst);

  const allSlides = Array.from(track.children) as HTMLElement[]; // includes the clone as the last entry

  let currentIndex = 0;
  let autoplayInterval: number | null = null;
  let resumeTimeout: number | null = null;
  let isHovering = false; // tracks whether the pointer is currently over the carousel

  // Create dots — one per REAL slide only, the clone doesn't get one
  realItems.forEach((_, i) => {
    const dot = document.createElement("button");
    dot.className =
      i === 0
        ? "w-6 h-2 rounded-full cursor-pointer transition-all duration-300 bg-[var(--accent-color)]"
        : "w-2 h-2 rounded-full cursor-pointer transition-all duration-300 bg-[var(--text-color)] opacity-30";
    dot.addEventListener("click", () => goToSlide(i));
    dotsContainer.appendChild(dot);
  });

  const dots = Array.from(dotsContainer.children) as HTMLElement[];

  const updateDots = (activeIndex: number) => {
    dots.forEach((dot, i) => {
      if (i === activeIndex) {
        dot.className =
          "w-6 h-2 rounded-full cursor-pointer transition-all duration-300 bg-[var(--accent-color)]";
      } else {
        dot.className =
          "w-2 h-2 rounded-full cursor-pointer transition-all duration-300 bg-[var(--text-color)] opacity-30";
      }
    });
  };

  // Autoplay's forward step. Deliberately doesn't touch pause/resume state — only explicit user
  // navigation should reset those timers, not the automatic tick itself.
  const advanceSlide = () => {
    const nextIndex = currentIndex + 1;

    if (nextIndex < realCount) {
      currentIndex = nextIndex;
      const scrollLeft =
        allSlides[currentIndex].offsetLeft - track.offsetLeft - 24;
      gsap.to(track, { x: -scrollLeft, duration: 0.8, ease: "power2.out" });
      updateDots(currentIndex);
    } else {
      // Animate forward onto the clone, then snap back to real slide 0 the instant it lands.
      const cloneScrollLeft =
        allSlides[realCount].offsetLeft - track.offsetLeft - 24;
      updateDots(0); // clone is visually slide 0, so light up dot 0 as we approach it

      gsap.to(track, {
        x: -cloneScrollLeft,
        duration: 0.8,
        ease: "power2.out",
        onComplete: () => {
          const realZeroScrollLeft =
            allSlides[0].offsetLeft - track.offsetLeft - 24;
          gsap.set(track, { x: -realZeroScrollLeft }); // instant, no easing — this is the invisible snap
          currentIndex = 0;
        },
      });
    }
  };

  const startAutoplay = () => {
    if (autoplayInterval !== null) return; // guards against stacking multiple intervals
    autoplayInterval = window.setInterval(advanceSlide, AUTOPLAY_INTERVAL_MS);
  };

  const stopAutoplay = () => {
    if (autoplayInterval !== null) {
      clearInterval(autoplayInterval);
      autoplayInterval = null;
    }
  };

  const clearPendingResume = () => {
    if (resumeTimeout !== null) {
      clearTimeout(resumeTimeout);
      resumeTimeout = null;
    }
  };

  // Fires immediately on hover-enter or touch-start: stop autoplay, cancel any resume already queued.
  const pauseImmediate = () => {
    stopAutoplay();
    clearPendingResume();
  };

  // Starts the resume countdown. If the pointer is still hovering when it elapses, defer — otherwise
  // autoplay would kick back in while the user's mouse is still resting on the carousel. The eventual
  // mouseleave calls this again and resumes correctly once they actually go.
  const scheduleResume = () => {
    clearPendingResume();
    resumeTimeout = window.setTimeout(() => {
      resumeTimeout = null;
      if (!isHovering) startAutoplay();
    }, RESUME_DELAY_MS);
  };

  // Any explicit navigation counts as interaction: pause autoplay and restart the resume countdown.
  // This was the actual source of the autoplay/interaction conflict — dot clicks previously didn't
  // touch autoplay state at all, so a click near the end of the 3s window could get overwritten
  // mid-transition by a tick that was already scheduled before the user acted.
  const handleManualNavigation = () => {
    stopAutoplay();
    scheduleResume();
  };

  // Direct jump — used by dot clicks. Always targets a real slide, clamped to real bounds.
  const goToSlide = (index: number) => {
    if (index < 0) index = 0;
    if (index >= realCount) index = realCount - 1;

    handleManualNavigation();

    if (index === currentIndex) return; // already showing this slide, nothing to animate

    currentIndex = index;
    const scrollLeft = allSlides[index].offsetLeft - track.offsetLeft - 24; // 24px padding compensation, unchanged from original
    gsap.to(track, { x: -scrollLeft, duration: 0.8, ease: "power2.out" });
    updateDots(currentIndex);
  };

  const carouselContainer = document.getElementById("carousel-container");
  if (carouselContainer) {
    carouselContainer.addEventListener("pointerenter", (e) => {
      if (e.pointerType === "mouse") {
        isHovering = true;
        pauseImmediate();
      }
    });
    carouselContainer.addEventListener("pointerleave", (e) => {
      if (e.pointerType === "mouse") {
        isHovering = false;
        scheduleResume();
      }
    });
    carouselContainer.addEventListener("touchstart", pauseImmediate, {
      passive: true,
    });
    carouselContainer.addEventListener("touchend", scheduleResume);
  }

  startAutoplay();

  // Debounced — recalculates the current slide's position on resize without replaying a tween.
  window.addEventListener(
    "resize",
    debounce(() => {
      const scrollLeft =
        allSlides[currentIndex].offsetLeft - track.offsetLeft - 24;
      gsap.set(track, { x: -scrollLeft });
    }, 150)
  );
}

// --- Contact Form ---
const contactForm = document.getElementById("contact-form") as HTMLFormElement;
const submitBtn = document.getElementById("submit-btn");

if (contactForm && submitBtn) {
  const originalBtnText = submitBtn.innerHTML;

  contactForm.addEventListener("submit", async (e) => {
    e.preventDefault();

    submitBtn.innerHTML =
      '<span class="animate-pulse">Sending...</span> <i class="ri-loader-4-line animate-spin text-lg"></i>';
    submitBtn.classList.add("opacity-80");
    submitBtn.classList.remove(
      "bg-green-600",
      "text-white",
      "border-green-600"
    ); // clear stale success styling from a prior submit

    const formData = new FormData(contactForm);
    formData.append("access_key", "8c3efcd2-ab1c-4a37-8824-ffd600b0733b"); // Web3Forms access key — safe to be public client-side, access is controlled by domain whitelisting on the Web3Forms dashboard, not by hiding the key. Update this if the project ever moves to a different domain.

    try {
      const res = await fetch("https://api.web3forms.com/submit", {
        method: "POST",
        body: formData,
      });
      const data = await res.json();

      if (data.success) {
        submitBtn.innerHTML =
          'Message Sent <i class="ri-checkbox-circle-fill text-lg"></i>';
        submitBtn.classList.remove("opacity-80");
        submitBtn.classList.add(
          "bg-green-600",
          "text-white",
          "border-green-600"
        );
        contactForm.reset();
      } else {
        throw new Error(data.message || "Submission rejected");
      }
    } catch (error) {
      console.error("Submission failed", error);
      submitBtn.innerHTML =
        'Error. Try Again. <i class="ri-close-circle-fill text-lg"></i>';
      submitBtn.classList.remove("opacity-80");
    }
  });

  contactForm.addEventListener("input", () => {
    if (
      submitBtn.innerHTML !== originalBtnText &&
      !submitBtn.innerHTML.includes("Sending...")
    ) {
      submitBtn.innerHTML = originalBtnText;
      submitBtn.classList.remove(
        "bg-green-600",
        "text-white",
        "border-green-600"
      );
    }
  });
}

// --- Testimonials Engine ---
// Sample content — swap these four quotes/attributions for real client testimonials before launch.
const testimonials = [
  {
    quote:
      "Carpe Diem didn't just manage our event; they painted our dreams into reality with effortless precision and grace.",
    attribution: "A & V — Signature Wedding",
  },
  {
    quote:
      "Every detail was considered, every moment orchestrated beautifully. A masterclass in event design.",
    attribution: "K. Menon — Corporate Gala",
  },
  {
    quote:
      "We were guests at our own wedding. The Carpe Diem team handled the invisible complexities flawlessly.",
    attribution: "S & R — Destination Wedding",
  },
  {
    quote:
      "Their eye for design and commitment to excellence elevated our jubilee beyond imagination.",
    attribution: "Dr. V. Thomas — Grand Milestone",
  },
];

const quoteEl = document.getElementById("testimonial-quote");
const attributionEl = document.getElementById("testimonial-attribution");
const testimonialContainer = document.getElementById("testimonial-container");

if (quoteEl && attributionEl && testimonialContainer) {
  let currentTestimonialIdx = 0;
  let testimonialInterval: number | null = null;
  let testimonialVisible = true;

  const cycleTestimonial = () => {
    currentTestimonialIdx = (currentTestimonialIdx + 1) % testimonials.length;
    const nextTestimonial = testimonials[currentTestimonialIdx];

    gsap
      .timeline()
      .to([quoteEl, attributionEl], {
        autoAlpha: 0,
        y: -10,
        duration: 0.8,
        ease: "power2.inOut",
        stagger: 0.1,
      })
      .call(() => {
        quoteEl.textContent = `"${nextTestimonial.quote}"`;
        attributionEl.textContent = nextTestimonial.attribution;
      })
      .fromTo(
        [quoteEl, attributionEl],
        { y: 10, autoAlpha: 0 },
        {
          y: 0,
          autoAlpha: 1,
          duration: 1,
          ease: "power2.out",
          stagger: 0.1,
        }
      );
  };

  const startTestimonialCycle = () => {
    if (testimonialInterval !== null || !testimonialVisible) return;
    testimonialInterval = window.setInterval(cycleTestimonial, 7000);
  };

  const stopTestimonialCycle = () => {
    if (testimonialInterval !== null) {
      clearInterval(testimonialInterval);
      testimonialInterval = null;
    }
  };

  // Pause on hover, matching the carousel's pattern — added since the two auto-rotating components
  // on the page previously behaved inconsistently (carousel paused, this didn't).
  testimonialContainer.addEventListener("pointerenter", (e) => {
    if (e.pointerType === "mouse") stopTestimonialCycle();
  });
  testimonialContainer.addEventListener("pointerleave", (e) => {
    if (e.pointerType === "mouse") startTestimonialCycle();
  });
  testimonialContainer.addEventListener("touchstart", stopTestimonialCycle, {
    passive: true,
  });
  testimonialContainer.addEventListener("touchend", () => {
    setTimeout(() => {
      startTestimonialCycle();
    }, 1000);
  });

  // Pause when scrolled off-screen too, matching the hero canvas's IntersectionObserver pattern —
  // no reason to keep tweening text nobody can see.
  const testimonialObserver = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      testimonialVisible = entry.isIntersecting;
      if (testimonialVisible) {
        startTestimonialCycle();
      } else {
        stopTestimonialCycle();
      }
    });
  });
  testimonialObserver.observe(testimonialContainer);
}
// --- Story Page Localized Logic ---
const blueprintCanvas = document.getElementById(
  "blueprint-canvas"
) as HTMLCanvasElement;
if (blueprintCanvas) {
  const ctxBlueprint = blueprintCanvas.getContext("2d");

  let bpWidth = 0;
  let bpHeight = 0;

  const drawBlueprint = () => {
    if (!ctxBlueprint) return;
    bpWidth = window.innerWidth;
    bpHeight = window.innerHeight;
    blueprintCanvas.width = bpWidth;
    blueprintCanvas.height = bpHeight;

    ctxBlueprint.clearRect(0, 0, bpWidth, bpHeight);

    // Draw technical grid
    ctxBlueprint.strokeStyle = "rgba(212, 175, 55, 0.05)"; // Gold token with very low opacity
    ctxBlueprint.lineWidth = 1;

    const gridSize = 50;

    ctxBlueprint.beginPath();
    for (let x = 0; x <= bpWidth; x += gridSize) {
      ctxBlueprint.moveTo(x, 0);
      ctxBlueprint.lineTo(x, bpHeight);
    }
    for (let y = 0; y <= bpHeight; y += gridSize) {
      ctxBlueprint.moveTo(0, y);
      ctxBlueprint.lineTo(bpWidth, y);
    }
    ctxBlueprint.stroke();

    // Draw some subtle circular arcs (blueprint style)
    ctxBlueprint.strokeStyle = "rgba(212, 175, 55, 0.08)";
    ctxBlueprint.beginPath();
    ctxBlueprint.arc(bpWidth * 0.8, bpHeight * 0.3, 200, 0, Math.PI * 2);
    ctxBlueprint.stroke();

    ctxBlueprint.beginPath();
    ctxBlueprint.arc(bpWidth * 0.2, bpHeight * 0.7, 350, 0, Math.PI * 2);
    ctxBlueprint.stroke();

    // Crosshairs
    const drawCrosshair = (x: number, y: number) => {
      ctxBlueprint.beginPath();
      ctxBlueprint.moveTo(x - 20, y);
      ctxBlueprint.lineTo(x + 20, y);
      ctxBlueprint.moveTo(x, y - 20);
      ctxBlueprint.lineTo(x, y + 20);
      ctxBlueprint.stroke();

      // text
      ctxBlueprint.font = "10px monospace";
      ctxBlueprint.fillStyle = "rgba(212, 175, 55, 0.2)";
      ctxBlueprint.fillText(
        `X:\${Math.round(x)} Y:\${Math.round(y)}`,
        x + 10,
        y - 10
      );
    };

    drawCrosshair(bpWidth * 0.8, bpHeight * 0.3);
    drawCrosshair(bpWidth * 0.2, bpHeight * 0.7);
  };

  drawBlueprint();

  window.addEventListener(
    "resize",
    debounce(() => {
      drawBlueprint();
    }, 200)
  );

  // Parallax the canvas using GSAP
  gsap.to(blueprintCanvas, {
    yPercent: 15,
    ease: "none",
    scrollTrigger: {
      trigger: document.body,
      start: "top top",
      end: "bottom top",
      scrub: true,
    },
  });

  // Story page content reveals
  const storyHeaders = document.querySelectorAll(".story-header");
  storyHeaders.forEach((header) => {
    gsap.fromTo(
      header,
      { y: 100, autoAlpha: 0 },
      {
        y: 0,
        autoAlpha: 1,
        duration: 1.2,
        ease: "power3.out",
        scrollTrigger: {
          trigger: header,
          start: "top 85%",
        },
      }
    );
  });

  const storyBodies = document.querySelectorAll(".story-body");
  storyBodies.forEach((bodyText) => {
    gsap.fromTo(
      bodyText,
      { y: 20, autoAlpha: 0 },
      {
        y: 0,
        autoAlpha: 1,
        duration: 1,
        ease: "power2.out",
        delay: 0.2,
        scrollTrigger: {
          trigger: bodyText,
          start: "top 85%",
        },
      }
    );
  });

  const storyImages = document.querySelectorAll(".story-image-container");
  storyImages.forEach((img) => {
    gsap.fromTo(
      img,
      { scale: 0.85, autoAlpha: 0 },
      {
        scale: 1,
        autoAlpha: 1,
        duration: 1.5,
        ease: "power3.out",
        scrollTrigger: {
          trigger: img,
          start: "top 85%",
        },
      }
    );
  });
}

// --- Portfolio Infinite Scroll ---
const portfolioGrid = document.getElementById("portfolio-grid");
const scrollSentinel = document.getElementById("scroll-sentinel");

if (portfolioGrid && scrollSentinel) {
  let portfolioData = [];
  let isFetching = false;
  let itemsAppended = 0;

  const fetchPortfolioData = async () => {
    if (isFetching) return;
    isFetching = true;
    try {
      const response = await fetch("/data.json");
      if (response.ok) {
        portfolioData = await response.json();
      }
    } catch (e) {
      console.error("Failed to pre-fetch portfolio data:", e);
    }
    isFetching = false;
  };

  // Pre-fetch in background
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(() => fetchPortfolioData());
  } else {
    (window as any).addEventListener("load", () =>
      setTimeout(fetchPortfolioData, 1000)
    );
  }

  const loadMoreItems = () => {
    if (portfolioData.length === 0) return;

    // Load next 2 items
    const itemsToLoad = portfolioData.splice(0, 2);

    itemsToLoad.forEach((item, index) => {
      // Determine column span based on aspect ratio (just alternating for variety if not specified)
      // Since it's a grid of 12, we can make landscape span 8, portrait span 4
      const colSpan =
        item.aspect === "landscape" ? "lg:col-span-8" : "lg:col-span-4";
      const aspectClass =
        item.aspect === "landscape" ? "aspect-[4/3]" : "aspect-[3/4]";

      const wrapper = document.createElement("div");
      wrapper.className = `${colSpan} relative ${aspectClass} md:aspect-auto md:h-[60vh] rounded-2xl overflow-hidden shadow-tier-1 hover:shadow-tier-2 transition-shadow duration-300 group cursor-pointer reveal-image-dynamic`;

      wrapper.innerHTML = `
        <img src="${item.image}" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" alt="${item.title}">
        <div class="absolute bottom-0 left-0 right-0 p-4 translate-y-full group-hover:translate-y-0 transition-transform duration-500 ease-out z-10">
          <div class="glass-card py-3 px-5 rounded-2xl text-xs md:text-sm font-medium tracking-wide">${item.title}</div>
        </div>
      `;

      portfolioGrid.appendChild(wrapper);

      // Initialize GSAP for the new item
      gsap.fromTo(
        wrapper,
        { scale: 0.95, opacity: 0, y: 30 },
        {
          scrollTrigger: {
            trigger: wrapper,
            start: "top 85%",
            once: true,
          },
          scale: 1,
          opacity: 1,
          y: 0,
          duration: 1.5,
          ease: "power2.out",
        }
      );
    });

    if (portfolioData.length === 0) {
      scrollSentinel.style.display = "none"; // hide sentinel when done
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting) {
        loadMoreItems();
      }
    },
    { rootMargin: "0px 0px 200px 0px" }
  );

  observer.observe(scrollSentinel);
}

// --- Testimonials Infinite Scroll ---
const testimonialsGrid = document.getElementById("testimonials-grid");
const scrollSentinelTestimonials = document.getElementById(
  "scroll-sentinel-testimonials"
);

if (testimonialsGrid && scrollSentinelTestimonials) {
  let testimonialsData = [];
  let isFetchingTestimonials = false;

  const fetchTestimonialsData = async () => {
    if (isFetchingTestimonials) return;
    isFetchingTestimonials = true;
    try {
      const response = await fetch("/testimonials-data.json");
      if (response.ok) {
        testimonialsData = await response.json();
      }
    } catch (e) {
      console.error("Failed to pre-fetch testimonials data:", e);
    }
    isFetchingTestimonials = false;
  };

  // Pre-fetch in background
  if ("requestIdleCallback" in window) {
    window.requestIdleCallback(() => fetchTestimonialsData());
  } else {
    (window as any).addEventListener("load", () =>
      setTimeout(fetchTestimonialsData, 1000)
    );
  }

  const revealDynamicExisting = document.querySelectorAll(
    ".reveal-image-dynamic:not(.animated)"
  );
  revealDynamicExisting.forEach((el) => {
    el.classList.add("animated");
    gsap.fromTo(
      el,
      { opacity: 0, y: 20 },
      {
        scrollTrigger: {
          trigger: el,
          start: "top 85%",
          once: true,
        },
        opacity: 1,
        y: 0,
        duration: 1.2,
        ease: "power2.out",
      }
    );
  });

  const loadMoreTestimonials = () => {
    if (testimonialsData.length === 0) return;

    // Load next 4 items to complete a row + hero quote (if it exists)
    const itemsToLoad = testimonialsData.splice(0, 4);

    itemsToLoad.forEach((item) => {
      const wrapper = document.createElement("div");

      if (item.type === "card") {
        wrapper.className =
          "bg-[var(--card-bg)] border border-[var(--accent-color)] p-8 rounded-2xl shadow-tier-2 flex flex-col justify-between reveal-image-dynamic hover:-translate-y-1 transition-transform duration-300";
        wrapper.innerHTML = `
          <p class="font-barlow text-sm md:text-base leading-relaxed opacity-90 mb-8 font-light italic">
            "${item.quote}"
          </p>
          <div>
            <div class="w-full h-px bg-[var(--accent-color)] opacity-50 mb-6"></div>
            <h3 class="font-cormorant text-xl md:text-2xl font-medium mb-1 tracking-tight">${item.event}</h3>
            <div class="flex items-center justify-between mt-3">
              <span class="font-barlow uppercase tracking-widest text-[10px] md:text-xs opacity-70">${item.location}</span>
              <a href="https://google.com/maps" target="_blank" rel="noopener noreferrer" class="flex items-center gap-1 text-[10px] md:text-xs font-barlow uppercase tracking-widest hover:text-[var(--accent-color)] transition-colors opacity-60 hover:opacity-100">
                Verified on Google <svg class="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24"><path stroke-linecap="round" stroke-linejoin="round" stroke-width="2" d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14"></path></svg>
              </a>
            </div>
          </div>
        `;
      } else if (item.type === "image") {
        wrapper.className =
          "relative aspect-square md:aspect-auto md:h-full rounded-2xl overflow-hidden shadow-tier-2 group cursor-pointer reveal-image-dynamic";
        wrapper.innerHTML = `
          <img src="${item.image}" class="w-full h-full object-cover transition-transform duration-700 group-hover:scale-105" alt="${item.alt}">
          <div class="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity duration-500"></div>
        `;
      } else if (item.type === "hero_quote") {
        wrapper.className =
          "col-span-1 md:col-span-2 lg:col-span-3 py-16 md:py-24 px-6 md:px-16 border-y border-[var(--accent-color)]/30 my-8 reveal-image-dynamic flex flex-col items-center text-center";
        wrapper.innerHTML = `
          <svg class="w-10 h-10 md:w-12 md:h-12 text-[var(--accent-color)] opacity-50 mb-8" fill="currentColor" viewBox="0 0 24 24"><path d="M14.017 21v-7.391c0-5.704 3.731-9.57 8.983-10.609l.995 2.151c-2.432.917-3.995 3.638-3.995 5.849h4v10h-9.983zm-14.017 0v-7.391c0-5.704 3.748-9.57 9-10.609l.996 2.151c-2.433.917-3.996 3.638-3.996 5.849h3.983v10h-9.983z"/></svg>
          <h2 class="font-cormorant text-3xl md:text-4xl lg:text-5xl font-medium leading-[1.2] tracking-tight mb-8">
            "${item.quote}"
          </h2>
          <div class="flex items-center gap-4">
            <div class="h-px w-8 bg-[var(--accent-color)]"></div>
            <span class="font-barlow uppercase tracking-widest text-xs font-medium">${item.author}</span>
            <div class="h-px w-8 bg-[var(--accent-color)]"></div>
          </div>
        `;
      }

      testimonialsGrid.appendChild(wrapper);

      // Initialize GSAP for the new item
      gsap.fromTo(
        wrapper,
        { opacity: 0, y: 20 },
        {
          scrollTrigger: {
            trigger: wrapper,
            start: "top 85%",
            once: true,
          },
          opacity: 1,
          y: 0,
          duration: 1.2,
          ease: "power2.out",
        }
      );
    });

    if (testimonialsData.length === 0) {
      scrollSentinelTestimonials.style.display = "none"; // hide sentinel when done
    }
  };

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries[0].isIntersecting) {
        loadMoreTestimonials();
      }
    },
    { rootMargin: "0px 0px 200px 0px" }
  );

  observer.observe(scrollSentinelTestimonials);
}
