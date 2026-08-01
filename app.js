const films = [
  {
    id: "1214811165",
    hash: "ba1314fada",
    category: "Vertical SaaS",
    index: "01",
    title: "Make the product click.",
    note: "Product motion · 9:16",
    poster: "https://i.vimeocdn.com/video/2185838268-c7a2f32624145cb765477895e093aab1c736d194ec734e57faf72bf69c3dedc5-d?f=webp&region=us",
    tone: "paper",
    format: "portrait",
    group: "saas",
  },
  {
    id: "1214811013",
    hash: "02646df5ec",
    category: "Vertical SaaS",
    index: "02",
    title: "Clarity, in motion.",
    note: "Product motion · 9:16",
    poster: "https://i.vimeocdn.com/video/2185838130-b4c02e49a3f42cf6594a58af5a8f2315765d41a748240ac8c2233353cd1770e9-d?f=webp&region=us",
    tone: "blue",
    format: "portrait",
    group: "saas",
  },
  {
    id: "1214811243",
    hash: "8ea52e3329",
    category: "Instagram reels",
    index: "01",
    title: "Stop the scroll.",
    note: "Social motion · 9:16",
    poster: "https://i.vimeocdn.com/video/2185838296-4b75d74eea57438ec66e6f206e628137ca736c7cdf07b85c3b4e52d705e8ffca-d?f=webp&region=us",
    tone: "ink",
    format: "portrait",
    group: "social",
  },
  {
    id: "1214811210",
    hash: "013ec4c136",
    category: "Instagram reels",
    index: "02",
    title: "Stay for the story.",
    note: "Social motion · 9:16",
    poster: "https://i.vimeocdn.com/video/2185838280-af95db2865dc408e610e3f98957cd42c103af3a9bc0c22250a6fc625eb0ea179-d?f=webp&region=us",
    tone: "paper",
    format: "portrait",
    group: "social",
  },
  {
    id: "1214819840",
    category: "Long-form YouTube",
    index: "01",
    title: "Built for the long view.",
    note: "Narrative edit · 16:9",
    poster: "https://vumbnail.com/1214819840.jpg",
    tone: "blue",
    format: "landscape",
    group: "longform",
  },
  {
    id: "1214819842",
    category: "Long-form YouTube",
    index: "02",
    title: "Watch time, earned.",
    note: "Narrative edit · 16:9",
    poster: "https://vumbnail.com/1214819842.jpg",
    tone: "paper",
    format: "landscape",
    group: "longform",
  },
  {
    id: "1214819839",
    category: "Long-form YouTube",
    index: "03",
    title: "A story worth staying for.",
    note: "Narrative edit · 16:9",
    poster: "https://vumbnail.com/1214819839.jpg",
    tone: "ink",
    format: "landscape",
    group: "longform",
  },
];

const introFilm = {
  id: "1214811708",
  hash: "cc4134863d",
  category: "Showreel",
  title: "Bringing stories to life!",
  format: "landscape",
};

function filmCard(film) {
  return `
    <article class="film-card film-card--${film.tone} film-card--${film.format} reveal">
      <button class="film-card__button" type="button" data-film-id="${film.id}" aria-label="Play ${film.category} film ${film.index}: ${film.title}">
        <span class="film-card__art" aria-hidden="true">
          <span class="film-card__fallback"><span>( ${film.index} )</span><b>${film.category}</b></span>
          <img src="${film.poster}" alt="" loading="lazy" decoding="async" />
          <span class="film-card__veil"></span>
          <span class="play-chip"><span>Play film</span><i><span class="play-triangle"></span></i></span>
        </span>
        <span class="film-card__meta"><span>${film.category} <em>/ ${film.index}</em></span><span>${film.note}</span></span>
        <span class="film-card__title">${film.title}</span>
      </button>
    </article>`;
}

for (const group of ["saas", "social", "longform"]) {
  const grid = document.querySelector(`#${group}-grid`);
  grid.innerHTML = films.filter((film) => film.group === group).map(filmCard).join("");
}

document.querySelectorAll(".film-card__art img").forEach((image) => {
  image.addEventListener("error", () => {
    image.style.display = "none";
  });
});

const modal = document.querySelector(".player-modal");
const modalFrame = modal.querySelector("[data-player-frame]");
const iframe = modal.querySelector("iframe");
const closeButton = modal.querySelector(".close-button");

function openFilm(film) {
  modal.querySelector("[data-player-category]").textContent = film.category;
  modal.querySelector("[data-player-title]").textContent = film.title;
  modalFrame.classList.toggle("is-wide", film.format === "landscape");
  const hash = film.hash ? `h=${film.hash}&` : "";
  iframe.src = `https://player.vimeo.com/video/${film.id}?${hash}autoplay=1&title=0&byline=0&portrait=0&dnt=1`;
  iframe.title = film.title;
  modal.hidden = false;
  document.body.classList.add("modal-open");
  closeButton.focus();
}

function closeFilm() {
  modal.hidden = true;
  iframe.removeAttribute("src");
  document.body.classList.remove("modal-open");
}

document.addEventListener("click", (event) => {
  const button = event.target.closest("[data-film-id]");
  if (button) openFilm(films.find((film) => film.id === button.dataset.filmId));
});
document.querySelector("[data-play-intro]").addEventListener("click", () => openFilm(introFilm));
closeButton.addEventListener("click", closeFilm);
modal.querySelector(".player-modal__backdrop").addEventListener("click", closeFilm);
window.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && !modal.hidden) closeFilm();
});

const hero = document.querySelector(".hero");
const heroWordmark = document.querySelector("#hero-wordmark");
document.querySelectorAll("[data-theme]").forEach((button) => {
  button.addEventListener("click", () => {
    const theme = button.dataset.theme;
    hero.classList.toggle("hero--blue", theme === "blue");
    hero.classList.toggle("hero--paper", theme === "paper");
    heroWordmark.classList.toggle("wordmark--light", theme === "blue");
    document.querySelectorAll("[data-theme]").forEach((item) => {
      const active = item === button;
      item.classList.toggle("is-active", active);
      item.setAttribute("aria-pressed", String(active));
    });
  });
});

const revealItems = document.querySelectorAll(".reveal");
if ("IntersectionObserver" in window) {
  const observer = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          observer.unobserve(entry.target);
        }
      }
    },
    { threshold: 0.12 },
  );
  revealItems.forEach((item) => observer.observe(item));
} else {
  revealItems.forEach((item) => item.classList.add("is-visible"));
}
