
/* RAFIQI BANK - إصلاح الانتقال من شاشة البداية */

window.addEventListener("load", function () {
  const splash = document.getElementById("splash");
  const app = document.getElementById("app");

  if (!splash || !app) return;

  setTimeout(function () {
    splash.classList.add("fade-out");

    setTimeout(function () {
      splash.style.display = "none";
      app.classList.remove("hidden");
    }, 450);

  }, 1200);
});
