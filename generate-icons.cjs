const sharp = require('sharp');
const path = require('path');
const fs = require('fs');

const sourceImage = path.join(__dirname, 'public', 'Gemini_Generated_Image_i7ae4ji7ae4ji7ae.jpeg');

if (!fs.existsSync(sourceImage)) {
  console.error(`Error: Source image not found at ${sourceImage}`);
  process.exit(1);
}

const targets = [
  { file: 'favicon.ico', width: 32, height: 32 },
  { file: 'icon-192.png', width: 192, height: 192 },
  { file: 'icon-512.png', width: 512, height: 512 },
  { file: 'apple-touch-icon.png', width: 180, height: 180 }
];

async function generate() {
  console.log('Starting icon generation using sharp...');
  for (const target of targets) {
    const dest = path.join(__dirname, 'public', target.file);
    await sharp(sourceImage)
      .resize(target.width, target.height)
      .toFile(dest);
    console.log(`Generated: ${target.file} (${target.width}x${target.height})`);
  }
  console.log('All icons generated successfully!');
}

generate().catch(err => {
  console.error('Failed to generate icons:', err);
  process.exit(1);
});
