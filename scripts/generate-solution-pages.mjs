import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = dirname(fileURLToPath(import.meta.url));
const empasyRoot = resolve(__dirname, '..');
const repoRoot = resolve(empasyRoot, '..', '..');

const uiLabels = JSON.parse(readFileSync(resolve(__dirname, 'solution-ui-labels.json'), 'utf-8'));

const LOCALES = ['ko', 'en', 'ja'];
const PRODUCTS = [
  { id: 'sync-verse', pdfFile: 'SyncVerse_Proposal.pdf' },
  { id: 'sync-eta', pdfFile: 'SyncETA_Proposal.pdf' },
  { id: 'sync-boot', pdfFile: 'SyncBoot_Proposal.pdf' },
  { id: 'sync-cms', pdfFile: 'SyncCMS_Proposal.pdf' },
  { id: 'sync-insight', pdfFile: 'SyncInsight_Proposal.pdf' },
  { id: 'sync-llm', pdfFile: 'SyncLLM_Proposal.pdf' },
  { id: 'sync-crawl', pdfFile: 'SyncCrawl_Proposal.pdf' },
  { id: 'sync-apim', pdfFile: 'SyncAPIM_Proposal.pdf' },
  { id: 'sync-watch', pdfFile: 'SyncWatch_Proposal.pdf' },
  { id: 'sync-shop', pdfFile: 'SyncShop_Proposal.pdf' },
  { id: 'sync-ops', pdfFile: 'SyncOps_Proposal.pdf' },
];

const CATALOG_FILES = {
  ko: 'portal-catalog.json',
  en: 'portal-catalog.en.json',
  ja: 'portal-catalog.ja.json',
};

function escapeHtml(value) {
  return String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escapeJsonLd(obj) {
  return JSON.stringify(obj, null, 2).replace(/<\//g, '<\\/');
}

const KNOWN_PRODUCT_IDS = new Set(PRODUCTS.map((p) => p.id));

const KO_BENEFIT_HEADLINES = {
  'sync-verse': '코딩 AI가 만든 변경, 사람이 비교하고 승인할 때만 반영합니다',
  'sync-eta': '화면이 바뀌어도 스스로 고치는 특허 기반 웹·실기기 자동 QA',
  'sync-llm': '개인정보 유출과 요금 폭탄 걱정 없이 전사 AI를 안전하게 도입하세요',
  'sync-apim': '코드 수정 없이 서버 통신 지도를 그리고 무중단으로 API를 방어합니다',
  'sync-boot': '권한·전자결재·암호화까지 갖춘 한국형 표준 백오피스로 바로 시작하세요',
  'sync-cms': '노코드 편집부터 AI 팩트체크·다국어 발행까지 한 화면에서 운영합니다',
  'sync-insight': '한글(HWPX)·PDF·사내 DB를 복제 없이 한국어 질문으로 바로 분석하세요',
  'sync-crawl': 'AI 1회 학습 후 추가 과금 없이 공개 웹 데이터를 안정적으로 수집합니다',
  'sync-watch': '신규 취약점이 뜨면 우리 시스템 영향만 골라 AI·API·코드 3방향으로 막습니다',
  'sync-shop': '할인 실수로 인한 역마진을 차단하는 9모듈 MSA 자사몰 플랫폼',
  'sync-ops': '프로젝트 적자 위험과 하도급 법정 기한을 실시간으로 미리 잡습니다',
};

function loadCatalogByLocale(lang) {
  const filePath = resolve(repoRoot, 'sites', 'sync-portal', 'public', 'data', CATALOG_FILES[lang]);
  const raw = JSON.parse(readFileSync(filePath, 'utf-8'));
  const map = new Map();
  for (const prod of raw.products || []) {
    if (KNOWN_PRODUCT_IDS.has(prod.id)) {
      map.set(prod.id, prod);
    }
  }
  const topologyNodes = (Array.isArray(raw.topologyNodes) ? raw.topologyNodes : [])
    .filter((n) => KNOWN_PRODUCT_IDS.has(n.productId))
    .map((n) => ({
      ...n,
      connectedTo: (n.connectedTo || []).filter((id) => KNOWN_PRODUCT_IDS.has(id)),
    }));
  return { productMap: map, topologyNodes };
}

function renderContextStripHtml(product, topologyNodes, lang, ui) {
  const nodeMap = new Map(topologyNodes.map((n) => [n.productId, n]));
  const current = nodeMap.get(product.id);
  if (!current) return '';

  const connectedNodes = (current.connectedTo || [])
    .map((id) => nodeMap.get(id))
    .filter(Boolean);
  const visibleConnected = connectedNodes.slice(0, 4);
  const extraCount = Math.max(0, connectedNodes.length - 4);
  const connectedSet = new Set(current.connectedTo || []);

  const chipsHtml = visibleConnected
    .map(
      (rel) =>
        `<a href="/${lang}/solutions/${escapeHtml(rel.productId)}.html" class="sol-ctx-chip">${escapeHtml(rel.label)}</a>`,
    )
    .join('');

  const moreHtml =
    extraCount > 0
      ? `<span class="sol-ctx-more">+${extraCount}${escapeHtml(ui.ctxMoreSuffix)}</span>`
      : '';

  const flagshipNodes = topologyNodes.filter((n) => n.architectureZone === 'flagship');
  const extNodes = topologyNodes.filter((n) => n.architectureZone !== 'flagship');

  const renderMiniNode = (n) => {
    const isCurrent = n.productId === product.id;
    const isRelated = !isCurrent && (Boolean(current.isHub) || connectedSet.has(n.productId));
    const stateCls = isCurrent ? ' is-current' : isRelated ? ' is-related' : '';
    const href = `/${lang}/solutions/${escapeHtml(n.productId)}.html`;
    return `<a href="${href}" class="sol-mini-node${stateCls}"${isCurrent ? ' aria-current="page"' : ''}>
                                <span class="sol-mini-name">${escapeHtml(n.label)}</span>
                                <span class="sol-mini-role">${escapeHtml(n.shortTag || n.roleSummary)}</span>
                            </a>`;
  };

  return `
                <div class="sol-context-strip">
                    <div class="sol-context-row">
                        <div class="sol-context-current">
                            <span class="sol-context-kicker">${escapeHtml(ui.ctxMapLabel)}</span>
                            <strong class="sol-context-name">${escapeHtml(current.label)}</strong>
                            <span class="sol-context-role">${escapeHtml(current.roleSummary)}</span>
                        </div>
                        <div class="sol-context-links">
                            <span class="sol-context-rel-label">${escapeHtml(ui.ctxConnectedLabel)}</span>
                            <div class="sol-context-chips">${chipsHtml}${moreHtml}</div>
                        </div>
                        <button type="button" class="btn btn-outline btn-sm sol-context-toggle"
                            data-sol-ctx-toggle
                            data-label-expand="${escapeHtml(ui.ctxMapExpand)}"
                            data-label-collapse="${escapeHtml(ui.ctxMapCollapse)}"
                            aria-expanded="false">
                            ${escapeHtml(ui.ctxMapExpand)}
                        </button>
                    </div>
                    <div class="sol-context-drawer" data-sol-ctx-drawer hidden>
                        <div class="sol-mini-group-label">${escapeHtml(ui.ctxFlagshipHeading)}</div>
                        <div class="sol-mini-grid cols-6">
                            ${flagshipNodes.map(renderMiniNode).join('\n                            ')}
                        </div>
                        <div class="sol-mini-bus">${escapeHtml(ui.ctxBusLabel)}</div>
                        <div class="sol-mini-group-label">${escapeHtml(ui.ctxExtHeading)}</div>
                        <div class="sol-mini-grid cols-5">
                            ${extNodes.map(renderMiniNode).join('\n                            ')}
                        </div>
                        <div class="sol-mini-foundation">${escapeHtml(ui.ctxFoundationLabel)}</div>
                    </div>
                </div>`;
}

function loadHomepageProductData(productId, lang) {
  const tsPath = resolve(repoRoot, productId, 'homepage', 'src', 'data', `productData.${lang}.ts`);
  if (!existsSync(tsPath)) {
    throw new Error(`Missing product data source: ${tsPath}`);
  }
  const source = readFileSync(tsPath, 'utf-8');
  const exportIdx = source.indexOf('export const');
  const startIdx = source.indexOf('{', exportIdx >= 0 ? exportIdx : 0);
  const endIdx = source.lastIndexOf('}');
  if (startIdx < 0 || endIdx <= startIdx) {
    throw new Error(`Could not locate object literal in ${tsPath}`);
  }
  const jsonText = source.slice(startIdx, endIdx + 1);
  return JSON.parse(jsonText);
}

function resolveSlideAsset(productId, rawImagePath) {
  const filename = basename(String(rawImagePath || '').split('?')[0]);
  if (!filename) {
    throw new Error(`Empty slide imagePath for ${productId}`);
  }
  const diskPath = resolve(empasyRoot, 'public', 'images', 'screenshots', productId, filename);
  if (!existsSync(diskPath)) {
    throw new Error(`Missing screenshot asset on empasy.io: ${diskPath}`);
  }
  return `/images/screenshots/${productId}/${filename}`;
}

function normalizeUrlForEmpasy(rawUrl, lang) {
  const url = String(rawUrl || '').trim();
  if (!url) return '';
  if (url.startsWith('https://empasy.io/')) {
    return url.replace('https://empasy.io', '');
  }
  if (url === 'https://sync.empasy.io' || url === 'https://sync.empasy.io/') {
    return lang === 'ko' ? 'https://demo.empasy.io/' : `https://demo.empasy.io/${lang}/`;
  }
  return url;
}

function buildWhatYouCanDo(lang, ui, product) {
  if (lang === 'en') {
    return `${ui.whatYouCanDoPrefix}${product.name}`;
  }
  if (lang === 'ko') {
    const particle = product.particles?.instrumental || '로';
    return `${product.name}${particle} ${ui.whatYouCanDoSuffix}`;
  }
  return `${product.name}${ui.whatYouCanDoSuffix}`;
}

function buildFrequentlyPaired(lang, ui, product) {
  if (lang === 'en') {
    return `${ui.frequentlyPairedPrefix}${product.name}`;
  }
  if (lang === 'ko') {
    const particle = product.particles?.conjunctive || '와';
    return `${product.name}${particle} ${ui.frequentlyPairedSuffix}`;
  }
  return `${product.name}${ui.frequentlyPairedSuffix}`;
}

function mergeDemoAccounts(product, catalogProduct) {
  const catalogAccounts = Array.isArray(catalogProduct?.demoAccounts) ? catalogProduct.demoAccounts : [];
  if (catalogAccounts.length > 0) {
    return catalogAccounts.map((acc) => ({
      roleTitle: acc.roleTitle,
      accountId: acc.accountId,
      accessCode: acc.demoAccessCode || acc.accessCode || '',
      scopeSummary: acc.scopeSummary,
    }));
  }
  return product.demoAccounts || [];
}

function mergeEntryLinks(product, catalogProduct, lang) {
  const hasDownloadLink = (product.entryLinks || []).some((l) => l.kind === 'download' || String(l.url || '').includes('download_eta.html'));
  if (hasDownloadLink) {
    return (product.entryLinks || []).map((link) => {
      const normalized = normalizeUrlForEmpasy(link.url, lang);
      return {
        ...link,
        url: normalized,
        external: normalized.startsWith('http'),
      };
    });
  }
  const catalogLinks = Array.isArray(catalogProduct?.entryLinks) ? catalogProduct.entryLinks : [];
  if (catalogLinks.length > (product.entryLinks || []).length) {
    return catalogLinks.map((link) => ({
      id: link.id,
      label: link.label,
      description: link.description,
      url: link.cloudUrl,
      isPrimary: Boolean(link.isPrimary),
      buttonText: link.buttonLabel,
      external: true,
    }));
  }
  return (product.entryLinks || []).map((link) => {
    const normalized = normalizeUrlForEmpasy(link.url, lang);
    return {
      ...link,
      url: normalized,
      external: normalized.startsWith('http'),
    };
  });
}

function renderAccountBox(acc, ui, isPrimary) {
  const idLabel = acc.roleTitle ? `${acc.roleTitle} ${ui.idLabel}` : ui.idLabel;
  const pwLabel = acc.roleTitle ? `${acc.roleTitle} ${ui.pwLabel}` : ui.pwLabel;
  const badgeHtml = isPrimary
    ? `<span class="sol-account-note">${escapeHtml(ui.defaultAccountBadge)}</span>`
    : '';
  return `
                        <div class="sol-account-box${isPrimary ? ' is-primary' : ''}">
                            <div class="sol-account-header">
                                <span class="sol-account-role">${escapeHtml(acc.roleTitle)}</span>
                                ${badgeHtml}
                            </div>
                            <p class="sol-account-scope">${escapeHtml(acc.scopeSummary)}</p>
                            <div class="sol-copy-row">
                                <button type="button" class="sol-copy-btn"
                                    data-copy-value="${escapeHtml(acc.accountId)}"
                                    data-copy-label="${escapeHtml(idLabel)}"
                                    data-copy-text="${escapeHtml(ui.copy)}"
                                    data-copied-text="${escapeHtml(ui.copied)}"
                                    data-toast-template="${escapeHtml(ui.toastTemplate)}">
                                    <span class="sol-copy-label">${escapeHtml(ui.idLabel)}</span>
                                    <code class="sol-copy-value">${escapeHtml(acc.accountId)}</code>
                                    <span class="sol-copy-action" data-copy-action>${escapeHtml(ui.copy)}</span>
                                </button>
                                <button type="button" class="sol-copy-btn"
                                    data-copy-value="${escapeHtml(acc.accessCode)}"
                                    data-copy-label="${escapeHtml(pwLabel)}"
                                    data-copy-text="${escapeHtml(ui.copy)}"
                                    data-copied-text="${escapeHtml(ui.copied)}"
                                    data-toast-template="${escapeHtml(ui.toastTemplate)}">
                                    <span class="sol-copy-label">${escapeHtml(ui.pwLabel)}</span>
                                    <code class="sol-copy-value">${escapeHtml(acc.accessCode)}</code>
                                    <span class="sol-copy-action" data-copy-action>${escapeHtml(ui.copy)}</span>
                                </button>
                            </div>
                        </div>`;
}

const PRODUCT_INSIGHT_GUIDES = {
  'sync-eta': {
    ko: {
      kicker: 'AI 테스트 자동화 심층 가이드',
      heading: '실무 도입 전 함께 읽으면 좋은 AI 테스트 자동화 인사이트',
      allLabel: '전체 인사이트 보기',
      items: [
        {
          href: '/ko/blog/ai-test-automation-tools-comparison-2026.html',
          cat: '도구 비교 가이드',
          title: 'AI 테스트 자동화 도구 비교 (2026): Selenium·Playwright vs AI 코딩 에이전트 vs 노코드 E2E',
        },
        {
          href: '/ko/blog/playwright-selector-self-healing-vision-llm-guide.html',
          cat: '자가 치유 아키텍처',
          title: 'UI 개편마다 깨지는 Playwright·Selenium 테스트 해결기: Vision-LLM 셀렉터 자가 치유 설계',
        },
        {
          href: '/ko/blog/excel-testcase-to-nocode-e2e-test-automation.html',
          cat: 'QA 전환 실무',
          title: '엑셀 테스트케이스를 노코드 AI 테스트 자동화로 전환하는 실무 가이드',
        },
        {
          href: '/ko/blog/web-test-automation-keypad-cookie-visual-audit.html',
          cat: '실전 장애물 해결',
          title: '금융 보안 가상 키패드·글로벌 쿠키 팝업·화면 깨짐까지: 웹 테스트 자동화 4대 장애물 해결법',
        },
        {
          href: '/ko/blog/synceta-intelligent-regression-testing-pipeline.html',
          cat: '5대 레이어 아키텍처',
          title: 'AI 테스트 자동화 도입 가이드: 클릭 녹화부터 자가 치유 E2E 회귀 테스트까지',
        },
      ],
    },
    en: {
      kicker: 'AI Test Automation Deep Dives',
      heading: 'Recommended Engineering Guides on AI Test Automation',
      allLabel: 'View all insights',
      items: [
        {
          href: '/en/blog/ai-test-automation-tools-comparison-2026.html',
          cat: 'Tool Comparison',
          title: 'AI Test Automation Tools Compared (2026): Selenium & Playwright vs. AI Coding Agents vs. No-Code E2E',
        },
        {
          href: '/en/blog/playwright-selector-self-healing-vision-llm-guide.html',
          cat: 'Self-Healing Design',
          title: 'Fixing Fragile Playwright & Selenium Selectors: Vision-LLM and DOM Context Self-Healing Architecture',
        },
        {
          href: '/en/blog/excel-testcase-to-nocode-e2e-test-automation.html',
          cat: 'QA Modernization',
          title: 'Converting Excel Test Cases into No-Code AI Test Automation With Sample URLs and Bug Kanban',
        },
        {
          href: '/en/blog/web-test-automation-keypad-cookie-visual-audit.html',
          cat: 'Real-World QA',
          title: 'Solving 4 Real-World Web Test Blockers: Virtual Keypads, Cookie Popups, PII Masking & Visual Audits',
        },
        {
          href: '/en/blog/synceta-intelligent-regression-testing-pipeline.html',
          cat: '5-Layer Architecture',
          title: 'AI Test Automation Guide: From Click Recording to Self-Healing E2E Regression With SyncETA',
        },
      ],
    },
    ja: {
      kicker: 'AIテスト自動化 実践ガイド',
      heading: '導入前にあわせて読みたいAIテスト自動化インサイト',
      allLabel: 'インサイト一覧へ',
      items: [
        {
          href: '/ja/blog/ai-test-automation-tools-comparison-2026.html',
          cat: 'ツール比較ガイド',
          title: 'AIテスト自動化ツール比較（2026）：Selenium・Playwright vs AIコーディング支援 vs ノーコードE2E',
        },
        {
          href: '/ja/blog/playwright-selector-self-healing-vision-llm-guide.html',
          cat: '自己修復アーキテクチャ',
          title: 'UI改修のたびに壊れるPlaywright・Seleniumテスト対策：Vision-LLMとDOM文脈による自己修復設計',
        },
        {
          href: '/ja/blog/excel-testcase-to-nocode-e2e-test-automation.html',
          cat: 'QA移行の実践',
          title: 'Excelテスト仕様書をノーコードAIテスト自動化へ移行する実務ガイド',
        },
        {
          href: '/ja/blog/web-test-automation-keypad-cookie-visual-audit.html',
          cat: '実運用課題の解決',
          title: '仮想セキュリティキーパッド・Cookieバナー・画面崩れ：Webテスト自動化を止める4大障壁の解決法',
        },
        {
          href: '/ja/blog/synceta-intelligent-regression-testing-pipeline.html',
          cat: '5層アーキテクチャ',
          title: 'AIテスト自動化導入ガイド：クリック録画から自己修復E2E回帰テストまで',
        },
      ],
    },
  },
};

const PRODUCT_DEMO_VIDEOS = {
  'sync-eta': {
    ko: {
      heading: '3. 공식 라이브 시연 영상 (YouTube)',
      playlistLabel: '공식 YouTube 재생목록 전체 보기',
      playlistUrl: 'https://www.youtube.com/@empasy/playlists',
      watchLabel: 'YouTube에서 보기',
      videos: [
        {
          id: 'hO6iKXdfZQ4',
          aria: 'SyncETA 공식 2분 소개 재생',
          alt: 'SyncETA 공식 소개 영상',
          title: '코드 없이 한글 한 줄로 웹·앱 QA 자동화! (2분 공식 소개)',
        },
        {
          id: 'OUdAWIhN960',
          aria: 'Android 실기기 금융 앱 15단계 자율 통과 라이브 시연 재생',
          alt: 'Android 실기기 금융 앱 AI 자동 테스트 시연',
          title: '대형 금융 앱 Android 실기기 15단계 자율 통과 시연',
        },
      ],
    },
    en: {
      heading: '3. Official Live Demo Videos (YouTube)',
      playlistLabel: 'View Official YouTube Playlists',
      playlistUrl: 'https://www.youtube.com/@empasy/playlists',
      watchLabel: 'Watch on YouTube',
      videos: [
        {
          id: 'ce03VsADwQM',
          aria: 'Play SyncETA Official English Overview (1440p)',
          alt: 'SyncETA Official English Demo Video',
          title: 'SyncETA Official Overview — No-Code Web & Mobile QA Automation',
        },
        {
          id: 'OUdAWIhN960',
          aria: 'Play Android Real-Device Finance App 15-Step Autonomous Demo',
          alt: 'Android Real-Device Finance App Vision AI Test Demo',
          title: 'Real Android Device Vision AI — 15-Step Autonomous Finance App Demo',
        },
      ],
    },
    ja: {
      heading: '3. 公式ライブ実演動画（YouTube）',
      playlistLabel: '公式YouTube再生リストを見る',
      playlistUrl: 'https://www.youtube.com/@empasy/playlists',
      watchLabel: 'YouTubeで視聴',
      videos: [
        {
          id: 'ce03VsADwQM',
          aria: 'SyncETA 公式紹介動画を再生',
          alt: 'SyncETA 公式紹介動画',
          title: 'SyncETA 公式紹介 — ノーコードWeb・モバイルQA自動化（英語字幕対応）',
        },
        {
          id: 'OUdAWIhN960',
          aria: 'Android実機 金融アプリ15段階自律通過デモを再生',
          alt: 'Android実機 金融アプリAI自動テスト実演',
          title: 'Android実機ビジョンAI 金融アプリ15段階自律通過デモ',
        },
      ],
    },
  },
  'sync-verse': {
    ko: {
      heading: '3. 공식 소개 영상 (YouTube)',
      playlistLabel: '공식 YouTube 채널 보기',
      playlistUrl: 'https://www.youtube.com/@empasy/playlists',
      watchLabel: 'YouTube에서 보기',
      videos: [
        {
          id: 'U0YlaDkJZC8',
          aria: 'SyncVerse 제품군 통합 소개 영상 재생',
          alt: 'SyncVerse 제품군 공식 소개 영상',
          title: 'SyncVerse 제품군 공식 소개 — 5단계 설계·15종+ 코딩 AI·직무분리 승인',
        },
      ],
    },
    en: {
      heading: '3. Official Overview Video (YouTube)',
      playlistLabel: 'View Official YouTube Channel',
      playlistUrl: 'https://www.youtube.com/@empasy/playlists',
      watchLabel: 'Watch on YouTube',
      videos: [
        {
          id: 'sqdVneD7XAk',
          aria: 'Play SyncVerse Official English Overview',
          alt: 'SyncVerse Official Overview Video',
          title: 'SyncVerse Overview — 5-Stage Spec Studio, 15+ Coding AIs & Governance',
        },
      ],
    },
    ja: {
      heading: '3. 公式紹介動画（YouTube）',
      playlistLabel: '公式YouTubeチャンネルを見る',
      playlistUrl: 'https://www.youtube.com/@empasy/playlists',
      watchLabel: 'YouTubeで視聴',
      videos: [
        {
          id: 'sqdVneD7XAk',
          aria: 'SyncVerse 公式紹介動画を再生',
          alt: 'SyncVerse 公式紹介動画',
          title: 'SyncVerse 公式紹介 — 5段階設計スタジオ・15種+ AI隔離・職務分離承認',
        },
      ],
    },
  },
  'sync-llm': {
    ko: {
      heading: '3. 공식 소개 영상 (YouTube)',
      playlistLabel: '공식 YouTube 채널 보기',
      playlistUrl: 'https://www.youtube.com/@empasy/playlists',
      watchLabel: 'YouTube에서 보기',
      videos: [
        {
          id: 'k5frw2xTyxY',
          aria: 'SyncLLM 공식 소개 영상 재생',
          alt: 'SyncLLM 공식 소개 영상',
          title: 'SyncLLM 공식 소개 — AI 중개수수료 0% · 가역 개인정보 복원 · 2026 AI 기본법',
        },
      ],
    },
    en: {
      heading: '3. Official Overview Video (YouTube)',
      playlistLabel: 'View Official YouTube Channel',
      playlistUrl: 'https://www.youtube.com/@empasy/playlists',
      watchLabel: 'Watch on YouTube',
      videos: [
        {
          id: 'k5frw2xTyxY',
          aria: 'Play SyncLLM Official Overview Video',
          alt: 'SyncLLM Official Overview Video',
          title: 'SyncLLM Overview — 0% AI Broker Fee, Reversible PII & AI Basic Act Audit',
        },
      ],
    },
    ja: {
      heading: '3. 公式紹介動画（YouTube）',
      playlistLabel: '公式YouTubeチャンネルを見る',
      playlistUrl: 'https://www.youtube.com/@empasy/playlists',
      watchLabel: 'YouTubeで視聴',
      videos: [
        {
          id: 'k5frw2xTyxY',
          aria: 'SyncLLM 公式紹介動画を再生',
          alt: 'SyncLLM 公式紹介動画',
          title: 'SyncLLM 公式紹介 — AI仲介手数料0%・可逆個人情報復元・AI基本法監査',
        },
      ],
    },
  },
  'sync-apim': {
    ko: {
      heading: '3. 공식 소개 영상 (YouTube)',
      playlistLabel: '공식 YouTube 채널 보기',
      playlistUrl: 'https://www.youtube.com/@empasy/playlists',
      watchLabel: 'YouTube에서 보기',
      videos: [
        {
          id: 'bLu5-VGXpc4',
          aria: 'SyncAPIM 공식 소개 영상 재생',
          alt: 'SyncAPIM 공식 소개 영상',
          title: 'SyncAPIM 공식 소개 — 코드 수정 0줄 · 서버 통신 지도 · 무중단 가상 패치',
        },
      ],
    },
    en: {
      heading: '3. Official Overview Video (YouTube)',
      playlistLabel: 'View Official YouTube Channel',
      playlistUrl: 'https://www.youtube.com/@empasy/playlists',
      watchLabel: 'Watch on YouTube',
      videos: [
        {
          id: 'bLu5-VGXpc4',
          aria: 'Play SyncAPIM Official Overview Video',
          alt: 'SyncAPIM Official Overview Video',
          title: 'SyncAPIM Overview — Zero Code Changes, Server Traffic Map & Virtual Patching',
        },
      ],
    },
    ja: {
      heading: '3. 公式紹介動画（YouTube）',
      playlistLabel: '公式YouTubeチャンネルを見る',
      playlistUrl: 'https://www.youtube.com/@empasy/playlists',
      watchLabel: 'YouTubeで視聴',
      videos: [
        {
          id: 'bLu5-VGXpc4',
          aria: 'SyncAPIM 公式紹介動画を再生',
          alt: 'SyncAPIM 公式紹介動画',
          title: 'SyncAPIM 公式紹介 — コード修正0行・サーバ通信マップ・無停止仮想パッチ',
        },
      ],
    },
  },
};

function buildPageHtml(productMeta, product, catalogProduct, topologyNodes, lang) {
  const ui = uiLabels[lang];
  const canonicalUrl = `https://empasy.io/${lang}/solutions/${product.id}.html`;
  const koUrl = `https://empasy.io/ko/solutions/${product.id}.html`;
  const enUrl = `https://empasy.io/en/solutions/${product.id}.html`;
  const jaUrl = `https://empasy.io/ja/solutions/${product.id}.html`;

  const slides = (product.slides || []).map((slide) => {
    const imgSrc = resolveSlideAsset(product.id, slide.imagePath);
    const normalizedDemo = normalizeUrlForEmpasy(slide.demoUrl, lang);
    return {
      ...slide,
      imgSrc,
      demoUrl: normalizedDemo,
      demoExternal: normalizedDemo.startsWith('http'),
    };
  });

  if (slides.length === 0) {
    throw new Error(`No slides defined for ${product.id} (${lang})`);
  }

  const firstSlide = slides[0];
  const ogImageUrl = `https://empasy.io${firstSlide.imgSrc}`;
  const pageTitle = `${product.name} — ${product.headline} | ${ui.brandSuffix}`;
  const pageDesc = product.subheadline || product.summary;

  const pdfDiskPath = resolve(empasyRoot, 'public', 'downloads', 'proposals', productMeta.pdfFile);
  if (!existsSync(pdfDiskPath)) {
    throw new Error(`Missing proposal PDF: ${pdfDiskPath}`);
  }
  const proposalPdfHref = `/downloads/proposals/${productMeta.pdfFile}`;

  const primaryCtaHref = product.primaryCtaExternal
    ? normalizeUrlForEmpasy(product.primaryCtaHref, lang)
    : '#demo';
  const primaryCtaIsExternal = primaryCtaHref.startsWith('http');
  const primaryCtaLabel = product.primaryCtaExternal ? product.primaryCtaLabel : ui.freeDemo;

  const portalProductUrl = `${ui.portalBaseUrl}/products/${product.id}/`;
  const demoAccounts = mergeDemoAccounts(product, catalogProduct);
  const entryLinks = mergeEntryLinks(product, catalogProduct, lang);

  const isSyncEta = product.id === 'sync-eta';
  const syncEtaKeywordsByLang = {
    ko: ['테스트 자동화 솔루션', 'AI 테스트 자동화', '노코드 웹 테스트 자동화', 'Playwright', 'Self-Healing', '자가 치유', 'Vision-LLM', '회귀 테스트', 'E2E 테스트', 'MCP'],
    en: ['test automation solution', 'AI test automation', 'no-code web test automation', 'Playwright', 'Self-Healing', 'Vision-LLM', 'regression testing', 'E2E testing', 'MCP'],
    ja: ['テスト自動化ソリューション', 'AIテスト自動化', 'ノーコードWebテスト自動化', 'Playwright', 'Self-Healing', '自己修復', 'Vision-LLM', '回帰テスト', 'E2Eテスト', 'MCP'],
  };
  const softwareJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    '@id': isSyncEta ? 'https://empasy.io/#synceta' : `${canonicalUrl}#software`,
    name: product.name,
    ...(isSyncEta
      ? {
          alternateName: lang === 'ko' ? ['씽크이티에이', 'SyncETA Desktop', 'Empasy SyncETA'] : ['SyncETA Desktop', 'Empasy SyncETA'],
          softwareVersion: '0.0.92',
          downloadUrl: `https://empasy.io/${lang}/download_eta.html`,
          keywords: syncEtaKeywordsByLang[lang],
          featureList: (product.features || []).map((f) => `${f.title}: ${f.description}`),
        }
      : {}),
    mainEntityOfPage: {
      '@type': 'WebPage',
      '@id': canonicalUrl,
    },
    ...(product.docUrl
      ? {
          softwareHelp: {
            '@type': 'CreativeWork',
            name: `${product.name} Documentation`,
            url: product.docUrl,
          },
        }
      : {}),
    sameAs: ['https://github.com/DramaticCollaboration/', 'https://www.youtube.com/@empasy'],
    applicationCategory: isSyncEta ? ['DeveloperApplication', 'BusinessApplication'] : 'BusinessApplication',
    ...(isSyncEta ? { applicationSubCategory: 'Test Automation Software' } : {}),
    operatingSystem: isSyncEta ? 'Windows 10, Windows 11, macOS 12+, Web' : 'Web',
    url: canonicalUrl,
    image: ogImageUrl,
    description: pageDesc,
    ...(isSyncEta
      ? {
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: lang === 'ko' ? 'KRW' : lang === 'ja' ? 'JPY' : 'USD',
          },
        }
      : {}),
    provider: {
      '@type': 'Organization',
      '@id': 'https://empasy.io/#organization',
      name: ui.orgName,
      url: 'https://empasy.io/',
    },
    publisher: {
      '@type': 'Organization',
      '@id': 'https://empasy.io/#organization',
      name: ui.orgName,
      url: 'https://empasy.io/',
    },
    inLanguage: ui.htmlLang,
  };

  const breadcrumbJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'BreadcrumbList',
    '@id': `${canonicalUrl}#breadcrumb`,
    itemListElement: [
      { '@type': 'ListItem', position: 1, name: ui.homeLabel, item: `https://empasy.io${ui.homeUrl}` },
      { '@type': 'ListItem', position: 2, name: ui.solutionsLabel, item: `https://empasy.io${ui.solutionsAnchorUrl}` },
      { '@type': 'ListItem', position: 3, name: product.name, item: canonicalUrl },
    ],
  };

  const faqJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    '@id': `${canonicalUrl}#faq`,
    mainEntity: (product.faqs || []).map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer,
      },
    })),
  };

  const tabsHtml = slides
    .map(
      (slide, idx) => `
                            <button type="button" role="tab" class="sol-showcase-tab${idx === 0 ? ' active' : ''}"
                                aria-selected="${idx === 0 ? 'true' : 'false'}"
                                data-sol-tab
                                data-slide-title="${escapeHtml(slide.title)}"
                                data-slide-route="${escapeHtml(slide.routeLabel)}"
                                data-slide-summary="${escapeHtml(slide.summary)}"
                                data-slide-img="${escapeHtml(slide.imgSrc)}"
                                data-slide-demo="${escapeHtml(slide.demoUrl)}"
                                data-slide-external="${slide.demoExternal ? 'true' : 'false'}">
                                ${escapeHtml(slide.tabLabel)}
                            </button>`,
    )
    .join('');

  const legacyItemsHtml = (product.vsLegacyPoints || [])
    .map(
      (pt) => `
                            <li>
                                <span class="sol-compare-mark is-minus" aria-hidden="true">&#8722;</span>
                                <span>${escapeHtml(pt)}</span>
                            </li>`,
    )
    .join('');

  const afterItemsHtml = (product.vsAfterPoints || [])
    .map(
      (pt) => `
                            <li>
                                <span class="sol-compare-mark is-plus" aria-hidden="true">&#10003;</span>
                                <span>${escapeHtml(pt)}</span>
                            </li>`,
    )
    .join('');

  const featuresHtml = (product.features || [])
    .map(
      (feat) => `
                    <article class="sol-feature-card">
                        <span class="sol-feature-no">${escapeHtml(feat.badgeNo)}</span>
                        <h3>${escapeHtml(feat.title)}</h3>
                        <p>${escapeHtml(feat.description)}</p>
                    </article>`,
    )
    .join('');

  const stepsHtml = (product.steps || [])
    .map(
      (step) => `
                        <div class="sol-step-card">
                            <span class="sol-step-label">STEP 0${escapeHtml(step.stepNo)}</span>
                            <h4>${escapeHtml(step.title)}</h4>
                            <p>${escapeHtml(step.description)}</p>
                        </div>`,
    )
    .join('');

  const entryLinksHtml = entryLinks
    .map((link) => {
      const targetAttrs = link.external ? ' target="_blank" rel="noopener noreferrer"' : '';
      const arrow = link.external ? ' &#8599;' : '';
      return `
                        <div class="sol-entry-card${link.isPrimary ? ' is-primary' : ''}">
                            <div class="sol-entry-info">
                                <div class="sol-entry-title">${escapeHtml(link.label)}</div>
                                <p class="sol-entry-desc">${escapeHtml(link.description)}</p>
                            </div>
                            <a href="${escapeHtml(link.url)}"${targetAttrs} class="btn btn-sm ${link.isPrimary ? 'btn-primary' : 'btn-outline'}">${escapeHtml(link.buttonText)}${arrow}</a>
                        </div>`;
    })
    .join('');

  const primaryAcc = demoAccounts[0];
  const secondaryAccs = demoAccounts.slice(1);
  const primaryAccHtml = primaryAcc ? renderAccountBox(primaryAcc, ui, true) : '';
  const secondaryAccHtml =
    secondaryAccs.length > 0
      ? `
                        <details class="sol-more-accounts">
                            <summary>${escapeHtml(ui.moreAccountsPrefix)}${secondaryAccs.length}${escapeHtml(ui.moreAccountsSuffix)}</summary>
                            <div class="sol-more-accounts-list">
                                ${secondaryAccs.map((a) => renderAccountBox(a, ui, false)).join('')}
                            </div>
                        </details>`
      : '';

  const quickTryHtml =
    (product.quickTryPoints || []).length > 0
      ? `
                <div class="sol-try-box">
                    <h3 class="sol-try-title">${escapeHtml(ui.quickTryTitle)}</h3>
                    <div class="sol-try-grid">
                        ${product.quickTryPoints
                          .map(
                            (pt) => `
                        <div class="sol-try-card">
                            <div class="sol-try-meta">
                                <span class="sol-try-step">0${escapeHtml(pt.step)}</span>
                                <span class="sol-try-menu">${escapeHtml(pt.menuName)}</span>
                            </div>
                            <h4>${escapeHtml(pt.title)}</h4>
                            <p>${escapeHtml(pt.tip)}</p>
                        </div>`,
                          )
                          .join('')}
                    </div>
                </div>`
      : '';

  const adoptionHtml = (product.adoptionCards || [])
    .map(
      (card) => `
                    <div class="sol-adoption-card">
                        <h3>${escapeHtml(card.title)}</h3>
                        <p>${escapeHtml(card.description)}</p>
                    </div>`,
    )
    .join('');

  const faqsHtml = (product.faqs || [])
    .map(
      (faq, idx) => `
                    <div class="faq-item">
                        <details${idx === 0 ? ' open' : ''}>
                            <summary>${escapeHtml(faq.question)}</summary>
                            <div class="faq-answer">${escapeHtml(faq.answer)}</div>
                        </details>
                    </div>`,
    )
    .join('');

  const relatedHtml = (product.relatedProducts || [])
    .map(
      (rel) => `
                    <a href="/${lang}/solutions/${escapeHtml(rel.id)}.html" class="sol-related-card">
                        <span class="sol-related-cat">${escapeHtml(rel.category)}</span>
                        <h3>${escapeHtml(rel.name)}</h3>
                        <p>${escapeHtml(rel.description)}</p>
                        <span class="sol-related-more">${escapeHtml(ui.learnMore)} &#8594;</span>
                    </a>`,
    )
    .join('');

  const firstRouteIsAscii = /^[A-Za-z0-9._/:-]+$/.test(firstSlide.routeLabel || '');
  const firstDemoAttrs = firstSlide.demoExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
  const firstDemoArrow = firstSlide.demoExternal ? '<span aria-hidden="true">&#8599;</span>' : '<span aria-hidden="true">&#8594;</span>';
  const primaryCtaTarget = primaryCtaIsExternal ? ' target="_blank" rel="noopener noreferrer"' : '';
  const contextStripHtml = renderContextStripHtml(product, topologyNodes, lang, ui);

  const videoPack = PRODUCT_DEMO_VIDEOS[product.id]?.[lang];
  const demoVideosHtml = videoPack
    ? `
                <div style="margin-top: 28px; padding-top: 24px; border-top: 1px solid #e2e8f0;">
                    <div style="display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 14px;">
                        <h3 class="sol-panel-title" style="margin: 0;">${escapeHtml(videoPack.heading)}</h3>
                        <a href="${escapeHtml(videoPack.playlistUrl)}" target="_blank" rel="noopener noreferrer" style="font-size: 13.5px; font-weight: 700; color: #0e7490; text-decoration: none;">${escapeHtml(videoPack.playlistLabel)} &#8599;</a>
                    </div>
                    <div style="display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 18px;">
                        ${videoPack.videos
                          .map(
                            (v) => `
                        <div style="background: #ffffff; border: 1px solid #e2e8f0; border-radius: 12px; overflow: hidden;">
                            <button type="button" class="eta-yt-facade" data-yt-id="${escapeHtml(v.id)}" aria-label="${escapeHtml(v.aria)}" style="position: relative; width: 100%; aspect-ratio: 16 / 9; border: 0; padding: 0; background: #040b0d; cursor: pointer; display: block; overflow: hidden;">
                                <img src="https://i.ytimg.com/vi/${escapeHtml(v.id)}/hqdefault.jpg" alt="${escapeHtml(v.alt)}" loading="lazy" style="width: 100%; height: 100%; object-fit: cover; display: block;">
                                <span aria-hidden="true" style="position: absolute; left: 50%; top: 50%; transform: translate(-50%, -50%); width: 52px; height: 38px; border-radius: 9px; background: rgba(15,23,42,0.88); border: 1.5px solid #34d399; color: #34d399; font-size: 17px; display: inline-flex; align-items: center; justify-content: center;">&#9654;</span>
                            </button>
                            <div style="padding: 12px 14px;">
                                <strong style="display: block; font-size: 14.5px; color: #0f172a; margin-bottom: 4px;">${escapeHtml(v.title)}</strong>
                                <a href="https://youtu.be/${escapeHtml(v.id)}" target="_blank" rel="noopener noreferrer" style="font-size: 13px; color: #0e7490;">${escapeHtml(videoPack.watchLabel)} &#8599;</a>
                            </div>
                        </div>`,
                          )
                          .join('')}
                    </div>
                    <script>
                        document.querySelectorAll('.eta-yt-facade').forEach(function (btn) {
                            btn.addEventListener('click', function () {
                                var id = btn.getAttribute('data-yt-id');
                                if (!id || btn.querySelector('iframe')) return;
                                var iframe = document.createElement('iframe');
                                iframe.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(id) + '?autoplay=1&rel=0';
                                iframe.title = btn.getAttribute('aria-label') || 'Empasy Demo Video';
                                iframe.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
                                iframe.allowFullscreen = true;
                                iframe.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;border:0;';
                                btn.innerHTML = '';
                                btn.appendChild(iframe);
                            });
                        });
                    </script>
                </div>`
    : '';

  const guidePack = PRODUCT_INSIGHT_GUIDES[product.id]?.[lang];
  const insightGuidesHtml = guidePack
    ? `
        <section class="ed-section sol-guides-section" aria-label="${escapeHtml(guidePack.heading)}">
            <div class="container">
                <div class="sol-related-head">
                    <div>
                        <p class="ed-kicker">${escapeHtml(guidePack.kicker)}</p>
                        <h2 class="sol-related-title">${escapeHtml(guidePack.heading)}</h2>
                    </div>
                    <a href="/${lang}/blog/blog.html" class="sol-all-link">${escapeHtml(guidePack.allLabel)} &#8594;</a>
                </div>
                <div class="ed-related-grid">
                    ${guidePack.items
                      .map(
                        (item) => `
                    <a href="${escapeHtml(item.href)}" class="ed-related-card">
                        <span class="ed-related-cat">${escapeHtml(item.cat)}</span>
                        <span class="ed-related-title">${escapeHtml(item.title)}</span>
                        <span class="ed-related-more">${escapeHtml(ui.learnMore)} &#8594;</span>
                    </a>`,
                      )
                      .join('')}
                </div>
            </div>
        </section>`
    : '';

  return `<!DOCTYPE html>
<html lang="${ui.htmlLang}">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${escapeHtml(pageTitle)}</title>
    <meta name="description" content="${escapeHtml(pageDesc)}">
${isSyncEta ? `    <meta name="keywords" content="${escapeHtml(syncEtaKeywordsByLang[lang].join(', '))}">\n` : ''}    <meta name="author" content="${escapeHtml(ui.orgName)}">
    <meta name="robots" content="index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1">
    <link rel="canonical" href="${canonicalUrl}">
    <link rel="alternate" hreflang="ko" href="${koUrl}">
    <link rel="alternate" hreflang="en" href="${enUrl}">
    <link rel="alternate" hreflang="ja" href="${jaUrl}">
    <link rel="alternate" hreflang="x-default" href="${koUrl}">
    <meta property="og:type" content="website">
    <meta property="og:site_name" content="${escapeHtml(ui.siteName)}">
    <meta property="og:locale" content="${ui.ogLocale}">
    <meta property="og:title" content="${escapeHtml(pageTitle)}">
    <meta property="og:description" content="${escapeHtml(pageDesc)}">
    <meta property="og:url" content="${canonicalUrl}">
    <meta property="og:image" content="${ogImageUrl}">
    <meta name="twitter:card" content="summary_large_image">
    <meta name="twitter:title" content="${escapeHtml(pageTitle)}">
    <meta name="twitter:description" content="${escapeHtml(pageDesc)}">
    <meta name="twitter:image" content="${ogImageUrl}">
    <link rel="icon" href="/favicon.ico" type="image/x-icon">
    <link rel="stylesheet" as="style" crossorigin href="https://cdn.jsdelivr.net/gh/orioncactus/pretendard@v1.3.9/dist/web/variable/pretendardvariable.min.css">
    <link rel="stylesheet" href="/assets/css/style.css">
    <script type="application/ld+json">
${escapeJsonLd(softwareJsonLd)}
    </script>
    <script type="application/ld+json">
${escapeJsonLd(breadcrumbJsonLd)}
    </script>
    <script type="application/ld+json">
${escapeJsonLd(faqJsonLd)}
    </script>
</head>
<body class="sol-page">
    {{> ${ui.headerPartial} }}

    <main id="main-content">
        <section class="sol-hero">
            <div class="container">
                <nav class="sol-breadcrumb" aria-label="Breadcrumb">
                    <a href="${ui.homeUrl}">${escapeHtml(ui.homeLabel)}</a>
                    <span aria-hidden="true">/</span>
                    <a href="${ui.solutionsAnchorUrl}">${escapeHtml(ui.solutionsLabel)}</a>
                    <span aria-hidden="true">/</span>
                    <span aria-current="page" class="sol-product-name">${escapeHtml(product.name)}</span>
                </nav>

                <div class="sol-hero-copy">
                    <p class="sol-eyebrow">${escapeHtml(product.categoryLabel)}</p>
                    <h1 class="sol-title">${escapeHtml(lang === 'ko' && KO_BENEFIT_HEADLINES[product.id] ? KO_BENEFIT_HEADLINES[product.id] : product.headline)}</h1>
                    <p class="sol-subtitle">${escapeHtml(product.subheadline)}</p>

                    <div class="sol-actions">
                        <a href="${escapeHtml(primaryCtaHref)}"${primaryCtaTarget} class="btn btn-primary">${escapeHtml(primaryCtaLabel)}</a>
                        <a href="${ui.contactUrl}" class="btn btn-outline">${escapeHtml(ui.contactSales)}</a>
                        <a href="${proposalPdfHref}" target="_blank" rel="noopener noreferrer" class="sol-secondary-link">${escapeHtml(ui.proposalPdfLabel)} &#8599;</a>
                        <a href="${portalProductUrl}" target="_blank" rel="noopener noreferrer" class="sol-secondary-link">${escapeHtml(ui.demoPortalLink)} &#8599;</a>
                    </div>
                </div>

                <div id="screens" class="sol-showcase-wrap" data-sol-showcase data-sol-product="${escapeHtml(product.name)}">
                    <div class="sol-showcase-tabs" role="tablist" aria-label="${escapeHtml(ui.tabsAria)}">${tabsHtml}
                    </div>

                    <div class="sol-showcase-frame">
                        <div class="sol-showcase-bar">
                            <div class="sol-showcase-bar-left">
                                <span class="sol-showcase-title" data-sol-title>${escapeHtml(firstSlide.title)}</span>
                                <span class="sol-showcase-route${firstRouteIsAscii ? ' is-mono' : ''}" data-sol-route>${escapeHtml(firstSlide.routeLabel)}</span>
                            </div>
                            <div class="sol-showcase-bar-actions">
                                <button type="button" class="sol-zoom-btn" data-sol-zoom aria-label="${escapeHtml(ui.zoomAria)}">${escapeHtml(ui.zoom)}</button>
                                <a href="${escapeHtml(firstSlide.demoUrl)}"${firstDemoAttrs} class="sol-demo-link" data-sol-demo-link>
                                    <span class="sol-link-desktop">${escapeHtml(ui.openLiveDesktop)}</span>
                                    <span class="sol-link-mobile">${escapeHtml(ui.openLiveMobile)}</span>
                                    ${firstDemoArrow}
                                </a>
                            </div>
                        </div>

                        <div class="sol-showcase-viewport">
                            <button type="button" class="sol-img-btn" data-sol-img-btn aria-label="${escapeHtml(product.name)} ${escapeHtml(firstSlide.title)}">
                                <img src="${escapeHtml(firstSlide.imgSrc)}" alt="${escapeHtml(product.name)} - ${escapeHtml(firstSlide.title)}" class="sol-showcase-img" loading="eager" data-sol-img>
                            </button>
                        </div>
                    </div>

                    <p class="sol-showcase-caption" data-sol-caption>${escapeHtml(firstSlide.summary)}</p>
                </div>${contextStripHtml}
            </div>
        </section>

        <section class="ed-section ed-section-tinted">
            <div class="container">
                <div class="ed-head">
                    <p class="ed-kicker">${escapeHtml(ui.beforeAfterKicker)}</p>
                    <h2 class="ed-title">${escapeHtml(ui.beforeAfterTitle)}</h2>
                    <p class="ed-desc">${escapeHtml(product.summary)}</p>
                </div>

                <div class="sol-compare-grid">
                    <div class="sol-compare-card is-before">
                        <h3>${escapeHtml(product.vsLegacyTitle)}</h3>
                        <ul>${legacyItemsHtml}
                        </ul>
                    </div>

                    <div class="sol-compare-card is-after">
                        <h3>${escapeHtml(product.vsAfterTitle)}</h3>
                        <ul>${afterItemsHtml}
                        </ul>
                    </div>
                </div>
            </div>
        </section>

        <section id="features" class="ed-section">
            <div class="container">
                <div class="ed-head">
                    <p class="ed-kicker">${escapeHtml(ui.featuresKicker)}</p>
                    <h2 class="ed-title">${escapeHtml(buildWhatYouCanDo(lang, ui, product))}</h2>
                </div>

                <div class="sol-features-grid">${featuresHtml}
                </div>

                <div class="sol-steps-block">
                    <h3 class="sol-sub-heading">${escapeHtml(ui.stepsHeading)}</h3>
                    <div class="sol-steps-grid">${stepsHtml}
                    </div>
                </div>
            </div>
        </section>

        <section id="demo" class="ed-section ed-section-tinted">
            <div class="container">
                <div class="ed-head">
                    <p class="ed-kicker">${escapeHtml(ui.demoKicker)}</p>
                    <h2 class="ed-title">${escapeHtml(ui.demoTitle)}</h2>
                    <p class="ed-desc">${escapeHtml(product.resetNotice)}</p>
                </div>

                <div class="sol-demo-grid">
                    <div class="sol-demo-panel">
                        <h3 class="sol-panel-title">${escapeHtml(ui.step1Title)}</h3>
                        <div class="sol-entry-stack">${entryLinksHtml}
                        </div>
                    </div>

                    <div class="sol-demo-panel">
                        <h3 class="sol-panel-title">${escapeHtml(ui.step2Title)}</h3>${primaryAccHtml}${secondaryAccHtml}
                    </div>
                </div>${quickTryHtml}${demoVideosHtml}
            </div>
        </section>

        <section id="faq" class="ed-section">
            <div class="container">
                <div class="ed-head">
                    <p class="ed-kicker">${escapeHtml(ui.adoptionKicker)}</p>
                    <h2 class="ed-title">${escapeHtml(ui.adoptionTitle)}</h2>
                    <p class="ed-desc">${escapeHtml(ui.adoptionDesc)}</p>
                </div>

                <div class="sol-adoption-grid">${adoptionHtml}
                </div>

                <div class="sol-faq-block">
                    <h3 class="sol-sub-heading">${escapeHtml(ui.faqHeading)}</h3>
                    <div class="sol-faq-list">${faqsHtml}
                    </div>
                </div>

                <div class="ed-doc-callout sol-tech-callout">
                    <p>${escapeHtml(ui.techDocBannerText)}</p>
                    <a href="${escapeHtml(product.docUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">${escapeHtml(ui.techDocBannerLink)} &#8599;</a>
                </div>
            </div>
        </section>${insightGuidesHtml}

        <section class="ed-section ed-section-tinted sol-related-section">
            <div class="container">
                <div class="sol-related-head">
                    <div>
                        <p class="ed-kicker">${escapeHtml(ui.relatedKicker)}</p>
                        <h2 class="sol-related-title">${escapeHtml(buildFrequentlyPaired(lang, ui, product))}</h2>
                    </div>
                    <a href="${ui.solutionsAnchorUrl}" class="sol-all-link">${escapeHtml(ui.viewAllSolutions)} &#8594;</a>
                </div>

                <div class="sol-related-grid">${relatedHtml}
                </div>
            </div>
        </section>
    </main>

    {{> ${ui.footerPartial} }}

    <div id="sol-lightbox" class="sol-lightbox" role="dialog" aria-modal="true" aria-label="${escapeHtml(product.name)}">
        <div class="sol-lightbox-bar">
            <span id="sol-lightbox-title" class="sol-lightbox-title">${escapeHtml(firstSlide.title)}</span>
            <button type="button" id="sol-lightbox-close" class="sol-lightbox-close" aria-label="${escapeHtml(ui.closeZoomAria)}">${escapeHtml(ui.close)}</button>
        </div>
        <div class="sol-lightbox-stage">
            <img id="sol-lightbox-img" src="${escapeHtml(firstSlide.imgSrc)}" alt="${escapeHtml(product.name)}" class="sol-lightbox-img">
        </div>
        <p class="sol-lightbox-hint">${escapeHtml(ui.lightboxHint)}</p>
    </div>

    <div id="sol-copy-toast" class="sol-copy-toast" role="status" aria-live="polite" aria-atomic="true"></div>

    <script type="module" src="/assets/js/solution-page.js"></script>
</body>
</html>
`;
}

let generatedCount = 0;

for (const lang of LOCALES) {
  const { productMap, topologyNodes } = loadCatalogByLocale(lang);
  const outDir = resolve(empasyRoot, lang, 'solutions');
  mkdirSync(outDir, { recursive: true });

  for (const productMeta of PRODUCTS) {
    const productData = loadHomepageProductData(productMeta.id, lang);
    const catalogProduct = productMap.get(productMeta.id);
    const html = buildPageHtml(productMeta, productData, catalogProduct, topologyNodes, lang);
    const outPath = resolve(outDir, `${productMeta.id}.html`);
    writeFileSync(outPath, html, 'utf-8');
    generatedCount += 1;
  }
}

console.log(`[generate-solution-pages] Generated ${generatedCount} localized solution pages in sites/empasy.io/{ko,en,ja}/solutions/`);
