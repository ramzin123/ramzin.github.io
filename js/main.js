const menuButton = document.querySelector(".menu-toggle");
const nav = document.querySelector(".nav-links");
if (menuButton && nav) {
  menuButton.addEventListener("click", () => {
    const isOpen = menuButton.getAttribute("aria-expanded") === "true";
    menuButton.setAttribute("aria-expanded", String(!isOpen));
    nav.classList.toggle("is-open", !isOpen);
    if (!isOpen) nav.scrollTop = 0;
  });
  nav.addEventListener("click", (event) => {
    if (event.target.closest("a")) {
      menuButton.setAttribute("aria-expanded", "false");
      nav.classList.remove("is-open");
    }
  });
}
document.querySelectorAll("[data-year]").forEach((element) => {
  element.textContent = String(new Date().getFullYear());
});

const filterButtons = document.querySelectorAll("[data-filter]");
const projectCards = document.querySelectorAll("[data-category]");
const filterStatus = document.querySelector("#filter-status");
filterButtons.forEach((button) => {
  button.addEventListener("click", () => {
    const selected = button.dataset.filter;
    let visible = 0;
    filterButtons.forEach((item) => item.setAttribute("aria-pressed", String(item === button)));
    projectCards.forEach((card) => {
      const matches = selected === "all" || card.dataset.category.split(" ").includes(selected);
      card.hidden = !matches;
      if (matches) visible += 1;
    });
    if (filterStatus) filterStatus.textContent = selected === "all" ? "Showing all project ideas." : `Showing ${visible} ${selected} project idea${visible === 1 ? "" : "s"}.`;
  });
});

const storageForm = document.querySelector("#storage-calculator");
const storageResult = document.querySelector("#storage-result");
if (storageForm && storageResult) {
  const estimateStorage = (event) => {
    event.preventDefault();
    const values = new FormData(storageForm);
    const cameras = Number(values.get("cameras"));
    const bitrate = Number(values.get("bitrate"));
    const hours = Number(values.get("hours"));
    const days = Number(values.get("days"));
    if (![cameras, bitrate, hours, days].every((value) => Number.isFinite(value) && value > 0)) {
      storageResult.textContent = "Enter positive values for all four fields.";
      return;
    }
    const rawGb = cameras * bitrate * hours * 3600 * days / 8000;
    const reserveGb = rawGb * 1.1;
    storageResult.textContent = `Illustrative estimate: ${(rawGb / 1000).toFixed(2)} TB raw; ${(reserveGb / 1000).toFixed(2)} TB with 10% reserve.`;
  };
  storageForm.addEventListener("submit", estimateStorage);
}
