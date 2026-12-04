const API = "";
let products = [];
let cart = JSON.parse(localStorage.getItem("hh_cart") || "[]");
let currentUser = JSON.parse(localStorage.getItem("hh_currentUser") || "null");
let isRegisterMode = false;
const productGrid = document.getElementById("productGrid");
const cartCount = document.getElementById("cartCount");
const money = amount => `EGP ${Number(amount).toFixed(2)}`;
const fallbackImages = {
  1:"https://images.unsplash.com/photo-1578749556568-bc2c40e68b61?auto=format&fit=crop&w=700&q=80",
  2:"https://images.unsplash.com/photo-1535632066927-ab7c9ab60908?auto=format&fit=crop&w=700&q=80",
  3:"https://images.unsplash.com/photo-1590874103328-eac38a683ce7?auto=format&fit=crop&w=700&q=80",
  4:"https://images.unsplash.com/photo-1541961017774-22349e4a1262?auto=format&fit=crop&w=700&q=80",
  5:"https://images.unsplash.com/photo-1485955900006-10f4d324d411?auto=format&fit=crop&w=700&q=80",
  6:"https://images.unsplash.com/photo-1611591437281-460bfbe1220a?auto=format&fit=crop&w=700&q=80",
  7:"https://images.unsplash.com/photo-1531346878377-a5be20888e57?auto=format&fit=crop&w=700&q=80",
  8:"https://images.unsplash.com/photo-1603006905003-be475563bc59?auto=format&fit=crop&w=700&q=80"
};
function escapeHTML(value) {
  return String(value ?? "").replace(/[&<>"']/g, ch => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[ch]));
}
async function api(path, options = {}) {
  const response = await fetch(`${API}/api/${path}`, {
    ...options,
    headers: { "Content-Type": "application/json", ...(options.headers || {}) }
  });
  const data = response.status === 204 ? null : await response.json().catch(() => null);
  if (!response.ok) throw new Error(data?.message || (response.status === 401 ? "Incorrect email or password." : `Request failed (${response.status}).`));
  return data;
}
async function loadProducts() {
  productGrid.innerHTML = '<p class="empty-state">Loading products from SQL Server...</p>';
  try {
    products = await api("products");
    renderProducts();
  } catch (error) {
    productGrid.innerHTML = `<p class="empty-state">Could not load products. ${escapeHTML(error.message)}<br>Make sure SQL Server is running and the API connection string is correct.</p>`;
  }
}
function renderProducts() {
  const search = document.getElementById("searchInput").value.trim().toLowerCase();
  const category = document.getElementById("categoryFilter").value;
  const sort = document.getElementById("sortFilter").value;
  let filtered = products.filter(p =>
    (p.name.toLowerCase().includes(search) || p.maker.toLowerCase().includes(search)) &&
    (category === "All" || p.category === category));
  if (sort === "low") filtered.sort((a,b) => a.price-b.price);
  if (sort === "high") filtered.sort((a,b) => b.price-a.price);
  productGrid.innerHTML = filtered.map(p => {
    const image = p.image || fallbackImages[p.id] || "https://placehold.co/700x500?text=Handmade+Product";
    return `<article class="product-card"><div class="product-image">
      <img src="${escapeHTML(image)}" alt="${escapeHTML(p.name)}" loading="lazy">
      <span class="product-category">${escapeHTML(p.category)}</span></div>
      <div class="product-info"><h3>${escapeHTML(p.name)}</h3>
      <span class="product-maker">Made by ${escapeHTML(p.maker)}</span>
      <div class="product-bottom"><span class="price">${money(p.price)}</span>
      <button class="add-btn" data-add="${p.id}" ${p.stock <= 0 ? "disabled" : ""}>${p.stock <= 0 ? "Out of stock" : "+ Add to cart"}</button></div></div></article>`;
  }).join("");
  document.getElementById("emptyState").classList.toggle("hidden", filtered.length !== 0);
}
function saveCart() { localStorage.setItem("hh_cart", JSON.stringify(cart)); }
function addToCart(id) {
  const p = products.find(x => x.id === id);
  if (!p || p.stock <= 0) return alert("This product is out of stock.");
  const item = cart.find(x => x.productId === id);
  if (item) {
    if (item.quantity >= p.stock) return alert("You reached the available stock quantity.");
    item.quantity++;
  } else cart.push({productId:id, quantity:1});
  saveCart(); renderCart();
}
function renderCart() {
  cart = cart.filter(item => products.some(p => p.id === item.productId));
  cartCount.textContent = cart.reduce((sum,x) => sum+x.quantity,0);
  const rows = cart.map(item => {
    const p = products.find(x => x.id === item.productId);
    return `<div class="cart-row"><img src="${escapeHTML(p.image || fallbackImages[p.id] || "https://placehold.co/100")}" alt="">
      <div><strong>${escapeHTML(p.name)}</strong><small>${money(p.price)} each</small>
      <div class="quantity-controls"><button data-qty="-1" data-id="${p.id}">−</button><span>${item.quantity}</span>
      <button data-qty="1" data-id="${p.id}">+</button><button class="remove-btn" data-remove="${p.id}">Remove</button></div></div>
      <b>${money(p.price*item.quantity)}</b></div>`;
  }).join("");
  document.getElementById("cartItems").innerHTML = rows || '<p class="empty-state">Your cart is empty.</p>';
  document.getElementById("cartTotal").textContent = money(cart.reduce((sum,item) => {
    const p = products.find(x => x.id === item.productId); return sum + (p ? p.price*item.quantity : 0);
  },0));
  saveCart();
}
productGrid.addEventListener("click", e => { const b=e.target.closest("[data-add]"); if(b) addToCart(Number(b.dataset.add)); });
document.getElementById("cartItems").addEventListener("click", e => {
  const id=Number(e.target.dataset.id || e.target.dataset.remove); if(!id) return;
  if(e.target.dataset.qty) { const item=cart.find(x=>x.productId===id); item.quantity+=Number(e.target.dataset.qty); if(item.quantity<=0) cart=cart.filter(x=>x.productId!==id); }
  if(e.target.dataset.remove) cart=cart.filter(x=>x.productId!==id);
  saveCart(); renderCart();
});
["searchInput","categoryFilter","sortFilter"].forEach(id => document.getElementById(id).addEventListener(id==="searchInput"?"input":"change",renderProducts));
function openOverlay(id){document.getElementById(id).classList.remove("hidden");}
function closeOverlay(id){document.getElementById(id).classList.add("hidden");}
document.getElementById("cartOpen").addEventListener("click",()=>{renderCart();openOverlay("cartOverlay");});
document.getElementById("loginOpen").addEventListener("click",()=>{updateAuthView();openOverlay("authOverlay");});
document.querySelectorAll("[data-close]").forEach(btn=>btn.addEventListener("click",()=>closeOverlay(btn.dataset.close)));
document.querySelectorAll(".overlay").forEach(overlay=>overlay.addEventListener("click",e=>{if(e.target===overlay)closeOverlay(overlay.id);}));
function updateAuthView(){
  document.getElementById("authTitle").textContent=isRegisterMode?"Create account":"Welcome back";
  document.getElementById("nameLabel").classList.toggle("hidden",!isRegisterMode);
  document.getElementById("authName").required=isRegisterMode;
  document.getElementById("authSubmit").textContent=isRegisterMode?"Register":"Login";
  document.getElementById("authSwitch").innerHTML=isRegisterMode?'Already have an account? <button id="switchAuthBtn" type="button">Login</button>':'New here? <button id="switchAuthBtn" type="button">Create an account</button>';
  document.getElementById("switchAuthBtn").addEventListener("click",()=>{isRegisterMode=!isRegisterMode;document.getElementById("authMessage").textContent="";updateAuthView();});
}
document.getElementById("authForm").addEventListener("submit",async e=>{
  e.preventDefault(); const message=document.getElementById("authMessage"); message.textContent="Please wait...";
  const name=document.getElementById("authName").value.trim();
  const email=document.getElementById("authEmail").value.trim().toLowerCase();
  const password=document.getElementById("authPassword").value;
  try {
    currentUser=await api(isRegisterMode?"auth/register":"auth/login",{method:"POST",body:JSON.stringify(isRegisterMode?{name,email,password}:{email,password})});
    localStorage.setItem("hh_currentUser",JSON.stringify(currentUser));
    document.getElementById("loginOpen").textContent=currentUser.name.split(" ")[0];
    message.textContent=isRegisterMode?"Account created successfully!":"Welcome back!";
    setTimeout(()=>closeOverlay("authOverlay"),700);
  } catch(error){message.textContent=error.message;}
});
document.getElementById("checkoutBtn").addEventListener("click",async()=>{
  if(!cart.length)return alert("Your cart is empty.");
  if(!currentUser){closeOverlay("cartOverlay");openOverlay("authOverlay");document.getElementById("authMessage").textContent="Please login before placing your order.";return;}
  const button=document.getElementById("checkoutBtn"); button.disabled=true; button.textContent="Saving order...";
  try {
    const result=await api("orders",{method:"POST",body:JSON.stringify({userId:currentUser.id,items:cart.map(x=>({productId:x.productId,quantity:x.quantity}))})});
    cart=[];saveCart();renderCart();closeOverlay("cartOverlay");
    alert(`Order #${result.orderId} saved successfully in SQL Server. Total: ${money(result.total)}. No payment was processed.`);
    await loadProducts();
  } catch(error){alert(error.message);}
  finally{button.disabled=false;button.textContent="Place demo order";}
});
if(currentUser)document.getElementById("loginOpen").textContent=currentUser.name.split(" ")[0];
renderCart();
loadProducts();
