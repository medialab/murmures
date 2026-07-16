import { spawn, spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

function commandExists(command) {
  if (path.isAbsolute(command)) {
    return fs.existsSync(command);
  }

  const lookupCommand = process.platform === 'win32' ? 'where' : 'which';
  const result = spawnSync(lookupCommand, [command], {
    stdio: 'ignore',
    windowsHide: true
  });

  return result.status === 0;
}

function getBrowserCandidates(url) {
  const chromiumArguments = [
    '--kiosk',
    '--no-first-run',
    '--disable-session-crashed-bubble',
    url
  ];

  if (process.platform === 'darwin') {
    return [
      {
        command: '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
        args: chromiumArguments
      },
      {
        command: '/Applications/Chromium.app/Contents/MacOS/Chromium',
        args: chromiumArguments
      },
      {
        command: '/Applications/Firefox.app/Contents/MacOS/firefox',
        args: ['--kiosk', url]
      }
    ];
  }

  if (process.platform === 'win32') {
    const programFiles = process.env.PROGRAMFILES ?? 'C:\\Program Files';
    const programFilesX86 = process.env['PROGRAMFILES(X86)'] ?? 'C:\\Program Files (x86)';
    const localAppData = process.env.LOCALAPPDATA ?? '';

    return [
      {
        command: path.join(programFiles, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        args: chromiumArguments
      },
      {
        command: path.join(programFilesX86, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        args: chromiumArguments
      },
      {
        command: path.join(localAppData, 'Google', 'Chrome', 'Application', 'chrome.exe'),
        args: chromiumArguments
      },
      {
        command: path.join(programFiles, 'Mozilla Firefox', 'firefox.exe'),
        args: ['--kiosk', url]
      }
    ];
  }

  // Linux, Raspberry Pi OS et distributions proches.
  return [
    { command: 'chromium-browser', args: chromiumArguments },
    { command: 'chromium', args: chromiumArguments },
    { command: 'google-chrome', args: chromiumArguments },
    { command: 'google-chrome-stable', args: chromiumArguments },
    { command: 'firefox', args: ['--kiosk', url] }
  ];
}

export function openBrowserInKioskMode(url) {
  const customBrowser = process.env.BROWSER_BIN;

  const candidates = customBrowser
    ? [
        {
          command: customBrowser,
          args: [
            ...(process.env.BROWSER_ARGS ?? '--kiosk')
              .split(/\s+/)
              .filter(Boolean),
            url
          ]
        }
      ]
    : getBrowserCandidates(url);

  const browser = candidates.find(({ command }) => commandExists(command));

  if (!browser) {
    throw new Error(
      'Aucun navigateur compatible trouvé. Définis BROWSER_BIN avec le chemin de Chromium, Chrome ou Firefox.'
    );
  }

  console.log(`Ouverture de ${browser.command} en mode kiosque...`);

  const child = spawn(browser.command, browser.args, {
    detached: true,
    stdio: 'ignore',
    windowsHide: false
  });

  child.on('error', (error) => {
    console.error(`Erreur au lancement du navigateur : ${error.message}`);
  });

  child.unref();
}
