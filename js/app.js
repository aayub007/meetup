import { createStore } from './store.js';

const app = document.querySelector('#app');
const toastNode = document.querySelector('#toast');
let toastTimer;
function toast(message) { toastNode.textContent = message; toastNode.classList.add('visible'); clearTimeout(toastTimer); toastTimer = setTimeout(() => toastNode.classList.remove('visible'), 3000); }
function el(tag, className = '', text = '') { const node = document.createElement(tag); if (className) node.className = className; if (text) node.textContent = text; return node; }
function button(text, className = 'button') { const node = el('button', className, text); node.type = 'button'; return node; }
function label(text, target) { const node = el('label', 'form-label', text); node.htmlFor = target; return node; }
function input(id, placeholder, maxLength, required = false) { const node = el('input', 'field'); node.id = id; node.placeholder = placeholder; node.maxLength = maxLength; node.required = required; return node; }
function heading(section, title) { const group = el('div'); group.append(el('div', 'step-label', section), el('h2', '', title)); return group; }
function localDate(date) { return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`; }
function dateAt(start, offset) { const [y, m, d] = start.split('-').map(Number); return new Date(y, m - 1, d + offset, 12); }
function dateLabel(date, options) { return new Intl.DateTimeFormat(undefined, options).format(date); }
const FIRST_MINUTE = 11 * 60, LAST_MINUTE = 22 * 60, STEP = 5;
function timeLabel(minutes) { const hour = Math.floor(minutes / 60), minute = minutes % 60; return `${hour % 12 || 12}:${String(minute).padStart(2, '0')} ${hour < 12 ? 'AM' : 'PM'}`; }
function slotKey(date, minutes) { return `${date}_${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`; }
function slotLabel(key) { const [date, time] = key.split('_'); const [hour, minute] = time.split(':').map(Number); return `${dateLabel(dateAt(date, 0), { weekday: 'short', month: 'short', day: 'numeric' })}, ${timeLabel(hour * 60 + minute)}`; }
function slotGroup(key, length) { const [date, time] = key.split('_'), [hour, minute] = time.split(':').map(Number), start = hour * 60 + minute; const slots = []; for (let value = start; value < start + length && value <= LAST_MINUTE; value += STEP) slots.push(slotKey(date, value)); return slots; }
function decodeSlots(stored) {
  const slots = new Set();
  for (const entry of Array.isArray(stored) ? stored : []) {
    if (typeof entry !== 'string') continue;
    const packed = /^(\d{4}-\d{2}-\d{2})~([01]{133})$/.exec(entry);
    if (packed) { [...packed[2]].forEach((bit, index) => { if (bit === '1') slots.add(slotKey(packed[1], FIRST_MINUTE + index * STEP)); }); continue; }
    const legacy = /^(\d{4}-\d{2}-\d{2})_(11|1[2-9]|2[0-2])$/.exec(entry);
    if (legacy) { slotGroup(slotKey(legacy[1], Number(legacy[2]) * 60), 60).forEach(slot => slots.add(slot)); continue; }
    const precise = /^(\d{4}-\d{2}-\d{2})_(\d{2}):(\d{2})$/.exec(entry);
    if (precise) { const value = Number(precise[2]) * 60 + Number(precise[3]); if (value >= FIRST_MINUTE && value <= LAST_MINUTE && value % STEP === 0 && Number(precise[3]) < 60) slots.add(entry); }
  }
  return [...slots].sort();
}
function encodeSlots(slots) {
  const days = new Map();
  for (const key of slots) { const [date, time] = key.split('_'), [hour, minute] = time.split(':').map(Number), index = (hour * 60 + minute - FIRST_MINUTE) / STEP; if (!days.has(date)) days.set(date, Array(133).fill('0')); days.get(date)[index] = '1'; }
  return [...days].sort(([a], [b]) => a.localeCompare(b)).map(([date, bits]) => `${date}~${bits.join('')}`);
}
function errorPage(title, detail) { app.replaceChildren(); const box = el('section', 'empty-page'); box.append(el('div', 'eyebrow', 'Gather'), el('h1', '', title), el('p', '', detail)); const link = el('a', 'button', 'Back to home'); link.href = './'; box.append(link); app.append(box); }
function remember(eventId, title) { try { const recent = JSON.parse(localStorage.getItem('gather-recent') || '[]').filter(item => item.id !== eventId); recent.unshift({ id: eventId, title }); localStorage.setItem('gather-recent', JSON.stringify(recent.slice(0, 8))); } catch { /* Recent events are optional when storage is unavailable. */ } }
function forget(eventId) { try { const recent = JSON.parse(localStorage.getItem('gather-recent') || '[]').filter(item => item.id !== eventId); localStorage.setItem('gather-recent', JSON.stringify(recent)); } catch { /* Recent events are optional. */ } }
function eventLink(id) { const url = new URL(location.href); url.search = ''; url.hash = ''; url.searchParams.set('e', id); return url.href; }

let store;
try { store = await createStore(); document.querySelector('#mode-badge').hidden = store.mode !== 'demo'; }
catch (error) { console.error(error); errorPage('Unable to connect', 'Gather could not connect to Firebase. Check your connection and Firebase configuration, then refresh the page.'); }

if (store) {
  const eventId = new URLSearchParams(location.search).get('e');
  if (!eventId) landing();
  else if (!/^[A-Za-z0-9_-]{20,40}$/.test(eventId)) errorPage('This link doesn’t look right', 'Please check the event link and try again.');
  else showEvent(eventId);
}

function landing() {
  app.replaceChildren();
  const intro = el('section', 'intro'), copy = el('div', 'intro-copy');
  copy.append(el('p', 'eyebrow', 'A little less planning, a lot more gathering'), el('h1', '', 'Schedule group dinners without the back-and-forth.'), el('p', '', 'Find a time that works, pick a place everyone likes, and get back to looking forward to dinner.'), el('div', 'intro-note', 'No accounts. No endless group chats.'));
  const card = el('div', 'panel create-panel');
  card.append(el('div', 'eyebrow', 'Get everyone to the table'), el('h2', '', 'Start a dinner plan'), el('p', 'helper muted', 'Create an event and share it with your group.'));
  const form = el('form', 'create-form'), name = input('event-name', 'e.g. Friday dinner club', 80, true), submit = button('Create event  →', 'button full'); submit.type = 'submit';
  form.append(label('Event name', name.id), name, submit, el('p', 'form-footnote', store.mode === 'demo' ? 'Demo mode: events stay on this device.' : 'Free to use. No sign-up required.'));
  form.addEventListener('submit', async event => { event.preventDefault(); const title = name.value.trim(); if (!title) { toast('Please enter an event name.'); name.focus(); return; } submit.disabled = true; try { const eventId = await store.createEvent(title, localDate(new Date())); remember(eventId, title); location.href = eventLink(eventId); } catch (error) { console.error(error); toast('Could not create the event. Please check your connection.'); submit.disabled = false; } });
  card.append(form); const photo = el('figure', 'intro-photo'), image = document.createElement('img'); image.src = './public/gather-table.png'; image.alt = 'A table set with vegetables, herbs and ceramic dishes'; image.fetchPriority = 'high'; const caption = el('figcaption', 'photo-caption'); caption.append(el('span', '', 'A little more time together'), el('span', '', 'Gather around the table ↗')); photo.append(image, caption); intro.append(copy, card, photo); app.append(intro);
  const how = el('section', 'how'), howHeading = el('div', 'section-heading'); const howText = el('div'); howText.append(el('div', 'eyebrow', 'Simple by design'), el('h2', '', 'A better way to make plans.')); howHeading.append(howText); how.append(howHeading);
  const grid = el('div', 'how-grid');
  [['01', 'CREATE', 'Give your dinner a name and share the link.'], ['02', 'AVAILABILITY', 'Everyone marks the times they are free.'], ['03', 'VENUE', 'Suggest a spot and vote for your favorites.'], ['04', 'DECIDE', 'See the best time and place at a glance.']].forEach(([number, title, description]) => { const item = el('div', 'how-item'); item.append(el('div', 'how-number', number), el('h3', '', title), el('p', '', description)); grid.append(item); }); how.append(grid); app.append(how);
  let recent = []; try { recent = JSON.parse(localStorage.getItem('gather-recent') || '[]'); } catch { /* Ignore invalid optional history. */ }
  if (Array.isArray(recent) && recent.length) { const section = el('section', 'recent'); section.append(el('div', 'eyebrow', 'Pick up where you left off'), el('h2', '', 'Recent events')); const list = el('div', 'recent-list'); recent.filter(item => item && /^[A-Za-z0-9_-]{20,40}$/.test(item.id) && typeof item.title === 'string').forEach(item => { const link = el('a', 'recent-link'); link.href = eventLink(item.id); link.append(el('span', '', item.title), el('span', '', 'Open event →')); list.append(link); }); section.append(list); app.append(section); }
}

function showEvent(eventId) {
  let data = null, current = { name: '', slots: [], picks: [] }, week = 0, interval = 30, drag = null, pending = 0, queue = Promise.resolve(), built = false, unsubscribe;
  let results, calendar, weekText, previous, next, nameField, nameStatus, restaurantList, suggestForm;
  const save = () => {
    const person = { name: current.name, slots: encodeSlots(current.slots), picks: [...current.picks] }; pending++;
    queue = queue.catch(() => {}).then(() => store.savePerson(eventId, person)).catch(error => { console.error(error); toast('Could not save your changes. Check your connection and try again.'); }).finally(() => { pending--; if (!pending && data && !drag) { const saved = data.people.find(person => person.uid === store.uid); if (saved) current = { name: saved.name, slots: [...saved.slots], picks: [...saved.picks] }; render(); } });
  };
  function requireName() { if (current.name) return true; toast('Please enter your name first.'); nameField.focus(); return false; }
  function setup() {
    built = true; app.replaceChildren();
    const top = el('section', 'event-top'), title = el('div'); const back = el('a', 'back-link', '← All events'); back.href = './'; title.append(back, el('h1', '', data.event.title));
    const actions = el('div', 'event-actions'), address = el('span', 'share-address', eventLink(eventId)), copy = button('Copy link', 'button secondary'); address.title = eventLink(eventId);
    copy.addEventListener('click', async () => { try { await navigator.clipboard.writeText(eventLink(eventId)); toast('Link copied'); } catch { toast('Could not copy the link. Copy it from your address bar.'); } }); actions.append(address, copy);
    if (data.event.owner && data.event.owner === store.uid) {
      const remove = button('Delete event', 'button secondary'); remove.style.color = '#9b2c2c';
      remove.addEventListener('click', async () => {
        if (!confirm('Delete this event for everyone? This cannot be undone.')) return;
        remove.disabled = true;
        try { if (unsubscribe) unsubscribe(); await store.deleteEvent(eventId); forget(eventId); location.href = './'; }
        catch (error) { console.error(error); toast('Could not delete the event. Please try again.'); remove.disabled = false; location.reload(); }
      });
      actions.append(remove);
    }
    top.append(title, actions); app.append(top);
    results = el('section', 'panel result-panel'); results.setAttribute('aria-live', 'polite'); results.setAttribute('aria-atomic', 'true'); app.append(results);
    const availability = el('section', 'panel main-section'); const availabilityTitle = el('div', 'section-title'), availabilityHeading = heading('STEP 1', 'Find a time'); availabilityHeading.append(el('p', '', 'Add your name, then select the times that work for you.')); availabilityTitle.append(availabilityHeading); availability.append(availabilityTitle);
    const identity = el('form', 'identity-row'), identityField = el('div', 'identity-field'); nameField = input('your-name', 'Enter your name', 20, true); nameField.autocomplete = 'name'; identityField.append(label('Your name', nameField.id), nameField); const nameButton = button('Save name'); nameButton.type = 'submit'; nameStatus = el('span', 'identity-status'); identity.append(identityField, nameButton, nameStatus);
    identity.addEventListener('submit', event => { event.preventDefault(); const name = nameField.value.trim(); if (!name) { toast('Please enter your name first.'); nameField.focus(); return; } current.name = name; save(); render(); toast('Name saved'); }); availability.append(identity);
    const controls = el('div', 'calendar-controls'), weekInfo = el('div'); weekText = el('div', 'week-title'); weekInfo.append(weekText, el('div', 'week-subtitle', 'Each cell covers the selected interval. Select or drag to mark when you’re free.')); const calendarActions = el('div', 'calendar-actions'), intervalWrap = el('div', 'interval-control'), intervalLabel = label('Time intervals', 'interval-select'), intervalSelect = el('select', 'interval-select'); intervalSelect.id = 'interval-select'; [[30, '30 minutes'], [15, '15 minutes'], [5, '5 minutes']].forEach(([value, text]) => { const option = el('option', '', text); option.value = value; intervalSelect.append(option); }); intervalSelect.addEventListener('change', () => { interval = Number(intervalSelect.value); renderCalendar(); }); intervalWrap.append(intervalLabel, intervalSelect); const weekButtons = el('div', 'week-buttons'); previous = button('← Previous', 'button secondary'); next = button('Next →', 'button secondary'); previous.addEventListener('click', () => { if (week > 0) { week--; renderCalendar(); } }); next.addEventListener('click', () => { if (week < 3) { week++; renderCalendar(); } }); weekButtons.append(previous, next); calendarActions.append(intervalWrap, weekButtons); controls.append(weekInfo, calendarActions); availability.append(controls);
    const scroll = el('div', 'calendar-scroll'); scroll.tabIndex = 0; scroll.setAttribute('aria-label', 'Availability calendar, scroll horizontally for all days'); calendar = el('table', 'calendar'); scroll.append(calendar); availability.append(scroll);
    const note = el('div', 'calendar-note'), legend = el('div', 'legend'); legend.append(el('span', '', 'Fewer available')); [0.08, 0.25, 0.5, 0.8].forEach(alpha => { const swatch = el('span', 'legend-swatch'); swatch.style.backgroundColor = `rgba(50, 80, 55, ${alpha})`; legend.append(swatch); }); legend.append(el('span', '', 'More available')); note.append(el('span', '', 'Solid outline: selected. Dashed: partly selected. Times use local clock time.'), legend); availability.append(note); app.append(availability);
    const restaurants = el('section', 'panel main-section'), restaurantTitle = el('div', 'section-title'), restaurantHeading = heading('STEP 2', 'Choose a place'); restaurantHeading.append(el('p', '', 'Suggest somewhere good, then vote for as many favorites as you like.')); restaurantTitle.append(restaurantHeading); restaurants.append(restaurantTitle);
    const layout = el('div', 'restaurant-layout'); restaurantList = el('div', 'restaurant-list'); const suggest = el('div', 'suggest-box'); suggest.append(el('h3', '', 'Have a place in mind?'), el('p', '', 'Add a suggestion for the group to consider.')); suggestForm = el('form'); const placeName = input('place-name', 'Restaurant name', 80, true), why = input('place-note', 'Cuisine, price, or vibe', 120); const add = button('Add restaurant'); add.type = 'submit'; suggestForm.append(label('Restaurant name', placeName.id), placeName, label('A short note (optional)', why.id), why, add);
    suggestForm.addEventListener('submit', async event => { event.preventDefault(); if (!requireName()) return; const name = placeName.value.trim(); if (!name) { toast('Please enter a restaurant name.'); placeName.focus(); return; } add.disabled = true; try { await store.addPlace(eventId, name, why.value.trim()); placeName.value = ''; why.value = ''; toast('Restaurant added'); } catch (error) { console.error(error); toast('Could not add the restaurant. Please try again.'); } finally { add.disabled = false; } }); suggest.append(suggestForm); layout.append(restaurantList, suggest); restaurants.append(layout); app.append(restaurants);
    calendar.addEventListener('pointerdown', event => { const cell = event.target.closest('button[data-slot]'); if (!cell || event.button !== 0 || !requireName()) return; event.preventDefault(); const slots = new Set(current.slots); drag = { pointerId: event.pointerId, select: !slotGroup(cell.dataset.slot, interval).every(key => slots.has(key)), visited: new Set() }; calendar.setPointerCapture(event.pointerId); applyDrag(cell); });
    calendar.addEventListener('pointermove', event => { if (!drag || event.pointerId !== drag.pointerId) return; const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest('button[data-slot]'); if (cell && calendar.contains(cell)) applyDrag(cell); });
    const endDrag = event => { if (!drag || event.pointerId !== drag.pointerId) return; drag = null; save(); render(); };
    calendar.addEventListener('pointerup', endDrag); calendar.addEventListener('pointercancel', endDrag);
    calendar.addEventListener('click', event => { if (event.detail !== 0) return; const cell = event.target.closest('button[data-slot]'); if (!cell || !requireName()) return; const slots = new Set(current.slots), group = slotGroup(cell.dataset.slot, interval), select = !group.every(key => slots.has(key)); group.forEach(key => select ? slots.add(key) : slots.delete(key)); current.slots = [...slots].sort(); save(); render(); });
  }
  function applyDrag(cell) { const key = cell.dataset.slot; if (drag.visited.has(key)) return; drag.visited.add(key); const slots = new Set(current.slots); slotGroup(key, interval).forEach(slot => drag.select ? slots.add(slot) : slots.delete(slot)); current.slots = [...slots].sort(); paintCell(cell, key); }
  function participants() { const people = data.people.filter(person => person.uid !== store.uid); if (current.name) people.push({ uid: store.uid, ...current }); return people; }
  function rankings(people) { const counts = new Map(); people.forEach(person => new Set(Array.isArray(person.slots) ? person.slots : []).forEach(slot => counts.set(slot, (counts.get(slot) || 0) + 1))); return [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])); }
  function alternatives(ranked) { const chosen = [ranked[0]], result = []; for (const candidate of ranked.slice(1)) { const [date, time] = candidate[0].split('_'), [hour, minute] = time.split(':').map(Number), value = hour * 60 + minute; const distinct = chosen.every(([key]) => { const [otherDate, otherTime] = key.split('_'), [otherHour, otherMinute] = otherTime.split(':').map(Number); return date !== otherDate || Math.abs(value - (otherHour * 60 + otherMinute)) >= 30; }); if (distinct) { chosen.push(candidate); result.push(candidate); if (result.length === 3) break; } } return result; }
  function placesWithVotes(people) { return data.places.map(place => ({ ...place, voters: people.filter(person => Array.isArray(person.picks) && person.picks.includes(place.id)) })).sort((a, b) => b.voters.length - a.voters.length || a.timestamp - b.timestamp || a.id.localeCompare(b.id)); }
  function renderResults(people, ranked, places) {
    results.replaceChildren(); const time = el('div', 'result-col'), venue = el('div', 'result-col'); time.append(el('div', 'eyebrow', 'Recommended time'));
    if (!ranked.length) time.append(el('h2', '', 'Waiting for availability'), el('p', '', 'Once people add their times, the best match will appear here.'));
    else { const [key, count] = ranked[0]; time.append(el('h2', '', slotLabel(key)), el('p', '', `${count} of ${people.length} ${people.length === 1 ? 'person is' : 'people are'} available`)); const names = el('p', 'result-names'); names.append(document.createTextNode('Can come: ')); const available = people.filter(p => p.slots?.includes(key)); names.append(document.createTextNode(available.map(p => p.name).join(', ') || 'None')); const unavailable = people.filter(p => !p.slots?.includes(key)); if (unavailable.length) { names.append(document.createElement('br'), document.createTextNode('Can’t come: ')); unavailable.forEach((p, i) => { if (i) names.append(document.createTextNode(', ')); names.append(el('span', 'unavailable', p.name)); }); } time.append(names); const otherTimes = alternatives(ranked); if (otherTimes.length) time.append(el('p', 'alternatives', `Also consider: ${otherTimes.map(([slot, n]) => `${slotLabel(slot)} (${n})`).join(' · ')}`)); }
    venue.append(el('div', 'eyebrow', 'Recommended venue')); if (!places.length) venue.append(el('h2', '', 'Waiting for suggestions'), el('p', '', 'Add a restaurant below and let the group vote.')); else { const top = places[0]; venue.append(el('h2', '', top.name), el('p', '', `${top.voters.length} ${top.voters.length === 1 ? 'vote' : 'votes'}${top.why ? ` · ${top.why}` : ''}`)); }
    results.append(time, venue);
  }
  function paintCell(cell, key) { const people = participants(), group = slotGroup(key, interval), count = people.filter(p => group.every(slot => p.slots?.includes(slot))).length; const ratio = people.length ? count / people.length : 0; cell.style.backgroundColor = count ? `rgba(50, 80, 55, ${0.12 + 0.76 * ratio})` : '#edf1e9'; cell.style.color = ratio >= 0.65 && count ? '#fff' : '#2e4934'; cell.textContent = count ? String(count) : '–'; const selectedCount = group.filter(slot => current.slots.includes(slot)).length, selected = selectedCount === group.length, partial = selectedCount > 0 && !selected; cell.classList.toggle('selected', selected); cell.classList.toggle('partial', partial); cell.setAttribute('aria-pressed', partial ? 'mixed' : String(selected)); cell.setAttribute('aria-label', `${slotLabel(key)}, ${count} available for the full interval${selected ? ', selected' : partial ? ', partially selected' : ''}`); }
  function renderCalendar() {
    if (!data || drag) return; const focusedSlot = calendar.contains(document.activeElement) ? document.activeElement.dataset.slot : null; previous.disabled = week === 0; next.disabled = week === 3; const start = dateAt(data.event.startDate, week * 7), end = dateAt(data.event.startDate, week * 7 + 6); weekText.textContent = `${dateLabel(start, { month: 'short', day: 'numeric' })} – ${dateLabel(end, { month: 'short', day: 'numeric', year: 'numeric' })} · Week ${week + 1} of 4`;
    calendar.replaceChildren(); const head = el('thead'), row = el('tr'); const corner = el('th', '', 'TIME'); corner.scope = 'col'; row.append(corner);
    for (let day = 0; day < 7; day++) { const date = dateAt(data.event.startDate, week * 7 + day), th = el('th'); th.scope = 'col'; th.append(document.createTextNode(dateLabel(date, { weekday: 'short' }).toUpperCase()), el('span', 'date-num', dateLabel(date, { month: 'short', day: 'numeric' }))); row.append(th); } head.append(row); calendar.append(head); const body = el('tbody');
    for (let minute = FIRST_MINUTE; minute <= LAST_MINUTE; minute += interval) { const row = el('tr'), time = el('td', '', timeLabel(minute)); row.append(time); for (let day = 0; day < 7; day++) { const key = slotKey(localDate(dateAt(data.event.startDate, week * 7 + day)), minute), td = el('td'), cell = button('', 'slot'); cell.dataset.slot = key; paintCell(cell, key); td.append(cell); row.append(td); } body.append(row); } calendar.append(body);
    if (focusedSlot) [...calendar.querySelectorAll('[data-slot]')].find(cell => cell.dataset.slot === focusedSlot)?.focus({ preventScroll: true });
  }
  function renderPlaces(places, people) { restaurantList.replaceChildren(); if (!places.length) { restaurantList.append(el('div', 'restaurant-empty', 'No suggestions yet. Be the first to add a restaurant.')); return; } places.forEach(place => { const item = el('article', 'place'), head = el('div', 'place-head'), text = el('div'); text.append(el('h3', 'place-name', place.name)); if (place.why) text.append(el('p', 'place-note', place.why)); const voted = current.picks.includes(place.id), vote = button(voted ? '✓ Voted' : 'Vote', `button secondary vote-button${voted ? ' voted' : ''}`); vote.setAttribute('aria-pressed', String(voted)); vote.setAttribute('aria-label', `${voted ? 'Remove vote for' : 'Vote for'} ${place.name}`); vote.addEventListener('click', () => { if (!requireName()) return; const picks = new Set(current.picks); if (picks.has(place.id)) picks.delete(place.id); else if (picks.size >= 50) { toast('You can vote for up to 50 restaurants.'); return; } else picks.add(place.id); current.picks = [...picks]; save(); render(); }); head.append(text, vote); const meta = el('p', 'place-meta', `${place.voters.length} ${place.voters.length === 1 ? 'vote' : 'votes'}${place.voters.length ? ` · ${place.voters.map(p => p.name).join(', ')}` : ' · No votes yet'}`), progress = el('div', 'progress'), fill = el('span'); fill.style.width = `${people.length ? Math.min(100, place.voters.length / people.length * 100) : 0}%`; progress.append(fill); progress.setAttribute('aria-hidden', 'true'); item.append(head, meta, progress); restaurantList.append(item); }); }
  function render() { if (!data || drag) return; const people = participants(), ranked = rankings(people), places = placesWithVotes(people); if (document.activeElement !== nameField) nameField.value = current.name; nameStatus.textContent = current.name ? `Planning as ${current.name}` : 'Your name is visible to everyone with the link.'; renderResults(people, ranked, places); renderCalendar(); renderPlaces(places, people); }
  unsubscribe = store.subscribe(eventId, snapshot => { if (!snapshot) { if (unsubscribe) unsubscribe(); errorPage('Event not found', store.mode === 'demo' ? 'This event may be on another device. Demo events are only stored in the browser where they were created.' : 'This event does not exist. Please check the link and try again.'); return; } data = { ...snapshot, people: snapshot.people.map(person => ({ ...person, slots: decodeSlots(person.slots) })) }; remember(eventId, data.event.title); if (!pending && !drag) { const person = data.people.find(person => person.uid === store.uid); if (person) current = { name: person.name, slots: Array.isArray(person.slots) ? [...person.slots] : [], picks: Array.isArray(person.picks) ? [...person.picks] : [] }; } if (!built) setup(); render(); }, error => { console.error(error); if (!built) errorPage('Unable to load this event', 'Check your connection and Firebase settings, then try again.'); else toast('Connection interrupted. Changes may not be up to date.'); });
}