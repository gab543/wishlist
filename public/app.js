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
const wishlistMainContent = document.querySelector('#wishlist-main-content');
const budgetStep = document.querySelector('#budget-step');
const budgetForm = document.querySelector('#budget-form');
const budgetInput = document.querySelector('#member-budget');
const budgetError = document.querySelector('#budget-error');
const shareCodeInput = document.querySelector('#share-code');
const memberStep = document.querySelector('#member-step');
const memberName = document.querySelector('#member-name');
const memberPassword = document.querySelector('#member-password');
const memberPinConfirm = document.querySelector('#member-pin-confirm');
const memberGreeting = document.querySelector('#member-greeting');
const memberNameLabel = document.querySelector('#member-name-label');
const memberPasswordLabel = document.querySelector('#member-password-label');
const memberSubmit = document.querySelector('#member-submit');
const memberNote = document.querySelector('#member-note');
memberName.required = false;
memberPassword.required = false;
memberPinConfirm.required = false;
let memberMode = 'login';
let rememberedName = '';
let newUser = false;
let memberBudget = null;
let wishlistItems = [];
let itemSortMode = 'recommended';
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
    if (item.fitsBudget) {
      const fitBadge = document.createElement('span'); fitBadge.className = 'budget-fit-badge'; fitBadge.textContent = 'Dans votre budget'; content.append(fitBadge);
    }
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
  memberBudget = typeof data.budget === 'number' && Number.isFinite(data.budget) ? data.budget : null;
  wishlistItems = data.items;
  const items = sortItemsForBudget(wishlistItems, memberBudget, itemSortMode);
  const snapshot = JSON.stringify({ title: data.title, description: data.description, items: wishlistItems, cart, budget: memberBudget });
  if (snapshot === wishlistSnapshot) return false;
  const changed = Boolean(wishlistSnapshot);
  wishlistSnapshot = snapshot;
  document.querySelector('#list-title').textContent = data.title;
  document.querySelector('#list-description').textContent = data.description;
  renderItems(items); renderCart(cart);
  const budgetHint = document.querySelector('#budget-hint');
  budgetHint.classList.toggle('hidden', memberBudget === null);
  if (memberBudget !== null) budgetHint.textContent = `Les cadeaux accessibles avec votre budget de ${euro.format(memberBudget)} apparaissent en premier. Toute la wishlist reste visible.`;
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
function itemMinimumPrice(item) {
  const prices = [item.price, ...(Array.isArray(item.variants) ? item.variants.map((variant) => variant.price) : [])]
    .filter((price) => typeof price === 'number' && Number.isFinite(price) && price >= 0);
  return prices.length ? Math.min(...prices) : null;
}
function sortItemsForBudget(items, budget, mode = 'recommended') {
  const pricedItems = items.map((item, index) => ({ item, index, price: itemMinimumPrice(item) }));
  if (mode === 'ascending' || (mode === 'recommended' && (typeof budget !== 'number' || !Number.isFinite(budget)))) {
    pricedItems.sort((a, b) => {
      if (a.price === null || b.price === null) return a.price === b.price ? a.index - b.index : a.price === null ? 1 : -1;
      return a.price - b.price || a.index - b.index;
    });
  } else if (typeof budget === 'number' && Number.isFinite(budget)) {
    pricedItems.sort((a, b) => {
      const aFits = a.price !== null && a.price <= budget;
      const bFits = b.price !== null && b.price <= budget;
      if (aFits !== bFits) return aFits ? -1 : 1;
      if (aFits && a.price !== b.price) return a.price - b.price;
      return a.index - b.index;
    });
  }
  return pricedItems.map(({ item, price }) => ({ ...item, fitsBudget: typeof budget === 'number' && price !== null && price <= budget }));
}
function showMemberStep(mode, name = '') {
  memberMode = mode;
  const registering = mode === 'register';
  if (!registering && name) rememberedName = name;
  document.querySelectorAll('.register-only').forEach((field) => {
    field.classList.toggle('hidden', !registering);
    field.querySelectorAll('input').forEach((input) => { input.disabled = !registering; input.required = registering; });
  });
  shareCodeInput.value = '';
  memberPinConfirm.value = '';
  memberName.disabled = false; memberPassword.disabled = false;
  memberName.required = true;
  memberPassword.required = true;
  memberName.value = name;
  memberPassword.value = '';
  memberGreeting.textContent = registering ? 'Créez votre accès en quelques étapes.' : name ? `Bonjour ${name}, entrez votre code pour continuer.` : 'Entrez votre nom et votre code pour retrouver la wishlist.';
  memberPasswordLabel.textContent = 'Code à 4 chiffres';
  memberPassword.autocomplete = registering ? 'new-password' : 'current-password';
  memberSubmit.querySelector('span').textContent = registering ? 'Créer mon accès' : 'Ouvrir ma wishlist';
  memberNote.textContent = registering ? 'Choisissez un code facile à retenir, par exemple une date de naissance.' : 'En cas d’oubli, demandez un nouveau code de partage à la personne qui vous a invité.';
  document.querySelector('#login-tab').classList.toggle('is-active', !registering);
  document.querySelector('#login-tab').setAttribute('aria-pressed', String(!registering));
  document.querySelector('#register-tab').classList.toggle('is-active', registering);
  document.querySelector('#register-tab').setAttribute('aria-pressed', String(registering));
  document.querySelector('#access-tabs-indicator').classList.toggle('is-register', registering);
  accessError.textContent = '';
  (registering ? shareCodeInput : name ? memberPassword : memberName).focus();
}
async function openWishlist({ requireBudget = false } = {}) {
  await refreshWishlist();
  gateView.classList.add('hidden'); wishlistView.classList.remove('hidden');
  budgetStep.classList.toggle('hidden', !requireBudget);
  wishlistMainContent.classList.toggle('hidden', requireBudget);
  if (requireBudget) { budgetInput.value = ''; budgetError.textContent = ''; budgetInput.focus(); return; }
  showWishlistPanel('wishlist');
  startWishlistPolling();
}
function startWishlistPolling() {
  if (wishlistPollTimer) clearInterval(wishlistPollTimer);
  wishlistPollTimer = setInterval(() => {
    if (!document.hidden && !wishlistView.classList.contains('hidden') && budgetStep.classList.contains('hidden')) refreshWishlist({ announce: true }).catch(() => {});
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
document.querySelector('#price-sort').addEventListener('change', (event) => {
  itemSortMode = event.target.value;
  renderItems(sortItemsForBudget(wishlistItems, memberBudget, itemSortMode));
});
accessForm.addEventListener('submit', async (event) => {
  event.preventDefault(); accessError.textContent = '';
  if (memberMode === 'register' && !shareCodeInput.value.trim()) {
    accessError.textContent = 'Saisissez le code privé reçu.'; shareCodeInput.focus(); return;
  }
  if (!memberName.value.trim()) {
    accessError.textContent = 'Saisissez votre nom.'; memberName.focus(); return;
  }
  if (!/^\d{4}$/.test(memberPassword.value)) {
    accessError.textContent = 'Saisissez un code personnel composé de 4 chiffres.'; memberPassword.focus(); return;
  }
  if (memberMode === 'register' && memberPinConfirm.value !== memberPassword.value) {
    accessError.textContent = 'Les deux codes ne correspondent pas.'; memberPinConfirm.focus(); return;
  }
  const button = memberSubmit;
  button.disabled = true;
  button.querySelector('span').textContent = 'Un instant…';
  try {
    if (memberMode === 'register') {
      await request('/api/access', { method: 'POST', body: JSON.stringify({ code: shareCodeInput.value }) });
      const created = await request('/api/member/register', { method: 'POST', body: JSON.stringify({ name: memberName.value, pin: memberPassword.value, confirmPin: memberPinConfirm.value }) });
      rememberedName = created.name;
      newUser = created.newUser === true;
    } else {
      const loggedIn = await request('/api/member/login', { method: 'POST', body: JSON.stringify({ name: memberName.value, pin: memberPassword.value }) });
      rememberedName = loggedIn.name;
      newUser = loggedIn.newUser === true;
    }
    await openWishlist({ requireBudget: newUser });
  } catch (error) { accessError.textContent = error.message; }
  finally {
    button.disabled = false;
    button.querySelector('span').textContent = memberMode === 'register' ? 'Créer mon accès' : 'Ouvrir ma wishlist';
  }
});
async function saveMemberBudget(budget) {
  budgetError.textContent = '';
  const saveButton = budgetForm.querySelector('.budget-submit');
  const skipButton = document.querySelector('#skip-budget');
  saveButton.disabled = true; skipButton.disabled = true;
  try {
    await request('/api/member/budget', { method: 'POST', body: JSON.stringify({ budget }) });
    newUser = false;
    await refreshWishlist();
    budgetStep.classList.add('hidden'); wishlistMainContent.classList.remove('hidden');
    showWishlistPanel('wishlist'); startWishlistPolling();
  } catch (error) { budgetError.textContent = error.message; }
  finally { saveButton.disabled = false; skipButton.disabled = false; }
}
budgetForm.addEventListener('submit', (event) => {
  event.preventDefault();
  const budget = Number(budgetInput.value);
  if (!budgetInput.value.trim() || !Number.isFinite(budget) || budget < 1 || budget > 100_000) {
    budgetError.textContent = 'Saisissez un montant entre 1 € et 100 000 €, ou continuez sans budget.';
    budgetInput.focus(); return;
  }
  saveMemberBudget(budget);
});
document.querySelector('#skip-budget').addEventListener('click', () => saveMemberBudget(null));
document.querySelector('#login-tab').addEventListener('click', () => showMemberStep('login', memberName.value.trim() || rememberedName));
document.querySelector('#register-tab').addEventListener('click', () => showMemberStep('register', ''));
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
