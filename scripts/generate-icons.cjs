const fs = require('node:fs');
const path = require('node:path');
const png2icons = require('png2icons');
const input = path.join(__dirname, '..', 'build', 'logo.png');
if (!fs.existsSync(input)) {
  console.error('Missing build/logo.png. Add the official Razer Cut logo before generating installer icons.');
  process.exit(1);
}
const png = fs.readFileSync(input);
const ico = png2icons.createICO(png, png2icons.BICUBIC, 0);
const icns = png2icons.createICNS(png, png2icons.BICUBIC, 0);
if (!ico || !icns) throw new Error('Icon conversion failed. Use a square PNG of at least 1024x1024.');
fs.writeFileSync(path.join(__dirname, '..', 'build', 'icon.ico'), ico);
fs.writeFileSync(path.join(__dirname, '..', 'build', 'icon.icns'), icns);
console.log('Generated build/icon.ico and build/icon.icns');
