const downloadLink = {
  "version": "0.1.27",
  "releaseNote": "",
  "files": {
    "winX64": "https://synceta-release.s3.ap-northeast-2.amazonaws.com/releases/eta/0.1.27/win/x64/SyncETA%20Setup%200.1.27.exe",
    "winArm64": "https://synceta-release.s3.ap-northeast-2.amazonaws.com/releases/eta/0.1.27/win/x64/SyncETA%20Setup%200.1.27.exe",
    "macIntel": "",
    "macSilicon": ""
  }
};

const lang = (document.documentElement.lang || 'ko').toLowerCase();
const comingSoonLabel = lang.startsWith('en')
  ? 'macOS build coming soon'
  : lang.startsWith('ja')
    ? 'macOS版 準備中'
    : 'macOS 패키지 준비 중';

const versionBadge = document.getElementById('etaVersionBadge');
if (versionBadge && downloadLink.version) {
  versionBadge.textContent = versionBadge.textContent.replace(/v\d+\.\d+\.\d+/i, 'v' + downloadLink.version);
}

const updateLink = (id, url) => {
  const el = document.getElementById(id);
  if (!el) return;
  if (!url) {
    el.setAttribute('hidden', '');
    el.style.display = 'none';
    const card = el.closest('.dl-os-card');
    if (card && !card.querySelector('.dl-os-pending')) {
      const pending = document.createElement('span');
      pending.className = 'dl-os-pending';
      pending.textContent = comingSoonLabel;
      card.appendChild(pending);
      card.classList.remove('is-recommended');
    }
    return;
  }
  el.removeAttribute('hidden');
  el.style.display = '';
  el.href = url;
  el.setAttribute('target', '_blank');
  el.setAttribute('rel', 'noopener noreferrer');
};

updateLink('winArm64', downloadLink.files.winArm64);
updateLink('winX64', downloadLink.files.winX64);
updateLink('macIntel', downloadLink.files.macIntel);
updateLink('macSilicon', downloadLink.files.macSilicon);
