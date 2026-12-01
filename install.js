// Botón "Instalar" para añadir Sea Bunny a la pantalla de inicio como app.
(() => {
  let deferred = null;
  const header = document.querySelector('header');
  const btn = document.createElement('button');
  btn.textContent = 'Instalar';
  btn.hidden = true;
  btn.style.cssText = 'margin-left:auto;margin-right:8px;border:0;border-radius:20px;padding:8px 14px;min-height:40px;font-weight:800;background:#FBAE5C;color:#5A4545';
  header.insertBefore(btn, document.getElementById('settingsBtn'));

  window.addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    deferred = e;
    btn.hidden = false;
  });
  btn.addEventListener('click', async () => {
    if (!deferred) return;
    deferred.prompt();
    try { await deferred.userChoice; } catch {}
    deferred = null;
    btn.hidden = true;
  });
  window.addEventListener('appinstalled', () => { btn.hidden = true; });
})();
