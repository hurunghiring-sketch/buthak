(function () {
  function sync() {
    var canvas = document.getElementById('vintageRelief');
    var zoom = window.appState && window.appState.zoom || 1;
    if (canvas) {
      canvas.style.transformOrigin = '50% 50%';
      canvas.style.transform = 'scale(' + zoom + ')';
    }
  }
  window.addEventListener('terrainredraw', sync);
  window.addEventListener('resize', sync);
  setInterval(sync, 250);
  sync();
})();
