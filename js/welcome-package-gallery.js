'use strict';

(() => {
  const mainImage = document.getElementById('welcome-package-image');
  const thumbnails = document.querySelectorAll('.product-thumbs button');
  for (const thumbnail of thumbnails) {
    thumbnail.addEventListener('click', () => {
      const preview = thumbnail.querySelector('img');
      mainImage.src = preview.src;
      mainImage.alt = preview.dataset.description;

      for (const button of thumbnails) {
        const active = button === thumbnail;
        button.classList.toggle('active', active);
        button.setAttribute('aria-pressed', String(active));
      }
    });
  }
})();
