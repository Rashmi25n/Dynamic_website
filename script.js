/**
 * Shop - Minimal E-Commerce JavaScript
 * Uses IIFE pattern to avoid global pollution
 */

(function () {
  "use strict";

  // ========================================
  // Configuration
  // ========================================
  const CONFIG = {
    API_BASE: "https://dummyjson.com/products",
    API_CATEGORIES: "https://dummyjson.com/products/categories",
    CART_KEY: "shop_cart",
    DEBOUNCE_DELAY: 300,
    MAX_PRODUCTS: 50,
  };

  // ========================================
  // State
  // ========================================
  let state = {
    products: [],
    filteredProducts: [],
    cart: [],
    currentCategory: "all",
    searchQuery: "",
  };

  // ========================================
  // DOM Elements
  // ========================================
  const elements = {
    searchInput: document.getElementById("searchInput"),
    productsGrid: document.getElementById("productsGrid"),
    loading: document.getElementById("loading"),
    noResults: document.getElementById("noResults"),
    cartBtn: document.getElementById("cartBtn"),
    cartCount: document.getElementById("cartCount"),
    cartOverlay: document.getElementById("cartOverlay"),
    cartClose: document.getElementById("cartClose"),
    cartItems: document.getElementById("cartItems"),
    cartFooter: document.getElementById("cartFooter"),
    cartTotal: document.getElementById("cartTotal"),
    cartEmpty: document.getElementById("cartEmpty"),
    checkoutBtn: document.getElementById("checkoutBtn"),
    productModal: document.getElementById("productModal"),
    modalClose: document.getElementById("modalClose"),
    modalContent: document.getElementById("modalContent"),
    toast: document.getElementById("toast"),
    toastMessage: document.getElementById("toastMessage"),
  };

  // ========================================
  // Utility Functions
  // ========================================

  /**
   * Debounce function for search input
   */
  function debounce(func, wait) {
    let timeout;
    return function executedFunction(...args) {
      const later = () => {
        clearTimeout(timeout);
        func(...args);
      };
      clearTimeout(timeout);
      timeout = setTimeout(later, wait);
    };
  }

  /**
   * Format price with currency symbol
   */
  function formatPrice(price) {
    return "$" + price.toFixed(2);
  }

  /**
   * Generate star rating HTML
   */
  function generateStars(rating) {
    const fullStars = Math.floor(rating);
    const hasHalfStar = rating % 1 >= 0.5;
    let stars = "";

    for (let i = 0; i < fullStars; i++) {
      stars += '<span class="star">★</span>';
    }
    if (hasHalfStar) {
      stars += '<span class="star">★</span>';
    }

    return stars;
  }

  /**
   * Show toast notification
   */
  function showToast(message) {
    elements.toastMessage.textContent = message;
    elements.toast.classList.add("active");

    setTimeout(() => {
      elements.toast.classList.remove("active");
    }, 2500);
  }

  // ========================================
  // API Functions
  // ========================================

  /**
   * Fetch products from API
   */
  async function fetchProducts(limit = CONFIG.MAX_PRODUCTS) {
    try {
      const response = await fetch(`${CONFIG.API_BASE}?limit=${limit}`);
      if (!response.ok) throw new Error("Failed to fetch products");
      const data = await response.json();
      return data.products;
    } catch (error) {
      console.error("Error fetching products:", error);
      showToast("Failed to load products");
      return [];
    }
  }

  // ========================================
  // Cart Functions
  // ========================================

  /**
   * Load cart from localStorage
   */
  function loadCart() {
    try {
      const savedCart = localStorage.getItem(CONFIG.CART_KEY);
      state.cart = savedCart ? JSON.parse(savedCart) : [];
    } catch (error) {
      console.error("Error loading cart:", error);
      state.cart = [];
    }
  }

  /**
   * Save cart to localStorage
   */
  function saveCart() {
    try {
      localStorage.setItem(CONFIG.CART_KEY, JSON.stringify(state.cart));
    } catch (error) {
      console.error("Error saving cart:", error);
    }
  }

  /**
   * Add product to cart
   */
  function addToCart(product, quantity = 1) {
    const existingItem = state.cart.find((item) => item.id === product.id);

    if (existingItem) {
      existingItem.quantity += quantity;
    } else {
      state.cart.push({
        id: product.id,
        title: product.title,
        price: product.price,
        thumbnail: product.thumbnail,
        quantity: quantity,
      });
    }

    saveCart();
    updateCartCount();
    showToast(`${product.title} added to cart`);
  }

  /**
   * Remove product from cart
   */
  function removeFromCart(productId) {
    state.cart = state.cart.filter((item) => item.id !== productId);
    saveCart();
    updateCartCount();
    renderCart();
  }

  /**
   * Update product quantity in cart
   */
  function updateQuantity(productId, change) {
    const item = state.cart.find((item) => item.id === productId);
    if (item) {
      item.quantity += change;
      if (item.quantity <= 0) {
        removeFromCart(productId);
      } else {
        saveCart();
        updateCartCount();
        renderCart();
      }
    }
  }

  /**
   * Update cart count in header
   */
  function updateCartCount() {
    const totalItems = state.cart.reduce((sum, item) => sum + item.quantity, 0);
    elements.cartCount.textContent = totalItems;
    elements.cartCount.style.display = totalItems > 0 ? "flex" : "none";
  }

  /**
   * Calculate cart total
   */
  function calculateTotal() {
    return state.cart.reduce(
      (sum, item) => sum + item.price * item.quantity,
      0,
    );
  }

  // ========================================
  // Rendering Functions
  // ========================================

  /**
   * Render product card
   */
  function renderProductCard(product) {
    const discount = product.discountPercentage
      ? Math.round(product.discountPercentage) + "%"
      : null;

    const originalPrice = discount ? formatPrice(product.price) : "";

    const currentPrice = discount
      ? formatPrice(product.price * (1 - product.discountPercentage / 100))
      : formatPrice(product.price);

    return `
            <article class="product-card" data-product-id="${product.id}">
                <div class="product-image">
                    <img src="${product.thumbnail}" alt="${product.title}" loading="lazy">
                    ${discount ? `<span class="product-discount">-${discount}</span>` : ""}
                </div>
                <div class="product-info">
                    <p class="product-category">${product.category}</p>
                    <h3 class="product-title">${product.title}</h3>
                    <div class="product-meta">
                        <div class="product-price">
                            <span class="current-price">${currentPrice}</span>
                            ${originalPrice ? `<span class="original-price">${originalPrice}</span>` : ""}
                        </div>
                        <div class="product-rating">
                            ${generateStars(product.rating)}
                            <span>${product.rating}</span>
                        </div>
                    </div>
                </div>
            </article>
        `;
  }

  /**
   * Render all products
   */
  function renderProducts() {
    if (state.filteredProducts.length === 0) {
      elements.productsGrid.innerHTML = "";
      elements.noResults.classList.add("active");
      return;
    }

    elements.noResults.classList.remove("active");
    elements.productsGrid.innerHTML = state.filteredProducts
      .map((product) => renderProductCard(product))
      .join("");
  }

  /**
   * Render cart items
   */
  function renderCart() {
    if (state.cart.length === 0) {
      elements.cartItems.classList.add("hidden");
      elements.cartFooter.classList.add("hidden");
      elements.cartEmpty.classList.add("active");
      elements.cartTotal.textContent = formatPrice(0);
      return;
    }

    elements.cartItems.classList.remove("hidden");
    elements.cartFooter.classList.remove("hidden");
    elements.cartEmpty.classList.remove("active");

    elements.cartItems.innerHTML = state.cart
      .map(
        (item) => `
            <div class="cart-item">
                <div class="cart-item-image">
                    <img src="${item.thumbnail}" alt="${item.title}">
                </div>
                <div class="cart-item-details">
                    <h4 class="cart-item-title">${item.title}</h4>
                    <p class="cart-item-price">${formatPrice(item.price)}</p>
                    <div class="cart-item-controls">
                        <div class="cart-item-qty">
                            <button onclick="window.shopApp.updateQuantity(${item.id}, -1)">−</button>
                            <span>${item.quantity}</span>
                            <button onclick="window.shopApp.updateQuantity(${item.id}, 1)">+</button>
                        </div>
                        <button class="cart-item-remove" onclick="window.shopApp.removeFromCart(${item.id})">Remove</button>
                    </div>
                </div>
            </div>
        `,
      )
      .join("");

    elements.cartTotal.textContent = formatPrice(calculateTotal());
  }

  /**
   * Render product modal
   */
  function renderProductModal(product) {
    const discount = product.discountPercentage
      ? Math.round(product.discountPercentage) + "%"
      : null;

    const originalPrice = discount ? formatPrice(product.price) : "";

    const currentPrice = discount
      ? formatPrice(product.price * (1 - product.discountPercentage / 100))
      : formatPrice(product.price);

    const isLowStock = product.stock < 10;

    elements.modalContent.innerHTML = `
            <div class="modal-image">
                <img src="${product.thumbnail}" alt="${product.title}">
            </div>
            <div class="modal-details">
                <p class="modal-category">${product.category}</p>
                <h2 class="modal-title">${product.title}</h2>
                <div class="modal-price">
                    <span class="modal-current-price">${currentPrice}</span>
                    ${originalPrice ? `<span class="modal-original-price">${originalPrice}</span>` : ""}
                </div>
                <div class="modal-rating">
                    ${generateStars(product.rating)}
                    <span>${product.rating} (${product.reviews.length} reviews)</span>
                </div>
                <span class="modal-stock ${isLowStock ? "low" : ""}">${product.stock} in stock</span>
                <p class="modal-description">${product.description}</p>
                <div class="modal-actions">
                    <div class="quantity-control">
                        <button class="quantity-btn" id="modalQtyMinus">−</button>
                        <span class="quantity-value" id="modalQtyValue">1</span>
                        <button class="quantity-btn" id="modalQtyPlus">+</button>
                    </div>
                    <button class="add-to-cart-btn" id="modalAddToCart">Add to Cart</button>
                </div>
            </div>
        `;

    // Attach event listeners for quantity controls
    let modalQuantity = 1;
    const qtyMinus = document.getElementById("modalQtyMinus");
    const qtyPlus = document.getElementById("modalQtyPlus");
    const qtyValue = document.getElementById("modalQtyValue");
    const addToCartBtn = document.getElementById("modalAddToCart");

    qtyMinus.addEventListener("click", () => {
      if (modalQuantity > 1) {
        modalQuantity--;
        qtyValue.textContent = modalQuantity;
      }
    });

    qtyPlus.addEventListener("click", () => {
      if (modalQuantity < product.stock) {
        modalQuantity++;
        qtyValue.textContent = modalQuantity;
      }
    });

    addToCartBtn.addEventListener("click", () => {
      addToCart(product, modalQuantity);
      closeModal();
    });
  }

  // ========================================
  // Filter & Search Functions
  // ========================================

  /**
   * Filter products by category
   */
  function filterByCategory(category) {
    state.currentCategory = category;

    if (category === "all") {
      state.filteredProducts = [...state.products];
    } else {
      state.filteredProducts = state.products.filter(
        (product) => product.category === category,
      );
    }

    // Apply search filter if there's a search query
    if (state.searchQuery) {
      applySearchFilter();
    } else {
      renderProducts();
    }
  }

  /**
   * Filter products by search query
   */
  function applySearchFilter() {
    const query = state.searchQuery.toLowerCase().trim();

    if (!query) {
      filterByCategory(state.currentCategory);
      return;
    }

    let filtered = state.products.filter((product) =>
      product.title.toLowerCase().includes(query),
    );

    // Apply category filter
    if (state.currentCategory !== "all") {
      filtered = filtered.filter(
        (product) => product.category === state.currentCategory,
      );
    }

    state.filteredProducts = filtered;
    renderProducts();
  }

  // ========================================
  // Modal Functions
  // ========================================

  /**
   * Open product modal
   */
  function openModal(product) {
    renderProductModal(product);
    elements.productModal.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  /**
   * Close product modal
   */
  function closeModal() {
    elements.productModal.classList.remove("active");
    document.body.style.overflow = "";
  }

  // ========================================
  // Cart Sidebar Functions
  // ========================================

  /**
   * Open cart sidebar
   */
  function openCart() {
    elements.cartOverlay.classList.add("active");
    document.body.style.overflow = "hidden";
  }

  /**
   * Close cart sidebar
   */
  function closeCart() {
    elements.cartOverlay.classList.remove("active");
    document.body.style.overflow = "";
  }

  /**
   * Checkout
   */
  function checkout() {
    if (state.cart.length === 0) {
      showToast("Your cart is empty");
      return;
    }

    showToast(`Order placed! Total: ${formatPrice(calculateTotal())}`);
    state.cart = [];
    saveCart();
    updateCartCount();
    renderCart();
    closeCart();
  }

  // ========================================
  // Event Handlers
  // ========================================

  /**
   * Handle product card click
   */
  function handleProductClick(event) {
    const card = event.target.closest(".product-card");
    if (!card) return;

    const productId = parseInt(card.dataset.productId);
    const product = state.products.find((p) => p.id === productId);

    if (product) {
      openModal(product);
    }
  }

  /**
   * Handle filter button click
   */
  function handleFilterClick(event) {
    const btn = event.target.closest(".filter-btn");
    if (!btn) return;

    // Update active state
    document
      .querySelectorAll(".filter-btn")
      .forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");

    // Filter products
    const category = btn.dataset.category;
    filterByCategory(category);
  }

  /**
   * Handle search input
   */
  function handleSearch(event) {
    state.searchQuery = event.target.value;
    applySearchFilter();
  }

  // ========================================
  // Initialization
  // ========================================

  /**
   * Initialize the application
   */
  async function init() {
    // Load cart from localStorage
    loadCart();
    updateCartCount();
    renderCart();

    // Show loading state
    elements.loading.classList.add("active");
    elements.productsGrid.innerHTML = "";

    // Fetch products
    state.products = await fetchProducts();
    state.filteredProducts = [...state.products];

    // Hide loading state
    elements.loading.classList.remove("active");

    // Render products
    renderProducts();

    // Attach event listeners
    elements.searchInput.addEventListener(
      "input",
      debounce(handleSearch, CONFIG.DEBOUNCE_DELAY),
    );
    elements.productsGrid.addEventListener("click", handleProductClick);
    document
      .querySelector(".filters")
      .addEventListener("click", handleFilterClick);

    // Cart events
    elements.cartBtn.addEventListener("click", openCart);
    elements.cartClose.addEventListener("click", closeCart);
    elements.cartOverlay.addEventListener("click", (e) => {
      if (e.target === elements.cartOverlay) closeCart();
    });
    elements.checkoutBtn.addEventListener("click", checkout);

    // Modal events
    elements.modalClose.addEventListener("click", closeModal);
    elements.productModal.addEventListener("click", (e) => {
      if (e.target === elements.productModal) closeModal();
    });

    // Close modals on escape key
    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape") {
        closeModal();
        closeCart();
      }
    });
  }

  // ========================================
  // Public API
  // ========================================
  window.shopApp = {
    updateQuantity: updateQuantity,
    removeFromCart: removeFromCart,
  };

  // Start the application
  init();
})();
