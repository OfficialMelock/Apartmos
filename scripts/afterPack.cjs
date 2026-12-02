const path = require('node:path');
const rceditPkg = require('rcedit');
const rcedit = typeof rceditPkg === 'function' ? rceditPkg : rceditPkg.rcedit || rceditPkg.default;

exports.default = async function afterPack(context) {
  if (context.electronPlatformName !== 'win32') return;
  const exePath = path.join(context.appOutDir, `${context.packager.appInfo.productFilename}.exe`);
  const iconPath = path.join(context.packager.projectDir, 'build', 'icon.ico');
  console.log(`  • embedding Apartmos icon & metadata via rcedit -> ${exePath}`);
  await rcedit(exePath, {
    icon: iconPath,
    'version-string': {
      CompanyName: 'OfficialMelock',
      FileDescription: 'Apartmos — Wohnungsfinder für USA & Europa',
      ProductName: 'Apartmos',
      OriginalFilename: 'Apartmos.exe',
      LegalCopyright: 'Copyright © 2026 OfficialMelock',
    },
    'file-version': '1.1.0',
    'product-version': '1.1.0',
  });
};
