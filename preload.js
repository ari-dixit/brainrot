const { contextBridge, ipcRenderer } = require('electron');

// Expose autoLogin function to renderer
contextBridge.exposeInMainWorld('electronAPI', {
  autoLogin: (site) => {
    ipcRenderer.send('auto-login', site);
  },
  switchSite: (site) => {
    ipcRenderer.send('switch-site', site);
  },
  hideWindow: () => {
    ipcRenderer.send('hide-window');
  },
  expandWindow: () => {
    ipcRenderer.send('expand-window');
  },
  onWindowCollapsed: (callback) => {
    ipcRenderer.on('window-collapsed', (event, collapsed) => {
      callback(collapsed);
    });
  }
});

