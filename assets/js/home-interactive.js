/**
 * Generic DOM-driven controller for the Empasy landing pages (KO / EN / JA).
 * Reads localized copy and matching metadata from #ed-landing-data JSON in the page.
 */
(function () {
  function initLandingInteractive() {
    var configEl = document.getElementById('ed-landing-data');
    var config = null;
    if (configEl) {
      try {
        config = JSON.parse(configEl.textContent || '{}');
      } catch (err) {
        console.error('Failed to parse landing configuration:', err);
      }
    }

    // 1. Hero Screen Preview Tabs & Visual Callout Pills (+ live product flow video loop)
    var previewTitle = document.getElementById('preview-title');
    var previewLink = document.getElementById('preview-link');
    var previewImg = document.getElementById('preview-img');
    var previewVideo = document.getElementById('preview-video');
    var previewZoom = document.getElementById('preview-zoom-btn');
    var previewCaption = document.getElementById('preview-caption');
    var previewCallout = document.getElementById('preview-callout');
    var previewMap = config && config.previews ? config.previews : null;

    var reduceMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var saveData = !!(navigator.connection && navigator.connection.saveData);
    var heroAutoplay = !!previewVideo && !reduceMotion && !saveData;
    var heroInView = false;

    function playHeroVideo() {
      if (!previewVideo || previewVideo.hidden || !heroAutoplay || !heroInView) return;
      if (previewVideo.preload !== 'auto') previewVideo.preload = 'auto';
      var playing = previewVideo.play();
      if (playing && typeof playing.catch === 'function') {
        playing.catch(function (err) {
          // Autoplay blocked by browser policy: expose native controls so the visitor can start it manually.
          // AbortError (pause() interrupting play() on quick tab switch / scroll-out) is expected and ignored.
          if (err && err.name === 'NotAllowedError') previewVideo.controls = true;
        });
      }
    }

    if (previewVideo) {
      if (!heroAutoplay) {
        previewVideo.controls = true;
      } else {
        // Markup ships with native controls as a no-JS fallback; remove them when we drive autoplay.
        previewVideo.controls = false;
        if ('IntersectionObserver' in window) {
          new IntersectionObserver(function (entries) {
            entries.forEach(function (entry) {
              heroInView = entry.isIntersecting;
              if (heroInView) playHeroVideo();
              else previewVideo.pause();
            });
          }, { threshold: 0.25 }).observe(previewVideo);
        } else {
          heroInView = true;
          playHeroVideo();
        }
      }
    }

    function showPreviewMedia(item) {
      var isVideo = !!(item.video && previewVideo);
      if (previewVideo) {
        previewVideo.hidden = !isVideo;
        if (isVideo) playHeroVideo();
        else previewVideo.pause();
      }
      if (previewImg) {
        previewImg.hidden = isVideo;
        if (!isVideo) {
          previewImg.setAttribute('src', item.img);
          previewImg.setAttribute('alt', item.title);
        }
      }
      if (previewZoom) previewZoom.hidden = isVideo;
    }

    function renderCallouts(list) {
      if (!previewCallout || !Array.isArray(list)) return;
      previewCallout.innerHTML = '';
      list.forEach(function (text) {
        var pill = document.createElement('span');
        pill.className = 'ed-callout-pill';
        var dot = document.createElement('span');
        dot.className = 'ed-callout-dot';
        dot.setAttribute('aria-hidden', 'true');
        var label = document.createElement('span');
        label.textContent = text;
        pill.appendChild(dot);
        pill.appendChild(label);
        previewCallout.appendChild(pill);
      });
    }

    document.querySelectorAll('[data-preview]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var key = btn.getAttribute('data-preview');
        var item = previewMap && previewMap[key];
        if (!item) return;
        document.querySelectorAll('[data-preview]').forEach(function (b) {
          b.classList.remove('active');
          b.setAttribute('aria-selected', 'false');
        });
        btn.classList.add('active');
        btn.setAttribute('aria-selected', 'true');
        if (previewTitle) previewTitle.textContent = item.title;
        if (previewLink) previewLink.setAttribute('href', item.link);
        showPreviewMedia(item);
        if (previewCaption) previewCaption.textContent = item.caption;
        if (item.callouts) renderCallouts(item.callouts);
      });
    });

    // 1-b. Official video cards: click-to-load facades (YouTube no-cookie embed or self-hosted MP4).
    //      The <button> facade is replaced by a non-interactive wrapper so the player is not nested in a button.
    document.querySelectorAll('#official-videos .emp-yt-facade').forEach(function (btn) {
      btn.addEventListener('click', function () {
        var ytId = btn.getAttribute('data-yt-id');
        var videoSrc = btn.getAttribute('data-video-src');
        var label = btn.getAttribute('aria-label') || 'Empasy Official Video';
        var media;
        if (ytId) {
          media = document.createElement('iframe');
          media.src = 'https://www.youtube-nocookie.com/embed/' + encodeURIComponent(ytId) + '?autoplay=1&rel=0';
          media.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
          media.allowFullscreen = true;
        } else if (videoSrc) {
          media = document.createElement('video');
          media.src = videoSrc;
          media.poster = btn.getAttribute('data-video-poster') || '';
          media.controls = true;
          media.playsInline = true;
          media.preload = 'auto';
        } else {
          return;
        }
        media.title = label;
        media.setAttribute('aria-label', label);
        var wrap = document.createElement('div');
        wrap.className = 'emp-yt-facade is-playing';
        wrap.appendChild(media);
        btn.replaceWith(wrap);
        media.setAttribute('tabindex', '-1');
        media.focus();
        if (media.tagName === 'VIDEO') {
          var started = media.play();
          if (started && typeof started.catch === 'function') {
            started.catch(function (err) {
              // Native controls stay visible, so the visitor can start playback manually if the browser refuses.
              if (err && err.name !== 'NotAllowedError' && err.name !== 'AbortError') console.error('Brand film playback failed:', err);
            });
          }
        }
      });
    });

    // 1-c. 3-Pillar Solutions Showcase Tabs + #architecture auto-open
    function activatePillarTab(key) {
      document.querySelectorAll('[data-pillar-tab]').forEach(function (b) {
        var active = b.getAttribute('data-pillar-tab') === key;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      document.querySelectorAll('[data-pillar-pane]').forEach(function (pane) {
        pane.classList.toggle('is-active', pane.getAttribute('data-pillar-pane') === key);
      });
    }
    document.querySelectorAll('[data-pillar-tab]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activatePillarTab(btn.getAttribute('data-pillar-tab'));
      });
    });
    function openArchitectureIfTargeted() {
      if (window.location.hash === '#architecture') {
        var archDetails = document.getElementById('architecture');
        if (archDetails && archDetails.tagName === 'DETAILS') {
          archDetails.open = true;
        }
      }
    }
    openArchitectureIfTargeted();
    window.addEventListener('hashchange', openArchitectureIfTargeted);

    // 2. Extension Module Category Tabs (All + Filtered)
    function activateExtTab(key) {
      var targetBtn = document.querySelector('[data-ext="' + key + '"]');
      if (!targetBtn) return;
      document.querySelectorAll('[data-ext]').forEach(function (b) {
        var active = b.getAttribute('data-ext') === key;
        b.classList.toggle('active', active);
        b.setAttribute('aria-selected', active ? 'true' : 'false');
      });
      var unifiedCards = document.querySelectorAll('[data-ext-unified-grid] [data-ext-cat]');
      if (unifiedCards.length > 0) {
        unifiedCards.forEach(function (card) {
          var show = key === 'all' || card.getAttribute('data-ext-cat') === key;
          card.classList.toggle('is-hidden', !show);
        });
      } else {
        document.querySelectorAll('[data-ext-pane]').forEach(function (pane) {
          pane.classList.toggle('active', pane.getAttribute('data-ext-pane') === key);
        });
      }
    }

    document.querySelectorAll('[data-ext]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        activateExtTab(btn.getAttribute('data-ext'));
      });
    });

    // Role cards that jump directly to a specific extension module tab
    document.querySelectorAll('[data-jump-ext]').forEach(function (link) {
      link.addEventListener('click', function () {
        var extKey = link.getAttribute('data-jump-ext');
        if (extKey) activateExtTab(extKey);
      });
    });

    // 2-2. Interactive Architecture Product Map
    var archBoard = document.querySelector('[data-emp-arch]');
    if (archBoard) {
      var archNodes = Array.prototype.slice.call(archBoard.querySelectorAll('[data-arch-node]'));
      var nodeMap = {};
      archNodes.forEach(function (el) {
        var id = el.getAttribute('data-arch-node');
        if (id) nodeMap[id] = el;
      });

      var insThumbLink = archBoard.querySelector('[data-arch-ins-thumb-link]');
      var insImg = archBoard.querySelector('[data-arch-ins-img]');
      var insBadge = archBoard.querySelector('[data-arch-ins-badge]');
      var insName = archBoard.querySelector('[data-arch-ins-name]');
      var insDesc = archBoard.querySelector('[data-arch-ins-desc]');
      var insRel = archBoard.querySelector('[data-arch-ins-rel]');
      var insSite = archBoard.querySelector('[data-arch-ins-site]');
      var insDemo = archBoard.querySelector('[data-arch-ins-demo]');
      var insContact = archBoard.querySelector('[data-arch-ins-contact]');
      var foundationTrigger = archBoard.querySelector('[data-arch-foundation-trigger]');
      var foundationNode = archNodes.find(function (el) {
        return el.getAttribute('data-arch-foundation') === 'true';
      });
      var extWrap = archBoard.querySelector('[data-arch-ext-wrap]');
      var extToggle = archBoard.querySelector('[data-arch-ext-toggle]');

      function setMobileExtOpen(open) {
        if (!extWrap || !extToggle) return;
        extWrap.classList.toggle('is-mobile-expanded', open);
        extToggle.setAttribute('aria-expanded', open ? 'true' : 'false');
        var nextLabel = open
          ? extToggle.getAttribute('data-label-collapse')
          : extToggle.getAttribute('data-label-expand');
        if (nextLabel) extToggle.textContent = nextLabel;
      }

      if (extToggle) {
        extToggle.addEventListener('click', function () {
          var isOpen = extWrap && extWrap.classList.contains('is-mobile-expanded');
          setMobileExtOpen(!isOpen);
        });
      }

      function selectArchNode(productId) {
        var target = nodeMap[productId];
        if (!target) return;
        if (target.classList.contains('emp-arch-node-ext')) {
          setMobileExtOpen(true);
        }
        var isHub = target.getAttribute('data-arch-hub') === 'true';
        var connectedIds = (target.getAttribute('data-arch-connected') || '')
          .split(',')
          .map(function (s) { return s.trim(); })
          .filter(Boolean);
        var relatedSet = {};
        if (!isHub) {
          connectedIds.forEach(function (cid) { relatedSet[cid] = true; });
        }

        archNodes.forEach(function (el) {
          var id = el.getAttribute('data-arch-node');
          var selected = id === productId;
          var related = !selected && Boolean(relatedSet[id]);
          el.classList.toggle('is-selected', selected);
          el.classList.toggle('is-related', related);
          var selectBtn = el.querySelector('[data-arch-select]');
          if (selectBtn) {
            selectBtn.setAttribute('aria-pressed', selected ? 'true' : 'false');
          } else {
            el.setAttribute('aria-pressed', selected ? 'true' : 'false');
          }

          var stem = archBoard.querySelector('[data-arch-stem="' + id + '"]');
          if (stem) {
            stem.classList.toggle('is-lit', isHub || selected || related);
          }
        });

        archBoard.querySelectorAll('[data-arch-group]').forEach(function (grp) {
          var grpKey = grp.getAttribute('data-arch-group');
          var hasLit = Boolean(
            grp.querySelector('[data-arch-node].is-selected, [data-arch-node].is-related')
          ) || isHub;
          grp.classList.toggle('has-active', hasLit);
          var gStem = archBoard.querySelector('[data-arch-group-stem="' + grpKey + '"]');
          if (gStem) gStem.classList.toggle('is-lit', hasLit);
        });

        if (foundationTrigger && foundationNode) {
          foundationTrigger.classList.toggle(
            'is-selected',
            foundationNode.getAttribute('data-arch-node') === productId
          );
        }

        var name = target.getAttribute('data-arch-name') || '';
        var badge = target.getAttribute('data-arch-badge') || '';
        var desc = target.getAttribute('data-arch-desc') || '';
        var site = target.getAttribute('data-arch-site') || '';
        var demo = target.getAttribute('data-arch-demo') || '';
        var contact = target.getAttribute('data-arch-contact') || '';
        var img = target.getAttribute('data-arch-img') || '';
        var hubNote = target.getAttribute('data-arch-hub-note') || '';

        if (insBadge) insBadge.textContent = badge;
        if (insName) insName.textContent = name;
        if (insDesc) insDesc.textContent = desc;
        if (insSite && site) insSite.setAttribute('href', site);
        if (insThumbLink && site) insThumbLink.setAttribute('href', site);
        if (insDemo && demo) insDemo.setAttribute('href', demo);
        if (insContact && contact) insContact.setAttribute('href', contact);
        if (insImg && img) {
          insImg.setAttribute('src', img);
          insImg.setAttribute('alt', name);
        }

        if (insRel) {
          insRel.innerHTML = '';
          if (isHub && hubNote) {
            var noteEl = document.createElement('span');
            noteEl.className = 'emp-arch-hub-note';
            noteEl.textContent = hubNote;
            insRel.appendChild(noteEl);
          } else {
            connectedIds.forEach(function (cid) {
              var relEl = nodeMap[cid];
              if (!relEl) return;
              var chip = document.createElement('button');
              chip.type = 'button';
              chip.className = 'emp-arch-rel-chip';
              chip.textContent = relEl.getAttribute('data-arch-name') || cid;
              chip.addEventListener('click', function () {
                selectArchNode(cid);
              });
              insRel.appendChild(chip);
            });
          }
        }
      }

      archNodes.forEach(function (el) {
        var id = el.getAttribute('data-arch-node');
        if (!id) return;
        var selectBtn = el.querySelector('[data-arch-select]');
        if (selectBtn) {
          selectBtn.addEventListener('click', function () {
            selectArchNode(id);
          });
        } else {
          el.addEventListener('click', function () {
            selectArchNode(id);
          });
          el.addEventListener('keydown', function (e) {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              selectArchNode(id);
            }
          });
        }
      });

      if (foundationTrigger && foundationNode) {
        foundationTrigger.addEventListener('click', function () {
          var fid = foundationNode.getAttribute('data-arch-node');
          if (fid) selectArchNode(fid);
        });
      }
    }

    // 3. Interactive Solution Finder (Dynamic 3-Factor Capability Scoring + Optional SyncVerse Advisor API)
    var finderRoot = document.getElementById('ed-finder-app');
    if (finderRoot && config && config.finder) {
      var finderCfg = config.finder;
      var state = { step: 1, goal: '', audience: '', deploy: '' };
      var htmlLang = (document.documentElement.lang || 'ko').toLowerCase();
      var activeLocale = htmlLang.indexOf('en') === 0 ? 'en' : (htmlLang.indexOf('ja') === 0 ? 'ja' : 'ko');
      var catalogPromise = null;
      var renderSeq = 0;

      var stepPills = finderRoot.querySelectorAll('[data-finder-step-btn]');
      var panes = finderRoot.querySelectorAll('[data-finder-pane]');
      var resetBtn = finderRoot.querySelector('[data-finder-reset]');

      function getAdvisorEndpoint() {
        var winUrl = (typeof window !== 'undefined' && typeof window.__EMPASY_ADVISOR_API__ === 'string')
          ? window.__EMPASY_ADVISOR_API__.trim()
          : '';
        var envUrl = (import.meta.env && typeof import.meta.env.VITE_ADVISOR_API_URL === 'string')
          ? import.meta.env.VITE_ADVISOR_API_URL.trim()
          : '';
        return winUrl || envUrl || '';
      }

      function loadCapabilityCatalog() {
        if (!catalogPromise) {
          var catalogUrl = finderCfg.catalogUrl || '/data/solution-finder-catalog.json';
          catalogPromise = fetch(catalogUrl)
            .then(function (resp) {
              if (!resp.ok) throw new Error('Catalog HTTP ' + resp.status);
              return resp.json();
            })
            .catch(function (err) {
              console.warn('Solution Finder catalog load failed:', err);
              catalogPromise = null;
              return null;
            });
        }
        return catalogPromise;
      }

      function formatTemplate(tpl, vars) {
        return String(tpl || '').replace(/\{(\w+)\}/g, function (_, key) {
          return Object.prototype.hasOwnProperty.call(vars, key) ? String(vars[key]) : '';
        });
      }

      function computeCapabilityScore(product, current) {
        var w = product.weights || {};
        var gScore = (w.goal && typeof w.goal[current.goal] === 'number') ? w.goal[current.goal] : 0;
        var aScore = (w.audience && typeof w.audience[current.audience] === 'number') ? w.audience[current.audience] : 0;
        var dScore = (w.deploy && typeof w.deploy[current.deploy] === 'number') ? w.deploy[current.deploy] : 0;
        return gScore * 3 + aScore * 2 + dScore * 2;
      }

      function scoreCatalogRecommendation(catalog, current, locale) {
        if (!catalog || !Array.isArray(catalog.products) || catalog.products.length < 2) {
          return null;
        }
        var ranked = catalog.products
          .map(function (prod) {
            return { product: prod, score: computeCapabilityScore(prod, current) };
          })
          .sort(function (a, b) { return b.score - a.score; });

        var primaryEntry = ranked[0];
        var primary = primaryEntry.product;
        var pSynergies = primary.synergies || {};

        var secondaryRanked = ranked
          .slice(1)
          .map(function (entry) {
            var cand = entry.product;
            var cSynergies = cand.synergies || {};
            var synBonus = (pSynergies[cand.id] || 0) * 2 + (cSynergies[primary.id] || 0);
            return { product: cand, pairScore: entry.score + synBonus };
          })
          .sort(function (a, b) { return b.pairScore - a.pairScore; });

        var secondary = secondaryRanked[0].product;
        var pCopy = (primary.i18n && (primary.i18n[locale] || primary.i18n.ko)) || {};
        var sCopy = (secondary.i18n && (secondary.i18n[locale] || secondary.i18n.ko)) || {};
        var tpl = (catalog.templates && (catalog.templates[locale] || catalog.templates.ko)) || {};
        var demoBase = (catalog.demoBaseUrls && (catalog.demoBaseUrls[locale] || catalog.demoBaseUrls.ko)) || 'https://demo.empasy.io';

        var vars = {
          primaryCode: primary.code,
          primaryTitle: pCopy.title || primary.code,
          secondaryCode: secondary.code,
          secondaryTitle: sCopy.title || secondary.code
        };

        var topics = [];
        [primary.topicKey, secondary.topicKey].forEach(function (tk) {
          if (tk && topics.indexOf(tk) === -1) topics.push(tk);
        });

        return {
          title: formatTemplate(tpl.title, vars),
          summary: formatTemplate(tpl.summary, vars),
          primaryTitle: vars.primaryTitle,
          primaryCode: primary.code,
          primaryDesc: pCopy.desc || '',
          secondaryTitle: vars.secondaryTitle,
          secondaryCode: secondary.code,
          secondaryDesc: sCopy.desc || '',
          topicKey: topics.join(','),
          demoUrl: demoBase.replace(/\/$/, '') + '/products/' + encodeURIComponent(primary.demoSlug || primary.id) + '/'
        };
      }

      function queryLiveAdvisor(endpoint, current, locale) {
        var controller = typeof AbortController === 'function' ? new AbortController() : null;
        var timer = controller ? window.setTimeout(function () { controller.abort(); }, 4000) : null;
        return fetch(endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            goal: current.goal,
            audience: current.audience,
            deploy: current.deploy,
            locale: locale
          }),
          signal: controller ? controller.signal : undefined
        })
          .then(function (resp) {
            if (!resp.ok) throw new Error('Advisor HTTP ' + resp.status);
            return resp.json();
          })
          .then(function (data) {
            if (!data || !data.primaryCode || !data.secondaryCode || !data.title) {
              throw new Error('Advisor returned incomplete recommendation schema');
            }
            return data;
          })
          .catch(function (err) {
            console.warn('Optional SyncVerse Advisor API unavailable; falling back to capability scoring:', err);
            return null;
          })
          .finally(function () {
            if (timer) window.clearTimeout(timer);
          });
      }

      function showFinderStep(stepNum) {
        state.step = stepNum;
        panes.forEach(function (pane) {
          var pNum = Number(pane.getAttribute('data-finder-pane'));
          pane.classList.toggle('is-active', pNum === stepNum);
        });
        stepPills.forEach(function (pill) {
          var pNum = Number(pill.getAttribute('data-finder-step-btn'));
          var isDone =
            (pNum === 1 && Boolean(state.goal)) ||
            (pNum === 2 && Boolean(state.audience)) ||
            (pNum === 3 && Boolean(state.deploy));
          pill.classList.toggle('is-active', pNum === stepNum);
          pill.classList.toggle('is-done', isDone && pNum !== stepNum);
          var canClick = pNum === 1 || (pNum === 2 && Boolean(state.goal)) || (pNum === 3 && Boolean(state.audience));
          pill.disabled = !canClick;
        });
      }

      function applyFinderRecommendation(rec) {
        if (!rec) return;

        var titleEl = finderRoot.querySelector('[data-result-title]');
        var descEl = finderRoot.querySelector('[data-result-desc]');
        var pNameEl = finderRoot.querySelector('[data-primary-name]');
        var pCodeEl = finderRoot.querySelector('[data-primary-code]');
        var pDescEl = finderRoot.querySelector('[data-primary-desc]');
        var sNameEl = finderRoot.querySelector('[data-secondary-name]');
        var sCodeEl = finderRoot.querySelector('[data-secondary-code]');
        var sDescEl = finderRoot.querySelector('[data-secondary-desc]');
        var noteEl = finderRoot.querySelector('[data-result-note]');
        var contactBtn = finderRoot.querySelector('[data-result-contact]');
        var demoBtn = finderRoot.querySelector('[data-result-demo]');

        if (titleEl) titleEl.textContent = rec.title;
        if (descEl) descEl.textContent = rec.summary;
        if (pNameEl) pNameEl.textContent = rec.primaryTitle;
        if (pCodeEl) pCodeEl.textContent = rec.primaryCode;
        if (pDescEl) pDescEl.textContent = rec.primaryDesc;
        if (sNameEl) sNameEl.textContent = rec.secondaryTitle;
        if (sCodeEl) sCodeEl.textContent = rec.secondaryCode;
        if (sDescEl) sDescEl.textContent = rec.secondaryDesc;

        var audienceNote = (finderCfg.audienceNotes && finderCfg.audienceNotes[state.audience]) || '';
        var deployNote = (finderCfg.deployNotes && finderCfg.deployNotes[state.deploy]) || '';
        if (noteEl) {
          noteEl.textContent = rec.note || [audienceNote, deployNote].filter(Boolean).join(' ');
        }

        if (contactBtn) {
          var params = new URLSearchParams();
          if (rec.topicKey) params.set('topics', rec.topicKey);
          params.set('rec', rec.primaryCode + ' + ' + rec.secondaryCode);
          if (state.deploy === 'onprem') params.set('onprem', '1');
          contactBtn.setAttribute('href', finderCfg.contactUrl + '?' + params.toString());
        }

        if (demoBtn && rec.demoUrl) {
          demoBtn.setAttribute('href', rec.demoUrl);
        }

        showFinderStep(4);
      }

      async function renderFinderResult() {
        var seq = ++renderSeq;
        var snapshot = { goal: state.goal, audience: state.audience, deploy: state.deploy };
        var rec = null;

        var advisorEndpoint = getAdvisorEndpoint();
        if (advisorEndpoint) {
          rec = await queryLiveAdvisor(advisorEndpoint, snapshot, activeLocale);
        }
        if (!rec) {
          var catalog = await loadCapabilityCatalog();
          rec = scoreCatalogRecommendation(catalog, snapshot, activeLocale);
        }
        if (!rec && finderCfg.results) {
          rec = finderCfg.results[snapshot.goal] || null;
        }
        if (seq !== renderSeq) return;
        applyFinderRecommendation(rec);
      }

      finderRoot.querySelectorAll('[data-finder-choice]').forEach(function (btn) {
        btn.addEventListener('click', function () {
          var field = btn.getAttribute('data-finder-field');
          var val = btn.getAttribute('data-finder-choice');
          if (!field || !val) return;
          state[field] = val;

          finderRoot.querySelectorAll('[data-finder-field="' + field + '"]').forEach(function (b) {
            b.classList.toggle('is-selected', b === btn);
          });

          if (field === 'goal') {
            loadCapabilityCatalog();
            showFinderStep(2);
          } else if (field === 'audience') {
            showFinderStep(3);
          } else if (field === 'deploy') {
            renderFinderResult();
          }
        });
      });

      stepPills.forEach(function (pill) {
        pill.addEventListener('click', function () {
          var target = Number(pill.getAttribute('data-finder-step-btn'));
          if (target >= 1 && target <= 3) {
            showFinderStep(target);
          }
        });
      });

      if (resetBtn) {
        resetBtn.addEventListener('click', function () {
          renderSeq += 1;
          state = { step: 1, goal: '', audience: '', deploy: '' };
          finderRoot.querySelectorAll('[data-finder-choice]').forEach(function (b) {
            b.classList.remove('is-selected');
          });
          showFinderStep(1);
        });
      }

      showFinderStep(1);
    }

    // 4. Screenshot Zoom Lightbox
    var lightbox = document.getElementById('emp-lightbox');
    var lightboxImg = document.getElementById('emp-lightbox-img');
    var lightboxTitle = document.getElementById('emp-lightbox-title');
    var lightboxClose = document.getElementById('emp-lightbox-close');

    function openLightbox(src, title) {
      if (!lightbox || !lightboxImg || !src) return;
      lightboxImg.removeAttribute('hidden');
      lightboxImg.setAttribute('src', src);
      lightboxImg.setAttribute('alt', title || '');
      if (lightboxTitle) lightboxTitle.textContent = title || '';
      lightbox.classList.add('is-open');
      document.body.style.overflow = 'hidden';
    }

    function closeLightbox() {
      if (!lightbox) return;
      lightbox.classList.remove('is-open');
      document.body.style.overflow = '';
    }

    var previewZoomBtn = document.getElementById('preview-zoom-btn');
    if (previewImg) {
      previewImg.addEventListener('click', function () {
        openLightbox(previewImg.getAttribute('src'), previewTitle ? previewTitle.textContent : previewImg.getAttribute('alt'));
      });
    }
    if (previewZoomBtn && previewImg) {
      previewZoomBtn.addEventListener('click', function () {
        openLightbox(previewImg.getAttribute('src'), previewTitle ? previewTitle.textContent : previewImg.getAttribute('alt'));
      });
    }
    document.querySelectorAll('.ed-flagship-thumb img, .emp-sol-thumb img').forEach(function (img) {
      img.addEventListener('click', function () {
        openLightbox(img.getAttribute('src'), img.getAttribute('alt'));
      });
    });
    if (lightboxClose) lightboxClose.addEventListener('click', closeLightbox);
    if (lightbox) {
      lightbox.addEventListener('click', function (e) {
        if (e.target === lightbox) closeLightbox();
      });
    }
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && lightbox && lightbox.classList.contains('is-open')) {
        closeLightbox();
      }
    });

    // 5. Cookie Consent Banner
    var consentKey = 'empasy_cookie_consent';
    var banner = document.getElementById('emp-cookie-banner');
    var btnAccept = document.getElementById('emp-cookie-accept');
    var btnEssential = document.getElementById('emp-cookie-essential');
    if (banner) {
      var memoryConsent = null;
      var readStoredConsent = function () {
        try {
          return window.localStorage.getItem(consentKey);
        } catch (err) {
          console.warn('localStorage unavailable when reading cookie consent:', err);
          try {
            return window.sessionStorage.getItem(consentKey);
          } catch (sessionErr) {
            console.warn('sessionStorage unavailable when reading cookie consent:', sessionErr);
            return memoryConsent;
          }
        }
      };
      var writeStoredConsent = function (status) {
        memoryConsent = status;
        try {
          window.localStorage.setItem(consentKey, status);
        } catch (err) {
          console.warn('localStorage unavailable when saving cookie consent:', err);
          try {
            window.sessionStorage.setItem(consentKey, status);
          } catch (sessionErr) {
            console.warn('sessionStorage unavailable when saving cookie consent:', sessionErr);
          }
        }
      };
      var saved = readStoredConsent();
      if (!saved) {
        banner.style.display = 'block';
      }
      function applyConsent(status) {
        writeStoredConsent(status);
        if (typeof window.gtag === 'function') {
          var granted = status === 'granted' ? 'granted' : 'denied';
          window.gtag('consent', 'update', {
            analytics_storage: granted,
            ad_storage: granted,
            ad_user_data: granted,
            ad_personalization: granted
          });
        }
        banner.style.display = 'none';
      }
      if (btnAccept) btnAccept.addEventListener('click', function () { applyConsent('granted'); });
      if (btnEssential) btnEssential.addEventListener('click', function () { applyConsent('denied'); });
    }
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initLandingInteractive);
  } else {
    initLandingInteractive();
  }
})();
