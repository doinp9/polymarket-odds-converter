// Popup script for Polymarket Odds Converter

(function () {
  "use strict";

  const api = (typeof browser !== "undefined" && browser.storage) ? browser : chrome;

  const modeSeg = document.getElementById("modeSeg");
  const modeButtons = modeSeg.querySelectorAll("button");
  const precisionRow = document.getElementById("precisionRow");
  const precisionSeg = document.getElementById("precisionSeg");
  const precisionButtons = precisionSeg.querySelectorAll("button");
  const previewCells = document.querySelectorAll("#preview .rhs");

  let currentMode = "decimal";
  let currentDecimals = 3;

  function render() {
    modeButtons.forEach((b) => {
      b.classList.toggle("active", b.getAttribute("data-mode") === currentMode);
    });
    precisionButtons.forEach((b) => {
      b.classList.toggle("active", parseInt(b.getAttribute("data-decimals"), 10) === currentDecimals);
    });
    precisionRow.classList.toggle("hidden", currentMode !== "decimal");

    previewCells.forEach((cell) => {
      const cents = parseFloat(cell.getAttribute("data-cents"));
      cell.classList.remove("off-style");
      if (currentMode === "off") {
        cell.textContent = "off";
        cell.classList.add("off-style");
      } else {
        const body = PMOdds.format(currentMode, cents, currentDecimals);
        cell.textContent = "(" + body + ")";
      }
    });
  }

  // Load saved settings
  api.storage.sync.get(["mode", "decimals"], (result) => {
    currentMode = PMOdds.normalizeMode(result && result.mode);
    currentDecimals = PMOdds.normalizeDecimals(result && result.decimals);
    render();
  });

  // Mode click handlers
  modeButtons.forEach((b) => {
    b.addEventListener("click", () => {
      currentMode = b.getAttribute("data-mode");
      api.storage.sync.set({ mode: currentMode });
      render();
    });
  });

  // Precision click handlers
  precisionButtons.forEach((b) => {
    b.addEventListener("click", () => {
      currentDecimals = parseInt(b.getAttribute("data-decimals"), 10);
      api.storage.sync.set({ decimals: currentDecimals });
      render();
    });
  });
})();
