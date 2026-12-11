const authBox = document.getElementById('auth-box');
const workspaceBox = document.getElementById('workspace-box');
const statusMsg = document.getElementById('statusMsg');
const userBadge = document.getElementById('userBadge');
const atsStatus = document.getElementById('atsStatus');

let currentTabInfo = null;
let cachedAutofill = null;

function setStatus(text) {
  statusMsg.textContent = text;
}

async function getActiveTab() {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab;
}

function renderSession() {
  chrome.storage.local.get(['authToken', 'userEmail'], async (res) => {
    if (res.authToken) {
      authBox.style.display = 'none';
      workspaceBox.style.display = 'block';
      userBadge.textContent = `Connected: ${res.userEmail || 'Candidate'}`;
      await inspectCurrentTab();
    } else {
      authBox.style.display = 'block';
      workspaceBox.style.display = 'none';
    }
  });
}

async function inspectCurrentTab() {
  const tab = await getActiveTab();
  if (!tab?.id) {
    atsStatus.textContent = 'No active browser tab detected.';
    return;
  }
  chrome.tabs.sendMessage(tab.id, { type: 'AUTOAPPLY_INSPECT_PAGE' }, (resp) => {
    if (chrome.runtime.lastError || !resp?.ok) {
      atsStatus.textContent =
        'Open a supported Greenhouse or Lever job application tab to enable ATS autofill.';
      return;
    }
    currentTabInfo = resp;
    atsStatus.textContent = resp.blocked
      ? `Paused: ${resp.blockedReason}`
      : `ATS: ${resp.provider.toUpperCase()} • ${resp.inputCount} form fields • File upload: ${
          resp.hasFileInput ? 'Yes' : 'No'
        }`;
  });
}

document.getElementById('loginBtn').addEventListener('click', () => {
  const apiBaseUrl = document.getElementById('apiBase').value.trim();
  const email = document.getElementById('email').value.trim();
  const password = document.getElementById('password').value;
  setStatus('Signing in...');
  chrome.runtime.sendMessage(
    { type: 'AUTOAPPLY_LOGIN', apiBaseUrl, email, password },
    (resp) => {
      if (!resp?.ok) {
        setStatus(`Sign-in error: ${resp?.error || 'Unknown'}`);
        return;
      }
      setStatus('Signed in securely.');
      renderSession();
    }
  );
});

document.getElementById('logoutBtn').addEventListener('click', () => {
  chrome.runtime.sendMessage({ type: 'AUTOAPPLY_LOGOUT' }, () => {
    setStatus('Signed out.');
    renderSession();
  });
});

document.getElementById('autofillBtn').addEventListener('click', async () => {
  const tab = await getActiveTab();
  if (!tab?.id) return;
  setStatus('Fetching verified Career Twin profile...');
  chrome.runtime.sendMessage({ type: 'AUTOAPPLY_FETCH_PROFILE' }, (profResp) => {
    if (!profResp?.ok) {
      setStatus(`Failed to load profile: ${profResp?.error}`);
      return;
    }
    cachedAutofill = profResp.autofill;
    chrome.tabs.sendMessage(
      tab.id,
      { type: 'AUTOAPPLY_AUTOFILL_PAGE', autofill: cachedAutofill },
      (fillResp) => {
        if (chrome.runtime.lastError || !fillResp?.ok) {
          setStatus(fillResp?.reason || 'Could not autofill current page.');
          return;
        }
        setStatus(
          `Filled: ${fillResp.filledFields.join(', ') || 'None'}. ${fillResp.note}`
        );

        if (cachedAutofill.preferredResumeVersionId && currentTabInfo?.hasFileInput) {
          chrome.runtime.sendMessage(
            {
              type: 'AUTOAPPLY_FETCH_RESUME_PDF',
              versionId: cachedAutofill.preferredResumeVersionId,
            },
            (pdfResp) => {
              if (pdfResp?.ok) {
                chrome.tabs.sendMessage(tab.id, {
                  type: 'AUTOAPPLY_ATTACH_RESUME',
                  bytes: pdfResp.bytes,
                  filename: pdfResp.filename,
                });
              }
            }
          );
        }
      }
    );
  });
});

document.getElementById('syncBtn').addEventListener('click', async () => {
  const tab = await getActiveTab();
  const confirmationId = window.prompt(
    'Enter confirmation reference or leave default after you manually submitted:',
    `EXT-${Date.now()}`
  );
  if (!confirmationId) return;
  chrome.runtime.sendMessage(
    {
      type: 'AUTOAPPLY_SYNC_SUBMISSION',
      payload: {
        jobUrl: tab?.url || 'https://boards.greenhouse.io/unknown',
        jobTitle: tab?.title || 'ATS Application',
        atsProvider: currentTabInfo?.provider === 'lever' ? 'lever' : 'greenhouse',
        confirmationId,
        submittedByUser: true,
      },
    },
    (resp) => {
      if (resp?.ok) {
        setStatus(`Synced! Receipt hash: ${resp.data.receiptHash}`);
      } else {
        setStatus(`Sync error: ${resp?.error}`);
      }
    }
  );
});

renderSession();
