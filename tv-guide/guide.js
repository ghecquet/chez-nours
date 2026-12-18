const config = window.chezNoursGuide ?? {};
const homePage = document.getElementById("accueil");
const pages = new Map(Array.from(document.querySelectorAll(".page"), (page) => [page.id, page]));
const tiles = Array.from(homePage.querySelectorAll(".tile"));
let currentPage = homePage;
let lastTile = tiles[0];

function fillNotes(id, notes) {
  const list = document.getElementById(id);
  for (const note of notes) {
    if (!note.trim()) continue;
    const item = document.createElement("li");
    item.textContent = note;
    list.append(item);
  }
  list.hidden = list.childElementCount === 0;
  return !list.hidden;
}

if (config.wifiNetwork?.trim() && config.wifiPassword?.trim()) {
  document.getElementById("wifi-network").textContent = config.wifiNetwork;
  document.getElementById("wifi-password").textContent = config.wifiPassword;
  document.getElementById("wifi-details").hidden = false;
  document.getElementById("wifi-fallback").hidden = true;
}

if (fillNotes("house-notes", config.houseNotes ?? [])) {
  document.getElementById("house-fallback").hidden = true;
}

const hasCheckoutTime = Boolean(config.checkoutTime?.trim());
if (hasCheckoutTime) {
  document.getElementById("checkout-time").textContent = config.checkoutTime;
  document.getElementById("departure-time").hidden = false;
}
const hasDepartureNotes = fillNotes("departure-notes", config.departureNotes ?? []);
const departureFallback = document.getElementById("departure-fallback");
if (hasCheckoutTime && hasDepartureNotes) departureFallback.hidden = true;
if (hasCheckoutTime && !hasDepartureNotes) {
  departureFallback.textContent = "Vérifiez les modalités de remise des clés auprès de votre hôte.";
}
if (!hasCheckoutTime && hasDepartureNotes) {
  departureFallback.textContent = "Vérifiez votre heure de départ auprès de votre hôte.";
}

function showPage() {
  currentPage = pages.get(location.hash.slice(1)) ?? homePage;
  for (const page of pages.values()) page.hidden = page !== currentPage;

  if (currentPage === homePage) {
    lastTile.focus({ preventScroll: true });
  } else {
    lastTile = tiles.find((tile) => tile.hash === location.hash) ?? lastTile;
    currentPage.querySelector(".home").focus({ preventScroll: true });
  }
  window.scrollTo(0, 0);
}

const directions = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

document.addEventListener("keydown", (event) => {
  if (event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return;

  if (["Escape", "Backspace", "BrowserBack", "GoBack", "Back"].includes(event.key)) {
    if (currentPage !== homePage) {
      event.preventDefault();
      location.replace("#accueil");
    }
    return;
  }

  if (["Select", "Accept", "OK"].includes(event.key)) {
    const activeLink = document.activeElement.closest(".tile, .home");
    if (activeLink) {
      event.preventDefault();
      activeLink.click();
    }
    return;
  }

  if (currentPage !== homePage || !Object.hasOwn(directions, event.key)) return;

  event.preventDefault();
  const activeTile = document.activeElement;
  if (!tiles.includes(activeTile)) {
    lastTile.focus();
    return;
  }

  const [horizontal, vertical] = directions[event.key];
  const nextTile = tiles.find((tile) => {
    if (horizontal) {
      return tile.offsetTop === activeTile.offsetTop
        && Math.sign(tile.offsetLeft - activeTile.offsetLeft) === horizontal;
    }
    return tile.offsetLeft === activeTile.offsetLeft
      && Math.sign(tile.offsetTop - activeTile.offsetTop) === vertical;
  });
  if (nextTile) nextTile.focus();
  else if (event.key === "ArrowDown") document.getElementById("analytics-settings")?.focus();
});

window.addEventListener("hashchange", showPage);
showPage();
