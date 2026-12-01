const accessForm = document.querySelector('#access-form');
const accessError = document.querySelector('#access-error');
const gateView = document.querySelector('#gate-view');
const wishlistView = document.querySelector('#wishlist-view');
const grid = document.querySelector('#items-grid');
const emptyState = document.querySelector('#empty-state');
const cartList = document.querySelector('#cart-list');
const cartEmpty = document.querySelector('#cart-empty');
const wishlistContent = document.querySelector('#wishlist-content');
const cartContent = document.querySelector('#cart-content');
const wishlistMessage = document.querySelector('#wishlist-message');
const codeStep = document.querySelector('#code-step');
const shareCodeInput = document.querySelector('#share-code');
const memberStep = document.querySelector('#member-step');
const memberName = document.querySelector('#member-name');
const memberPassword = document.querySelector('#member-password');
const memberGreeting = document.querySelector('#member-greeting');
const memberNameLabel = document.querySelector('#member-name-label');
const memberPasswordLabel = document.querySelector('#member-password-label');
const memberSubmit = document.querySelector('#member-submit');
const memberNote = document.querySelector('#member-note');
memberName.required = false;
memberPassword.required = false;
shareCodeInput.required = false;
let memberMode = 'login';
let rememberedName = '';
let wishlistSnapshot = '';
let wishlistPollTimer = null;
const euro = new Intl.NumberFormat('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 2 });

async function request(url, options = {}) {
  const response = await fetch(url, { ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  const data = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(data.error || 'Une erreur est survenue. Réessaie.');
  return data;
}
function renderItems(items) {
  grid.replaceChildren();
  emptyState.classList.toggle('hidden', items.length !== 0);
  grid.classList.toggle('hidden', items.length === 0);
  for (const [index, item] of items.entries()) {
    const card = document.createElement('article');
    card.className = 'wish-card'; card.style.animationDelay = `${Math.min(index * 55, 330)}ms`;
    if (item.claimStatus === 'reserved') card.classList.add('is-reserved');
    if (item.claimStatus === 'purchased') card.classList.add('is-purchased');
    const content = document.createElement(item.shopUrl ? 'a' : 'div');
    content.className = 'wish-card-link';
    if (item.shopUrl) {
      content.href = item.shopUrl; content.target = '_blank'; content.rel = 'noopener noreferrer';
      const state = item.claimStatus === 'purchased' ? 'Statut : payé. ' : item.claimStatus === 'reserved' ? 'Statut : réservé dans votre panier. ' : '';
      content.setAttribute('aria-label', `${state}Voir ${item.name} dans la boutique (nouvel onglet)`);
    }
    const media = document.createElement('div'); media.className = 'wish-media';
    if (item.imageUrl) {
      const image = document.createElement('img'); image.className = 'wish-image'; image.src = item.imageUrl; image.alt = item.name; image.width = 600; image.height = 535; image.loading = 'lazy'; image.referrerPolicy = 'no-referrer';
      image.addEventListener('error', () => { const fallback = document.createElement('div'); fallback.className = 'wish-image wish-placeholder'; fallback.setAttribute('aria-hidden', 'true'); fallback.textContent = 'h.'; image.replaceWith(fallback); }, { once: true });
      media.append(image);
    } else {
      const placeholder = document.createElement('div'); placeholder.className = 'wish-image wish-placeholder'; placeholder.setAttribute('aria-hidden', 'true'); placeholder.textContent = 'h.'; media.append(placeholder);
    }
    if (item.claimStatus) {
      const ribbon = document.createElement('span'); ribbon.className = `status-ribbon ${item.claimStatus}`;
      ribbon.textContent = item.claimStatus === 'purchased' ? 'Payé' : 'Réservé';
      ribbon.setAttribute('aria-label', `Statut : ${ribbon.textContent.toLowerCase()}`);
      media.append(ribbon);
    }
    content.append(media);
    if (item.category) { const category = document.createElement('p'); category.className = 'wish-category'; category.textContent = item.category; content.append(category); }
    const title = document.createElement('h2'); title.textContent = item.name; content.append(title);
    if (item.description) { const description = document.createElement('p'); description.className = 'wish-description'; description.textContent = item.description; content.append(description); }
    const bottom = document.createElement('div'); bottom.className = 'wish-card-bottom';
    const variants = Array.isArray(item.variants) ? item.variants : [];
    if (variants.length) {
      const options = document.createElement('ul'); options.className = 'wish-options';
      if (item.price != null) addPriceOption(options, 'À l’unité', item.price);
      for (const variant of variants) addPriceOption(options, variant.label, variant.price);
      content.append(options);
    } else if (item.price != null) { const price = document.createElement('span'); price.className = 'wish-price'; price.textContent = euro.format(item.price); bottom.append(price); }
    if (item.shopUrl) { const link = document.createElement('span'); link.className = 'shop-link'; link.textContent = 'Voir la boutique ↗'; bottom.append(link); }
    if (bottom.childNodes.length) content.append(bottom);
    card.append(content);
    if (item.claimStatus !== 'purchased') {
      const action = document.createElement('button'); action.type = 'button'; action.className = `cart-action${item.claimStatus === 'reserved' ? ' secondary' : ''}`;
      action.textContent = item.claimStatus === 'reserved' ? 'Retirer du panier' : 'Ajouter à mon panier';
      action.addEventListener('click', () => changeCart(item.id, item.claimStatus === 'reserved' ? 'DELETE' : 'POST', item.claimStatus === 'reserved' ? 'Article retiré de votre panier.' : 'Article ajouté à votre panier.'));
      card.append(action);
    }
    grid.append(card);
  }
}
function renderCart(items) {
  cartList.replaceChildren();
  cartEmpty.classList.toggle('hidden', items.length !== 0);
  for (const item of items) {
    const row = document.createElement('article'); row.className = 'cart-row';
    const details = document.createElement('div'); details.className = 'cart-row-details';
    const name = document.createElement('h3'); name.textContent = item.name; details.append(name);
    if (item.description) { const description = document.createElement('p'); description.textContent = item.description; details.append(description); }
    const prices = [];
    if (item.price != null) prices.push(`À l’unité ${euro.format(item.price)}`);
    for (const variant of item.variants || []) prices.push(`${variant.label} ${euro.format(variant.price)}`);
    if (prices.length) { const price = document.createElement('p'); price.className = 'cart-row-prices'; price.textContent = prices.join(' · '); details.append(price); }
    if (item.shopUrl) { const shop = document.createElement('a'); shop.href = item.shopUrl; shop.target = '_blank'; shop.rel = 'noopener noreferrer'; shop.className = 'shop-link'; shop.textContent = 'Voir la boutique ↗'; details.append(shop); }
    const actions = document.createElement('div'); actions.className = 'cart-row-actions';
    const purchased = document.createElement('button'); purchased.type = 'button'; purchased.className = 'button button-dark'; purchased.textContent = 'J’ai acheté cet article';
    purchased.addEventListener('click', () => {
      if (window.confirm(`Confirmer l’achat de « ${item.name} » ?`)) changeCart(item.id, 'PURCHASE', 'Article marqué comme acheté.');
    });
    const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'text-button'; remove.textContent = 'Retirer du panier';
    remove.addEventListener('click', () => changeCart(item.id, 'DELETE', 'Article retiré du panier.'));
    actions.append(purchased, remove); row.append(details, actions); cartList.append(row);
  }
}
async function refreshWishlist({ announce = false } = {}) {
  const data = await request('/api/wishlist');
  const cart = Array.isArray(data.cart) ? data.cart : [];
  const snapshot = JSON.stringify({ title: data.title, description: data.description, items: data.items, cart });
  if (snapshot === wishlistSnapshot) return false;
  const changed = Boolean(wishlistSnapshot);
  wishlistSnapshot = snapshot;
  document.querySelector('#list-title').textContent = data.title;
  document.querySelector('#list-description').textContent = data.description;
  renderItems(data.items); renderCart(cart);
  document.querySelector('#cart-count').textContent = String(cart.length);
  if (announce && changed) wishlistMessage.textContent = 'La liste vient d’être mise à jour.';
  return true;
}
async function changeCart(itemId, action, successMessage) {
  wishlistMessage.textContent = '';
  try {
    const path = action === 'PURCHASE' ? `/api/cart/${encodeURIComponent(itemId)}/purchase` : `/api/cart/${encodeURIComponent(itemId)}`;
    await request(path, { method: action === 'PURCHASE' ? 'POST' : action, ...(action !== 'DELETE' ? { body: '{}' } : {}) });
    await refreshWishlist(); wishlistMessage.textContent = successMessage;
  } catch (error) {
    wishlistMessage.textContent = error.message;
    try { await refreshWishlist(); } catch { /* L’erreur initiale reste affichée. */ }
  }
}
function addPriceOption(list, labelText, priceValue) {
  const row = document.createElement('li'); row.className = 'wish-option';
  const label = document.createElement('span'); label.className = 'wish-option-label'; label.textContent = labelText;
  const price = document.createElement('span'); price.className = 'wish-option-price'; price.textContent = euro.format(priceValue);
  row.append(label, price); list.append(row);
}
function showCodeStep() {
  codeStep.classList.remove('hidden'); memberStep.classList.add('hidden');
  shareCodeInput.disabled = false;
  shareCodeInput.required = true; memberName.required = false; memberPassword.required = false;
  memberName.disabled = true; memberPassword.disabled = true;
  memberPassword.value = ''; accessError.textContent = '';
  document.querySelector('#share-code').focus();
}
function showMemberStep(mode, name = '') {
  memberMode = mode; codeStep.classList.add('hidden'); memberStep.classList.remove('hidden');
  shareCodeInput.disabled = true;
  memberName.disabled = false; memberPassword.disabled = false;
  shareCodeInput.required = false;
  const registering = mode === 'register';
  if (!registering && name) rememberedName = name;
  memberName.classList.remove('hidden');
  memberNameLabel.classList.remove('hidden');
  memberName.required = true;
  memberPassword.required = true;
  memberName.value = name;
  memberPassword.value = '';
  memberGreeting.textContent = registering ? 'Première connexion ? Créez votre accès à la wishlist.' : name ? `Bonjour ${name}, retrouvez votre wishlist avec votre code.` : 'Entrez votre nom et votre code pour retrouver la wishlist.';
  memberPasswordLabel.textContent = 'Code à 4 chiffres';
  memberPassword.autocomplete = 'off';
  memberSubmit.querySelector('span').textContent = registering ? 'Créer mon accès' : 'Ouvrir ma wishlist';
  document.querySelector('#switch-code').textContent = registering ? 'J’ai déjà un accès' : 'Première connexion ? Rejoindre une wishlist';
  memberNote.textContent = registering ? 'Choisissez 4 chiffres faciles à retenir, par exemple une date de naissance.' : 'Code oublié ? Demandez à la personne qui vous a invité de renouveler le code de partage.';
  accessError.textContent = '';
  (registering || !name ? memberName : memberPassword).focus();
}
async function openWishlist() {
  await refreshWishlist(); showWishlistPanel('wishlist');
  gateView.classList.add('hidden'); wishlistView.classList.remove('hidden');
  if (wishlistPollTimer) clearInterval(wishlistPollTimer);
  wishlistPollTimer = setInterval(() => {
    if (!document.hidden && !wishlistView.classList.contains('hidden')) refreshWishlist({ announce: true }).catch(() => {});
  }, 15_000);
  wishlistView.querySelector('h1').focus?.();
}
function showWishlistPanel(panel) {
  const cartShown = panel === 'cart';
  wishlistContent.classList.toggle('hidden', cartShown);
  cartContent.classList.toggle('hidden', !cartShown);
  document.querySelector('#wishlist-tab').setAttribute('aria-pressed', String(!cartShown));
  document.querySelector('#cart-tab').setAttribute('aria-pressed', String(cartShown));
}
document.querySelector('#wishlist-tab').addEventListener('click', () => showWishlistPanel('wishlist'));
document.querySelector('#cart-tab').addEventListener('click', () => showWishlistPanel('cart'));
accessForm.addEventListener('submit', async (event) => {
  event.preventDefault(); accessError.textContent = '';
  const enteringCode = memberStep.classList.contains('hidden');
  if (enteringCode && !shareCodeInput.value.trim()) {
    accessError.textContent = 'Saisissez le code de partage.'; shareCodeInput.focus(); return;
  }
  if (!enteringCode && !memberName.value.trim()) {
    accessError.textContent = 'Saisissez votre nom.'; memberName.focus(); return;
  }
  if (!enteringCode && !/^\d{4}$/.test(memberPassword.value)) {
    accessError.textContent = 'Saisissez un code personnel composé de 4 chiffres.'; memberPassword.focus(); return;
  }
  const button = enteringCode ? accessForm.querySelector('#code-step button') : memberSubmit;
  button.disabled = true;
  const originalText = button.querySelector('span').textContent;
  button.querySelector('span').textContent = 'Un instant…';
  try {
    if (enteringCode) {
      await request('/api/access', { method: 'POST', body: JSON.stringify({ code: new FormData(accessForm).get('code') }) });
      document.querySelector('#share-code').value = '';
      showMemberStep('register', rememberedName);
      return;
    }
    if (memberMode === 'register') {
      const created = await request('/api/member/register', { method: 'POST', body: JSON.stringify({ name: memberName.value, pin: memberPassword.value }) });
      rememberedName = created.name;
      showMemberStep('login', created.name);
    } else {
      const loggedIn = await request('/api/member/login', { method: 'POST', body: JSON.stringify({ name: memberName.value, pin: memberPassword.value }) });
      rememberedName = loggedIn.name;
    }
    await openWishlist();
  } catch (error) { accessError.textContent = error.message; }
  finally {
    button.disabled = false;
    button.querySelector('span').textContent = button === memberSubmit
      ? (memberMode === 'register' ? 'Créer mon accès' : 'Ouvrir ma wishlist')
      : originalText;
  }
});
document.querySelector('#switch-code').addEventListener('click', async () => {
  if (memberMode === 'register') showMemberStep('login', memberName.value.trim() || rememberedName);
  else {
    rememberedName = memberName.value.trim() || rememberedName;
    showCodeStep();
  }
});
document.querySelector('#back-to-login').addEventListener('click', () => showMemberStep('login', rememberedName));
document.querySelector('#close-list').addEventListener('click', async () => {
  if (wishlistPollTimer) { clearInterval(wishlistPollTimer); wishlistPollTimer = null; }
  await request('/api/member/logout', { method: 'POST', body: '{}' }).catch(() => {});
  wishlistView.classList.add('hidden'); gateView.classList.remove('hidden');
  showMemberStep('login', rememberedName);
});
(async () => {
  try {
    const visitor = await request('/api/visitor/status');
    showMemberStep('login', visitor.known ? visitor.name : '');
  } catch (error) { accessError.textContent = error.message; }
})();
