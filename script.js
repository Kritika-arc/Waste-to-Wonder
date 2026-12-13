// ===== 1. HELPERS =====
const get = id => document.getElementById(id);
const load = key => JSON.parse(localStorage.getItem(key)) || [];
const save = (key, data) => localStorage.setItem(key, JSON.stringify(data));

// Stops text typed by users from being treated as HTML code
function safe(text) {
  const div = document.createElement("div");
  div.textContent = text;
  return div.innerHTML.replace(/"/g, "&quot;");
}

function currentUser() {
  return load("users").find(u => u.email === localStorage.getItem("loggedInEmail"));
}

// ===== 2. CHANGING PAGES =====
function showPage() {
  let page = location.hash.slice(1) || "home";
  if (!get(page)) page = "home";
  const user = currentUser();

  // Private pages need a login
  if (["collector", "creator", "inbox"].includes(page) && !user) {
    location.hash = "login";
    return;
  }
  // Each dashboard is only for its own account type
  if ((page === "collector" || page === "creator") && user.type.toLowerCase() !== page) {
    alert("This page is only for " + page + " accounts.");
    location.hash = user.type.toLowerCase();
    return;
  }

  document.querySelectorAll(".page").forEach(s => s.classList.toggle("active", s.id === page));
  document.querySelectorAll(".links a").forEach(a => a.classList.toggle("active", a.hash === "#" + page));
  get("loginLink").hidden = !!user;
  get("logoutBtn").hidden = !user;
  get("links").classList.remove("open");

  if (page === "collector") showMyMaterials();
  if (page === "creator") showAllMaterials();
  if (page === "marketplace") showProducts();
  if (page === "inbox") showInbox();
}

// ===== 3. SIGN UP, LOGIN, LOGOUT =====
function startSession(user) {
  localStorage.setItem("loggedInEmail", user.email);
  location.hash = user.type.toLowerCase();
}

get("signupForm").onsubmit = event => {
  event.preventDefault();
  const users = load("users");
  const user = {
    name: get("name").value,
    email: get("email").value.toLowerCase(),
    password: get("password").value,
    type: get("type").value
  };
  if (users.some(u => u.email === user.email)) return alert("This email is already registered.");
  users.push(user);
  save("users", users);
  event.target.reset();
  startSession(user);
};

get("loginForm").onsubmit = event => {
  event.preventDefault();
  const email = get("loginEmail").value.toLowerCase();
  const user = load("users").find(u => u.email === email && u.password === get("loginPassword").value);
  if (!user) return alert("Wrong email or password.");
  event.target.reset();
  startSession(user);
};

get("logoutBtn").onclick = () => {
  localStorage.removeItem("loggedInEmail");
  location.hash = "home";
  showPage();
};

// ===== 4. COLLECTOR =====
get("wasteForm").onsubmit = event => {
  event.preventDefault();
  const materials = load("materials");
  materials.push({
    id: Date.now(),
    owner: currentUser().email,
    name: get("material").value,
    quantity: get("quantity").value,
    place: get("place").value
  });
  save("materials", materials);
  event.target.reset();
  showMyMaterials();
};

function showMyMaterials() {
  const mine = load("materials").filter(m => m.owner === currentUser().email);
  get("myMaterials").innerHTML = mine.map(m => `
    <div class="card">
      <h3>${safe(m.name)}</h3>
      <p>${m.quantity} kg · ${safe(m.place)}</p>
      <button class="btn" onclick="deleteMaterial(${m.id})">Delete</button>
    </div>`).join("") || "<p>No materials yet.</p>";
}

function deleteMaterial(id) {
  save("materials", load("materials").filter(m => m.id !== id));
  showMyMaterials();
}

// ===== 5. CREATOR =====
function showAllMaterials() {
  get("allMaterials").innerHTML = load("materials").map(m => `
    <div class="card">
      <h3>${safe(m.name)}</h3>
      <p>${m.quantity} kg · ${safe(m.place)}</p>
      <button class="btn" onclick="sendMessage('${m.id}', 'materials')">Request</button>
    </div>`).join("") || "<p>No materials available yet.</p>";
}

get("productForm").onsubmit = event => {
  event.preventDefault();
  const products = load("products");
  products.push({
    id: Date.now(),
    owner: currentUser().email,
    name: get("title").value,
    price: get("price").value,
    details: get("details").value
  });
  save("products", products);
  event.target.reset();
  location.hash = "marketplace";
};

// ===== 6. MARKETPLACE =====
function showProducts() {
  get("productList").innerHTML = load("products").map(p => `
    <div class="card">
      <h3>${safe(p.name)}</h3>
      <p>${safe(p.details)}</p>
      <p><b>Rs. ${p.price}</b></p>
      <button class="btn" onclick="sendMessage('${p.id}', 'products')">Contact Seller</button>
    </div>`).join("") || "<p>No products yet. Creators can add them.</p>";
}

// ===== 7. MESSAGES =====
function addMessage(to, text) {
  const messages = load("messages");
  messages.push({ from: currentUser().email, to: to, text: text });
  save("messages", messages);
}

// Used by the "Request" and "Contact Seller" buttons
function sendMessage(id, listName) {
  const user = currentUser();
  if (!user) {
    location.hash = "login";
    return;
  }
  const item = load(listName).find(i => String(i.id) === id);
  if (item.owner === user.email) return alert("This is your own item.");
  addMessage(item.owner, "Hello, I am interested in: " + item.name);
  alert("Message sent!");
}

function showInbox() {
  const me = currentUser().email;
  get("to").innerHTML = load("users").filter(u => u.email !== me)
    .map(u => `<option value="${safe(u.email)}">${safe(u.name)} (${u.type})</option>`).join("");

  get("messageList").innerHTML = load("messages")
    .filter(m => m.from === me || m.to === me)
    .reverse()
    .map(m => `
      <div class="card">
        <b>${m.from === me ? "To: " + safe(m.to) : "From: " + safe(m.from)}</b>
        <p>${safe(m.text)}</p>
      </div>`).join("") || "<p>No messages yet.</p>";
}

get("messageForm").onsubmit = event => {
  event.preventDefault();
  addMessage(get("to").value, get("text").value);
  get("text").value = "";
  showInbox();
};

// ===== 8. START THE WEBSITE =====
get("menuBtn").onclick = () => get("links").classList.toggle("open");
window.onhashchange = showPage;
showPage();