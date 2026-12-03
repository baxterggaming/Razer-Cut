const fs = require('node:fs');
const path = require('node:path');
const sharp = require('sharp');
const png2icons = require('png2icons');

async function main() {
  const input = path.join(__dirname, '..', 'build', 'logo.png');
  if (!fs.existsSync(input)) {
    throw new Error('Missing build/logo.png. Add the official Razer Cut logo before generating installer icons.');
  }

  const metadata = await sharp(input).metadata();
  if (!metadata.width || !metadata.height || metadata.width < 128 || metadata.height < 128) {
    throw new Error('The source logo must be at least 128x128 pixels.');
  }

  // Upscale to a high-resolution square canvas so the generated Windows ICO
  // contains a 256px entry and the macOS ICNS has crisp source artwork.
  const png = await sharp(input)
    .resize(512, 512, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const ico = png2icons.createICO(png, png2icons.BICUBIC, 0);
  const icns = png2icons.createICNS(png, png2icons.BICUBIC, 0);
  if (!ico || !icns) throw new Error('Icon conversion failed. Check that build/logo.png is a valid square PNG.');

  fs.writeFileSync(path.join(__dirname, '..', 'build', 'icon.ico'), ico);
  fs.writeFileSync(path.join(__dirname, '..', 'build', 'icon.icns'), icns);
  console.log('Generated 512px-based Windows ICO and macOS ICNS icons.');
}

main().catch(error => {
  console.error(error);
  process.exit(1);
});
