import { defineConfig } from 'vite';

export default defineConfig({
  // Chemins relatifs : le dossier dist/ fonctionne aussi dans un sous-répertoire.
  base: './',
  // Par défaut, Vite répond index.html (code 200) quand un fichier n'existe pas. En mode « mpa »,
  // un sprite absent renvoie un vrai 404 et le chargeur peut appliquer sa solution de repli.
  appType: 'mpa',
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
  build: {
    // Évite de mélanger le code compilé avec vos images dans dist/assets/.
    assetsDir: 'bundle',
    // Aucun fichier n'est converti en Base64 dans le code, même les plus petits.
    assetsInlineLimit: 0,
  },
});
