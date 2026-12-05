(function () {
  const products = window.AB_FOODS_PRODUCTS || [];
  const PAGE_SIZE = 8;

  const state = {
    category: "all",
    tags: new Set(),
    minPrice: 0,
    maxPrice: 2000,
    search: "",
    sort: "default",
    page: 1,
    selectedVariants: {}, // productId -> variantIndex
    cart: [] // { productId, variantIndex, qty }
  };

  // Initialize default variant selection
  products.forEach((p) => {
    state.selectedVariants[p.id] = 0;
  });

  // Load saved cart
  try {
    const saved = JSON.parse(localStorage.getItem("ab_foods_cart") || "[]");
    if (Array.isArray(saved)) state.cart = saved;
  } catch (_) {}

  const els = {
    announcementBar: document.getElementById("announcementBar"),
    closeAnnouncement: document.getElementById("closeAnnouncement"),
    rotatingNotice: document.getElementById("rotatingNotice"),
    searchForm: document.getElementById("searchForm"),
    searchInput: document.getElementById("searchInput"),
    searchClearBtn: document.getElementById("searchClearBtn"),
    searchDropdown: document.getElementById("searchDropdown"),
    browseCatBtn: document.getElementById("browseCatBtn"),
    categoryDropdownMenu: document.getElementById("categoryDropdownMenu"),
    categoryRadios: document.getElementById("categoryRadios"),
    tagCheckboxes: document.getElementById("tagCheckboxes"),
    minPriceInput: document.getElementById("minPriceInput"),
    maxPriceInput: document.getElementById("maxPriceInput"),
    applyPriceBtn: document.getElementById("applyPriceBtn"),
    clearFiltersBtn: document.getElementById("clearFiltersBtn"),
    resetEmptyBtn: document.getElementById("resetEmptyBtn"),
    sortSelect: document.getElementById("sortSelect"),
    productCountText: document.getElementById("productCountText"),
    activeChips: document.getElementById("activeChips"),
    productGrid: document.getElementById("productGrid"),
    emptyResults: document.getElementById("emptyResults"),
    pagination: document.getElementById("pagination"),
    filterSidebar: document.getElementById("filterSidebar"),
    mobileFilterBtn: document.getElementById("mobileFilterBtn"),
    mobileMenuBtn: document.getElementById("mobileMenuBtn"),
    backdrop: document.getElementById("backdrop"),
    openCartBtn: document.getElementById("openCartBtn"),
    closeCartBtn: document.getElementById("closeCartBtn"),
    cartDrawer: document.getElementById("cartDrawer"),
    cartCountBadge: document.getElementById("cartCountBadge"),
    drawerCartCount: document.getElementById("drawerCartCount"),
    cartDrawerBody: document.getElementById("cartDrawerBody"),
    cartDrawerFooter: document.getElementById("cartDrawerFooter"),
    cartSubtotal: document.getElementById("cartSubtotal"),
    cartDelivery: document.getElementById("cartDelivery"),
    cartTotal: document.getElementById("cartTotal"),
    proceedCheckoutBtn: document.getElementById("proceedCheckoutBtn"),
    continueShoppingBtn: document.getElementById("continueShoppingBtn"),
    footerCheckoutLink: document.getElementById("footerCheckoutLink"),
    quickViewModal: document.getElementById("quickViewModal"),
    qvImg: document.getElementById("qvImg"),
    qvCategory: document.getElementById("qvCategory"),
    qvTitle: document.getElementById("qvTitle"),
    qvDesc: document.getElementById("qvDesc"),
    qvVariants: document.getElementById("qvVariants"),
    qvPrice: document.getElementById("qvPrice"),
    qvOldPrice: document.getElementById("qvOldPrice"),
    qvDiscount: document.getElementById("qvDiscount"),
    qvAddBtn: document.getElementById("qvAddBtn"),
    infoModal: document.getElementById("infoModal"),
    infoModalTitle: document.getElementById("infoModalTitle"),
    infoModalBody: document.getElementById("infoModalBody"),
    scrollTopBtn: document.getElementById("scrollTopBtn"),
    toast: document.getElementById("toast")
  };

  function formatBDT(amount) {
    return `৳ ${Number(amount).toFixed(2)}`;
  }

  function calcDiscount(price, oldPrice) {
    if (!oldPrice || oldPrice <= price) return 0;
    return Math.round(((oldPrice - price) / oldPrice) * 100);
  }

  function saveCart() {
    try {
      localStorage.setItem("ab_foods_cart", JSON.stringify(state.cart));
    } catch (_) {}
  }

  let toastTimer = null;
  function showToast(msg) {
    els.toast.textContent = msg;
    els.toast.classList.add("is-visible");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      els.toast.classList.remove("is-visible");
    }, 2400);
  }

  // Build Categories & Tags dynamically from catalog
  const categoryList = ["all", ...new Set(products.map((p) => p.category))];
  const tagList = [...new Set(products.flatMap((p) => p.tags))];

  function renderCategoryControls() {
    // Dropdown menu
    els.categoryDropdownMenu.innerHTML = categoryList
      .map((cat) => {
        const label = cat === "all" ? "All products" : cat;
        const sample =
          cat === "all"
            ? products[0]?.image
            : products.find((p) => p.category === cat)?.image;
        return `
          <button type="button" class="cat-dropdown-item ${state.category === cat ? "is-active" : ""}" data-cat="${cat}">
            <img class="cat-thumb" src="${sample || ""}" alt="" />
            <span>${label}</span>
          </button>
        `;
      })
      .join("");

    // Sidebar radio list
    els.categoryRadios.innerHTML = categoryList
      .map((cat) => {
        const label = cat === "all" ? "All Products" : cat;
        const count =
          cat === "all"
            ? products.length
            : products.filter((p) => p.category === cat).length;
        return `
          <label class="filter-option">
            <span class="filter-option-left">
              <input type="radio" name="categoryFilter" value="${cat}" ${state.category === cat ? "checked" : ""} />
              <span>${label}</span>
            </span>
            <span class="filter-count">${count}</span>
          </label>
        `;
      })
      .join("");
  }

  function renderTagControls() {
    els.tagCheckboxes.innerHTML = tagList
      .map((tag) => {
        const count = products.filter((p) => p.tags.includes(tag)).length;
        return `
          <label class="filter-option">
            <span class="filter-option-left">
              <input type="checkbox" value="${tag}" ${state.tags.has(tag) ? "checked" : ""} />
              <span>${tag}</span>
            </span>
            <span class="filter-count">${count}</span>
          </label>
        `;
      })
      .join("");
  }

  function getFilteredProducts() {
    let list = products.filter((p) => {
      if (state.category !== "all" && p.category !== state.category) return false;
      if (state.tags.size > 0 && !p.tags.some((t) => state.tags.has(t))) return false;
      const selectedIdx = state.selectedVariants[p.id] || 0;
      const activeVar = p.variants[selectedIdx] || p.variants[0];
      if (activeVar.price < state.minPrice || activeVar.price > state.maxPrice) return false;
      if (state.search.trim()) {
        const q = state.search.trim().toLowerCase();
        const hay = `${p.name} ${p.category} ${p.description} ${p.tags.join(" ")}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    if (state.sort === "price-asc") {
      list = [...list].sort((a, b) => a.variants[state.selectedVariants[a.id]].price - b.variants[state.selectedVariants[b.id]].price);
    } else if (state.sort === "price-desc") {
      list = [...list].sort((a, b) => b.variants[state.selectedVariants[b.id]].price - a.variants[state.selectedVariants[a.id]].price);
    } else if (state.sort === "discount-desc") {
      list = [...list].sort((a, b) => {
        const va = a.variants[state.selectedVariants[a.id]];
        const vb = b.variants[state.selectedVariants[b.id]];
        return calcDiscount(vb.price, vb.oldPrice) - calcDiscount(va.price, va.oldPrice);
      });
    } else if (state.sort === "newest") {
      list = [...list].sort((a, b) => Number(b.isNew) - Number(a.isNew));
    }
    return list;
  }

  function renderActiveChips() {
    const chips = [];
    if (state.category !== "all") {
      chips.push({ label: `Category: ${state.category}`, clear: () => { state.category = "all"; } });
    }
    state.tags.forEach((tag) => {
      chips.push({ label: `Tag: ${tag}`, clear: () => { state.tags.delete(tag); } });
    });
    if (state.minPrice > 0 || state.maxPrice < 2000) {
      chips.push({
        label: `৳${state.minPrice} – ৳${state.maxPrice}`,
        clear: () => {
          state.minPrice = 0;
          state.maxPrice = 2000;
          els.minPriceInput.value = "0";
          els.maxPriceInput.value = "2000";
        }
      });
    }
    if (state.search.trim()) {
      chips.push({
        label: `Search: "${state.search.trim()}"`,
        clear: () => {
          state.search = "";
          els.searchInput.value = "";
        }
      });
    }

    els.activeChips.innerHTML = chips
      .map(
        (c, idx) => `
          <span class="active-chip">
            ${c.label}
            <button type="button" data-chip-idx="${idx}" aria-label="Remove filter">×</button>
          </span>
        `
      )
      .join("");

    els.activeChips.querySelectorAll("button").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = Number(btn.dataset.chipIdx);
        chips[idx].clear();
        state.page = 1;
        syncAndRender();
      });
    });
  }

  function renderProducts() {
    const filtered = getFilteredProducts();
    const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
    if (state.page > totalPages) state.page = totalPages;

    const start = (state.page - 1) * PAGE_SIZE;
    const pageItems = filtered.slice(start, start + PAGE_SIZE);

    els.productCountText.innerHTML = `<strong>${filtered.length}</strong> ${filtered.length === 1 ? "product" : "products"}`;
    renderActiveChips();

    if (filtered.length === 0) {
      els.productGrid.innerHTML = "";
      els.emptyResults.hidden = false;
      els.pagination.innerHTML = "";
      return;
    }

    els.emptyResults.hidden = true;
    els.productGrid.innerHTML = pageItems
      .map((p) => {
        const varIdx = state.selectedVariants[p.id] || 0;
        const v = p.variants[varIdx] || p.variants[0];
        const disc = calcDiscount(v.price, v.oldPrice);
        return `
          <article class="product-card" data-product-id="${p.id}">
            <div class="product-media" data-quickview="${p.id}">
              <img src="${p.image}" alt="${p.name}" loading="lazy" />
              <div class="product-media-overlay">
                <button type="button" class="overlay-add-btn" data-add-cart="${p.id}">
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
                  Add to Cart
                </button>
              </div>
            </div>
            <div class="product-body">
              <p class="product-category">${p.category}</p>
              <h3 class="product-title" data-quickview="${p.id}">${p.name}</h3>
              <div class="variant-pills">
                ${p.variants
                  .map(
                    (variant, idx) => `
                      <button
                        type="button"
                        class="variant-pill ${idx === varIdx ? "is-selected" : ""}"
                        data-variant-product="${p.id}"
                        data-variant-idx="${idx}"
                      >${variant.label}</button>
                    `
                  )
                  .join("")}
              </div>
              <div class="product-footer-row">
                <div class="price-block">
                  <div class="price-current">${formatBDT(v.price)}</div>
                  ${
                    disc > 0
                      ? `<div class="price-old-row"><span class="price-old">${formatBDT(v.oldPrice)}</span><span class="discount-badge">-${disc}%</span></div>`
                      : ""
                  }
                </div>
                <button type="button" class="add-cart-icon-btn" data-add-cart="${p.id}" aria-label="Add ${p.name} to cart">
                  <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1"><circle cx="8" cy="21" r="1"/><circle cx="19" cy="21" r="1"/><path d="M2.05 2.05h2l2.66 12.42a2 2 0 0 0 2 1.58h9.78a2 2 0 0 0 1.95-1.57l1.65-7.43H5.12"/></svg>
                </button>
              </div>
            </div>
          </article>
        `;
      })
      .join("");

    renderPagination(totalPages);
  }

  function renderPagination(totalPages) {
    if (totalPages <= 1) {
      els.pagination.innerHTML = "";
      return;
    }
    let html = `<button type="button" class="page-btn" data-page="${state.page - 1}" ${state.page === 1 ? "disabled" : ""} aria-label="Previous page">‹</button>`;
    for (let i = 1; i <= totalPages; i++) {
      html += `<button type="button" class="page-btn ${i === state.page ? "is-active" : ""}" data-page="${i}">${i}</button>`;
    }
    html += `<button type="button" class="page-btn" data-page="${state.page + 1}" ${state.page === totalPages ? "disabled" : ""} aria-label="Next page">›</button>`;
    els.pagination.innerHTML = html;
  }

  function syncAndRender() {
    renderCategoryControls();
    renderTagControls();
    renderProducts();
  }

  function addToCart(productId, variantIdxOverride = null) {
    const product = products.find((p) => p.id === productId);
    if (!product) return;
    const variantIndex = variantIdxOverride !== null ? variantIdxOverride : state.selectedVariants[productId] || 0;
    const existing = state.cart.find((item) => item.productId === productId && item.variantIndex === variantIndex);
    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({ productId, variantIndex, qty: 1 });
    }
    saveCart();
    renderCart();
    showToast(`Added ${product.name} (${product.variants[variantIndex].label}) to cart`);
  }

  function renderCart() {
    const totalCount = state.cart.reduce((sum, item) => sum + item.qty, 0);
    els.cartCountBadge.textContent = String(totalCount);
    els.drawerCartCount.textContent = String(totalCount);

    if (state.cart.length === 0) {
      els.cartDrawerBody.innerHTML = `
        <div class="cart-empty">
          <p style="font-weight:700;color:var(--text-main);margin-bottom:6px;">Your cart is empty</p>
          <p style="font-size:13.5px;">Add frozen snack favourites to get started.</p>
        </div>
      `;
      els.cartDrawerFooter.hidden = true;
      return;
    }

    let subtotal = 0;
    els.cartDrawerBody.innerHTML = state.cart
      .map((item, idx) => {
        const p = products.find((x) => x.id === item.productId);
        if (!p) return "";
        const v = p.variants[item.variantIndex] || p.variants[0];
        const lineTotal = v.price * item.qty;
        subtotal += lineTotal;
        return `
          <div class="cart-item">
            <img src="${p.image}" alt="${p.name}" />
            <div>
              <p class="cart-item-title">${p.name}</p>
              <div class="cart-item-meta">Variant: ${v.label} · ${formatBDT(v.price)}</div>
              <div class="qty-controls">
                <button type="button" data-qty-idx="${idx}" data-delta="-1" aria-label="Decrease quantity">−</button>
                <span>${item.qty}</span>
                <button type="button" data-qty-idx="${idx}" data-delta="1" aria-label="Increase quantity">+</button>
              </div>
            </div>
            <div class="cart-item-right">
              <div class="cart-item-price">${formatBDT(lineTotal)}</div>
              <button type="button" class="remove-item-btn" data-remove-idx="${idx}" aria-label="Remove item">×</button>
            </div>
          </div>
        `;
      })
      .join("");

    const delivery = subtotal >= 1000 ? 0 : 60;
    els.cartSubtotal.textContent = formatBDT(subtotal);
    els.cartDelivery.textContent = delivery === 0 ? "FREE" : formatBDT(delivery);
    els.cartTotal.textContent = formatBDT(subtotal + delivery);
    els.cartDrawerFooter.hidden = false;
  }

  function closeAllOverlays() {
    els.backdrop.classList.remove("is-open");
    els.cartDrawer.classList.remove("is-open");
    els.filterSidebar.classList.remove("is-open");
    els.quickViewModal.classList.remove("is-open");
    els.infoModal.classList.remove("is-open");
  }

  function openCart() {
    closeAllOverlays();
    els.backdrop.classList.add("is-open");
    els.cartDrawer.classList.add("is-open");
  }

  function openQuickView(productId) {
    const p = products.find((x) => x.id === productId);
    if (!p) return;

    function refreshQuickView() {
      const varIdx = state.selectedVariants[p.id] || 0;
      const v = p.variants[varIdx] || p.variants[0];
      const disc = calcDiscount(v.price, v.oldPrice);
      els.qvImg.src = p.image;
      els.qvImg.alt = p.name;
      els.qvCategory.textContent = p.category;
      els.qvTitle.textContent = p.name;
      els.qvDesc.textContent = p.description;
      els.qvPrice.textContent = formatBDT(v.price);
      els.qvOldPrice.textContent = disc > 0 ? formatBDT(v.oldPrice) : "";
      els.qvDiscount.textContent = disc > 0 ? `-${disc}%` : "";
      els.qvDiscount.hidden = disc === 0;
      els.qvVariants.innerHTML = p.variants
        .map(
          (variant, idx) => `
            <button type="button" class="variant-pill ${idx === varIdx ? "is-selected" : ""}" data-qv-var="${idx}">${variant.label}</button>
          `
        )
        .join("");

      els.qvVariants.querySelectorAll("button").forEach((btn) => {
        btn.addEventListener("click", () => {
          state.selectedVariants[p.id] = Number(btn.dataset.qvVar);
          refreshQuickView();
          renderProducts();
        });
      });

      els.qvAddBtn.onclick = () => {
        addToCart(p.id);
        closeAllOverlays();
        openCart();
      };
    }

    closeAllOverlays();
    refreshQuickView();
    els.backdrop.classList.add("is-open");
    els.quickViewModal.classList.add("is-open");
  }

  function openInfoModal(title, html) {
    closeAllOverlays();
    els.infoModalTitle.textContent = title;
    els.infoModalBody.innerHTML = html;
    els.backdrop.classList.add("is-open");
    els.infoModal.classList.add("is-open");
  }

  // Event Wiring
  els.closeAnnouncement.addEventListener("click", () => {
    els.announcementBar.classList.add("is-hidden");
  });

  // Rotating utility message
  const notices = [
    'Need Help? Call us: <strong>(+880) 1700-000000</strong> or <strong>hello@abfoods.com.bd</strong>',
    '<strong>100% Halal &amp; Flash-Frozen</strong> — Free delivery on orders over <strong>৳ 1,000</strong>'
  ];
  let noticeIdx = 0;
  setInterval(() => {
    noticeIdx = (noticeIdx + 1) % notices.length;
    els.rotatingNotice.innerHTML = notices[noticeIdx];
  }, 5000);

  // Category dropdown
  els.browseCatBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    const isOpen = els.categoryDropdownMenu.classList.toggle("is-open");
    els.browseCatBtn.setAttribute("aria-expanded", String(isOpen));
  });

  document.addEventListener("click", (e) => {
    if (!e.target.closest(".category-dropdown-wrap")) {
      els.categoryDropdownMenu.classList.remove("is-open");
      els.browseCatBtn.setAttribute("aria-expanded", "false");
    }
    if (!e.target.closest(".header-search")) {
      els.searchDropdown.hidden = true;
    }
  });

  els.categoryDropdownMenu.addEventListener("click", (e) => {
    const item = e.target.closest("[data-cat]");
    if (!item) return;
    state.category = item.dataset.cat;
    state.page = 1;
    els.categoryDropdownMenu.classList.remove("is-open");
    syncAndRender();
    document.getElementById("snacks").scrollIntoView({ behavior: "smooth" });
  });

  // Search + Grouped Autocomplete Dropdown
  function renderSearchDropdown(queryText) {
    const q = queryText.trim().toLowerCase();
    els.searchClearBtn.hidden = q.length === 0;
    if (!q) {
      els.searchDropdown.hidden = true;
      els.searchDropdown.innerHTML = "";
      return;
    }

    const matches = products.filter((p) => {
      const hay = `${p.name} ${p.category} ${p.description} ${p.tags.join(" ")}`.toLowerCase();
      return hay.includes(q);
    });

    if (matches.length === 0) {
      els.searchDropdown.innerHTML = `<div class="search-dropdown-status">No products found for "${queryText.trim()}"</div>`;
      els.searchDropdown.hidden = false;
      return;
    }

    const grouped = new Map();
    matches.forEach((p) => {
      if (!grouped.has(p.category)) grouped.set(p.category, []);
      grouped.get(p.category).push(p);
    });

    let html = "";
    grouped.forEach((items, cat) => {
      html += `
        <div class="search-cat-header">
          <span>${cat}</span>
          <button type="button" class="search-view-cat" data-search-cat="${cat}">View category</button>
        </div>
      `;
      items.forEach((p) => {
        const basePrice = p.variants[0]?.price || 0;
        html += `
          <button type="button" class="search-result-item" data-search-product="${p.id}">
            <span>${p.name}</span>
            <span class="search-result-price">${formatBDT(basePrice)}</span>
          </button>
        `;
      });
    });

    els.searchDropdown.innerHTML = html;
    els.searchDropdown.hidden = false;
  }

  els.searchForm.addEventListener("submit", (e) => {
    e.preventDefault();
    state.search = els.searchInput.value;
    state.page = 1;
    els.searchDropdown.hidden = true;
    renderProducts();
    document.getElementById("snacks").scrollIntoView({ behavior: "smooth" });
  });

  els.searchInput.addEventListener("input", () => {
    state.search = els.searchInput.value;
    state.page = 1;
    renderProducts();
    renderSearchDropdown(els.searchInput.value);
  });

  els.searchInput.addEventListener("focus", () => {
    if (els.searchInput.value.trim()) {
      renderSearchDropdown(els.searchInput.value);
    }
  });

  els.searchClearBtn.addEventListener("click", () => {
    els.searchInput.value = "";
    state.search = "";
    state.page = 1;
    els.searchClearBtn.hidden = true;
    els.searchDropdown.hidden = true;
    renderProducts();
    els.searchInput.focus();
  });

  els.searchDropdown.addEventListener("click", (e) => {
    const catBtn = e.target.closest("[data-search-cat]");
    if (catBtn) {
      state.category = catBtn.dataset.searchCat;
      state.search = "";
      els.searchInput.value = "";
      els.searchClearBtn.hidden = true;
      els.searchDropdown.hidden = true;
      state.page = 1;
      syncAndRender();
      document.getElementById("snacks").scrollIntoView({ behavior: "smooth" });
      return;
    }

    const prodBtn = e.target.closest("[data-search-product]");
    if (prodBtn) {
      els.searchDropdown.hidden = true;
      openQuickView(prodBtn.dataset.searchProduct);
    }
  });

  // Sidebar filters
  els.categoryRadios.addEventListener("change", (e) => {
    if (e.target.name === "categoryFilter") {
      state.category = e.target.value;
      state.page = 1;
      syncAndRender();
    }
  });

  els.tagCheckboxes.addEventListener("change", (e) => {
    if (e.target.type === "checkbox") {
      if (e.target.checked) state.tags.add(e.target.value);
      else state.tags.delete(e.target.value);
      state.page = 1;
      renderProducts();
    }
  });

  els.applyPriceBtn.addEventListener("click", () => {
    const min = Math.max(0, Number(els.minPriceInput.value) || 0);
    const max = Math.max(min, Number(els.maxPriceInput.value) || 2000);
    state.minPrice = min;
    state.maxPrice = max;
    state.page = 1;
    renderProducts();
  });

  function clearAllFilters() {
    state.category = "all";
    state.tags.clear();
    state.minPrice = 0;
    state.maxPrice = 2000;
    state.search = "";
    state.sort = "default";
    state.page = 1;
    els.minPriceInput.value = "0";
    els.maxPriceInput.value = "2000";
    els.searchInput.value = "";
    els.searchClearBtn.hidden = true;
    els.searchDropdown.hidden = true;
    els.sortSelect.value = "default";
    syncAndRender();
  }

  els.clearFiltersBtn.addEventListener("click", clearAllFilters);
  els.resetEmptyBtn.addEventListener("click", clearAllFilters);

  // Accordion collapse
  document.querySelectorAll("[data-collapse]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const target = document.getElementById(btn.dataset.collapse);
      target.classList.toggle("is-collapsed");
      btn.classList.toggle("is-collapsed");
    });
  });

  // Sort
  els.sortSelect.addEventListener("change", () => {
    state.sort = els.sortSelect.value;
    state.page = 1;
    renderProducts();
  });

  // Product Grid delegations
  els.productGrid.addEventListener("click", (e) => {
    const varBtn = e.target.closest("[data-variant-product]");
    if (varBtn) {
      state.selectedVariants[varBtn.dataset.variantProduct] = Number(varBtn.dataset.variantIdx);
      renderProducts();
      return;
    }

    const addBtn = e.target.closest("[data-add-cart]");
    if (addBtn) {
      e.stopPropagation();
      addToCart(addBtn.dataset.addCart);
      return;
    }

    const qvTarget = e.target.closest("[data-quickview]");
    if (qvTarget) {
      openQuickView(qvTarget.dataset.quickview);
    }
  });

  // Pagination
  els.pagination.addEventListener("click", (e) => {
    const btn = e.target.closest("[data-page]");
    if (!btn || btn.disabled) return;
    state.page = Number(btn.dataset.page);
    renderProducts();
    document.getElementById("snacks").scrollIntoView({ behavior: "smooth" });
  });

  // Cart Drawer actions
  els.openCartBtn.addEventListener("click", openCart);
  els.closeCartBtn.addEventListener("click", closeAllOverlays);
  els.continueShoppingBtn.addEventListener("click", closeAllOverlays);
  els.backdrop.addEventListener("click", closeAllOverlays);

  els.cartDrawerBody.addEventListener("click", (e) => {
    const qtyBtn = e.target.closest("[data-qty-idx]");
    if (qtyBtn) {
      const idx = Number(qtyBtn.dataset.qtyIdx);
      const delta = Number(qtyBtn.dataset.delta);
      state.cart[idx].qty += delta;
      if (state.cart[idx].qty <= 0) state.cart.splice(idx, 1);
      saveCart();
      renderCart();
      return;
    }
    const remBtn = e.target.closest("[data-remove-idx]");
    if (remBtn) {
      state.cart.splice(Number(remBtn.dataset.removeIdx), 1);
      saveCart();
      renderCart();
    }
  });

  els.proceedCheckoutBtn.addEventListener("click", () => {
    const summaryLines = state.cart
      .map((item) => {
        const p = products.find((x) => x.id === item.productId);
        const v = p.variants[item.variantIndex];
        return `• ${p.name} (${v.label}) × ${item.qty} = ${formatBDT(v.price * item.qty)}`;
      })
      .join("<br/>");
    openInfoModal(
      "Complete Your Order",
      `
        <p style="font-size:13.5px;color:var(--text-muted);margin-top:0;">${summaryLines}</p>
        <form id="checkoutOrderForm" style="display:flex;flex-direction:column;gap:10px;margin-top:14px;">
          <input type="text" id="custName" required placeholder="Full Name" style="padding:10px;border:1px solid var(--border-marble);border-radius:8px;" />
          <input type="tel" id="custPhone" required placeholder="Phone Number (e.g. 017XXXXXXXX)" style="padding:10px;border:1px solid var(--border-marble);border-radius:8px;" />
          <input type="text" id="custAddr" required placeholder="Delivery Address (Dhaka / City)" style="padding:10px;border:1px solid var(--border-marble);border-radius:8px;" />
          <button type="submit" class="checkout-btn">Confirm Order</button>
        </form>
      `
    );
    document.getElementById("checkoutOrderForm").addEventListener("submit", (ev) => {
      ev.preventDefault();
      state.cart = [];
      saveCart();
      renderCart();
      closeAllOverlays();
      showToast("Order received! Our team will confirm shortly.");
    });
  });

  els.footerCheckoutLink.addEventListener("click", (e) => {
    e.preventDefault();
    openCart();
  });

  // Mobile Filter & Menu triggers
  els.mobileFilterBtn.addEventListener("click", () => {
    closeAllOverlays();
    els.backdrop.classList.add("is-open");
    els.filterSidebar.classList.add("is-open");
  });

  els.mobileMenuBtn.addEventListener("click", () => {
    openInfoModal(
      "Menu",
      `
        <div style="display:flex;flex-direction:column;gap:12px;font-weight:600;">
          <a href="#top" class="mob-nav-link">Home</a>
          <a href="#snacks" class="mob-nav-link">Shop Snacks</a>
          <a href="#about" class="mob-nav-link">About AB Foods</a>
          <a href="#contact" class="mob-nav-link">Contact Us</a>
        </div>
      `
    );
    els.infoModalBody.querySelectorAll(".mob-nav-link").forEach((a) => {
      a.addEventListener("click", () => closeAllOverlays());
    });
  });

  // Modals for utility links
  document.querySelectorAll("[data-modal]").forEach((el) => {
    el.addEventListener("click", (e) => {
      e.preventDefault();
      const type = el.dataset.modal;
      if (type === "contactModal") {
        openInfoModal(
          "24/7 Support Center",
          `<p style="color:var(--text-muted);margin-top:0;">Need help with bulk party orders or home delivery?</p>
           <p><strong>Phone / WhatsApp:</strong> +880 1700-000000</p>
           <p><strong>Email:</strong> hello@abfoods.com.bd</p>
           <p><strong>Delivery Hours:</strong> 9:00 AM – 10:00 PM Daily</p>`
        );
      } else if (type === "termsModal") {
        openInfoModal(
          "Terms & Storage Guide",
          `<p style="color:var(--text-muted);margin-top:0;">Keep AB Foods frozen snacks stored at -18°C upon delivery. Cook directly from frozen — do not thaw before frying or steaming for maximum crispiness.</p>
           <p style="color:var(--text-muted);">Orders above ৳ 1,000 qualify for free cold-chain delivery inside Dhaka Metro.</p>`
        );
      } else if (type === "authModal") {
        const mode = el.dataset.auth === "signup" ? "Create Account" : "Customer Login";
        openInfoModal(
          mode,
          `<form id="authDemoForm" style="display:flex;flex-direction:column;gap:10px;">
            <input type="tel" required placeholder="Phone Number (+880)" style="padding:10px;border:1px solid var(--border-marble);border-radius:8px;" />
            <input type="password" required placeholder="Password" style="padding:10px;border:1px solid var(--border-marble);border-radius:8px;" />
            <button type="submit" class="apply-price-btn">${mode}</button>
          </form>`
        );
        document.getElementById("authDemoForm").addEventListener("submit", (ev) => {
          ev.preventDefault();
          closeAllOverlays();
          showToast("Welcome to AB Foods!");
        });
      }
    });
  });

  document.querySelectorAll("[data-close-modal]").forEach((btn) => {
    btn.addEventListener("click", closeAllOverlays);
  });

  document.querySelectorAll("[data-cat-jump]").forEach((link) => {
    link.addEventListener("click", () => {
      state.category = link.dataset.catJump;
      state.page = 1;
      syncAndRender();
    });
  });

  els.scrollTopBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // Init
  syncAndRender();
  renderCart();

  // Support #snacksv or #snacks anchor smoothly
  if (window.location.hash === "#snacksv" || window.location.hash === "#snacks") {
    setTimeout(() => {
      document.getElementById("snacks")?.scrollIntoView({ behavior: "smooth" });
    }, 100);
  }
})();
