
// =====================================
// WASTE TO WONDER - FRONTEND JAVASCRIPT
// =====================================

// Load saved data from the browser
function loadData(key, fallback) {
  try {
    const saved = localStorage.getItem(key);
    return saved ? JSON.parse(saved) : fallback;
  } catch {
    return fallback;
  }
}

let currentUser = loadData("ww_user", null);
let materials = loadData("ww_materials", [
  {
    id: 1,
    name: "Plastic Bottles",
    category: "Plastic",
    quantity: "5 kg",
    price: 100,
    location: "Kathmandu",
    description: "Clean plastic bottles suitable for upcycling.",
    image: "",
    owner: "Demo Collector",
    status: "Available"
  },
  {
    id: 2,
    name: "Old Cardboard",
    category: "Paper",
    quantity: "3 kg",
    price: 60,
    location: "Lalitpur",
    description: "Reusable cardboard for crafts and packaging.",
    image: "",
    owner: "Demo Collector",
    status: "Available"
  },
  {
    id: 3,
    name: "Scrap Fabric",
    category: "Fabric",
    quantity: "2 kg",
    price: 150,
    location: "Bhaktapur",
    description: "Fabric pieces that can be used for handmade products.",
    image: "",
    owner: "Demo Collector",
    status: "Available"
  }
]);

let products = loadData("ww_products", []);
let cart = loadData("ww_cart", []);

// Save information in this browser
function saveData() {
  try {
    localStorage.setItem("ww_user", JSON.stringify(currentUser));
    localStorage.setItem("ww_materials", JSON.stringify(materials));
    localStorage.setItem("ww_products", JSON.stringify(products));
    localStorage.setItem("ww_cart", JSON.stringify(cart));
  } catch (error) {
    alert("Browser storage is full. Try using smaller photos.");
  }
}

// Show a small notification
function showToast(message) {
  const toast = document.getElementById("toast");
  toast.textContent = message;
  toast.classList.add("show");

  setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

// Change between website pages
function showPage(pageName) {
  document.querySelectorAll(".page").forEach(page => {
    page.classList.remove("active");
  });

  const selectedPage = document.getElementById(pageName);

  if (selectedPage) {
    selectedPage.classList.add("active");
  }

  if (pageName === "dashboard") {
    updateDashboard();
  }

  if (pageName === "marketplace") {
    renderMaterials();
  }

  if (pageName === "cart") {
    renderCart();
  }

  if (pageName === "sell") {
    renderProducts();
  }

  if (pageName === "home") {
    renderHomeMaterials();
  }

  window.scrollTo({ top: 0, behavior: "smooth" });
}

// Demo login
function login() {
  const name = document.getElementById("userName").value.trim();
  const role = document.getElementById("userRole").value;

  if (!name) {
    showToast("Please enter your name.");
    return;
  }

  currentUser = { name, role };
  saveData();

  updateNavigation();
  updateDashboard();

  showToast("Welcome, " + name + "!");
  showPage("dashboard");
}

// Logout
function logout() {
  currentUser = null;
  saveData();
  updateNavigation();
  showToast("You have logged out.");
  showPage("home");
}

// Update login and logout buttons
function updateNavigation() {
  const loginButton = document.getElementById("loginButton");
  const logoutButton = document.getElementById("logoutButton");

  if (currentUser) {
    loginButton.classList.add("hidden");
    logoutButton.classList.remove("hidden");
  } else {
    loginButton.classList.remove("hidden");
    logoutButton.classList.add("hidden");
  }
}

// Dashboard content according to role
function updateDashboard() {
  const collector = document.getElementById("collectorDashboard");
  const creator = document.getElementById("creatorDashboard");
  const guest = document.getElementById("guestDashboard");

  collector.classList.add("hidden");
  creator.classList.add("hidden");
  guest.classList.add("hidden");

  if (!currentUser) {
    guest.classList.remove("hidden");
    document.getElementById("dashboardTitle").textContent = "Dashboard";
    document.getElementById("welcomeMessage").textContent = "";
    return;
  }

  document.getElementById("welcomeMessage").textContent =
    "Welcome back, " + currentUser.name + "!";

  if (currentUser.role === "collector") {
    document.getElementById("dashboardTitle").textContent =
      "Collector Dashboard";

    collector.classList.remove("hidden");
    renderMyMaterials();
    updateCollectorStats();
  } else {
    document.getElementById("dashboardTitle").textContent =
      "Creator Dashboard";

    creator.classList.remove("hidden");

    document.getElementById("creatorMaterialCount").textContent =
      materials.filter(item => item.status === "Available").length;

    document.getElementById("creatorProductCount").textContent =
      products.filter(item => item.owner === currentUser.name).length;

    document.getElementById("creatorCartCount").textContent = cart.length;
  }
}

// Read an uploaded photo
function readImage(file) {
  return new Promise(resolve => {
    if (!file) {
      resolve("");
      return;
    }

    if (!file.type.startsWith("image/")) {
      showToast("Please select an image file.");
      resolve("");
      return;
    }

    // Resize image to reduce browser storage usage
    const image = new Image();
    const reader = new FileReader();

    reader.onload = event => {
      image.onload = () => {
        const canvas = document.createElement("canvas");
        const maxSize = 700;

        let width = image.width;
        let height = image.height;

        if (width > height && width > maxSize) {
          height = Math.round(height * maxSize / width);
          width = maxSize;
        } else if (height > maxSize) {
          width = Math.round(width * maxSize / height);
          height = maxSize;
        }

        canvas.width = width;
        canvas.height = height;

        const context = canvas.getContext("2d");
        context.drawImage(image, 0, 0, width, height);

        resolve(canvas.toDataURL("image/jpeg", 0.65));
      };

      image.onerror = () => resolve("");
      image.src = event.target.result;
    };

    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

// Add material form
document.getElementById("materialForm").addEventListener("submit", async function(event) {
  event.preventDefault();

  if (!currentUser || currentUser.role !== "collector") {
    showToast("Please log in as a collector.");
    return;
  }

  const imageFile = document.getElementById("materialImage").files[0];
  const image = await readImage(imageFile);

  const material = {
    id: Date.now(),
    name: document.getElementById("materialName").value.trim(),
    category: document.getElementById("materialCategory").value,
    quantity: document.getElementById("materialQuantity").value.trim(),
    price: Number(document.getElementById("materialPrice").value),
    location: document.getElementById("materialLocation").value.trim(),
    description: document.getElementById("materialDescription").value.trim(),
    image: image,
    owner: currentUser.name,
    status: "Available"
  };

  materials.unshift(material);
  saveData();

  this.reset();
  renderMyMaterials();
  renderMaterials();
  renderHomeMaterials();
  updateCollectorStats();

  showToast("Material added successfully!");
});

// Create a material card
function materialCard(item) {
  const imageContent = item.image
    ? `<img src="${item.image}" alt="${escapeHTML(item.name)}">`
    : "♻";

  return `
    <article class="product-card">
      <div class="product-image">${imageContent}</div>
      <div class="product-info">
        <h3>${escapeHTML(item.name)}</h3>
        <p>${escapeHTML(item.description || "Reusable material.")}</p>
        <p class="product-meta">
          ${escapeHTML(item.category)} · ${escapeHTML(item.quantity)}
        </p>
        <p class="product-meta">Location: ${escapeHTML(item.location)}</p>
        <p class="product-meta">Collector: ${escapeHTML(item.owner)}</p>
        <div class="price">NPR ${Number(item.price).toLocaleString("en-IN")}</div>
        <button class="primary-button" onclick="requestMaterial(${item.id})">
          Request Material
        </button>
      </div>
    </article>
  `;
}

// Display all available materials
function renderMaterials() {
  const container = document.getElementById("marketMaterials");
  const search = document.getElementById("materialSearch").value.toLowerCase();
  const category = document.getElementById("categoryFilter").value;

  const filtered = materials.filter(item => {
    const matchesSearch =
      item.name.toLowerCase().includes(search) ||
      item.location.toLowerCase().includes(search) ||
      item.category.toLowerCase().includes(search);

    const matchesCategory =
      category === "All" || item.category === category;

    return item.status === "Available" && matchesSearch && matchesCategory;
  });

  if (filtered.length === 0) {
    container.innerHTML =
      `<div class="empty-state">No materials found. Try another search.</div>`;
    return;
  }

  container.innerHTML = filtered.map(materialCard).join("");
}

// Display materials on homepage
function renderHomeMaterials() {
  const container = document.getElementById("homeMaterials");

  const latest = materials
    .filter(item => item.status === "Available")
    .slice(0, 3);

  container.innerHTML = latest.length
    ? latest.map(materialCard).join("")
    : `<div class="empty-state">No materials listed yet.</div>`;
}

// Show collector's own materials
function renderMyMaterials() {
  const container = document.getElementById("myMaterials");

  if (!currentUser || currentUser.role !== "collector") return;

  const mine = materials.filter(item => item.owner === currentUser.name);

  if (mine.length === 0) {
    container.innerHTML =
      `<div class="empty-state">You haven't listed any materials yet.</div>`;
    return;
  }

  container.innerHTML = mine.map(item => `
    <div class="stack-item">
      <h4>${escapeHTML(item.name)}</h4>
      <p>${escapeHTML(item.category)} · ${escapeHTML(item.quantity)}</p>
      <p>NPR ${Number(item.price).toLocaleString("en-IN")} · ${escapeHTML(item.status)}</p>
      <p>${escapeHTML(item.location)}</p>
      <div class="small-actions">
        <button onclick="editMaterial(${item.id})">Edit</button>
        <button onclick="toggleMaterial(${item.id})">
          ${item.status === "Available" ? "Mark unavailable" : "Mark available"}
        </button>
        <button class="delete-button" onclick="deleteMaterial(${item.id})">Delete</button>
      </div>
    </div>
  `).join("");
}

// Collector statistics
function updateCollectorStats() {
  if (!currentUser || currentUser.role !== "collector") return;

  const mine = materials.filter(item => item.owner === currentUser.name);

  document.getElementById("myMaterialCount").textContent = mine.length;

  document.getElementById("availableCount").textContent =
    mine.filter(item => item.status === "Available").length;

  document.getElementById("requestedCount").textContent =
    mine.filter(item => item.status === "Requested").length;
}

// Edit a material
function editMaterial(id) {
  const item = materials.find(material => material.id === id);

  if (!item) return;

  const newName = prompt("Enter material name:", item.name);
  if (newName === null || !newName.trim()) return;

  const newQuantity = prompt("Enter quantity:", item.quantity);
  if (newQuantity === null || !newQuantity.trim()) return;

  const newPrice = prompt("Enter price in NPR:", item.price);
  if (newPrice === null || newPrice.trim() === "" || Number(newPrice) < 0 || !Number.isFinite(Number(newPrice))) {
    showToast("Please enter a valid price.");
    return;
  }

  item.name = newName.trim();
  item.quantity = newQuantity.trim();
  item.price = Number(newPrice);

  saveData();
  renderMyMaterials();
  renderMaterials();
  renderHomeMaterials();

  showToast("Material updated.");
}

// Mark material available/unavailable
function toggleMaterial(id) {
  const item = materials.find(material => material.id === id);

  if (!item) return;

  item.status = item.status === "Available" ? "Unavailable" : "Available";

  saveData();
  renderMyMaterials();
  renderMaterials();
  renderHomeMaterials();
  updateCollectorStats();

  showToast("Material status updated.");
}

// Delete material
function deleteMaterial(id) {
  if (!confirm("Are you sure you want to delete this material?")) return;

  materials = materials.filter(item => item.id !== id);

  saveData();
  renderMyMaterials();
  renderMaterials();
  renderHomeMaterials();
  updateCollectorStats();

  showToast("Material deleted.");
}

// Request a material
function requestMaterial(id) {
  if (!currentUser) {
    showToast("Please log in first.");
    showPage("login");
    return;
  }

  if (currentUser.role !== "creator") {
    showToast("Log in as a creator to request materials.");
    return;
  }

  const item = materials.find(material => material.id === id);

  if (!item || item.status !== "Available") {
    showToast("This material is no longer available.");
    return;
  }

  if (item.owner === currentUser.name) {
    showToast("You cannot request your own material.");
    return;
  }

  item.status = "Requested";
  item.requestedBy = currentUser.name;

  saveData();
  renderMaterials();
  renderMyMaterials();
  renderHomeMaterials();

  showToast("Material request submitted!");
}

// Add a product
document.getElementById("productForm").addEventListener("submit", async function(event) {
  event.preventDefault();

  if (!currentUser || currentUser.role !== "creator") {
    showToast("Please log in as a creator.");
    return;
  }

  const imageFile = document.getElementById("productImage").files[0];
  const image = await readImage(imageFile);

  const product = {
    id: Date.now(),
    name: document.getElementById("productName").value.trim(),
    price: Number(document.getElementById("productPrice").value),
    description: document.getElementById("productDescription").value.trim(),
    image: image,
    owner: currentUser.name
  };

  products.unshift(product);
  saveData();

  this.reset();
  renderProducts();

  document.getElementById("creatorProductCount").textContent =
    products.filter(item => item.owner === currentUser.name).length;

  showToast("Product listed successfully!");
});

// Display creator's products
function renderProducts() {
  const container = document.getElementById("myProducts");

  if (!currentUser || currentUser.role !== "creator") {
    container.innerHTML = `<div class="empty-state">Log in as a creator to list products.</div>`;
    return;
  }

  const mine = products.filter(item => item.owner === currentUser.name);

  if (mine.length === 0) {
    container.innerHTML = `<div class="empty-state">You haven't listed any products yet.</div>`;
    return;
  }

  container.innerHTML = mine.map(item => `
    <div class="stack-item">
      <h4>${escapeHTML(item.name)}</h4>
      <p>NPR ${Number(item.price).toLocaleString("en-IN")}</p>
      <p>${escapeHTML(item.description)}</p>
      <div class="small-actions">
        <button class="delete-button" onclick="deleteProduct(${item.id})">Delete</button>
      </div>
    </div>
  `).join("");
}

// Delete product
function deleteProduct(id) {
  if (!confirm("Delete this product?")) return;

  products = products.filter(item => item.id !== id);

  saveData();
  renderProducts();

  if (currentUser) {
    document.getElementById("creatorProductCount").textContent =
      products.filter(item => item.owner === currentUser.name).length;
  }

  showToast("Product deleted.");
}

// Add a product to cart
function addToCart(id) {
  const product = products.find(item => item.id === id);

  if (!product) return;

  if (!currentUser) {
    showToast("Please log in first.");
    showPage("login");
    return;
  }

  cart.push({
    id: Date.now(),
    productId: product.id,
    name: product.name,
    price: product.price
  });

  saveData();
  updateCartCount();

  showToast("Product added to cart.");
}

// Display products and materials in the home page
function productCard(item) {
  const imageContent = item.image
    ? `<img src="${item.image}" alt="${escapeHTML(item.name)}">`
    : "✦";

  return `
    <article class="product-card">
      <div class="product-image">${imageContent}</div>
      <div class="product-info">
        <h3>${escapeHTML(item.name)}</h3>
        <p>${escapeHTML(item.description || "Handmade upcycled product.")}</p>
        <p class="product-meta">Created by ${escapeHTML(item.owner)}</p>
        <div class="price">NPR ${Number(item.price).toLocaleString("en-IN")}</div>
        <button class="primary-button" onclick="addToCart(${item.id})">
          Add to Cart
        </button>
      </div>
    </article>
  `;
}

// Cart count in navigation
function updateCartCount() {
  document.getElementById("cartCount").textContent = cart.length;
}

// Display cart items
function renderCart() {
  const container = document.getElementById("cartItems");
  const totalElement = document.getElementById("cartTotal");

  if (cart.length === 0) {
    container.innerHTML = `<div class="empty-state">Your cart is empty.</div>`;
    totalElement.textContent = "0";
    return;
  }

  container.innerHTML = cart.map(item => `
    <div class="cart-row">
      <div>
        <strong>${escapeHTML(item.name)}</strong>
        <p class="muted">NPR ${Number(item.price).toLocaleString("en-IN")}</p>
      </div>
      <button onclick="removeFromCart(${item.id})">Remove</button>
    </div>
  `).join("");

  const total = cart.reduce((sum, item) => sum + Number(item.price), 0);
  totalElement.textContent = total.toLocaleString("en-IN");
}

// Remove cart item
function removeFromCart(id) {
  cart = cart.filter(item => item.id !== id);

  saveData();
  renderCart();
  updateCartCount();

  showToast("Item removed.");
}

// Demo checkout
function checkout() {
  if (!currentUser) {
    showToast("Please log in first.");
    showPage("login");
    return;
  }

  if (cart.length === 0) {
    showToast("Your cart is empty.");
    return;
  }

  const total = cart.reduce((sum, item) => sum + Number(item.price), 0);

  alert(
    "Demo order placed successfully!\n" +
    "Total: NPR " + total.toLocaleString("en-IN") +
    "\nNo real payment was made."
  );

  cart = [];
  saveData();
  renderCart();
  updateCartCount();

  showToast("Thank you for your order!");
}

// Simple built-in idea generator
function generateIdeas() {
  const material = document.getElementById("ideaMaterial").value.trim();
  const result = document.getElementById("ideaResults");

  if (!material) {
    showToast("Please enter a material first.");
    return;
  }

  const text = material.toLowerCase();

  let ideas = [
    ["Creative home decor", `Transform ${material} into decorative items for homes.`],
    ["Useful everyday products", `Explore ways to turn ${material} into useful daily products.`],
    ["Handmade gifts", `Create handmade gifts using cleaned and prepared ${material}.`]
  ];

  if (text.includes("plastic") || text.includes("bottle")) {
    ideas = [
      ["Bottle planters", "Cut and decorate plastic bottles to make small plant pots."],
      ["Vertical garden", "Connect several bottles to create a space-saving vertical garden."],
      ["Decorative lamps", "Use suitable clean bottles to create decorative light covers."]
    ];
  } else if (text.includes("paper") || text.includes("cardboard")) {
    ideas = [
      ["Storage organizers", "Make desk organizers and storage boxes from cardboard."],
      ["Paper crafts", "Create handmade flowers, greeting cards and decorations."],
      ["Gift packaging", "Transform cardboard into creative gift boxes."]
    ];
  } else if (text.includes("cloth") || text.includes("fabric") || text.includes("clothes")) {
    ideas = [
      ["Reusable bags", "Sew old fabric into reusable shopping bags."],
      ["Patchwork products", "Combine fabric pieces to create cushion covers."],
      ["Accessories", "Make hair bands, pouches and small accessories."]
    ];
  } else if (text.includes("tyre")) {
    ideas = [
      ["Garden planters", "Clean and paint old tyres to create outdoor planters."],
      ["Outdoor seating", "Reuse tyres to create simple garden seats."],
      ["Playground designs", "Use suitable tyres in safe outdoor play structures."]
    ];
  } else if (text.includes("glass")) {
    ideas = [
      ["Decorative jars", "Clean glass jars and decorate them as storage containers."],
      ["Vases", "Turn suitable glass bottles into flower vases."],
      ["Candle holders", "Reuse suitable glass containers as decorative holders."]
    ];
  } else if (text.includes("metal") || text.includes("can")) {
    ideas = [
      ["Pen holders", "Clean and decorate metal cans as desk organizers."],
      ["Small planters", "Reuse suitable containers as plant pots."],
      ["Wall art", "Create decorative artwork from safely prepared metal pieces."]
    ];
  }

  result.innerHTML = `
    <h3>Ideas for ${escapeHTML(material)}</h3>
    ${ideas.map(idea => `
      <div class="idea-item">
        <h4>${escapeHTML(idea[0])}</h4>
        <p>${escapeHTML(idea[1])}</p>
      </div>
    `).join("")}
  `;
}

// Basic protection when displaying user-entered text
function escapeHTML(value) {
  return String(value).replace(/[&<>"']/g, character => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#039;"
  })[character]);
}

// Start website
function initializeWebsite() {
  updateNavigation();
  updateCartCount();
  renderHomeMaterials();
  renderMaterials();

  if (currentUser) {
    updateDashboard();
  }
}

initializeWebsite();
