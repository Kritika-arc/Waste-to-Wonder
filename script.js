// ===== 1. HELPERS =====
const get = id => document.getElementById(id);
const load = key => JSON.parse(localStorage.getItem(key)) || [];
// Returns false if the browser's storage is full
function save(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
    return true;
  } catch (error) {
    alert("Storage is full. Please delete some old items.");
    return false;
  }
}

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
    alert("This page is only for " + (page === "collector" ? "Waste Collector" : "Creator") + " accounts.");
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
    mobile: get("mobile").value,
    password: get("password").value,
    type: get("type").value
  };
  if (users.some(u => u.email === user.email)) return alert("This email is already registered.");
  users.push(user);
  if (!save("users", users)) return;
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

// ===== 4. CARDS (used by the dashboards and the marketplace) =====
function findUser(email) {
  return load("users").find(u => u.email === email) || { name: "Unknown", type: "" };
}

const typeName = type => type === "Collector" ? "Waste Collector" : type;

// Builds one card. "buttons" is the HTML shown at the bottom.
function card(item, buttons) {
  const owner = findUser(item.owner);
  const isMaterial = item.quantity !== undefined;
  const status = item.status || "Available";
  // Phone numbers are only shown to people who are logged in
  const mobile = currentUser() ? safe(owner.mobile || "Not given") : "Log in to see";
  return `
    <div class="card">
      ${item.photo ? `<img src="${item.photo}" alt="${safe(item.name)}">` : `<div class="no-photo">${isMaterial ? "♻️" : "🎁"}</div>`}
      <h3>${safe(item.name)}</h3>
      <p class="price">Rs. ${safe(item.price || 0)}</p>
      ${isMaterial ? `<p>${safe(item.quantity)} kg · ${safe(item.category || "Other")} · ${safe(item.place)}</p>` : `<p>${safe(item.details)}</p>`}
      <span class="badge ${status === "Sold" ? "sold" : ""}">${status}</span>
      <p>👤 ${safe(owner.name)}<br>📞 ${mobile}</p>
      ${buttons}
    </div>`;
}

// ===== 5. WASTE COLLECTOR =====
let editId = null;     // the item being edited (null means a new item)
let photoData = "";    // the chosen photo

// Makes a photo small, because localStorage has very little space
async function shrinkPhoto(file) {
  const picture = await createImageBitmap(file);
  const canvas = document.createElement("canvas");
  canvas.width = Math.min(400, picture.width);
  canvas.height = picture.height * canvas.width / picture.width;
  canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL("image/jpeg", 0.7);
}

function showPreview() {
  get("preview").hidden = !photoData;
  get("preview").src = photoData;
}

async function choosePhoto(event) {
  const file = event.target.files[0];
  if (!file) return;
  try {
    photoData = await shrinkPhoto(file);
    showPreview();
  } catch (error) {
    alert("This picture could not be read. Please try a JPG or PNG.");
  }
  event.target.value = "";
}
get("camera").onchange = choosePhoto;
get("photo").onchange = choosePhoto;

function openItemBox(id) {
  const item = load("materials").find(m => m.id === id);
  editId = item ? item.id : null;
  get("wasteForm").reset();
  get("formTitle").textContent = item ? "Edit Item" : "Add Item";
  get("saveBtn").textContent = item ? "Save Changes" : "List Item";
  if (item) {
    get("material").value = item.name;
    get("itemPrice").value = item.price || 0;
    get("quantity").value = item.quantity;
    get("category").value = item.category || "Other";
    get("place").value = item.place;
    get("status").value = item.status || "Available";
  }
  photoData = item ? item.photo || "" : "";
  showPreview();
  get("itemBox").showModal();
}
get("cancelBtn").onclick = () => get("itemBox").close();

get("wasteForm").onsubmit = event => {
  event.preventDefault();
  if (!photoData && editId === null) return alert("Please take or upload a photo.");
  const materials = load("materials");
  const item = {
    id: editId || Date.now(),
    owner: currentUser().email,
    name: get("material").value,
    price: get("itemPrice").value,
    quantity: get("quantity").value,
    category: get("category").value,
    place: get("place").value,
    status: get("status").value,
    photo: photoData
  };
  const index = materials.findIndex(m => m.id === editId);
  if (index >= 0) materials[index] = item;
  else materials.push(item);
  if (!save("materials", materials)) return;
  get("itemBox").close();
  showMyMaterials();
};

function showMyMaterials() {
  const mine = load("materials").filter(m => m.owner === currentUser().email);
  const weight = mine.reduce((sum, m) => sum + Number(m.quantity), 0);
  get("summary").textContent = "Listings: " + mine.length + " · Total weight: " + Math.round(weight * 10) / 10 + " kg";

  // The + button is the first box, and the items sit next to it
  const addButton = `<button class="add-card" onclick="openItemBox()"><span>+</span>Add Item</button>`;
  get("myMaterials").innerHTML = addButton + mine.slice().reverse().map(m => card(m, `
    <button class="btn" onclick="openItemBox(${m.id})">Edit</button>
    <button class="btn btn-red" onclick="removeItem('materials', ${m.id})">Remove</button>`)).join("");
}

function removeItem(listName, id) {
  if (!confirm("Remove this listing?")) return;
  save(listName, load(listName).filter(i => i.id !== id));
  showPage();
}

// ===== 6. CREATOR AND MARKETPLACE =====
function requestButton(item, listName, label) {
  const user = currentUser();
  if (user && item.owner === user.email) return `<br><button class="btn btn-red" onclick="removeItem('${listName}', ${item.id})">Remove</button>`;
  if (item.status === "Sold") return "";
  return `<button class="btn" onclick="sendMessage('${item.id}', '${listName}')">${label}</button>`;
}

function showAllMaterials() {
  const word = get("search").value.toLowerCase();
  get("allMaterials").innerHTML = load("materials")
    .filter(m => (m.name + " " + (m.category || "") + " " + m.place).toLowerCase().includes(word))
    .reverse()
    .map(m => card(m, requestButton(m, "materials", "Request")))
    .join("") || "<p>No materials found.</p>";
}
get("search").oninput = showAllMaterials;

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
  if (!save("products", products)) return;
  event.target.reset();
  location.hash = "marketplace";
};

function showProducts() {
  const choice = get("filter").value;
  let html = "";
  if (choice !== "materials") html += load("products").reverse().map(p => card(p, requestButton(p, "products", "Contact Seller"))).join("");
  if (choice !== "products") html += load("materials").reverse().map(m => card(m, requestButton(m, "materials", "Contact Seller"))).join("");
  get("productList").innerHTML = html || "<p>Nothing is listed yet.</p>";
}
get("filter").onchange = showProducts;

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
    .map(u => `<option value="${safe(u.email)}">${safe(u.name)} (${typeName(u.type)})</option>`).join("");

  get("messageList").innerHTML = load("messages")
    .filter(m => m.from === me || m.to === me)
    .reverse()
    .map(m => `
      <div class="card">
        <b>${m.from === me ? "To: " + safe(findUser(m.to).name) : "From: " + safe(findUser(m.from).name)}</b>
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