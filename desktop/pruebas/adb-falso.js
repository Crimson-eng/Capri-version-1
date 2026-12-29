#!/usr/bin/env node
// adb de mentira para prueba-guardian.js: un Pixel con una linterna adware, una app espía y apps normales
const fs = require('fs'); const F = process.env.ADB_FALSO; const e = JSON.parse(fs.readFileSync(F)); let a = process.argv.slice(2);
const di = (s) => { fs.writeFileSync(F, JSON.stringify(e)); console.log(s); process.exit(0); };
if (a[0] === 'devices') di('List of devices attached\nSER1\tdevice usb:1-1 product:x model:Pixel_9 device:x\nSER2\tunauthorized usb:1-2');
if (a[0] === '-s') a = a.slice(2); const o = a.slice(1).join(' '); e.ordenes.push(a.join(' '));
if (a[0] === 'pull') { fs.writeFileSync(a[2], 'apk'); di('1 file pulled'); }
if (a[0].startsWith('install')) { e.quitadas = []; di('Success'); }
const T = { 'com.whatsapp': 'com.android.vending', 'com.flash.light.pro': 'null', 'com.espia.x': 'com.google.android.packageinstaller', 'com.fdroid.app': 'org.fdroid.fdroid', 'com.lector.tb': 'com.android.vending' };
const ter = Object.keys(T).filter((p) => !e.quitadas.includes(p));
if (o === 'pm list packages -3 -i') di(ter.map((p) => `package:${p}  installer=${T[p]}`).join('\n'));
if (o === 'pm list packages') di(ter.concat('com.android.settings').map((p) => 'package:' + p).join('\n'));
if (o === 'pm list packages -s') di('package:com.android.settings\npackage:com.android.phone');
if (o.startsWith('cmd package query-activities')) di('5 activities found:\n  priority=0 preferredOrder=0\n' + ['com.whatsapp/.Main', 'com.fdroid.app/.A', 'com.lector.tb/.B', 'com.android.settings/.S', 'com.android.phone/.D', 'com.google.x/.E'].map((x) => '    ' + x).join('\n'));
if (o === 'settings get secure enabled_accessibility_services') di('com.flash.light.pro/com.flash.light.pro.Acc:com.lector.tb/com.lector.tb.S');
if (o === 'dumpsys device_policy') di('Current Device Policy Manager state:\n  Immutable state:\n  Enabled Device Admins (User 0, provisioningState: 0):\n    com.espia.x/.Adm:\n      uid=10123\n      testOnlyAdmin=false\n    com.flash.light.pro/.Adm:\n      uid=1\n  mPasswordOwner=-1\n    com.no.admin/.X:');
if (o.includes('query-op SYSTEM_ALERT')) di('com.flash.light.pro\ncom.whatsapp');
if (o.startsWith('pm path')) di('package:/data/app/~~aB1==/' + o.split(' ')[2] + '-x==/base.apk');
if (o.startsWith('dpm remove')) di(o.includes('espia') ? 'java.lang.SecurityException: Attempt to remove non-test admin' : 'Success: Admin removed');
if (o.startsWith('pm uninstall')) { const p = o.split(' ').pop(); if (p === 'com.espia.x') di('Failure [DELETE_FAILED_DEVICE_POLICY_MANAGER]'); e.quitadas.push(p); di('Success'); }
if (o.startsWith('pm disable-user')) di('Error: java.lang.SecurityException');
if (o.includes('ro.product.model')) di('Pixel 9'); if (o.includes('security_patch')) di('2026-11-05'); if (o.includes('version.release')) di('17');
di('null');
