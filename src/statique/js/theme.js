// Chargé dans <head> : le thème choisi s'applique avant l'affichage de la page.
(() => {
  const root = document.documentElement;
  const systemDark = matchMedia('(prefers-color-scheme: dark)');

  // Le stockage peut être bloqué par le navigateur : le bouton marche quand même.
  const read = () => { try { return localStorage.getItem('theme'); } catch { return null; } };
  const save = theme => { try { localStorage.setItem('theme', theme); } catch { /* choix non conservé */ } };

  const saved = read();
  if (saved === 'dark' || saved === 'light') root.dataset.theme = saved;

  const current = () => root.dataset.theme || (systemDark.matches ? 'dark' : 'light');

  document.addEventListener('DOMContentLoaded', () => {
    const button = document.getElementById('toggle-theme');
    const label = () => { button.textContent = current() === 'dark' ? 'Mode Jour' : 'Mode Nuit'; };
    label();
    button.hidden = false;
    systemDark.addEventListener('change', label);
    button.addEventListener('click', () => {
      root.dataset.theme = current() === 'dark' ? 'light' : 'dark';
      save(root.dataset.theme);
      label();
    });
  });
})();
