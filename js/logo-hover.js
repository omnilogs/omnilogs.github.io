
(function () {
  document.querySelectorAll('.brand-wrap').forEach(function (wrap) {
    const logo = wrap.querySelector('.logo');
    wrap.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch') return;
      const r = logo.getBoundingClientRect();
      const k = logo.offsetWidth ? r.width / logo.offsetWidth : 1;
      logo.style.setProperty('--lx', (e.clientX - r.left) / k + 'px');
      logo.style.setProperty('--ly', (e.clientY - r.top) / k + 'px');
    });
  });
})();
