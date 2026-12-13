// =====================================================================
// WASTE TO WONDER
// STEP 1: paste your own Firebase settings here (see the setup steps).
// These values are safe to publish. Never put a Gemini API key here.
// =====================================================================
const firebaseConfig = {
  apiKey: "PASTE_HERE",
  authDomain: "PASTE_HERE",
  projectId: "PASTE_HERE",
  appId: "PASTE_HERE"
};
const AI_MODEL = "gemini-3.8-flash";
const SDK = "https://www.gstatic.com/firebasejs/13.4.0/";

// ===== 1. HELPERS =====
const get = id => document.getElementById(id);
const MATERIAL_TYPES = ["Plastic", "Paper", "Cardboard", "Glass", "Metal", "Fabric", "Wood", "Other"];
const PRODUCT_TYPES = ["Home decor", "Bags", "Furniture", "Garden", "Toys", "Art", "Other"];

// Stops text typed by users from being treated as HTML code
function safe(text) {
  const div = document.createElement("div");
  div.textContent = text ?? "";
  return div.innerHTML.replace(/"/g, "&quot;");
}
const button = (label, action, id, style = "") =>
  `<button class="btn ${style}" data-action="${action}" data-id="${safe(id)}">${label}</button>`;
const empty = text => `<p>${text}</p>`;
const typeName = type => type === "Collector" ? "Waste Collector" : type;
const millis = item => item.createdAt?.toMillis ? item.createdAt.toMillis() : Date.now();
const newestFirst = list => [...list].sort((a, b) => millis(b) - millis(a));

// ===== 2. SHARED DATA (kept up to date by Firebase) =====
let auth, db, fb = {}, ai;
let me = null;          // the logged-in user's profile
let ready = false;      // true once we know who is logged in
let stopList = [];      // live listeners to stop at logout
let chatWith = "";
const data = { users: [], materials: [], products: [], requests: [], orders: [], messages: [] };

const userOf = id => data.users.find(u => u.id === id) || { name: "User", mobile: "", type: "" };
const phoneLink = id => {
  if (!me) return "Log in to see the number";
  const mobile = userOf(id).mobile;
  return mobile ? `<a href="tel:${safe(mobile)}">${safe(mobile)}</a>` : "Not given";
};

async function startFirebase() {
  if (firebaseConfig.apiKey === "PASTE_HERE") {
    return showBanner("Firebase is not connected yet. Paste your settings at the top of script.js.");
  }
  try {
    const [app, authLib, store] = await Promise.all([
      import(SDK + "firebase-app.js"),
      import(SDK + "firebase-auth.js"),
      import(SDK + "firebase-firestore.js")
    ]);
    const firebaseApp = app.initializeApp(firebaseConfig);
    fb = { ...authLib, ...store };
    auth = fb.getAuth(firebaseApp);
    db = fb.getFirestore(firebaseApp);

    // The AI is loaded separately, so the website still works without it
    import(SDK + "firebase-ai.js").then(lib => {
      const service = lib.getAI(firebaseApp, { backend: new lib.GoogleAIBackend() });
      ai = lib.getGenerativeModel(service, { model: AI_MODEL, generationConfig: { responseMimeType: "application/json" } });
    }).catch(error => console.error(error));

    listen("products", fb.collection(db, "products"));   // everyone can browse products
    fb.onAuthStateChanged(auth, userChanged);
  } catch (error) {
    console.error(error);
    showBanner("Could not connect to Firebase. Check your internet and settings.");
  }
}

function showBanner(text) {
  get("banner").textContent = text;
  get("banner").hidden = false;
}

// Live listener: runs again whenever anyone changes the data
function listen(name, query) {
  return fb.onSnapshot(query, snapshot => {
    data[name] = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
    render();
  }, error => {
    console.error(error);
    showBanner("Could not load " + name + ". Check your Firestore rules.");
  });
}

function userChanged(user) {
  stopList.forEach(stop => stop());
  stopList = [];
  me = null;
  chatWith = "";
  ["users", "materials", "requests", "orders", "messages"].forEach(n => data[n] = []);

  if (!user) {
    ready = true;
    return showPage();
  }
  ready = false;
  const mine = (name, ...fields) => fields.forEach(field => {
    // Requests and orders need two searches: one for each side
    const q = fb.query(fb.collection(db, name), fb.where(field, "==", user.uid));
    const key = name + field;
    stopList.push(fb.onSnapshot(q, snapshot => {
      parts[key] = snapshot.docs.map(d => ({ id: d.id, ...d.data() }));
      data[name] = fields.flatMap(f => parts[name + f] || []);
      render();
    }, error => console.error(error)));
  });
  const parts = {};

  // Wait for the profile (during signup it is saved a moment after the account)
  stopList.push(fb.onSnapshot(fb.doc(db, "users", user.uid), snapshot => {
    if (!snapshot.exists()) return;
    const firstTime = !me;
    me = { id: user.uid, ...snapshot.data() };
    ready = true;
    if (firstTime) {
      stopList.push(listen("users", fb.collection(db, "users")));
      stopList.push(listen("materials", fb.collection(db, "materials")));
      mine("requests", me.type === "Collector" ? "collectorId" : "creatorId");
      mine("orders", "buyerId", "creatorId");
      stopList.push(fb.onSnapshot(
        fb.query(fb.collection(db, "messages"), fb.where("participants", "array-contains", user.uid)),
        s => { data.messages = s.docs.map(d => ({ id: d.id, ...d.data() })); render(); },
        error => console.error(error)));
      if (location.hash === "#login") location.hash = me.type.toLowerCase();
      showPage();
    } else render();
  }, error => console.error(error)));
}

// ===== 3. PAGES =====
const PAGE_ACCESS = { collector: "Collector", creator: "Creator", materials: "Creator", ideas: "Creator", selling: "Creator", inbox: "any" };

function showPage() {
  let page = location.hash.slice(1) || "home";
  if (!get(page)) page = "home";
  const need = PAGE_ACCESS[page];
  if (need && ready && !me) { location.hash = "login"; return; }
  if (need && need !== "any" && me && me.type !== need) {
    alert("This page is only for " + typeName(need) + " accounts.");
    location.hash = me.type.toLowerCase();
    return;
  }
  document.querySelectorAll(".page").forEach(s => s.classList.toggle("active", s.id === page));
  document.querySelectorAll(".links a").forEach(a => a.classList.toggle("active", a.hash === "#" + page));
  get("links").classList.remove("open");
  render();
}

// Refreshes the lists on screen. It never clears what you are typing.
function render() {
  get("loginLink").hidden = !!me;
  get("logoutBtn").hidden = !me;
  showProducts();
  if (!me) {
    ["myMaterials", "incoming", "allMaterials", "myRequests", "myProducts", "sales", "myOrders", "thread", "stats"]
      .forEach(id => get(id).innerHTML = "");
    get("to").innerHTML = "";
    return;
  }
  showCollector();
  showMaterials();
  showMyRequests();
  showMyProducts();
  showOrders();
  showInbox();
}

// ===== 4. SIGN UP, LOGIN, LOGOUT =====
// Runs a form safely: blocks double clicks and shows errors
function onSubmit(formId, work) {
  get(formId).onsubmit = async event => {
    event.preventDefault();
    if (!db) return alert("Firebase is not connected yet.");
    const btn = event.submitter;
    if (btn) btn.disabled = true;
    try { await work(event.target); }
    catch (error) { console.error(error); alert("Sorry, that did not work: " + error.message); }
    if (btn) btn.disabled = false;
  };
}

onSubmit("signupForm", async form => {
  const email = get("email").value.trim();
  const profile = { name: get("name").value.trim(), email, mobile: get("mobile").value, type: get("type").value };
  location.hash = "login";
  const result = await fb.createUserWithEmailAndPassword(auth, email, get("password").value);
  try {
    await fb.setDoc(fb.doc(db, "users", result.user.uid), profile);
  } catch (error) {
    await result.user.delete();   // so the person can try again
    throw error;
  }
  form.reset();
});

onSubmit("loginForm", async form => {
  await fb.signInWithEmailAndPassword(auth, get("loginEmail").value.trim(), get("loginPassword").value);
  form.reset();
});

get("logoutBtn").onclick = async () => {
  await fb.signOut(auth);
  location.hash = "home";
};

// ===== 5. PHOTOS (camera or upload, preview, remove) =====
// Photos are made small and saved inside the database
async function shrinkPhoto(file) {
  const picture = await createImageBitmap(file);
  let width = Math.min(640, picture.width), result;
  do {
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = picture.height * width / picture.width;
    canvas.getContext("2d").drawImage(picture, 0, 0, canvas.width, canvas.height);
    result = canvas.toDataURL("image/jpeg", 0.7);
    width = Math.round(width * 0.8);
  } while (result.length > 200000);
  return result;
}

function photoPicker(id) {
  const box = get(id);
  box.innerHTML = `
    <label class="btn">📷 Take Photo<input type="file" accept="image/*" capture="environment" hidden></label>
    <label class="btn">🖼️ Upload Image<input type="file" accept="image/*" hidden></label>
    <img alt="Selected photo" hidden>
    <button type="button" class="btn btn-red" hidden>Remove photo</button>`;
  const picture = box.querySelector("img"), remove = box.querySelector("button");
  const picker = {
    value: "",
    set(value) {
      this.value = value || "";
      picture.src = this.value;
      picture.hidden = remove.hidden = !this.value;
    }
  };
  remove.onclick = () => picker.set("");
  box.querySelectorAll("input").forEach(input => input.onchange = async () => {
    if (!input.files[0]) return;
    try { picker.set(await shrinkPhoto(input.files[0])); }
    catch (error) { alert("This picture could not be read. Please use a JPG or PNG."); }
    input.value = "";
  });
  return picker;
}
const materialPhoto = photoPicker("materialPhoto");
const ideaPhoto = photoPicker("ideaPhoto");
const productPhoto = photoPicker("productPhoto");

const picture = (item, icon) => item.photo
  ? `<img src="${safe(item.photo)}" alt="${safe(item.name)}">`
  : `<div class="no-photo">${icon}</div>`;

// ===== 6. WASTE COLLECTOR =====
function materialCard(m, buttons) {
  return `
    <div class="card">
      ${picture(m, "♻️")}
      <h3>${safe(m.name)}</h3>
      <p>${safe(m.description)}</p>
      <p class="price">Rs. ${safe(m.price)}</p>
      <p>${safe(m.weight)} kg · ${safe(m.category)} · 📍 ${safe(m.place)}</p>
      <span class="badge">${m.available ? "Available" : "Not available"}</span>
      <p>👤 ${safe(userOf(m.ownerId).name)}<br>📞 ${phoneLink(m.ownerId)}</p>
      ${buttons}
    </div>`;
}

function requestCard(r, otherId, buttons) {
  return `
    <div class="card">
      <h3>${safe(r.materialName)}</h3>
      <p class="price">Rs. ${safe(r.price)}</p>
      <p>👤 ${safe(userOf(otherId).name)}<br>📞 ${phoneLink(otherId)}</p>
      <span class="badge">${safe(r.status)}</span><br>
      ${buttons}${button("Message", "chat", otherId)}
    </div>`;
}

function showCollector() {
  const mine = newestFirst(data.materials.filter(m => m.ownerId === me.id));
  const requests = newestFirst(data.requests.filter(r => r.collectorId === me.id));
  const done = requests.filter(r => r.status === "completed");
  const earned = done.reduce((sum, r) => sum + Number(r.price), 0);
  get("stats").innerHTML = `
    <div>Total earnings<b>Rs. ${earned}</b></div>
    <div>Materials listed<b>${mine.length}</b></div>
    <div>Completed transactions<b>${done.length}</b></div>`;

  get("myMaterials").innerHTML =
    `<button class="add-card" data-action="add"><span>+</span>Add Item</button>` +
    mine.map(m => materialCard(m, button("Edit", "editMaterial", m.id) + button("Delete", "deleteMaterial", m.id, "btn-red"))).join("");

  get("incoming").innerHTML = requests.map(r => requestCard(r, r.creatorId,
    r.status === "pending" ? button("Accept", "accept", r.id) + button("Reject", "reject", r.id, "btn-red")
    : r.status === "accepted" ? button("Mark completed", "complete", r.id, "btn-light") : "")).join("")
    || empty("No requests yet.");
}

let editMaterialId = null;
function openItemBox(id) {
  const m = data.materials.find(x => x.id === id);
  editMaterialId = m ? id : null;
  get("wasteForm").reset();
  get("formTitle").textContent = m ? "Edit Item" : "Add Item";
  get("saveBtn").textContent = m ? "Save Changes" : "List Item";
  if (m) {
    get("material").value = m.name;
    get("description").value = m.description;
    get("category").value = m.category;
    get("itemPrice").value = m.price;
    get("weight").value = m.weight;
    get("place").value = m.place;
    get("status").value = m.available ? "yes" : "no";
  }
  materialPhoto.set(m?.photo);
  get("itemBox").showModal();
}
get("cancelBtn").onclick = () => get("itemBox").close();

onSubmit("wasteForm", async () => {
  if (!materialPhoto.value) return alert("Please take or upload a photo.");
  const item = {
    ownerId: me.id,
    name: get("material").value.trim(),
    description: get("description").value.trim(),
    category: get("category").value,
    price: Number(get("itemPrice").value),
    weight: Number(get("weight").value),
    place: get("place").value.trim(),
    available: get("status").value === "yes",
    photo: materialPhoto.value
  };
  if (editMaterialId) await fb.updateDoc(fb.doc(db, "materials", editMaterialId), item);
  else await fb.addDoc(fb.collection(db, "materials"), { ...item, createdAt: fb.serverTimestamp() });
  get("itemBox").close();
});

// ===== 7. CREATOR FEATURE 1: MATERIALS AVAILABLE =====
function showMaterials() {
  const word = get("materialSearch").value.toLowerCase();
  const category = get("materialCategory").value;
  const list = newestFirst(data.materials).filter(m => m.available &&
    (!category || m.category === category) &&
    (m.name + " " + m.description + " " + m.place).toLowerCase().includes(word));
  get("allMaterials").innerHTML = list.map(m => {
    const asked = data.requests.some(r => r.materialId === m.id && ["pending", "accepted"].includes(r.status));
    return materialCard(m, button("Contact Waste Collector", "chat", m.ownerId) +
      (asked ? `<span class="badge">Already requested</span>` : button("Request / Buy Material", "request", m.id, "btn-light")));
  }).join("") || empty("No materials available right now.");
}
get("materialSearch").oninput = get("materialCategory").onchange = () => me && showMaterials();

function showMyRequests() {
  get("myRequests").innerHTML = newestFirst(data.requests.filter(r => r.creatorId === me.id))
    .map(r => requestCard(r, r.collectorId, "")).join("") || empty("You have not requested anything yet.");
}

async function requestMaterial(id) {
  const m = data.materials.find(x => x.id === id);
  await fb.addDoc(fb.collection(db, "requests"), {
    creatorId: me.id, collectorId: m.ownerId, materialId: id, materialName: m.name,
    price: m.price, status: "pending", createdAt: fb.serverTimestamp()
  });
  alert("Request sent to the Waste Collector.");
}

async function setRequest(id, status) {
  await fb.updateDoc(fb.doc(db, "requests", id), { status });
  const r = data.requests.find(x => x.id === id);
  // A completed material is no longer available
  if (status === "completed" && data.materials.some(m => m.id === r.materialId)) {
    await fb.updateDoc(fb.doc(db, "materials", r.materialId), { available: false });
  }
}

// ===== 8. CREATOR FEATURE 2: IDEAS (AI) =====
const SAMPLE_IDEAS = [{
  name: "Bottle planter", difficulty: "Easy",
  description: "A hanging plant pot made from a plastic bottle.",
  materials: ["1 plastic bottle", "String", "Soil and a small plant"],
  tools: ["Scissors", "Marker"],
  steps: ["Wash and dry the bottle.", "Cut an opening in one side.", "Make small drain holes underneath.", "Tie string around both ends.", "Add soil and the plant."],
  selling: "Paint it and sell in sets of three."
}];

function showIdeas(ideas) {
  const list = items => (items || []).map(i => `<li>${safe(i)}</li>`).join("");
  get("ideaList").innerHTML = ideas.map(idea => {
    // The drawing is shown as an image, so any code inside it cannot run
    let sketch = String(idea.svg || "");
    if (sketch && !sketch.includes("xmlns=")) sketch = sketch.replace("<svg", '<svg xmlns="http://www.w3.org/2000/svg"');
    return `
    <div class="card">
      ${sketch ? `<img class="sketch" src="data:image/svg+xml;charset=utf-8,${encodeURIComponent(sketch)}" alt="Sketch of ${safe(idea.name)}"><small>Simple sketch drawn by AI</small>` : ""}
      <h3>${safe(idea.name)}</h3>
      <span class="badge">${safe(idea.difficulty)}</span>
      <p>${safe(idea.description)}</p>
      <b>Materials</b><ul>${list(idea.materials)}</ul>
      <b>Tools</b><ul>${list(idea.tools)}</ul>
      <b>Steps</b><ol>${list(idea.steps)}</ol>
      <p><b>Selling tip:</b> ${safe(idea.selling)}</p>
      <a class="btn" target="_blank" rel="noopener" href="https://www.google.com/search?tbm=isch&q=${encodeURIComponent("upcycled " + idea.name)}">Search real photos</a>
    </div>`;
  }).join("");
}

onSubmit("ideaForm", async () => {
  get("ideaStatus").textContent = "Thinking... this can take up to a minute.";
  get("ideaList").innerHTML = "";
  const prompt = `You help people in Nepal upcycle waste safely.
Materials: ${get("ideaMaterials").value}
Quantity and condition: ${get("ideaDetails").value}
Suggest 3 products. Reply with only a JSON array. Each item has: name, description,
difficulty (Easy, Medium or Hard), materials (array), tools (array), steps (array),
selling (one selling suggestion), svg (a small, simple, colourful flat drawing of the
finished product as SVG code with viewBox="0 0 200 200").`;
  const parts = [prompt];
  if (ideaPhoto.value) parts.push({ inlineData: { mimeType: "image/jpeg", data: ideaPhoto.value.split(",")[1] } });
  try {
    if (!ai) throw new Error("AI is not set up.");
    const result = await ai.generateContent(parts);
    showIdeas(JSON.parse(result.response.text()));
    get("ideaStatus").textContent = "AI suggestions. Check safety before making anything.";
  } catch (error) {
    console.error(error);
    get("ideaStatus").innerHTML = `The AI is not available: ${safe(error.message)}<br>${button("Show a sample (NOT AI)", "sample", "", "btn-grey")}`;
  }
});

// ===== 9. CREATOR FEATURE 3: SELLING PRODUCTS =====
let editProductId = null;

function productCard(p, buttons) {
  return `
    <div class="card">
      ${picture(p, "🎁")}
      <h3>${safe(p.name)}</h3>
      <p>${safe(p.description)}</p>
      <p class="price">Rs. ${safe(p.price)}</p>
      <p><b>Made from:</b> ${safe(p.materials)}</p>
      <span class="badge">${p.quantity > 0 ? safe(p.quantity) + " available" : "Sold out"}</span>
      <span class="badge">${safe(p.category)}</span>
      <p>👤 ${me ? safe(userOf(p.ownerId).name) : "Creator"}<br>📞 ${phoneLink(p.ownerId)}</p>
      ${buttons}
    </div>`;
}

function showMyProducts() {
  get("myProducts").innerHTML = newestFirst(data.products.filter(p => p.ownerId === me.id))
    .map(p => productCard(p, button("Edit", "editProduct", p.id) + button("Remove", "deleteProduct", p.id, "btn-red")))
    .join("") || empty("You have no products yet.");
}

function resetProductForm(p) {
  editProductId = p ? p.id : null;
  get("productForm").reset();
  get("productTitle").textContent = p ? "Edit product" : "List a new product";
  get("productBtn").textContent = p ? "Save Changes" : "List Product";
  get("productCancel").hidden = !p;
  if (p) {
    get("pName").value = p.name;
    get("pDescription").value = p.description;
    get("pMaterials").value = p.materials;
    get("pCategory").value = p.category;
    get("pPrice").value = p.price;
    get("pQuantity").value = p.quantity;
    get("productForm").scrollIntoView();
  }
  productPhoto.set(p?.photo);
}
get("productCancel").onclick = () => resetProductForm();

onSubmit("productForm", async () => {
  if (!productPhoto.value) return alert("Please take or upload a photo.");
  const product = {
    ownerId: me.id,
    name: get("pName").value.trim(),
    description: get("pDescription").value.trim(),
    materials: get("pMaterials").value.trim(),
    category: get("pCategory").value,
    price: Number(get("pPrice").value),
    quantity: Number(get("pQuantity").value),
    photo: productPhoto.value
  };
  if (editProductId) await fb.updateDoc(fb.doc(db, "products", editProductId), product);
  else await fb.addDoc(fb.collection(db, "products"), { ...product, createdAt: fb.serverTimestamp() });
  resetProductForm();
  alert("Your product is now in the Marketplace.");
});

// ===== 10. MARKETPLACE AND DEMO CHECKOUT =====
function showProducts() {
  const word = get("productSearch").value.toLowerCase();
  const category = get("productCategory").value;
  const list = newestFirst(data.products).filter(p =>
    (!category || p.category === category) &&
    (p.name + " " + p.description + " " + p.materials).toLowerCase().includes(word));
  get("productList").innerHTML = list.map(p => {
    const own = me && p.ownerId === me.id;
    let buttons = button("Details", "details", p.id, "btn-grey");
    if (!own) buttons += button("Contact Creator", "chat", p.ownerId) +
      (p.quantity > 0 ? button("Buy Now", "details", p.id, "btn-light") : "");
    return productCard(p, buttons);
  }).join("") || empty("No products found.");
}
get("productSearch").oninput = get("productCategory").onchange = showProducts;

let buying = null;
function updateTotal() {
  get("buyTotal").textContent = "Total: Rs. " + buying.price * Number(get("buyQuantity").value || 0);
}
get("buyQuantity").oninput = updateTotal;
get("buyClose").onclick = () => get("buyBox").close();

function openProduct(id) {
  buying = data.products.find(p => p.id === id);
  get("buyInfo").innerHTML = productCard(buying, "");
  get("buyQuantity").value = 1;
  get("buyQuantity").max = buying.quantity;
  get("orderBtn").hidden = buying.quantity < 1 || buying.ownerId === me?.id;
  updateTotal();
  get("buyBox").showModal();
}

onSubmit("buyForm", async () => {
  if (!me) { get("buyBox").close(); location.hash = "login"; return; }
  const quantity = Number(get("buyQuantity").value);
  const order = await fb.addDoc(fb.collection(db, "orders"), {
    buyerId: me.id, creatorId: buying.ownerId, productId: buying.id, productName: buying.name,
    quantity, total: buying.price * quantity, status: "placed", createdAt: fb.serverTimestamp()
  });
  get("buyBox").close();
  alert("Demo order confirmed!\nOrder number: " + order.id + "\nNo real payment was made.");
});

function showOrders() {
  const card = (o, otherId, buttons) => `
    <div class="card">
      <h3>${safe(o.productName)}</h3>
      <p>Quantity: ${safe(o.quantity)}</p>
      <p class="price">Rs. ${safe(o.total)}</p>
      <p>👤 ${safe(userOf(otherId).name)}<br>📞 ${phoneLink(otherId)}</p>
      <span class="badge">${safe(o.status)} (demo)</span><br>${buttons}${button("Message", "chat", otherId)}
    </div>`;
  get("myOrders").innerHTML = newestFirst(data.orders.filter(o => o.buyerId === me.id))
    .map(o => card(o, o.creatorId, "")).join("") || empty("No orders yet.");
  get("sales").innerHTML = newestFirst(data.orders.filter(o => o.creatorId === me.id))
    .map(o => card(o, o.buyerId, o.status === "placed" ? button("Confirm order", "confirmOrder", o.id, "btn-light") : ""))
    .join("") || empty("No orders yet.");
}

// Confirming an order also lowers the product's quantity
async function confirmOrder(id) {
  const o = data.orders.find(x => x.id === id);
  const p = data.products.find(x => x.id === o.productId);
  if (!p || p.quantity < o.quantity) return alert("Not enough stock for this order.");
  await fb.updateDoc(fb.doc(db, "products", p.id), { quantity: p.quantity - o.quantity });
  await fb.updateDoc(fb.doc(db, "orders", id), { status: "confirmed" });
}

// ===== 11. INBOX =====
function openChat(userId) {
  if (!me) { location.hash = "login"; return; }
  chatWith = userId;
  get("buyBox").close();
  location.hash = "inbox";
  showInbox();
}

function showInbox() {
  const others = data.users.filter(u => u.id !== me.id);
  const messages = [...data.messages].sort((a, b) => millis(a) - millis(b));
  if (!chatWith && messages.length) {
    const last = messages[messages.length - 1];
    chatWith = last.participants.find(id => id !== me.id);
  }
  get("to").innerHTML = `<option value="">Choose a person</option>` + others.map(u =>
    `<option value="${safe(u.id)}">${safe(u.name)} (${safe(typeName(u.type))})</option>`).join("");
  get("to").value = chatWith || "";
  get("thread").innerHTML = messages.filter(m => m.participants.includes(chatWith)).map(m => `
    <div class="bubble ${m.senderId === me.id ? "mine" : ""}">
      <b>${safe(userOf(m.senderId).name)}</b> · 📞 ${phoneLink(m.senderId)}
      <p>${safe(m.text)}</p>
      <small>${new Date(millis(m)).toLocaleString()}</small>
    </div>`).join("") || empty("No messages yet.");
}
get("to").onchange = () => { chatWith = get("to").value; showInbox(); };

onSubmit("messageForm", async () => {
  if (!chatWith) return alert("Choose a person first.");
  const text = get("text").value;
  get("text").value = "";
  await fb.addDoc(fb.collection(db, "messages"), {
    senderId: me.id, receiverId: chatWith, participants: [me.id, chatWith],
    text, createdAt: fb.serverTimestamp()
  });
});

// ===== 12. ALL BUTTONS INSIDE CARDS =====
const actions = {
  add: () => openItemBox(),
  editMaterial: openItemBox,
  deleteMaterial: id => confirm("Delete this listing?") && fb.deleteDoc(fb.doc(db, "materials", id)),
  request: requestMaterial,
  accept: id => setRequest(id, "accepted"),
  reject: id => setRequest(id, "rejected"),
  complete: id => setRequest(id, "completed"),
  editProduct: id => resetProductForm(data.products.find(p => p.id === id)),
  deleteProduct: id => confirm("Remove this product?") && fb.deleteDoc(fb.doc(db, "products", id)),
  details: openProduct,
  confirmOrder,
  chat: openChat,
  sample: () => { showIdeas(SAMPLE_IDEAS); get("ideaStatus").textContent = "SAMPLE ONLY: this was written by hand, not by AI."; }
};

document.addEventListener("click", async event => {
  const btn = event.target.closest("[data-action]");
  if (!btn) return;
  btn.disabled = true;
  try { await actions[btn.dataset.action](btn.dataset.id); }
  catch (error) { console.error(error); alert("Sorry, that did not work: " + error.message); }
  btn.disabled = false;
});

// ===== 13. START THE WEBSITE =====
function fillSelect(selector, items, first) {
  document.querySelectorAll(selector).forEach(select => {
    const isFilter = ["materialCategory", "productCategory"].includes(select.id);
    select.innerHTML = `<option value="">${isFilter ? "All categories" : first}</option>` +
      items.map(i => `<option>${i}</option>`).join("");
  });
}
fillSelect("#materialCategory, .materialCategories", MATERIAL_TYPES, "Choose a category");
fillSelect(".productCategories", PRODUCT_TYPES, "Choose a category");

get("menuBtn").onclick = () => get("links").classList.toggle("open");
window.onhashchange = showPage;
showPage();
startFirebase();
