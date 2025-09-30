const { app, BrowserWindow, ipcMain, desktopCapturer, dialog } = require('electron');
const path = require('path');
const fs = require('fs');
const { writeFile } = fs.promises;

let mainWindow;

function createWindow() {
  mainWindow = new BrowserWindow({
    width: 900,
    height: 700,
    webPreferences: {
      nodeIntegration: true,
      contextIsolation: false,
    },
  });

  mainWindow.loadFile('index.html');
}

app.whenReady().then(createWindow);

function log(msg) {
  console.log(msg);
  mainWindow.webContents.send('log', msg);
}

// ===== IPC HANDLERS =====

// Take 5 screenshots
ipcMain.handle('take-screenshots', async () => {
  const sources = await desktopCapturer.getSources({ types: ['screen'] });
  const screenSource = sources[0];

  const screenshotDir = path.join(__dirname, 'screenshots');
  if (!fs.existsSync(screenshotDir)) fs.mkdirSync(screenshotDir);

  for (let i = 1; i <= 5; i++) {
    const image = screenSource.thumbnail.toPNG();
    const filePath = path.join(screenshotDir, `screenshot_${i}.png`);
    await writeFile(filePath, image);
    log(`Screenshot saved: ${filePath}`);
  }
  log('All screenshots completed!');
});

// Delete files/folders
ipcMain.handle('delete-files', async (event, files) => {
  for (const filePath of files) {
    try {
      const stats = await fs.promises.stat(filePath);
      if (stats.isDirectory()) {
        await fs.promises.rm(filePath, { recursive: true, force: true });
        log(`Deleted folder: ${filePath}`);
      } else {
        await fs.promises.unlink(filePath);
        log(`Deleted file: ${filePath}`);
      }
    } catch (err) {
      log(`Failed to delete: ${filePath} - ${err.message}`);
    }
  }
  log('Deletion process completed!');
});

// Upload files/folders
ipcMain.handle('upload-files', async () => {
  const result = await dialog.showOpenDialog(mainWindow, {
    properties: ['openFile', 'openDirectory', 'multiSelections']
  });

  if (result.canceled) return log('Upload canceled');

  const uploadDir = path.join(__dirname, 'uploads');
  if (!fs.existsSync(uploadDir)) fs.mkdirSync(uploadDir);

  const uploadedFiles = [];

  for (const selectedPath of result.filePaths) {
    const stats = fs.statSync(selectedPath);
    const baseName = path.basename(selectedPath);
    const dest = path.join(uploadDir, baseName);

    if (stats.isDirectory()) {
      copyFolderRecursiveSync(selectedPath, dest);
      uploadedFiles.push(dest);
      log(`Folder uploaded: ${dest}`);
    } else {
      fs.copyFileSync(selectedPath, dest);
      uploadedFiles.push(dest);
      log(`File uploaded: ${dest}`);
    }
  }

  log(`Total uploaded: ${uploadedFiles.length}`);
  return uploadedFiles;
});

// Helper function to copy a folder recursively
function copyFolderRecursiveSync(source, target) {
  if (!fs.existsSync(target)) fs.mkdirSync(target);
  const files = fs.readdirSync(source);
  files.forEach(file => {
    const curSource = path.join(source, file);
    const curTarget = path.join(target, file);
    if (fs.statSync(curSource).isDirectory()) {
      copyFolderRecursiveSync(curSource, curTarget);
    } else {
      fs.copyFileSync(curSource, curTarget);
    }
  });
}
