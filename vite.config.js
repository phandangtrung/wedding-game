import { defineConfig } from 'vite';

export default defineConfig({
  // Đường dẫn tương đối: deploy được ở thư mục con (GitHub Pages...)
  base: './',
  build: { chunkSizeWarningLimit: 1600 }, // Phaser ~1.4MB là bình thường
});
