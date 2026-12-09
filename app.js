(() => {
  "use strict";

  const mouse = { x: innerWidth / 2, y: innerHeight / 2 };
  window.addEventListener("pointermove", (e) => {
    mouse.x = e.clientX;
    mouse.y = e.clientY;
  });

  /* ---------- Particle field ---------- */

 const bg = document.getElementById("particle-canvas");
  if (!bg) return; 
   const bctx = bg.getContext("2d");

  let atoms = [];
  const ATOM_N = matchMedia("(max-width: 768px)").matches ? 42 : 78;

  function resizeBg() {
    bg.width = innerWidth;
    bg.height = innerHeight;
  }
  function spawnAtoms() {
    atoms = Array.from({ length: ATOM_N }, () => ({
      x: Math.random() * innerWidth,
      y: Math.random() * innerHeight,
      vx: (Math.random() - 0.5) * 0.45,
      vy: (Math.random() - 0.5) * 0.45,
      r: 1.4 + Math.random() * 2.6,
      hue: Math.random() > 0.35 ? "rgba(0,245,212," : "rgba(255,209,102,",
    }));
  }
  function tickAtoms() {
    bctx.clearRect(0, 0, bg.width, bg.height);
    for (const a of atoms) {
      const dx = a.x - mouse.x;
      const dy = a.y - mouse.y;
      const d2 = dx * dx + dy * dy;
      if (d2 < 16000) {
        const f = (16000 - d2) / 16000;
        a.vx += (dx / Math.sqrt(d2 + 0.01)) * f * 0.08;
        a.vy += (dy / Math.sqrt(d2 + 0.01)) * f * 0.08;
      }
      a.x += a.vx;
      a.y += a.vy;
      a.vx *= 0.99;
      a.vy *= 0.99;
      if (a.x < 0 || a.x > bg.width) a.vx *= -1;
      if (a.y < 0 || a.y > bg.height) a.vy *= -1;
      a.x = Math.max(0, Math.min(bg.width, a.x));
      a.y = Math.max(0, Math.min(bg.height, a.y));
    }
    for (let i = 0; i < atoms.length; i++) {
      for (let j = i + 1; j < atoms.length; j++) {
        const dx = atoms[i].x - atoms[j].x;
        const dy = atoms[i].y - atoms[j].y;
        const dist = Math.hypot(dx, dy);
        if (dist < 120) {
          bctx.strokeStyle = `rgba(0,245,212,${(1 - dist / 120) * 0.28})`;
          bctx.lineWidth = 1;
          bctx.beginPath();
          bctx.moveTo(atoms[i].x, atoms[i].y);
          bctx.lineTo(atoms[j].x, atoms[j].y);
          bctx.stroke();
        }
      }
    }
    for (const a of atoms) {
      bctx.beginPath();
      bctx.fillStyle = a.hue + "0.9)";
      bctx.shadowColor = a.hue + "1)";
      bctx.shadowBlur = 12;
      bctx.arc(a.x, a.y, a.r, 0, Math.PI * 2);
      bctx.fill();
      bctx.shadowBlur = 0;
    }
    requestAnimationFrame(tickAtoms);
  }
  resizeBg();
  spawnAtoms();
  tickAtoms();
  addEventListener("resize", () => {
    resizeBg();
    spawnAtoms();
    layoutConstellation();
  });

  /* ---------- Tilt + specular ---------- */
  document.querySelectorAll(".tilt-card").forEach((card) => {
    const spec = document.createElement("span");
    spec.className = "spec";
    card.appendChild(spec);
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      const rx = (py - 0.5) * -12;
      const ry = (px - 0.5) * 12;
      card.style.transform = `perspective(900px) rotateX(${rx}deg) rotateY(${ry}deg)`;
      card.style.setProperty("--mx", `${px * 100}%`);
      card.style.setProperty("--my", `${py * 100}%`);
    });
    card.addEventListener("pointerleave", () => {
      card.style.transform = "";
    });
  });

  /* ---------- Reveals ---------- */
  if (window.gsap && window.ScrollTrigger) {
    gsap.registerPlugin(ScrollTrigger);
    gsap.utils.toArray(".reveal").forEach((el, i) => {
      gsap.to(el, {
        opacity: 1,
        y: 0,
        duration: 0.9,
        delay: (i % 5) * 0.05,
        ease: "power3.out",
        scrollTrigger: { trigger: el, start: "top 88%" },
      });
    });
  } else {
    document.querySelectorAll(".reveal").forEach((el) => {
      el.style.opacity = "1";
      el.style.transform = "none";
    });
  }

  /* ---------- Web Audio ambient ---------- */
  const soundBtn = document.getElementById("sound-toggle");
  const soundLabel = document.getElementById("sound-label");
  let audio = null;
  let iosKeeper = null;

  // آيفون: تشغيل عنصر <audio> صامت يجعل الصوت يتجاوز زر الصامت ويفتح جلسة الصوت
  function unlockIOS() {
    try {
      if (!iosKeeper) {
        iosKeeper = new Audio("data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAEAfAAABAAgAZGF0YQAAAAA=");
        iosKeeper.loop = true;
        iosKeeper.setAttribute("playsinline", "");
      }
      const p = iosKeeper.play();
      if (p && p.catch) p.catch(() => {});
    } catch (_) {}
  }

  function startAudio() {
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    const ctx = new Ctx();
    // يجب استدعاء resume داخل نفس نقرة المستخدم (شرط الجوال)
    if (ctx.state !== "running") ctx.resume();
    const master = ctx.createGain();
    master.gain.value = 0.35; // أعلى من قبل: سماعات الجوال ضعيفة
    master.connect(ctx.destination);

    // طبقة هادئة أعلى ترددًا (سماعة الجوال لا تُصدر الترددات تحت ~200Hz)
    const pad = ctx.createOscillator();
    pad.type = "sine";
    pad.frequency.value = 330;
    const lfo = ctx.createOscillator();
    lfo.frequency.value = 0.12;
    const lfoGain = ctx.createGain();
    lfoGain.gain.value = 14;
    lfo.connect(lfoGain);
    lfoGain.connect(pad.frequency);
    const padGain = ctx.createGain();
    padGain.gain.value = 0.22;
    pad.connect(padGain);
    padGain.connect(master);
    pad.start();
    lfo.start();

    const pad2 = ctx.createOscillator();
    pad2.type = "triangle";
    pad2.frequency.value = 220;
    const g2 = ctx.createGain();
    g2.gain.value = 0.16;
    pad2.connect(g2);
    g2.connect(master);
    pad2.start();

    let bubbleTimer;
    function bubble() {
      const t = ctx.currentTime;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = "sine";
      const f = 420 + Math.random() * 520;
      o.frequency.setValueAtTime(f, t);
      o.frequency.exponentialRampToValueAtTime(f * 1.5, t + 0.12);
      g.gain.setValueAtTime(0.0001, t);
      g.gain.exponentialRampToValueAtTime(0.5, t + 0.02);
      g.gain.exponentialRampToValueAtTime(0.0001, t + 0.2);
      o.connect(g);
      g.connect(master);
      o.start(t);
      o.stop(t + 0.22);
      bubbleTimer = setTimeout(bubble, 260 + Math.random() * 600);
    }
    bubble();
    return { ctx, stop: () => { clearTimeout(bubbleTimer); ctx.close(); } };
  }

  function setSoundUI(on) {
    soundBtn.setAttribute("aria-pressed", on ? "true" : "false");
    soundLabel.textContent = on ? "تشغيل" : "صوت";
  }

  soundBtn.addEventListener("click", () => {
    if (audio) {
      audio.stop();
      audio = null;
      if (iosKeeper) iosKeeper.pause();
      setSoundUI(false);
      return;
    }
    unlockIOS();
    audio = startAudio();
    if (!audio) {
      soundLabel.textContent = "غير مدعوم";
      return;
    }
    setSoundUI(true);
  });

  // إذا قطع الجوال الصوت (قفل الشاشة / تبديل التطبيق) نعيده عند العودة للصفحة
  document.addEventListener("visibilitychange", () => {
    if (!audio) return;
    if (document.hidden) audio.ctx.suspend();
    else {
      audio.ctx.resume();
      if (iosKeeper) iosKeeper.play().catch(() => {});
    }
  });

  /* ---------- Lab simulator ---------- */
  const selected = new Set();
  const mixStatus = document.getElementById("mix-status");
  const liquid = document.getElementById("liquid-rect");
  const wave = document.getElementById("wave-path");
  const resultPanel = document.getElementById("result-panel");
  const alembicStage = document.querySelector(".alembic-stage");
  const rCanvas = document.getElementById("reaction-canvas");
  const rctx = rCanvas.getContext("2d");
  const bubblesEl = document.getElementById("bubbles");

  function sizeReaction() {
    rCanvas.width = alembicStage.clientWidth;
    rCanvas.height = alembicStage.clientHeight;
  }
  sizeReaction();
  addEventListener("resize", sizeReaction);

  function setLiquid(level) {
    const maxH = 200;
    const h = Math.round(maxH * level);
    liquid.setAttribute("y", String(368 - h));
    liquid.setAttribute("height", String(h));
    const y = 368 - h;
    wave.setAttribute("d", `M90 ${y} Q150 ${y - 12} 210 ${y} T330 ${y} V380 H90 Z`);
  }
  setLiquid(0.12);

  let waveT = 0;
  (function animateWave() {
    waveT += 0.05;
    const level = selected.size ? 0.22 + selected.size * 0.14 : 0.12;
    const base = 368 - 200 * Math.min(level, 0.92);
    const a = 10 + selected.size * 2;
    wave.setAttribute(
      "d",
      `M90 ${base} Q150 ${base + Math.sin(waveT) * a} 210 ${base} T330 ${base + Math.cos(waveT) * a} V380 H90 Z`
    );
    requestAnimationFrame(animateWave);
  })();

  function spawnBubbles(n) {
    bubblesEl.innerHTML = "";
    for (let i = 0; i < n; i++) {
      const b = document.createElement("span");
      b.className = "bubble";
      const s = 6 + Math.random() * 14;
      b.style.width = b.style.height = s + "px";
      b.style.left = 10 + Math.random() * 80 + "%";
      b.style.animationDuration = 2 + Math.random() * 3 + "s";
      b.style.animationDelay = Math.random() * 2 + "s";
      bubblesEl.appendChild(b);
    }
  }
  spawnBubbles(8);

  const ingBtns = [...document.querySelectorAll(".ingredient")];
  function toggleIng(id, btn) {
    if (selected.has(id)) {
      selected.delete(id);
      btn.classList.remove("active");
    } else {
      selected.add(id);
      btn.classList.add("active");
    }
    setLiquid(0.18 + selected.size * 0.16);
    spawnBubbles(6 + selected.size * 5);
    mixStatus.textContent = selected.size
      ? `المزيج الحالي: ${selected.size} مادة — اضغط «امزج التفاعل»`
      : "أسقط المواد أو اضغط عليها لإضافتها إلى المزيج";
  }
  ingBtns.forEach((btn) => {
    btn.addEventListener("click", () => toggleIng(btn.dataset.id, btn));
    btn.addEventListener("dragstart", (e) => {
      e.dataTransfer.setData("text/plain", btn.dataset.id);
    });
  });
  alembicStage.addEventListener("dragover", (e) => e.preventDefault());
  alembicStage.addEventListener("drop", (e) => {
    e.preventDefault();
    const id = e.dataTransfer.getData("text/plain");
    const btn = ingBtns.find((b) => b.dataset.id === id);
    if (btn && !selected.has(id)) toggleIng(id, btn);
  });

  let sparks = [];
  function explode() {
    const cx = rCanvas.width * 0.5;
    const cy = rCanvas.height * 0.62;
    for (let i = 0; i < 90; i++) {
      const ang = Math.random() * Math.PI * 2;
      const sp = 1.5 + Math.random() * 6;
      sparks.push({
        x: cx,
        y: cy,
        vx: Math.cos(ang) * sp,
        vy: Math.sin(ang) * sp - 1,
        life: 1,
        c: Math.random() > 0.5 ? "#00f5d4" : "#ffd166",
      });
    }
  }
  (function tickSparks() {
    rctx.clearRect(0, 0, rCanvas.width, rCanvas.height);
    sparks = sparks.filter((p) => p.life > 0);
    for (const p of sparks) {
      p.x += p.vx;
      p.y += p.vy;
      p.vy += 0.04;
      p.life -= 0.016;
      rctx.globalAlpha = Math.max(p.life, 0);
      rctx.fillStyle = p.c;
      rctx.beginPath();
      rctx.arc(p.x, p.y, 2.4, 0, Math.PI * 2);
      rctx.fill();
    }
    rctx.globalAlpha = 1;
    requestAnimationFrame(tickSparks);
  })();

  function recipe() {
    const has = (k) => selected.has(k);
    const stats = { hardness: 20, cleanse: 20, foam: 20, moist: 20 };
    let title = "مزيج غير مكتمل";
    let desc = "أضف زيوتًا مع القلوي للحصول على صابون، أو أعشابًا للتقطير العطري.";
    if (has("oils") && has("naoh")) {
      title = "الصابون النقي";
      desc = "تفاعل التصبن: الدهون الثلاثية + NaOH → غليسرول + أملاح الأحماض الدهنية. الصلابة ترتفع مع نسبة القلوي المتوازنة.";
      stats.hardness = 72;
      stats.cleanse = 80;
      stats.foam = 64;
      stats.moist = 48;
      if (has("herbs")) {
        title = "صابون عطري مقطّر الروح";
        desc += " الأعشاب تمنح الزيوت الطيّارة رغوة أنعم وترطيبًا أعلى.";
        stats.foam += 12;
        stats.moist += 22;
      }
      if (has("bonds")) {
        stats.hardness += 10;
        stats.cleanse += 8;
        desc += " المحفّز الكيميائي يرفع كفاءة التفاعل وتماسك الشبكة الجزيئية.";
      }
    } else if (has("herbs") && (has("oils") || has("bonds"))) {
      title = "الزيوت العطرية المقطّرة";
      desc = "البخار في الأمبيق يحمل الجزيئات الطيّارة ثم يتكثّف في المستقبِل — مبدأ التقطير الذي صقله جابر بن حيان.";
      stats.moist = 86;
      stats.foam = 30;
      stats.cleanse = 40;
      stats.hardness = 18;
    } else if (has("naoh") && !has("oils")) {
      title = "قلوي حر — خطر محاكاة";
      desc = "من دون زيت، يبقى NaOH كاويًا. في المختبر الحقيقي يُوزن بدقة ويُذاب بحذر.";
      stats.cleanse = 90;
      stats.hardness = 10;
      stats.moist = 5;
      stats.foam = 8;
    }
    return { title, desc, stats };
  }

  document.getElementById("mix-btn").addEventListener("click", () => {
    if (!selected.size) {
      mixStatus.textContent = "اختر مادة واحدة على الأقل قبل المزج.";
      return;
    }
    explode();
    spawnBubbles(22);
    const { title, desc, stats } = recipe();
    resultPanel.classList.remove("hidden");
    document.getElementById("result-title").textContent = title;
    document.getElementById("result-desc").textContent = desc;
    requestAnimationFrame(() => {
      document.querySelectorAll("#stat-bars i").forEach((el) => {
        el.style.width = Math.min(100, stats[el.dataset.stat]) + "%";
      });
    });
    mixStatus.textContent = "اكتمل التفاعل — راقب الأعمدة والنتيجة.";
  });

  document.getElementById("reset-lab").addEventListener("click", () => {
    selected.clear();
    ingBtns.forEach((b) => b.classList.remove("active"));
    setLiquid(0.12);
    spawnBubbles(8);
    resultPanel.classList.add("hidden");
    mixStatus.textContent = "أُعيد ضبط الأمبيق.";
  });


  /* ---------- Quiz ---------- */
  const QUESTIONS = [
    {
      trait: "الشجاعة العلمية",
      q: "فشلت تجربتك ثلاث مرات أمام الزملاء. ماذا تفعل؟",
      options: [
        { t: "أعيد تصميم الفرضية وأواجه الخطأ علنًا.", id: "jabir" },
        { t: "أسجل كل ملاحظة بهدوء ثم أغيّر متغيرًا واحدًا.", id: "razi" },
        { t: "أبحث في نصوص الأقدمين عن تلميح منسي.", id: "zosimos" },
        { t: "أحوّل الفشل إلى أداة عرض جديدة للتجربة.", id: "maria" },
      ],
    },
    {
      trait: "الشغف",
      q: "ما الذي يُبقيك في المختبر بعد انتهاء الحصة؟",
      options: [
        { t: "رائحة الزيوت وهي تتحوّل تحت اللهب.", id: "maria" },
        { t: "حل لغز لماذا تختلف نتيجتان رغم نفس الخطوات.", id: "jabir" },
        { t: "ربط ما رأيته بنصوص حضارات وادي النيل وبغداد.", id: "zosimos" },
        { t: "قياس دقيق للأوزان حتى آخر قطرة.", id: "razi" },
      ],
    },
    {
      trait: "التفكير الفرضي",
      q: "ظهر لون غير متوقع في المزيج. فرضيتك الأولى؟",
      options: [
        { t: "الشوائب غيّرت مسار التوازن الكيميائي.", id: "razi" },
        { t: "درجة الحرارة وصلت عتبة تقطير مختلفة.", id: "jabir" },
        { t: "المادة تحمل ذاكرة رمزية/تاريخية للون.", id: "zosimos" },
        { t: "يمكن استغلال اللون كمؤشر بصري ذكي.", id: "maria" },
      ],
    },
    {
      trait: "الإبداع",
      q: "كيف تصمم تجربة تصبن مع تصنيف ذكاء اصطناعي؟",
      options: [
        { t: "أبني شبكة عقد تربط المواد بالصفات والحضارات.", id: "jabir" },
        { t: "أبتكر أمبيقًا شفافًا يروي القصة بصريًا.", id: "maria" },
        { t: "أجمع بيانات فشل/نجاح كأنها وصفة سرية.", id: "zosimos" },
        { t: "أضع بروتوكول قياس صارم ثم أدرّب النموذج عليه.", id: "razi" },
      ],
    },
  ];

  const CHEMISTS = {
    jabir: {
      name: "جابر بن حيان",
      era: "العصر العباسي · القرن الثامن",
      glyph: "ج",
      bio: "يُنسب إليه صقل أدوات التقطير ومنهج التجريب. روحك تميل إلى الفرضية الجريئة وتحويل الورش إلى مختبر معرفة.",
      elements: "زئبق رمزي · كبريت · بخار",
      event: "اكتمال فكرة الأمبيق كمفصل بين النار والنقاء",
      traits: "شجاعة علمية · تجميع الأنماط",
    },
    razi: {
      name: "أبو بكر الرازي",
      era: "بغداد · القرن التاسع–العاشر",
      glyph: "ر",
      bio: "طبيب وكيميائي دقيق الملاحظة. تقاسم معه الشغف بالقياس، وتوثيق النتائج، ورفض الخرافة إن خالفت التجربة.",
      elements: "كحول · أملاح · ماء مقطر",
      event: "فصل الطب عن الأسطورة عبر المخبر",
      traits: "تفكير فرضي · صرامة منهجية",
    },
    zosimos: {
      name: "زوسيموس الأخميمي",
      era: "مصر الهلنستية · أخميم",
      glyph: "ز",
      bio: "من أوائل من كتب في التكرير والتحويل. شخصيتك تصل الماضي المصري بالرموز: الناس، الحضارات، وروح المادة.",
      elements: "نحاس · زنجفر · عطور",
      event: "كتابات التكرير في وادي النيل المتأخّر",
      traits: "شغف تاريخي · رؤية رمزية",
    },
    maria: {
      name: "ماريا اليهودية",
      era: "الإسكندرية · القرون الأولى",
      glyph: "م",
      bio: "مرتبطة بابتكار حمام ماريا وأدوات التسخين غير المباشر. إبداعك يصنع الجسر بين التقنية والجمال.",
      elements: "بخار محكوم · زيوت · زجاج",
      event: "التسخين غير المباشر — رحم المختبر الحديث",
      traits: "إبداع أداتي · حساسية للمواد",
    },
  };

  let qi = 0;
  const scores = { jabir: 0, razi: 0, zosimos: 0, maria: 0 };
  const qText = document.getElementById("q-text");
  const qKicker = document.getElementById("q-kicker");
  const qOpts = document.getElementById("q-options");
  const progress = [...document.querySelectorAll("#quiz-progress i")];

  function renderQuestion() {
    const item = QUESTIONS[qi];
    qKicker.textContent = `السؤال ${qi + 1} من 4 · ${item.trait}`;
    qText.textContent = item.q;
    qOpts.innerHTML = "";
    item.options.forEach((opt) => {
      const b = document.createElement("button");
      b.type = "button";
      b.className = "opt-btn";
      b.textContent = opt.t;
      b.addEventListener("click", () => {
        b.classList.add("pulse");
        scores[opt.id] += 1;
        setTimeout(() => {
          qi += 1;
          if (qi < QUESTIONS.length) renderQuestion();
          else showId();
        }, 380);
      });
      qOpts.appendChild(b);
    });
    progress.forEach((p, i) => p.classList.toggle("on", i <= qi));
  }

  function winnerKey() {
    return Object.entries(scores).sort((a, b) => b[1] - a[1])[0][0];
  }

  function showId() {
    document.getElementById("quiz-card").classList.add("hidden");
    document.getElementById("quiz-progress").classList.add("hidden");
    const wrap = document.getElementById("id-card-wrap");
    wrap.classList.remove("hidden");
    const c = CHEMISTS[winnerKey()];
    document.getElementById("chemist-name").textContent = c.name;
    document.getElementById("chemist-era").textContent = c.era;
    document.getElementById("chemist-bio").textContent = c.bio;
    document.getElementById("chemist-elements").textContent = c.elements;
    document.getElementById("chemist-event").textContent = c.event;
    document.getElementById("chemist-traits").textContent = c.traits;
    document.getElementById("avatar-glyph").textContent = c.glyph;
    if (window.gsap) {
      gsap.from("#chemist-card", { rotateY: 80, opacity: 0, duration: 1.1, ease: "power3.out" });
    }
  }

  document.getElementById("retry-quiz").addEventListener("click", () => {
    qi = 0;
    Object.keys(scores).forEach((k) => (scores[k] = 0));
    document.getElementById("id-card-wrap").classList.add("hidden");
    document.getElementById("quiz-card").classList.remove("hidden");
    document.getElementById("quiz-progress").classList.remove("hidden");
    renderQuestion();
  });
  renderQuestion();

  /* confetti + badge */
  const confetti = document.getElementById("confetti-canvas");
  const cctx = confetti.getContext("2d");
  let bits = [];
  function resizeConfetti() {
    confetti.width = innerWidth;
    confetti.height = innerHeight;
  }
  resizeConfetti();
  addEventListener("resize", resizeConfetti);

  function burstConfetti() {
    confetti.classList.remove("hidden");
    bits = [];
    for (let i = 0; i < 140; i++) {
      bits.push({
        x: innerWidth * 0.5,
        y: innerHeight * 0.35,
        vx: (Math.random() - 0.5) * 14,
        vy: -Math.random() * 12 - 2,
        w: 4 + Math.random() * 7,
        h: 6 + Math.random() * 8,
        rot: Math.random() * 6,
        vr: (Math.random() - 0.5) * 0.3,
        c: ["#00f5d4", "#ffd166", "#34d399", "#22d3ee"][i % 4],
        life: 1,
      });
    }
    const start = performance.now();
    function frame() {
      cctx.clearRect(0, 0, confetti.width, confetti.height);
      bits.forEach((p) => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.22;
        p.rot += p.vr;
        p.life -= 0.008;
        cctx.save();
        cctx.translate(p.x, p.y);
        cctx.rotate(p.rot);
        cctx.globalAlpha = Math.max(p.life, 0);
        cctx.fillStyle = p.c;
        cctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
        cctx.restore();
      });
      if (performance.now() - start < 2200) requestAnimationFrame(frame);
      else {
        confetti.classList.add("hidden");
        cctx.clearRect(0, 0, confetti.width, confetti.height);
      }
    }
    frame();
  }

  function downloadBadge() {
    const c = CHEMISTS[winnerKey()];
    const cv = document.createElement("canvas");
    cv.width = 900;
    cv.height = 520;
    const x = cv.getContext("2d");
    const g = x.createLinearGradient(0, 0, 900, 520);
    g.addColorStop(0, "#06241c");
    g.addColorStop(1, "#020807");
    x.fillStyle = g;
    x.fillRect(0, 0, 900, 520);
    x.strokeStyle = "#00f5d4";
    x.lineWidth = 4;
    x.strokeRect(24, 24, 852, 472);
    x.fillStyle = "#ffd166";
    x.font = "bold 42px Cairo, Tajawal, sans-serif";
    x.textAlign = "right";
    x.fillText("إكسير الذكاء الكيميائي", 860, 90);
    x.fillStyle = "#00f5d4";
    x.font = "28px Cairo, sans-serif";
    x.fillText("Alchemist AI · Chemist ID", 860, 130);
    x.fillStyle = "#ecfeff";
    x.font = "bold 48px Cairo, sans-serif";
    x.fillText(c.name, 860, 220);
    x.font = "24px Cairo, sans-serif";
    x.fillStyle = "#6ee7b7";
    x.fillText(c.era, 860, 270);
    x.fillStyle = "#a7f3d0";
    x.font = "22px Cairo, sans-serif";
    wrapText(x, c.traits + " — " + c.event, 860, 340, 760, 32);
    const a = document.createElement("a");
    a.download = "alchemist-ai-badge.png";
    a.href = cv.toDataURL("image/png");
    a.click();
  }
  function wrapText(ctx, text, x, y, maxW, lh) {
    const words = text.split(" ");
    let line = "";
    for (const w of words) {
      const test = line + w + " ";
      if (ctx.measureText(test).width > maxW) {
        ctx.fillText(line, x, y);
        line = w + " ";
        y += lh;
      } else line = test;
    }
    ctx.fillText(line, x, y);
  }

  document.getElementById("share-badge").addEventListener("click", async () => {
    burstConfetti();
    const c = CHEMISTS[winnerKey()];
    const text = `بطاقتي في إكسير الذكاء الكيميائي: ${c.name} — ${c.era}`;
    if (navigator.share) {
      try {
        await navigator.share({ title: "Alchemist AI", text });
      } catch (_) {
        downloadBadge();
      }
    } else {
      downloadBadge();
    }
  });

  /* ---------- Constellation ---------- */
  const NODES = [
    { id: "p1", cat: "people", label: "جابر بن حيان", x: 0.78, y: 0.18, links: ["e1", "m2", "t1"], info: "عالم التجريب الذي ارتبط بأدوات التقطير ومنهج المختبر." },
    { id: "p2", cat: "people", label: "زوسيموس الأخميمي", x: 0.88, y: 0.42, links: ["e2", "t2"], info: "صوت مصر الهلنستية في كتابات التحويل والتكرير." },
    { id: "p3", cat: "people", label: "الحضارة المصرية", x: 0.72, y: 0.62, links: ["e2", "m1", "m3"], info: "النيل، النتون، والزيوت: جذور عملية للتنظيف والتقديس." },
    { id: "p4", cat: "people", label: "ماريا اليهودية", x: 0.82, y: 0.82, links: ["e3", "m4", "t4"], info: "ابتكار التسخين غير المباشر — حمام ماريا." },
    { id: "e1", cat: "events", label: "اكتمال الأمبيق", x: 0.48, y: 0.16, links: ["p1", "m2", "t3"], info: "فصل البخار عن السائل صار نموذجًا لفهم النقاء." },
    { id: "e2", cat: "events", label: "صابون وادي النيل", x: 0.52, y: 0.4, links: ["p3", "m1", "m3"], info: "دهون + أملاح قلوية طبيعية ≈ استحلاب مبكر." },
    { id: "e3", cat: "events", label: "بيت الحكمة", x: 0.42, y: 0.64, links: ["p1", "t1"], info: "ترجمة وتجريب: بيانات حضارية تُصنَّف كما تُصنَّف المواد." },
    { id: "e4", cat: "events", label: "تجميع AI للصفات", x: 0.5, y: 0.86, links: ["t1", "t2", "t3", "t4"], info: "الخوارزمية تبحث عن ألفة بين الصناديق الأربعة كما تتجاذب الجزيئات." },
    { id: "m1", cat: "materials", label: "زيوت مستعملة", x: 0.22, y: 0.22, links: ["e2", "t2"], info: "ثلاثيات الغليسريد: وقود تفاعل التصبن." },
    { id: "m2", cat: "materials", label: "بخار التقطير", x: 0.12, y: 0.44, links: ["e1", "p1"], info: "ناقل الجزيئات الطيّارة عبر عنق الأمبيق." },
    { id: "m3", cat: "materials", label: "NaOH / نتون", x: 0.24, y: 0.66, links: ["e2", "p3", "t3"], info: "القلوي يكسر الإستر ويحرّر أملاح الصابون." },
    { id: "m4", cat: "materials", label: "أعشاب عطرية", x: 0.16, y: 0.86, links: ["p4", "t4"], info: "مصدر الزيوت الطيّارة بعد التكثيف." },
    { id: "t1", cat: "traits", label: "الشجاعة العلمية", x: 0.38, y: 0.3, links: ["p1", "e4"], info: "مواجهة الفشل كبيانات لا كعقاب." },
    { id: "t2", cat: "traits", label: "الشغف", x: 0.34, y: 0.5, links: ["p2", "m1", "e4"], info: "البقاء مع المادة حتى تبوح بسرّها." },
    { id: "t3", cat: "traits", label: "التفكير الفرضي", x: 0.36, y: 0.7, links: ["e1", "m3", "e4"], info: "تخمين قابل للاختبار ثم تعديل المسار." },
    { id: "t4", cat: "traits", label: "الإبداع", x: 0.32, y: 0.9, links: ["p4", "m4", "e4"], info: "صناعة أدوات جديدة لأسئلة قديمة." },
  ];
  const CATS = {
    people: { name: "الناس والحضارات", color: "#22d3ee" },
    events: { name: "الأحداث الهامة", color: "#ffd166" },
    materials: { name: "المواد المستعملة", color: "#34d399" },
    traits: { name: "الصفات الشخصية", color: "#f472b6" },
  };

  const legend = document.getElementById("cat-legend");
  Object.entries(CATS).forEach(([k, v]) => {
    const s = document.createElement("span");
    s.className = "legend-chip";
    s.style.borderColor = v.color;
    s.style.color = v.color;
    s.textContent = v.name;
    legend.appendChild(s);
  });

  /* ---------- AI: خصائص رقمية + تجميع k-means حقيقي ---------- */
  // ثمانية أبعاد، قيمة كل بُعد بين 0 و 1 (كتبتها ديما بخبرتها). الخوارزمية بعدها تحسب وحدها.
  const DIMS = ["التجريب", "التقطير والفصل", "التصبّن والتنظيف", "التراث والحضارة", "ابتكار الأدوات", "التفكير النظري", "مادة ملموسة", "الجانب الإنساني"];
  const FEATURES = {
    p1: [0.95, 0.8, 0.3, 0.7, 0.8, 0.7, 0.1, 0.9],
    p2: [0.7, 0.6, 0.2, 0.8, 0.5, 0.6, 0.2, 0.9],
    p3: [0.5, 0.2, 0.8, 0.95, 0.4, 0.2, 0.5, 0.6],
    p4: [0.8, 0.7, 0.2, 0.7, 0.95, 0.5, 0.2, 0.9],
    e1: [0.7, 1.0, 0.1, 0.6, 0.9, 0.4, 0.5, 0.2],
    e2: [0.4, 0.1, 1.0, 0.9, 0.3, 0.1, 0.7, 0.2],
    e3: [0.7, 0.3, 0.2, 0.9, 0.5, 0.9, 0.1, 0.5],
    e4: [0.3, 0.1, 0.1, 0.1, 0.6, 1.0, 0.0, 0.1],
    m1: [0.2, 0.1, 0.9, 0.3, 0.1, 0.0, 1.0, 0.0],
    m2: [0.3, 0.9, 0.0, 0.2, 0.2, 0.1, 1.0, 0.0],
    m3: [0.3, 0.0, 0.9, 0.4, 0.1, 0.1, 1.0, 0.0],
    m4: [0.2, 0.8, 0.2, 0.4, 0.1, 0.0, 1.0, 0.0],
    t1: [0.8, 0.2, 0.1, 0.3, 0.3, 0.4, 0.0, 1.0],
    t2: [0.8, 0.3, 0.2, 0.3, 0.2, 0.3, 0.0, 1.0],
    t3: [0.7, 0.2, 0.1, 0.2, 0.3, 0.95, 0.0, 0.8],
    t4: [0.5, 0.3, 0.1, 0.3, 0.9, 0.5, 0.0, 0.9],
  };
  const unit = (v) => {
    const n = Math.hypot(...v) || 1;
    return v.map((x) => x / n);
  };
  const dot = (a, b) => a.reduce((s, x, i) => s + x * b[i], 0);
  const dist2 = (a, b) => a.reduce((s, x, i) => s + (x - b[i]) ** 2, 0);

  /** تشابه جيب التمام بين عقدتين (1 = متطابقتان في الاتجاه) */
  function similarity(a, b) {
    return dot(unit(FEATURES[a]), unit(FEATURES[b]));
  }
  function nearest(id, count = 3) {
    return NODES.filter((n) => n.id !== id)
      .map((n) => ({ n, s: similarity(id, n.id) }))
      .sort((x, y) => y.s - x.s)
      .slice(0, count);
  }

  /** k-means: تهيئة بأبعد نقطة (حتمية) ثم تكرار: إسناد لأقرب مركز ← إعادة حساب المراكز */
  function kmeans(k = 4, maxIter = 30) {
    const pts = NODES.map((n) => unit(FEATURES[n.id]));
    const centers = [pts[0].slice()];
    while (centers.length < k) {
      let best = -1, bestD = -1;
      pts.forEach((p, i) => {
        const d = Math.min(...centers.map((c) => dist2(p, c)));
        if (d > bestD) { bestD = d; best = i; }
      });
      centers.push(pts[best].slice());
    }
    const history = [];
    let assign = new Array(pts.length).fill(-1);
    for (let it = 0; it < maxIter; it++) {
      const next = pts.map((p) => {
        let bi = 0, bd = Infinity;
        centers.forEach((c, ci) => {
          const d = dist2(p, c);
          if (d < bd) { bd = d; bi = ci; }
        });
        return bi;
      });
      const changed = next.some((a, i) => a !== assign[i]);
      assign = next;
      for (let ci = 0; ci < k; ci++) {
        const members = pts.filter((_, i) => assign[i] === ci);
        if (members.length) centers[ci] = centers[ci].map((_, d) => members.reduce((s, m) => s + m[d], 0) / members.length);
      }
      history.push({ assign: assign.slice(), centers: centers.map((c) => c.slice()), changed });
      if (!changed) break;
    }
    return history;
  }

  const stage = document.getElementById("constellation-stage");
  const svg = document.getElementById("constellation-svg");
  const layer = document.getElementById("nodes-layer");
  const reveal = document.getElementById("node-reveal");
  const byId = Object.fromEntries(NODES.map((n) => [n.id, n]));

  NODES.forEach((n) => {
    const el = document.createElement("button");
    el.type = "button";
    el.className = `node cat-${n.cat}`;
    el.textContent = n.label;
    el.dataset.id = n.id;
    layer.appendChild(el);
    n.el = el;
    el.addEventListener("mouseenter", () => highlight(n.id));
    el.addEventListener("mouseleave", () => highlight(null));
    el.addEventListener("click", () => {
      highlight(n.id);
      reveal.classList.remove("hidden");
      const near = nearest(n.id)
        .map((r) => `${r.n.label} (${Math.round(r.s * 100)}٪)`)
        .join(" · ");
      reveal.innerHTML = `<strong class="text-gold-neon">${n.label}</strong><p class="mt-2 text-sm">${n.info}</p><p class="mt-2 text-xs text-cyan-neon">الصندوق: ${CATS[n.cat].name} · روابط مضاءة عبر الشبكة</p><p class="mt-2 text-xs text-emerald-100/80"><strong>الأقرب حسابيًا (تشابه جيب التمام):</strong> ${near}</p>`;
    });
  });

  function layoutConstellation() {
    const w = stage.clientWidth;
    const h = stage.clientHeight;
    svg.setAttribute("viewBox", `0 0 ${w} ${h}`);
    svg.innerHTML = "";
    const ns = "http://www.w3.org/2000/svg";
    NODES.forEach((n) => {
      n.px = n.x * w;
      n.py = n.y * h;
      n.el.style.left = n.px + "px";
      n.el.style.top = n.py + "px";
    });
    const seen = new Set();
    NODES.forEach((n) => {
      n.links.forEach((id) => {
        const key = [n.id, id].sort().join("-");
        if (seen.has(key)) return;
        seen.add(key);
        const m = byId[id];
        if (!m) return;
        const line = document.createElementNS(ns, "line");
        line.setAttribute("x1", n.px);
        line.setAttribute("y1", n.py);
        line.setAttribute("x2", m.px);
        line.setAttribute("y2", m.py);
        line.setAttribute("stroke", "rgba(0,245,212,0.18)");
        line.setAttribute("stroke-width", "1.5");
        line.dataset.a = n.id;
        line.dataset.b = id;
        svg.appendChild(line);
      });
    });
  }

  function highlight(id) {
    const related = new Set();
    if (id) {
      related.add(id);
      (byId[id].links || []).forEach((x) => related.add(x));
    }
    NODES.forEach((n) => {
      n.el.classList.toggle("hot", related.has(n.id));
      n.el.classList.toggle("dim", id && !related.has(n.id));
    });
    [...svg.querySelectorAll("line")].forEach((line) => {
      const on = id && (line.dataset.a === id || line.dataset.b === id || (related.has(line.dataset.a) && related.has(line.dataset.b)));
      line.setAttribute("stroke", on ? "#ffd166" : "rgba(0,245,212,0.18)");
      line.setAttribute("stroke-width", on ? "2.8" : "1.5");
      line.style.filter = on ? "drop-shadow(0 0 6px #00f5d4)" : "none";
    });
  }

  layoutConstellation();

  /* ---------- واجهة التجميع ---------- */
  const CLUSTER_COLORS = ["#00f5d4", "#ffd166", "#f472b6", "#a78bfa"];
  const kBtn = document.getElementById("kmeans-btn");
  const kReset = document.getElementById("kmeans-reset");
  const kPanel = document.getElementById("kmeans-panel");
  const kTable = document.getElementById("features-table");
  let kTimer = null;

  function paintClusters(assign) {
    NODES.forEach((n, i) => {
      const c = CLUSTER_COLORS[assign[i]];
      n.el.style.borderColor = c;
      n.el.style.boxShadow = `0 0 14px ${c}99`;
      n.el.style.background = `${c}22`;
    });
  }
  function clearClusters() {
    clearTimeout(kTimer);
    NODES.forEach((n) => {
      n.el.style.borderColor = "";
      n.el.style.boxShadow = "";
      n.el.style.background = "";
    });
    kPanel.classList.add("hidden");
    kBtn.disabled = false;
  }
  function describeCluster(center) {
    return center
      .map((v, i) => ({ v, i }))
      .sort((a, b) => b.v - a.v)
      .slice(0, 2)
      .map((x) => DIMS[x.i])
      .join(" + ");
  }
  function runKmeans() {
    clearClusters();
    kBtn.disabled = true;
    const history = kmeans(4);
    kPanel.classList.remove("hidden");
    let step = 0;
    const tick = () => {
      const h = history[step];
      paintClusters(h.assign);
      const last = step === history.length - 1;
      kPanel.innerHTML = `<p class="text-sm"><strong class="text-gold-neon">التكرار ${step + 1} من ${history.length}</strong> — ${last ? "استقرّ التجميع: لم يتغيّر أي إسناد." : "تُعاد حساب مراكز العناقيد وتُسنَد كل عقدة لأقرب مركز…"}</p>`;
      if (!last) {
        step++;
        kTimer = setTimeout(tick, 900);
        return;
      }
      const groups = [0, 1, 2, 3].map((ci) => NODES.filter((_, i) => h.assign[i] === ci));
      let agree = 0;
      groups.forEach((g) => {
        const counts = {};
        g.forEach((n) => (counts[n.cat] = (counts[n.cat] || 0) + 1));
        agree += Math.max(0, ...Object.values(counts));
      });
      const rows = groups
        .map((g, ci) => g.length ? `<li class="mb-2"><span style="color:${CLUSTER_COLORS[ci]}">●</span> <strong>عنقود ${ci + 1}</strong> (${describeCluster(h.centers[ci])}): ${g.map((n) => n.label).join("، ")}</li>` : "")
        .join("");
      kPanel.innerHTML += `<ul class="mt-3 text-sm leading-relaxed">${rows}</ul><p class="mt-2 text-xs text-emerald-100/80">تطابق مع الصناديق الأربعة المرسومة يدويًا: <strong>${Math.round((agree / NODES.length) * 100)}٪</strong>. ما لا يتطابق هو ما اكتشفته الخوارزمية من تشابه لم نرسمه نحن.</p>`;
      kBtn.disabled = false;
    };
    tick();
  }
  kBtn.addEventListener("click", runKmeans);
  kReset.addEventListener("click", clearClusters);

  if (kTable) kTable.innerHTML =
    `<thead><tr><th>العقدة</th>${DIMS.map((d) => `<th>${d}</th>`).join("")}</tr></thead><tbody>` +
    NODES.map((n) => `<tr><td>${n.label}</td>${FEATURES[n.id].map((v) => `<td>${v}</td>`).join("")}</tr>`).join("") +
    "</tbody>";

  layoutConstellation();
})();
