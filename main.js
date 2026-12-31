const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const still = matchMedia("(prefers-reduced-motion: reduce)");

/* Hero: noisy records drift in from the left and leave the name as clean, ordered lanes. */
{
  const canvas = $("#flow"), ctx = canvas.getContext("2d");
  const LANES = 13;
  const dots = Array.from({ length: 320 }, (_, i) => ({
    lane: i % LANES, x: Math.random(), speed: .035 + Math.random() * .04,
    chaos: Math.random(), wobble: Math.random() * 6.28,
  }));
  const stops = [[217, 138, 91], [195, 205, 219], [242, 193, 78]]; // bronze, silver, gold
  let w, top, bottom, visible = true, frame = 0;

  const draw = ms => {
    const t = ms / 1000;
    ctx.clearRect(0, 0, w, canvas.clientHeight);
    const small = w < 800; // phones: fewer, fainter dots so the headline stays readable
    for (const d of small ? dots.slice(0, 130) : dots) {
      const x = (d.x + t * d.speed) % 1;
      const k = Math.min(1, Math.max(0, (x - .25) / .45));
      const order = k * k * (3 - 2 * k);
      const messy = d.chaos + Math.sin(t * .8 + d.wobble + x * 9) * .05;
      const lane = top + d.lane / (LANES - 1) * (bottom - top) + Math.sin(x * 5 + t * .3) * 14;
      const y = messy * bottom * (1 - order) + lane * order;
      const s = Math.min(1, Math.floor(x * 2)), f = x * 2 - s;
      const [r, g, b] = stops[s].map((c, i) => c + (stops[s + 1][i] - c) * f);
      ctx.fillStyle = `rgb(${r} ${g} ${b} / ${(small ? .4 : .55) * Math.min(1, x * 8, (1 - x) * 8)})`;
      ctx.fillRect(x * w, y, 3 + order * (small ? 8 : 15), small ? 2 : 3);
    }
  };
  const loop = ms => {
    draw(ms);
    frame = visible && !still.matches ? requestAnimationFrame(loop) : 0;
  };
  const start = () => { if (!frame) frame = requestAnimationFrame(loop); };

  new ResizeObserver(() => {
    const dpr = Math.min(devicePixelRatio, 2);
    const name = $(".hero h1");
    w = canvas.clientWidth;
    top = name.offsetTop; bottom = top + name.offsetHeight; // stay level with the name, clear of the text below
    canvas.width = w * dpr; canvas.height = canvas.clientHeight * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    start();
  }).observe(canvas);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) start(); }).observe(canvas);
  still.addEventListener("change", start);
}

/* Phone: swings along a curve as you scroll and changes screen at each medallion layer. */
{
  const journey = $("#journey"), phone = $(".phone");
  const update = () => {
    const box = journey.getBoundingClientRect();
    const p = Math.min(1, Math.max(0, -box.top / (box.height - innerHeight)));
    journey.style.setProperty("--p", p);
    journey.dataset.step = Math.min(2, Math.floor(p * 3));
    // Starts before the section pins, so the phone is already turning as it enters.
    const enter = Math.min(1, Math.max(0, box.top / innerHeight));
    const swing = p * 2 - 1 - enter;
    phone.style.transform = still.matches ? "none" :
      `translate(${Math.sin(p * Math.PI * 2) * -2.5}em, ${swing * swing * 3}em) rotateX(${8 + enter * 25}deg) rotateY(${swing * 32}deg) rotateZ(${swing * -9}deg)`;
  };
  addEventListener("scroll", update, { passive: true });
  addEventListener("resize", update);
  update();
}

/* Nav: highlight the section crossing the middle of the screen. */
{
  const links = $$(".nav a");
  const spy = new IntersectionObserver(entries => {
    for (const e of entries) if (e.isIntersecting)
      links.forEach(a => {
        const on = a.hash === "#" + e.target.id;
        a.classList.toggle("on", on);
        on ? a.setAttribute("aria-current", "true") : a.removeAttribute("aria-current");
      });
  }, { rootMargin: "-50% 0px -50% 0px" });
  links.forEach(a => spy.observe($(a.hash)));
}

/* Project filters: built from the cards' own tags, so new cards need no JS change. */
{
  const cards = $$(".card"), bar = $(".filters");
  const tagsOf = card => $$(".tags li", card).map(li => li.textContent);
  const uses = {};
  cards.flatMap(tagsOf).forEach(t => uses[t] = (uses[t] || 0) + 1);
  const common = Object.keys(uses).filter(t => uses[t] > 1).sort((a, b) => uses[b] - uses[a]);

  const show = tag => {
    cards.forEach(c => c.hidden = tag !== "All" && !tagsOf(c).includes(tag));
    $$(".group").forEach(g => g.hidden = !$(".card:not([hidden])", g));
    $$("button", bar).forEach(b => b.setAttribute("aria-pressed", b.textContent === tag));
    $(".count").textContent = tag === "All" ? "" : `${uses[tag]} projects using ${tag}`;
  };
  for (const tag of ["All", ...common]) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = tag;
    b.onclick = () => show(tag);
    bar.append(b);
  }
  show("All");
}

/* Contact chat: fixed questions and answers. Replies are trusted HTML written here. */
{
  const mail = subject => `<a href="mailto:akhilomar555@gmail.com?subject=${encodeURIComponent(subject)}">akhilomar555@gmail.com</a>`;
  const replies = {
    "We'd like to hire you": `Great news! Send the role to ${mail("Data engineering role")}, or message Akhil on <a href="https://www.linkedin.com/in/akhilomar/" target="_blank" rel="noopener">LinkedIn</a>.`,
    "What's your main stack?": "Azure Databricks, Data Factory, Delta Lake and Unity Catalog, written in PySpark, Python and SQL.",
    "Can I get your CV?": `Of course. <a href="Akhil_Resume_Updated.pdf" target="_blank" download>Download the PDF</a>, or <a href="#cv">read it on this page</a>.`,
    "Just saying hello!": `Hello back! If you'd like a real reply, write to ${mail("Hello")}.`,
  };
  const chat = $("#chat"), log = $(".log", chat);
  for (const [question, answer] of Object.entries(replies)) {
    const b = document.createElement("button");
    b.type = "button";
    b.textContent = question;
    b.onclick = () => {
      log.insertAdjacentHTML("beforeend", `<p class="me">${question}</p><p style="animation-delay:.35s">${answer}</p>`);
      b.remove();
      ($(".choices button", chat) || $("header button", chat)).focus({ preventScroll: true });
      chat.scrollTo({ top: chat.scrollHeight, behavior: still.matches ? "auto" : "smooth" });
    };
    $(".choices", chat).append(b);
  }
  log.addEventListener("click", e => { if (e.target.closest('a[href^="#"]')) chat.hidePopover(); });
}
