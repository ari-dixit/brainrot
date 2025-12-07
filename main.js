const { app, BrowserWindow, BrowserView, ipcMain } = require('electron');
const path = require('path');

let mainWindow;
let browserView;
let currentSite = 'instagram';
let savedBounds = null; // Store original window bounds when hidden
let isCollapsed = false;

const SITES = {
  instagram: 'https://www.instagram.com/',
  tiktok: 'https://www.tiktok.com/',
  youtube: 'https://www.youtube.com/shorts',
  subwaysurfers: 'https://suenagames.com/games/subway-surfers/'
};

// Optimal window sizes for each site
const SITE_SIZES = {
  instagram: { width: 420, height: 950 },  // Taller for mobile Instagram
  tiktok: { width: 700, height: 800 },     // Wider for TikTok
  youtube: { width: 420, height: 800 },    // Current size works for YouTube
  subwaysurfers: { width: 600, height: 800 } // Good size for game
};

// Function to resize window based on site
function resizeWindowForSite(site) {
  if (!mainWindow || isCollapsed) return;
  
  const size = SITE_SIZES[site] || SITE_SIZES.youtube;
  const currentBounds = mainWindow.getBounds();
  
  // Resize window
  mainWindow.setSize(size.width, size.height);
  
  // Update BrowserView bounds after resize
  if (browserView) {
    setTimeout(() => {
      const bounds = mainWindow.getBounds();
      browserView.setBounds({
        x: 0,
        y: 50,
        width: bounds.width,
        height: bounds.height - 50
      });
    }, 100);
  }
}

// Function to execute auto-login script for a given site
function executeAutoLogin(site) {
  if (!browserView) return;

  const webContents = browserView.webContents;
  
  const executeLoginScript = () => {
    let script = '';
    
    if (site === 'instagram') {
      script = `
        (function() {
          // Check if already logged in
          if (document.querySelector('a[href*="/direct/"]') || document.querySelector('svg[aria-label="Home"]')) {
            console.log('Already logged in to Instagram');
            return;
          }
          
          // Try multiple times with increasing delays for dynamic content
          let attempts = 0;
          const maxAttempts = 5;
          
          const tryLogin = () => {
            attempts++;
            
            // Try multiple selectors for username field
            const usernameInput = document.querySelector('input[name="username"]') || 
                                 document.querySelector('input[aria-label*="username" i]') ||
                                 document.querySelector('input[aria-label*="phone" i]') ||
                                 document.querySelector('input[placeholder*="username" i]') ||
                                 document.querySelector('input[placeholder*="phone" i]') ||
                                 document.querySelector('input[type="text"]');
            
            // Try multiple selectors for password field
            const passwordInput = document.querySelector('input[name="password"]') || 
                                 document.querySelector('input[aria-label*="password" i]') ||
                                 document.querySelector('input[placeholder*="password" i]') ||
                                 document.querySelector('input[type="password"]');
            
            if (usernameInput && passwordInput) {
              // Fill username
              usernameInput.focus();
              usernameInput.value = 'askverde';
              usernameInput.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
              usernameInput.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
              usernameInput.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
              
              // Fill password
              passwordInput.focus();
              passwordInput.value = 'askingverde123!';
              passwordInput.dispatchEvent(new Event('input', { bubbles: true, cancelable: true }));
              passwordInput.dispatchEvent(new Event('change', { bubbles: true, cancelable: true }));
              passwordInput.dispatchEvent(new KeyboardEvent('keyup', { bubbles: true }));
              
              // Wait for form validation, then click login button
              setTimeout(() => {
                const loginButton = document.querySelector('button[type="submit"]') || 
                                   document.querySelector('button._acan._acap._acas._aj1-') ||
                                   document.querySelector('button[class*="_acan"]') ||
                                   Array.from(document.querySelectorAll('button')).find(btn => {
                                     const text = btn.textContent.trim().toLowerCase();
                                     return (text.includes('log in') || text.includes('log')) && !btn.disabled;
                                   });
                
                if (loginButton && !loginButton.disabled) {
                  loginButton.click();
                  console.log('Instagram login button clicked');
                } else if (attempts < maxAttempts) {
                  console.log('Login button not found, retrying...');
                  setTimeout(tryLogin, 1000);
                }
              }, 800);
            } else if (attempts < maxAttempts) {
              console.log('Login form not found, retrying...');
              setTimeout(tryLogin, 1000);
            }
          };
          
          // Start trying after a short delay
          setTimeout(tryLogin, 500);
        })();
      `;
    } else if (site === 'tiktok') {
      script = `
        (function() {
          const usernameInput = document.querySelector('input[type="text"]') || document.querySelector('input[placeholder*="username" i]') || document.querySelector('input[placeholder*="email" i]');
          const passwordInput = document.querySelector('input[type="password"]');
          
          if (usernameInput) {
            usernameInput.value = 'YOUR_USERNAME';
            usernameInput.dispatchEvent(new Event('input', { bubbles: true }));
          }
          
          if (passwordInput) {
            passwordInput.value = 'YOUR_PASSWORD';
            passwordInput.dispatchEvent(new Event('input', { bubbles: true }));
          }
        })();
      `;
    } else if (site === 'youtube') {
      script = `
        (function() {
          const emailInput = document.querySelector('input[type="email"]') || document.querySelector('input[id*="identifier" i]');
          const passwordInput = document.querySelector('input[type="password"]');
          
          if (emailInput) {
            emailInput.value = 'YOUR_EMAIL';
            emailInput.dispatchEvent(new Event('input', { bubbles: true }));
          }
          
          if (passwordInput) {
            passwordInput.value = 'YOUR_PASSWORD';
            passwordInput.dispatchEvent(new Event('input', { bubbles: true }));
          }
        })();
      `;
    }

    if (script) {
      webContents.executeJavaScript(script).catch(err => {
        console.error('Error executing auto-login script:', err);
      });
    }
  };

  // Check if page is already loaded, otherwise wait for load
  if (webContents.isLoading()) {
    webContents.once('did-finish-load', () => {
      // Wait longer for Instagram's dynamic content to load
      setTimeout(executeLoginScript, site === 'instagram' ? 2000 : 1000);
    });
  } else {
    // Small delay to ensure DOM is ready (longer for Instagram)
    setTimeout(executeLoginScript, site === 'instagram' ? 2000 : 1000);
  }
}

function createWindow() {
  // Use Instagram size as default since it's the initial site
  const defaultSize = SITE_SIZES.instagram;
  
  mainWindow = new BrowserWindow({
    width: defaultSize.width,
    height: defaultSize.height,
    alwaysOnTop: true,
    webPreferences: {
      preload: path.join(__dirname, 'preload.js'),
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  // Set window to stay on top of fullscreen applications
  // 'screen-saver' is the highest level and works over fullscreen apps on macOS
  mainWindow.setAlwaysOnTop(true, 'screen-saver');
  
  // Make window visible on all workspaces/spaces (including fullscreen apps)
  mainWindow.setVisibleOnAllWorkspaces(true, { visibleOnFullScreen: true });

  mainWindow.loadFile('renderer.html');

  // Create BrowserView for web content
  browserView = new BrowserView({
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true
    }
  });

  mainWindow.setBrowserView(browserView);

  // Set BrowserView bounds (below 50px header)
  const bounds = mainWindow.getBounds();
  browserView.setBounds({
    x: 0,
    y: 50,
    width: bounds.width,
    height: bounds.height - 50
  });

  // Update BrowserView bounds when window is resized
  mainWindow.on('resize', () => {
    if (isCollapsed || !browserView) return;
    const bounds = mainWindow.getBounds();
    browserView.setBounds({
      x: 0,
      y: 50,
      width: bounds.width,
      height: bounds.height - 50
    });
  });

  // Set up auto-login when page finishes loading
  browserView.webContents.on('did-finish-load', () => {
    // Determine which site is loaded based on URL
    const url = browserView.webContents.getURL();
    let detectedSite = currentSite;
    
    if (url.includes('instagram.com')) {
      detectedSite = 'instagram';
    } else if (url.includes('tiktok.com')) {
      detectedSite = 'tiktok';
    } else if (url.includes('youtube.com')) {
      detectedSite = 'youtube';
    } else if (url.includes('subway-surfers') || url.includes('unityflare')) {
      detectedSite = 'subwaysurfers';
    }
    
    // Auto-login after page loads (longer delay for Instagram, skip for games)
    if (detectedSite !== 'subwaysurfers') {
      setTimeout(() => {
        executeAutoLogin(detectedSite);
      }, detectedSite === 'instagram' ? 2500 : 1500);
    }
  });

  // Set mobile user agent for Instagram
  const mobileUserAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1';
  browserView.webContents.setUserAgent(mobileUserAgent);

  // Load default site (Instagram) and resize window
  currentSite = 'instagram';
  resizeWindowForSite('instagram');
  browserView.webContents.loadURL(SITES.instagram);
}

// IPC handler for switching sites
ipcMain.on('switch-site', (event, site) => {
  if (browserView && SITES[site]) {
    currentSite = site;
    
    // Resize window for the selected site
    resizeWindowForSite(site);
    
    // Set mobile user agent for Instagram and Subway Surfers, desktop for others
    const mobileUserAgent = 'Mozilla/5.0 (iPhone; CPU iPhone OS 16_6 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/16.6 Mobile/15E148 Safari/604.1';
    const desktopUserAgent = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36';
    
    if (site === 'instagram' || site === 'subwaysurfers') {
      browserView.webContents.setUserAgent(mobileUserAgent);
    } else {
      browserView.webContents.setUserAgent(desktopUserAgent);
    }
    
    browserView.webContents.loadURL(SITES[site]);
  }
});

// IPC handler for hiding window
ipcMain.on('hide-window', () => {
  if (!mainWindow || isCollapsed) return;
  
  // Save current bounds
  savedBounds = mainWindow.getBounds();
  
  // Hide BrowserView completely to prevent it from covering the expand button
  if (browserView) {
    browserView.setBounds({ x: 0, y: 0, width: 0, height: 0 });
    // Mute audio when hiding
    browserView.webContents.setAudioMuted(true);
  }
  
  // Get current position
  const currentPos = mainWindow.getBounds();
  
  // Resize to small expand button size (smaller button = smaller window)
  mainWindow.setSize(75, 75);
  mainWindow.setResizable(false);
  
  // Notify renderer to show collapsed state
  mainWindow.webContents.send('window-collapsed', true);
  
  isCollapsed = true;
});

// IPC handler for expanding window
ipcMain.on('expand-window', () => {
  if (!mainWindow || !isCollapsed) return;
  
  // Restore original size or use size for current site
  const bounds = savedBounds || (SITE_SIZES[currentSite] || SITE_SIZES.youtube);
  mainWindow.setSize(bounds.width, bounds.height);
  mainWindow.setResizable(true);
  
  // Restore BrowserView
  if (browserView) {
    const windowBounds = mainWindow.getBounds();
    browserView.setBounds({
      x: 0,
      y: 50,
      width: windowBounds.width,
      height: windowBounds.height - 50
    });
    // Unmute audio when expanding
    browserView.webContents.setAudioMuted(false);
  }
  
  // Notify renderer to show expanded state
  mainWindow.webContents.send('window-collapsed', false);
  
  isCollapsed = false;
  savedBounds = null;
});

app.whenReady().then(() => {
  createWindow();

  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) {
      createWindow();
    }
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') {
    app.quit();
  }
});

